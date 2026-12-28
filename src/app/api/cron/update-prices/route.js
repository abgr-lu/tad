// src/app/api/cron/update-prices/route.js
import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { calculateWilderRSI } from "@/lib/rsi";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

// Mapeo de tickers de tu DB al símbolo exacto de Marketstack (v2 EOD para europeas)
const TICKER_TO_MARKETSTACK = {
  HLAG: "HLAG.DE",
  MAERSKB: "MAERSK-B.CO",
};

// Tickers europeos confirmados en Marketstack /v2/eod/latest
const EUROPEAN_EOD_V2_TICKERS = new Set([
  "DIS.MI",
  "DNORD.CO",
  "HAUTO.OL",
  "HLAG.DE",
  "MAERSK-B.CO",
  "MPCC.OL",
  "WAWI.OL",
]);

// Solo estas dos siguen sin cobertura en Marketstack (se actualizan manualmente en Admin)
const EXCLUDED_FROM_MARKETSTACK = new Set(["CAPT.OL", "COSH.OL"]);

const FX_CURRENCIES = ["EUR", "NOK", "DKK", "GBP", "CAD", "SEK", "AUD"];

function extractValidPrice(item) {
  const candidates = [item?.last, item?.close, item?.adj_close, item?.open];
  for (const val of candidates) {
    const num = Number(val);
    if (Number.isFinite(num) && num > 0) {
      return num;
    }
  }
  return null;
}

function extractTradeDate(dateStr) {
  if (dateStr && typeof dateStr === "string" && /^\d{4}-\d{2}-\d{2}/.test(dateStr)) {
    return dateStr.slice(0, 10);
  }
  return new Date().toISOString().slice(0, 10);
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
    const market = (searchParams.get("market") || "all").trim().toLowerCase(); // "us" | "eu" | "all"
    const skipFx = searchParams.get("skipFx") === "1";
    const cronSecret = process.env.CRON_SECRET;

    if (
      cronSecret &&
      authHeader !== `Bearer ${cronSecret}` &&
      querySecret !== cronSecret
    ) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    if (!["us", "eu", "all"].includes(market)) {
      return NextResponse.json(
        { error: "Parámetro 'market' inválido. Usa: us, eu o all." },
        { status: 400 }
      );
    }

    const runUs = market === "us" || market === "all";
    const runEu = market === "eu" || market === "all";

    const apiKey = process.env.MARKETSTACK_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "Falta configurar MARKETSTACK_API_KEY en variables de entorno" },
        { status: 500 }
      );
    }

    // =========================================================================
    // BLOQUE A: TIPOS DE CAMBIO (fx_rates) — se omite si skipFx=1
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
    // BLOQUE B: CARGA Y SEPARACIÓN DE TICKERS (US INTRADAY vs. EU EOD v2)
    // =========================================================================
    const shippingRes = await query(
      `SELECT ticker, currency
       FROM shipping_company_financials
       ORDER BY ticker ASC`
    );
    const shippingRows = shippingRes.rows || [];
    mark("tickers_loaded");

    const symbolTargets = new Map();
    const usSymbols = [];
    const euSymbols = [];

    for (const r of shippingRows) {
      const dbTicker = String(r.ticker || "").trim().toUpperCase();
      if (!dbTicker || EXCLUDED_FROM_MARKETSTACK.has(dbTicker)) {
        continue;
      }

      const msSymbol = (TICKER_TO_MARKETSTACK[dbTicker] || dbTicker).toUpperCase();
      const currency = String(r.currency || "USD").trim().toUpperCase();

      const isEuV2 = EUROPEAN_EOD_V2_TICKERS.has(msSymbol);
      if (!isEuV2 && dbTicker.includes(".")) {
        continue;
      }

      if (isEuV2 && !runEu) continue;
      if (!isEuV2 && !runUs) continue;

      if (!symbolTargets.has(msSymbol)) {
        symbolTargets.set(msSymbol, []);
        if (isEuV2) {
          euSymbols.push(msSymbol);
        } else {
          usSymbols.push(msSymbol);
        }
      }

      symbolTargets.get(msSymbol).push({
        dbTicker,
        currency,
      });
    }

    const latestBySymbol = new Map();
    const batchErrors = [];

    // =========================================================================
    // BLOQUE C1: US TICKERS -> /v1/intraday/latest (con fallback a /v1/eod/latest)
    // =========================================================================
    if (runUs && usSymbols.length > 0) {
      const usParam = encodeURIComponent(usSymbols.join(","));
      const intradayUrl = `https://api.marketstack.com/v1/intraday/latest?access_key=${apiKey}&symbols=${usParam}&limit=100`;
      try {
        const res = await fetchWithTimeout(intradayUrl, 12000);
        mark("us_intraday_fetched");
        if (res.ok) {
          const json = await res.json();
          const list = Array.isArray(json?.data) ? json.data : [];
          for (const item of list) {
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
                source: "intraday_v1",
              });
            }
          }
        } else {
          const errTxt = await res.text().catch(() => "");
          batchErrors.push({
            endpoint: "v1/intraday/latest",
            status: res.status,
            details: errTxt.slice(0, 200),
          });
        }
      } catch (err) {
        batchErrors.push({
          endpoint: "v1/intraday/latest",
          error: err.message,
        });
      }

      const missingUs = usSymbols.filter((s) => !latestBySymbol.has(s));
      if (missingUs.length > 0) {
        const missingParam = encodeURIComponent(missingUs.join(","));
        const eodUrl = `https://api.marketstack.com/v1/eod/latest?access_key=${apiKey}&symbols=${missingParam}&limit=100`;
        try {
          const eodRes = await fetchWithTimeout(eodUrl, 10000);
          mark("us_eod_fallback_fetched");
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
                  source: "eod_v1_fallback",
                });
              }
            }
          }
        } catch (err) {
          batchErrors.push({
            endpoint: "v1/eod/latest (fallback)",
            error: err.message,
          });
        }
      }
    }

    // =========================================================================
    // BLOQUE C2: EUROPEAS -> /v2/eod/latest
    // =========================================================================
    if (runEu && euSymbols.length > 0) {
      const euParam = encodeURIComponent(euSymbols.join(","));
      const euUrl = `https://api.marketstack.com/v2/eod/latest?access_key=${apiKey}&symbols=${euParam}`;
      try {
        const euRes = await fetchWithTimeout(euUrl, 12000);
        mark("eu_eod_v2_fetched");
        if (euRes.ok) {
          const euJson = await euRes.json();
          const euList = Array.isArray(euJson?.data) ? euJson.data : [];
          for (const item of euList) {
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
                source: "eod_v2_eu",
              });
            }
          }
        } else {
          const errTxt = await euRes.text().catch(() => "");
          batchErrors.push({
            endpoint: "v2/eod/latest",
            status: euRes.status,
            details: errTxt.slice(0, 200),
          });
        }
      } catch (err) {
        batchErrors.push({
          endpoint: "v2/eod/latest",
          error: err.message,
        });
      }
    }

    // =========================================================================
    // BLOQUE D: GUARDADO EN BATCH EN shipping_company_financials + daily_prices
    // =========================================================================
    const allSymbols = [...usSymbols, ...euSymbols];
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
          tradeDate: extractTradeDate(entry.date),
        };
        shippingBulk.push(record);
        updatedShipping.push(record);
      }
    }

    let rsiUpdatedCount = 0;

    if (shippingBulk.length > 0) {
      const tickersArr = shippingBulk.map((r) => r.ticker);
      const pricesArr = shippingBulk.map((r) => r.price);
      const tradeDatesArr = shippingBulk.map((r) => r.tradeDate);
      const sourcesArr = shippingBulk.map((r) => r.source);

      // 1. Actualizar precio actual en la tabla principal
      await query(
        `UPDATE shipping_company_financials AS t
         SET share_price = v.price,
             price_updated_at = NOW()
         FROM (
           SELECT UNNEST($1::text[]) AS ticker,
                  UNNEST($2::numeric[]) AS price
         ) AS v
         WHERE UPPER(t.ticker) = v.ticker`,
        [tickersArr, pricesArr]
      );
      mark("db_updated");

      // 2. Guardar / actualizar el cierre del día en daily_prices
      await query(
        `INSERT INTO daily_prices (ticker, trade_date, close_price, source)
         SELECT UNNEST($1::text[]), UNNEST($2::date[]), UNNEST($3::numeric[]), UNNEST($4::text[])
         ON CONFLICT (ticker, trade_date) DO UPDATE SET
           close_price = EXCLUDED.close_price,
           source = EXCLUDED.source`,
        [tickersArr, tradeDatesArr, pricesArr, sourcesArr]
      );
      mark("daily_prices_saved");

      // 3. Recalcular RSI-14 en batch usando los últimos ~120 registros de cada ticker
      try {
        const histRes = await query(
          `SELECT ticker, close_price
           FROM (
             SELECT
               ticker,
               trade_date,
               close_price,
               ROW_NUMBER() OVER (PARTITION BY UPPER(ticker) ORDER BY trade_date DESC) AS rn
             FROM daily_prices
             WHERE UPPER(ticker) = ANY($1::text[])
           ) sub
           WHERE rn <= 120
           ORDER BY UPPER(ticker) ASC, trade_date ASC`,
          [tickersArr]
        );

        const seriesByTicker = new Map();
        for (const row of histRes.rows || []) {
          const t = String(row.ticker).toUpperCase();
          if (!seriesByTicker.has(t)) seriesByTicker.set(t, []);
          seriesByTicker.get(t).push(Number(row.close_price));
        }

        const rsiTickers = [];
        const rsiValues = [];

        for (const [ticker, closes] of seriesByTicker.entries()) {
          const rsi = calculateWilderRSI(closes, 14);
          if (rsi !== null) {
            rsiTickers.push(ticker);
            rsiValues.push(rsi);
          }
        }

        if (rsiTickers.length > 0) {
          await query(
            `UPDATE shipping_company_financials AS t
             SET rsi_14 = v.rsi,
                 rsi_updated_at = NOW()
             FROM (
               SELECT UNNEST($1::text[]) AS ticker,
                      UNNEST($2::numeric[]) AS rsi
             ) AS v
             WHERE UPPER(t.ticker) = v.ticker`,
            [rsiTickers, rsiValues]
          );
          rsiUpdatedCount = rsiTickers.length;
        }
        mark("rsi_updated");
      } catch (rsiErr) {
        mark(`rsi_error:${rsiErr.message}`);
        console.warn("Aviso recalculando RSI-14:", rsiErr.message);
      }
    }

    return NextResponse.json({
      ok: true,
      market,
      skipFx,
      durationMs: Date.now() - startedAt,
      timestamp: new Date().toISOString(),
      trace,
      fxUpdatedCount: fxUpdated.length,
      fxUpdated,
      shippingUpdatedCount: updatedShipping.length,
      rsiUpdatedCount,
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