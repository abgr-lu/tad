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

export async function GET(request) {
  const startedAt = Date.now();

  try {
    // Verificación de seguridad del Cron (Header Bearer o parámetro ?secret=)
    const authHeader = request.headers.get("authorization");
    const { searchParams } = new URL(request.url);
    const querySecret = searchParams.get("secret");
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
    // BLOQUE A: ACTUALIZACIÓN DE TIPOS DE CAMBIO (fx_rates)
    // =========================================================================
    const fxUpdated = [];
    try {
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

    // =========================================================================
    // BLOQUE C: CONSULTA POR LOTES A MARKETSTACK (EOD LATEST)
    // =========================================================================
    for (const batch of batches) {
      const url = `http://api.marketstack.com/v1/eod/latest?access_key=${apiKey}&symbols=${encodeURIComponent(
        batch.join(",")
      )}&limit=100`;

      let msRes;
      try {
        msRes = await fetch(url, { cache: "no-store" });
      } catch (netErr) {
        batchErrors.push({ batch, error: netErr.message });
        batch.forEach((s) => missingFromMarketstack.push(s));
        continue;
      }

      if (!msRes.ok) {
        const errBody = await msRes.text();
        batchErrors.push({ status: msRes.status, details: errBody.slice(0, 200) });
        batch.forEach((s) => missingFromMarketstack.push(s));
        continue;
      }

      const msJson = await msRes.json();
      const eodList = Array.isArray(msJson?.data) ? msJson.data : [];
      const foundSymbols = new Set();

      for (const item of eodList) {
        const sym = String(item?.symbol || "").trim().toUpperCase();
        const rawClose = Number(item?.close);

        if (!sym || isNaN(rawClose) || rawClose <= 0) continue;
        foundSymbols.add(sym);

        const targets = symbolTargets.get(sym) || [];
        for (const target of targets) {
          let finalPrice = rawClose;
          if (sym.endsWith(".L") && target.currency === "GBP" && rawClose > 500) {
            finalPrice = Number((rawClose / 100).toFixed(4));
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
              close: finalPrice,
              date: item?.date || null,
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
              close: finalPrice,
              date: item?.date || null,
            });
          }
        }
      }

      batch.forEach((sym) => {
        if (!foundSymbols.has(sym)) {
          missingFromMarketstack.push(sym);
        }
      });
    }

    return NextResponse.json({
      ok: true,
      durationMs: Date.now() - startedAt,
      timestamp: new Date().toISOString(),
      fxUpdatedCount: fxUpdated.length,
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