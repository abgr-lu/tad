// src/app/api/cron/update-prices/route.js
import { NextResponse } from "next/server";
import { query } from "@/lib/db";

export const dynamic = "force-dynamic";

// 1. Mapeo opcional entre el ticker guardado en PostgreSQL y el símbolo en Marketstack
const TICKER_TO_MARKETSTACK = {};

// 2. Tickers europeos sin cobertura en el plan actual de Marketstack:
//    Sus precios en moneda local (NOK, DKK, EUR) se actualizan desde /admin/shipping-models
//    y se convierten automáticamente a USD mediante la tabla fx_rates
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

// 3. Divisas soportadas para actualizar la tabla fx_rates (base USD)
const FX_CURRENCIES = ["EUR", "NOK", "DKK", "GBP", "CAD", "SEK", "AUD"];

// Utilidad para dividir la lista de símbolos en lotes de tamaño fijo
function chunkArray(arr, size) {
  const chunks = [];
  for (let i = 0; i < arr.length; i += size) {
    chunks.push(arr.slice(i, i + size));
  }
  return chunks;
}

// Extrae el precio más reciente de un registro intraday o eod de Marketstack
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

export async function GET(request) {
  const startedAt = Date.now();
  try {
    // Verificación de seguridad del Cron (Header Bearer o parámetro ?secret=)
    const authHeader = request.headers.get("authorization");
    const { searchParams } = new URL(request.url);
    const querySecret = searchParams.get("secret");
    const forceFx = searchParams.get("forceFx") === "1";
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

      if (shouldUpdateFx) {
        const fxRes = await fetch("https://open.er-api.com/v6/latest/USD", {
          cache: "no-store",
        });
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
        }
      } else {
        fxSkippedRecent = true;
      }
    } catch (fxErr) {
      console.warn("Aviso actualizando fx_rates:", fxErr.message);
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
    const batches = chunkArray(allSymbols, 25);

    const updatedShipping = [];
    const updatedMining = [];
    const missingFromMarketstack = [];
    const batchErrors = [];

    // Helper para guardar el precio actualizado en PostgreSQL
    const applyPriceUpdate = async (sym, rawPrice, itemDate, sourceLabel) => {
      const targets = symbolTargets.get(sym) || [];
      for (const target of targets) {
        let finalPrice = rawPrice;
        if (sym.endsWith(".L") && target.currency === "GBP" && rawPrice > 500) {
          finalPrice = Number((rawPrice / 100).toFixed(4));
        }
        if (target.targetTable === "shipping_company_financials") {
          await query(
            `UPDATE shipping_company_financials
             SET share_price = $1
             WHERE UPPER(ticker) = $2`,
            [finalPrice, target.dbTicker]
          );
          updatedShipping.push({
            ticker: target.dbTicker,
            marketstackSymbol: sym,
            currency: target.currency,
            price: finalPrice,
            source: sourceLabel,
            date: itemDate || null,
          });
        } else if (target.targetTable === "mining_company_financials") {
          await query(
            `UPDATE mining_company_financials
             SET share_price = $1
             WHERE UPPER(ticker) = $2`,
            [finalPrice, target.dbTicker]
          );
          updatedMining.push({
            ticker: target.dbTicker,
            marketstackSymbol: sym,
            currency: target.currency,
            price: finalPrice,
            source: sourceLabel,
            date: itemDate || null,
          });
        }
      }
    };

    // =========================================================================
    // BLOQUE C: CONSULTA POR LOTES A MARKETSTACK (INTRADAY LATEST + FALLBACK EOD)
    // =========================================================================
    for (const batch of batches) {
      const intradayUrl = `https://api.marketstack.com/v1/intraday/latest?access_key=${apiKey}&symbols=${encodeURIComponent(
        batch.join(",")
      )}&interval=15min&limit=1000`;

      const latestBySymbol = new Map();

      try {
        const msRes = await fetch(intradayUrl, { cache: "no-store" });
        if (msRes.ok) {
          const msJson = await msRes.json();
          const dataList = Array.isArray(msJson?.data) ? msJson.data : [];

          for (const item of dataList) {
            const sym = String(item?.symbol || "").trim().toUpperCase();
            const price = extractValidPrice(item);
            if (!sym || price === null) continue;

            const itemTime = item?.date ? new Date(item.date).getTime() : 0;
            const existing = latestBySymbol.get(sym);
            if (!existing || itemTime >= existing.time) {
              latestBySymbol.set(sym, {
                price,
                date: item?.date || null,
                time: itemTime,
                source: "intraday",
              });
            }
          }
        } else {
          const errBody = await msRes.text();
          batchErrors.push({
            endpoint: "intraday/latest",
            status: msRes.status,
            details: errBody.slice(0, 200),
          });
        }
      } catch (netErr) {
        batchErrors.push({ endpoint: "intraday/latest", batch, error: netErr.message });
      }

      // Si algún símbolo del lote no devolvió dato intradía, intenta respaldo con eod/latest
      const missingInBatch = batch.filter((sym) => !latestBySymbol.has(sym));
      if (missingInBatch.length > 0) {
        try {
          const eodUrl = `https://api.marketstack.com/v1/eod/latest?access_key=${apiKey}&symbols=${encodeURIComponent(
            missingInBatch.join(",")
          )}&limit=100`;
          const eodRes = await fetch(eodUrl, { cache: "no-store" });
          if (eodRes.ok) {
            const eodJson = await eodRes.json();
            const eodList = Array.isArray(eodJson?.data) ? eodJson.data : [];
            for (const item of eodList) {
              const sym = String(item?.symbol || "").trim().toUpperCase();
              const price = extractValidPrice(item);
              if (!sym || price === null || latestBySymbol.has(sym)) continue;
              latestBySymbol.set(sym, {
                price,
                date: item?.date || null,
                time: item?.date ? new Date(item.date).getTime() : 0,
                source: "eod_fallback",
              });
            }
          }
        } catch (eodErr) {
          batchErrors.push({ endpoint: "eod/latest", error: eodErr.message });
        }
      }

      for (const sym of batch) {
        const entry = latestBySymbol.get(sym);
        if (entry) {
          await applyPriceUpdate(sym, entry.price, entry.date, entry.source);
        } else {
          missingFromMarketstack.push(sym);
        }
      }
    }

    return NextResponse.json({
      ok: true,
      mode: "intraday_15min",
      durationMs: Date.now() - startedAt,
      timestamp: new Date().toISOString(),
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
      { error: "Error actualizando precios", details: error.message },
      { status: 500 }
    );
  }
}