// src/app/api/cron/update-prices/route.js
import { NextResponse } from "next/server";
import { query } from "@/lib/db";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const TICKER_TO_MARKETSTACK = {};

// Tickers europeos o sin cobertura en Marketstack (se actualizan manualmente en Admin)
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

function extractValidPrice(item) {
  const candidates = [item?.close, item?.last, item?.adj_close, item?.open];
  for (const val of candidates) {
    const num = Number(val);
    if (Number.isFinite(num) && num > 0) {
      return num;
    }
  }
  return null;
}

async function fetchWithTimeout(url, timeoutMs = 10000) {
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
    // BLOQUE A: ACTUALIZACIÓN DIARIA DE TIPOS DE CAMBIO (fx_rates)
    // =========================================================================
    const fxUpdated = [];
    if (!skipFx) {
      try {
        const fxRes = await fetchWithTimeout(
          "https://open.er-api.com/v6/latest/USD",
          5000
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
      } catch (fxErr) {
        mark(`fx_error:${fxErr.message}`);
        console.warn("Aviso actualizando fx_rates:", fxErr.message);
      }
    }

    // =========================================================================
    // BLOQUE B: CARGA DE TODOS LOS TICKERS ELEGIBLES
    // =========================================================================
    const shippingRes = await query(
      `SELECT ticker, currency
       FROM shipping_company_financials
       ORDER BY ticker ASC`
    );
    const shippingRows = shippingRes.rows || [];
    mark("tickers_loaded");

    const symbolTargets = new Map();
    for (const r of shippingRows) {
      const dbTicker = String(r.ticker || "").trim().toUpperCase();
      if (!dbTicker || dbTicker.includes(".") || EXCLUDED_FROM_MARKETSTACK.has(dbTicker)) {
        continue;
      }
      const msSymbol = (TICKER_TO_MARKETSTACK[dbTicker] || dbTicker).toUpperCase();
      const currency = String(r.currency || "USD").trim().toUpperCase();
      if (!symbolTargets.has(msSymbol)) {
        symbolTargets.set(msSymbol, []);
      }
      symbolTargets.get(msSymbol).push({
        dbTicker,
        currency,
      });
    }

    const allSymbols = Array.from(symbolTargets.keys());
    const latestBySymbol = new Map();
    const batchErrors = [];

    // =========================================================================
    // BLOQUE C: CONSULTA ÚNICA EOD/LATEST PARA TODOS LOS TICKERS (<1s)
    // =========================================================================
    if (allSymbols.length > 0) {
      const symbolsParam = encodeURIComponent(allSymbols.join(","));
      const eodUrl = `https://api.marketstack.com/v1/eod/latest?access_key=${apiKey}&symbols=${symbolsParam}&limit=100`;

      try {
        const eodRes = await fetchWithTimeout(eodUrl, 10000);
        mark("eod_fetched");
        if (eodRes.ok) {
          const eodJson = await eodRes.json();
          const eodList = Array.isArray(eodJson?.data) ? eodJson.data : [];
          for (const item of eodList) {
            const sym = String(item?.symbol || "").trim().toUpperCase();
            const price = extractValidPrice(item);
            if (!sym || price === null) continue;
            const itemTime = item?.date ? new Date(item.date).getTime() : 0;
            const prev = latestBySymbol.get(sym);
            if (!prev || itemTime >= prev.time) {
              latestBySymbol.set(sym, {
                price,
                date: item?.date || null,
                time: itemTime,
                source: "eod",
              });
            }
          }
        } else {
          const errTxt = await eodRes.text().catch(() => "");
          batchErrors.push({
            endpoint: "eod/latest",
            status: eodRes.status,
            details: errTxt.slice(0, 200),
          });
        }
      } catch (err) {
        batchErrors.push({
          endpoint: "eod/latest",
          error: err.message,
        });
      }
    }

    const updatedShipping = [];
    const missingFromMarketstack = [];
    const shippingBulk = [];

    for (const sym of allSymbols) {
      const entry = latestBySymbol.get(sym);
      if (!entry) {
        missingFromMarketstack.push(sym);
        continue;
      }
      const targets = symbolTargets.get(sym) || [];
      for (const target of targets) {
        const record = {
          ticker: target.dbTicker,
          marketstackSymbol: sym,
          currency: target.currency,
          price: entry.price,
          source: entry.source,
          date: entry.date,
        };
        shippingBulk.push(record);
        updatedShipping.push(record);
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
    mark("db_updated");

    return NextResponse.json({
      ok: true,
      mode: "eod_all_batch",
      durationMs: Date.now() - startedAt,
      timestamp: new Date().toISOString(),
      trace,
      fxUpdatedCount: fxUpdated.length,
      fxUpdated,
      shippingUpdatedCount: updatedShipping.length,
      updatedShipping,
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