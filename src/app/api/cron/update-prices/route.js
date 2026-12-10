// src/app/api/cron/update-prices/route.js
import { NextResponse } from "next/server";
import { query } from "@/lib/db";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const TICKER_TO_MARKETSTACK = {};

const EXCLUDED_FROM_MARKETSTACK = new Set([
  "CAPT.OL",
  "COSH.OL",
  "DIS.MI",
  "DNORD.CO",
  "HAUTO.OL",
  "HLAG",
  "MAERSKB",
  "MPCC.OL",
  "WAWI.OL",
]);

const FX_CURRENCIES = ["EUR", "NOK", "DKK", "GBP", "CAD", "SEK", "AUD"];

function chunkArray(arr, size) {
  const chunks = [];
  for (let i = 0; i < arr.length; i += size) {
    chunks.push(arr.slice(i, i + size));
  }
  return chunks;
}

function extractValidPrice(item) {
  const candidates = [item?.last, item?.close, item?.open];
  for (const val of candidates) {
    const num = Number(val);
    if (Number.isFinite(num) && num > 0) {
      return num;
    }
  }
  return null;
}

async function fetchWithTimeout(url, timeoutMs = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      cache: "no-store",
      signal: controller.signal,
      headers: {
        "User-Agent": "OuriosAnalyticsCron/1.0",
        Accept: "application/json",
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

export async function GET(request) {
  const startedAt = Date.now();
  const trace = [];
  const mark = (label) => trace.push({ step: label, ms: Date.now() - startedAt });

  try {
    mark("start");
    const authHeader = request.headers.get("authorization");
    const { searchParams } = new URL(request.url);
    const querySecret = searchParams.get("secret");
    const forceFx = searchParams.get("forceFx") === "1";
    const skipFx = searchParams.get("skipFx") === "1";
    const cronSecret = process.env.CRON_SECRET;

    if (
      cronSecret &&
      authHeader !== `Bearer ${cronSecret}` &&
      querySecret !== cronSecret
    ) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    const apiKey = process.env.MARKETSTACK_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "Falta configurar MARKETSTACK_API_KEY en variables de entorno" },
        { status: 500 }
      );
    }

    // =========================================================================
    // BLOQUE A: ACTUALIZACIÓN DE TIPOS DE CAMBIO (fx_rates, cada ~4 horas)
    // =========================================================================
    const fxUpdated = [];
    let fxSkippedRecent = false;
    if (!skipFx) {
      try {
        let shouldUpdateFx = forceFx;
        if (!shouldUpdateFx) {
          const lastFxRes = await query(
            `SELECT MAX(updated_at) AS last_updated FROM fx_rates`
          );
          const lastUpdated = lastFxRes.rows?.[0]?.last_updated;
          if (!lastUpdated) {
            shouldUpdateFx = true;
          } else {
            const hoursElapsed =
              (Date.now() - new Date(lastUpdated).getTime()) / (1000 * 60 * 60);
            shouldUpdateFx = hoursElapsed >= 4;
          }
        }
        mark("fx_checked");

        if (shouldUpdateFx) {
          const fxRes = await fetchWithTimeout(
            "https://open.er-api.com/v6/latest/USD",
            6000
          );
          mark("fx_fetched");
          if (fxRes.ok) {
            const fxJson = await fxRes.json();
            const rates = fxJson?.rates || {};
            for (const code of FX_CURRENCIES) {
              const rateVal = Number(rates[code]);
              if (!isNaN(rateVal) && rateVal > 0) {
                await query(
                  `INSERT INTO fx_rates (currency_code, usd_to_currency, updated_at)
                   VALUES ($1, $2, NOW())
                   ON CONFLICT (currency_code) DO UPDATE SET
                     usd_to_currency = EXCLUDED.usd_to_currency,
                     updated_at = NOW()`,
                  [code, rateVal]
                );
                fxUpdated.push({ currency: code, usd_to_currency: rateVal });
              }
            }
            mark("fx_saved");
          }
        } else {
          fxSkippedRecent = true;
        }
      } catch (fxErr) {
        mark(`fx_error:${fxErr.message}`);
        console.warn("Aviso actualizando fx_rates:", fxErr.message);
      }
    }

    // =========================================================================
    // BLOQUE B: RECOLECCIÓN DE TICKERS DESDE SHIPPING (Y MINING SI EXISTE)
    // =========================================================================
    const shippingRes = await query(
      `SELECT ticker, currency FROM shipping_company_financials ORDER BY ticker ASC`
    );
    const shippingRows = shippingRes.rows || [];

    let miningRows = [];
    try {
      const miningRes = await query(
        `SELECT ticker, currency FROM mining_company_financials ORDER BY ticker ASC`
      );
      miningRows = miningRes.rows || [];
    } catch {
      miningRows = [];
    }
    mark("tickers_loaded");

    const symbolTargets = new Map();
    const registerTicker = (rawTicker, rawCurrency, targetTable) => {
      const dbTicker = String(rawTicker || "").trim().toUpperCase();
      if (!dbTicker || EXCLUDED_FROM_MARKETSTACK.has(dbTicker)) return;
      const msSymbol = (TICKER_TO_MARKETSTACK[dbTicker] || dbTicker).toUpperCase();
      const currency = String(rawCurrency || "USD").trim().toUpperCase();
      if (!symbolTargets.has(msSymbol)) {
        symbolTargets.set(msSymbol, []);
      }
      symbolTargets.get(msSymbol).push({
        dbTicker,
        currency,
        targetTable,
      });
    };

    shippingRows.forEach((r) =>
      registerTicker(r.ticker, r.currency, "shipping_company_financials")
    );
    miningRows.forEach((r) =>
      registerTicker(r.ticker, r.currency, "mining_company_financials")
    );

    const allSymbols = Array.from(symbolTargets.keys());
    const batches = chunkArray(allSymbols, 5);

    const updatedShipping = [];
    const updatedMining = [];
    const missingFromMarketstack = [];
    const batchErrors = [];
    const shippingBulk = [];
    const miningBulk = [];

    // =========================================================================
    // BLOQUE C: MINI-LOTES DE 5 EN PARALELO (INTRADAY 15MIN + EOD FALLBACK)
    // =========================================================================
    const batchResults = await Promise.all(
      batches.map(async (batch, i) => {
        const symbolsParam = encodeURIComponent(batch.join(","));
        const intradayUrl = `https://api.marketstack.com/v1/intraday/latest?access_key=${apiKey}&symbols=${symbolsParam}&interval=15min&limit=15`;
        const eodUrl = `https://api.marketstack.com/v1/eod/latest?access_key=${apiKey}&symbols=${symbolsParam}&limit=10`;

        const latestBySymbol = new Map();
        const localErrors = [];

        const [intradayOutcome, eodOutcome] = await Promise.allSettled([
          fetchWithTimeout(intradayUrl, 8000),
          fetchWithTimeout(eodUrl, 8000),
        ]);

        if (eodOutcome.status === "fulfilled") {
          if (eodOutcome.value.ok) {
            const eodJson = await eodOutcome.value.json();
            const eodList = Array.isArray(eodJson?.data) ? eodJson.data : [];
            for (const item of eodList) {
              const sym = String(item?.symbol || "").trim().toUpperCase();
              const price = extractValidPrice(item);
              if (!sym || price === null) continue;
              latestBySymbol.set(sym, {
                price,
                date: item?.date || null,
                time: item?.date ? new Date(item.date).getTime() : 0,
                source: "eod",
              });
            }
          } else {
            const errTxt = await eodOutcome.value.text().catch(() => "");
            localErrors.push({
              batch: i,
              symbols: batch,
              endpoint: "eod/latest",
              status: eodOutcome.value.status,
              details: errTxt.slice(0, 180),
            });
          }
        } else {
          localErrors.push({
            batch: i,
            symbols: batch,
            endpoint: "eod/latest",
            error: eodOutcome.reason?.message,
          });
        }

        if (intradayOutcome.status === "fulfilled") {
          if (intradayOutcome.value.ok) {
            const msJson = await intradayOutcome.value.json();
            const dataList = Array.isArray(msJson?.data) ? msJson.data : [];
            const intradayLatest = new Map();

            for (const item of dataList) {
              const sym = String(item?.symbol || "").trim().toUpperCase();
              const price = extractValidPrice(item);
              if (!sym || price === null) continue;
              const itemTime = item?.date ? new Date(item.date).getTime() : 0;
              const prev = intradayLatest.get(sym);
              if (!prev || itemTime >= prev.time) {
                intradayLatest.set(sym, {
                  price,
                  date: item?.date || null,
                  time: itemTime,
                  source: "intraday",
                });
              }
            }

            for (const [sym, entry] of intradayLatest.entries()) {
              latestBySymbol.set(sym, entry);
            }
          } else {
            const errTxt = await intradayOutcome.value.text().catch(() => "");
            localErrors.push({
              batch: i,
              symbols: batch,
              endpoint: "intraday/latest",
              status: intradayOutcome.value.status,
              details: errTxt.slice(0, 180),
            });
          }
        } else {
          localErrors.push({
            batch: i,
            symbols: batch,
            endpoint: "intraday/latest",
            error: intradayOutcome.reason?.message,
          });
        }

        return { batch, latestBySymbol, localErrors };
      })
    );
    mark("all_batches_done");

    for (const { batch, latestBySymbol, localErrors } of batchResults) {
      batchErrors.push(...localErrors);
      for (const sym of batch) {
        const entry = latestBySymbol.get(sym);
        if (!entry) {
          missingFromMarketstack.push(sym);
          continue;
        }
        const targets = symbolTargets.get(sym) || [];
        for (const target of targets) {
          let finalPrice = entry.price;
          if (sym.endsWith(".L") && target.currency === "GBP" && entry.price > 500) {
            finalPrice = Number((entry.price / 100).toFixed(4));
          }
          const record = {
            ticker: target.dbTicker,
            marketstackSymbol: sym,
            currency: target.currency,
            price: finalPrice,
            source: entry.source,
            date: entry.date,
          };
          if (target.targetTable === "shipping_company_financials") {
            shippingBulk.push(record);
            updatedShipping.push(record);
          } else if (target.targetTable === "mining_company_financials") {
            miningBulk.push(record);
            updatedMining.push(record);
          }
        }
      }
    }

    if (shippingBulk.length > 0) {
      await query(
        `UPDATE shipping_company_financials AS t
         SET share_price = v.price,
             price_updated_at = NOW()
         FROM (
           SELECT UNNEST($1::text[]) AS ticker,
                  UNNEST($2::numeric[]) AS price
         ) AS v
         WHERE UPPER(t.ticker) = v.ticker`,
        [
          shippingBulk.map((r) => r.ticker),
          shippingBulk.map((r) => r.price),
        ]
      );
    }

    if (miningBulk.length > 0) {
      await query(
        `UPDATE mining_company_financials AS t
         SET share_price = v.price
         FROM (
           SELECT UNNEST($1::text[]) AS ticker,
                  UNNEST($2::numeric[]) AS price
         ) AS v
         WHERE UPPER(t.ticker) = v.ticker`,
        [
          miningBulk.map((r) => r.ticker),
          miningBulk.map((r) => r.price),
        ]
      );
    }
    mark("db_updated");

    return NextResponse.json({
      ok: true,
      mode: "intraday_15min",
      durationMs: Date.now() - startedAt,
      timestamp: new Date().toISOString(),
      trace,
      fxUpdatedCount: fxUpdated.length,
      fxSkippedRecent,
      fxUpdated,
      shippingUpdatedCount: updatedShipping.length,
      updatedShipping,
      miningUpdatedCount: updatedMining.length,
      updatedMining,
      missingFromMarketstack,
      excludedManual: Array.from(EXCLUDED_FROM_MARKETSTACK),
      batchErrors: batchErrors.length > 0 ? batchErrors : undefined,
    });
  } catch (error) {
    console.error("Error crítico en GET /api/cron/update-prices:", error);
    return NextResponse.json(
      { error: "Error actualizando precios", details: error.message, trace },
      { status: 500 }
    );
  }
}