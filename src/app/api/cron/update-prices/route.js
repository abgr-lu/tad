// src/app/api/cron/update-prices/route.js
import { NextResponse } from "next/server";
import { query } from "@/lib/db";

export const dynamic = "force-dynamic";

// Tickers internacionales que gestionas manualmente y no deben pedirse a Marketstack EE. UU.
const EXCLUDED_TICKERS = new Set([
  "DIS",
  "DIS.MI",
  "CAPT",
  "CAPT:OL",
  "CAPT.OL",
]);

// Pares de divisas respecto al USD (1 USD = X Moneda)
const FX_PAIRS_MAP = {
  USDEUR: "EUR",
  USDNOK: "NOK",
  USDGBP: "GBP",
  USDCAD: "CAD",
  USDSEK: "SEK",
  USDDKK: "DKK",
};

/**
 * Comprueba si el mercado de EE. UU. (NYSE / NASDAQ) está abierto
 * en horario oficial de Nueva York (America/New_York):
 * Lunes a Viernes, de 09:30 a 16:15 ET.
 */
function getUsMarketStatus() {
  const now = new Date();
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    weekday: "short",
    hour: "numeric",
    minute: "numeric",
    hour12: false,
  });

  const parts = formatter.formatToParts(now);
  const weekday = parts.find((p) => p.type === "weekday")?.value || "";
  const hour = Number(parts.find((p) => p.type === "hour")?.value || 0);
  const minute = Number(parts.find((p) => p.type === "minute")?.value || 0);
  const nyTimeFormatted = `${weekday} ${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")} ET`;

  if (weekday === "Sat" || weekday === "Sun") {
    return { isOpen: false, nyTime: nyTimeFormatted, reason: "Fin de semana (mercado cerrado)" };
  }

  const totalMinutes = hour * 60 + minute;
  const openMinutes = 9 * 60 + 30;   // 09:30 ET
  const closeMinutes = 16 * 60 + 15; // 16:15 ET

  if (totalMinutes < openMinutes || totalMinutes > closeMinutes) {
    return {
      isOpen: false,
      nyTime: nyTimeFormatted,
      reason: "Fuera de horario bursátil (09:30 - 16:15 ET)",
    };
  }

  return { isOpen: true, nyTime: nyTimeFormatted, reason: "Mercado abierto" };
}

function chunkArray(array, size) {
  const chunks = [];
  for (let i = 0; i < array.length; i += size) {
    chunks.push(array.slice(i, i + size));
  }
  return chunks;
}

export async function GET(request) {
  try {
    // 1. Verificación de seguridad (CRON_SECRET)
    const { searchParams } = new URL(request.url);
    const querySecret = searchParams.get("secret");
    const forceRun = searchParams.get("force") === "true";
    const authHeader = request.headers.get("authorization");
    const expectedSecret = process.env.CRON_SECRET;

    if (
      expectedSecret &&
      querySecret !== expectedSecret &&
      authHeader !== `Bearer ${expectedSecret}`
    ) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // 2. Comprobación de horario de mercado americano
    const marketStatus = getUsMarketStatus();
    if (!marketStatus.isOpen && !forceRun) {
      return NextResponse.json({
        ok: true,
        skipped: true,
        creditsUsed: 0,
        nyTime: marketStatus.nyTime,
        reason: marketStatus.reason,
      });
    }

    const apiKey = process.env.MARKETSTACK_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "Falta configurar MARKETSTACK_API_KEY en el entorno" },
        { status: 500 }
      );
    }

    // 3. Leer tickers desde shipping_company_financials
    const dbRes = await query(`SELECT * FROM shipping_company_financials`);
    const rows = dbRes.rows || [];

    const symbolColumn =
      rows.length > 0 && Object.prototype.hasOwnProperty.call(rows[0], "ticker")
        ? "ticker"
        : "ticket";

    // Filtramos solo las acciones que cotizan en USD (excluyendo EUR, NOK, etc. y la lista manual)
    const usRows = rows.filter((row) => {
      const rawSymbol = String(row[symbolColumn] || "").trim().toUpperCase();
      const rawCurrency = String(row.currency || "USD").trim().toUpperCase();
      if (!rawSymbol) return false;
      if (EXCLUDED_TICKERS.has(rawSymbol)) return false;
      if (rawSymbol.includes(".") || rawSymbol.includes(":")) return false;
      if (rawCurrency !== "USD") return false;
      return true;
    });

    const uniqueStockSymbols = [
      ...new Set(usRows.map((r) => String(r[symbolColumn]).trim().toUpperCase())),
    ];
    const fxSymbols = Object.keys(FX_PAIRS_MAP);

    // Combinamos acciones USD + pares FX en el mismo lote (0 créditos extra hasta 100 símbolos)
    const allSymbolsToQuery = [...uniqueStockSymbols, ...fxSymbols];
    const symbolBatches = chunkArray(allSymbolsToQuery, 100);

    const priceMap = {};
    const fxRateMap = {};
    let creditsUsed = 0;

    // 4. Llamadas agrupadas a Marketstack
    for (const batch of symbolBatches) {
      const symbolsParam = encodeURIComponent(batch.join(","));
      const intradayUrl = `https://api.marketstack.com/v1/intraday/latest?access_key=${apiKey}&symbols=${symbolsParam}`;
      creditsUsed += 1;

      const msRes = await fetch(intradayUrl, { cache: "no-store" });
      const msJson = await msRes.json();

      if (!msRes.ok || msJson.error) {
        return NextResponse.json(
          {
            error: "Error en la respuesta de Marketstack",
            details: msJson.error || msRes.statusText,
            creditsUsed,
          },
          { status: 502 }
        );
      }

      for (const item of msJson.data || []) {
        const sym = String(item.symbol || "").toUpperCase();
        const latestPrice = item.last ?? item.close ?? item.open;
        if (!sym || typeof latestPrice !== "number" || latestPrice <= 0) continue;

        if (FX_PAIRS_MAP[sym]) {
          fxRateMap[FX_PAIRS_MAP[sym]] = latestPrice;
        } else {
          priceMap[sym] = latestPrice;
        }
      }
    }

    // 5. Respaldo automático a EOD Latest solo para acciones USD que faltaran en intradía
    const missingStockSymbols = uniqueStockSymbols.filter((sym) => !priceMap[sym]);
    if (missingStockSymbols.length > 0) {
      const missingBatches = chunkArray(missingStockSymbols, 100);
      for (const batch of missingBatches) {
        creditsUsed += 1;
        const eodUrl = `https://api.marketstack.com/v1/eod/latest?access_key=${apiKey}&symbols=${encodeURIComponent(
          batch.join(",")
        )}`;
        const eodRes = await fetch(eodUrl, { cache: "no-store" });
        if (eodRes.ok) {
          const eodJson = await eodRes.json();
          for (const item of eodJson.data || []) {
            const sym = String(item.symbol || "").toUpperCase();
            const closePrice = item.close ?? item.adj_close;
            if (sym && typeof closePrice === "number" && closePrice > 0) {
              priceMap[sym] = closePrice;
            }
          }
        }
      }
    }

    // 5B. Respaldo gratuito de tipos de cambio por si Marketstack no devolvió algún par FX
    const neededCurrencies = Object.values(FX_PAIRS_MAP);
    const missingCurrencies = neededCurrencies.filter((c) => !fxRateMap[c]);
    if (missingCurrencies.length > 0) {
      try {
        const fallbackFxRes = await fetch("https://open.er-api.com/v6/latest/USD", {
          cache: "no-store",
        });
        if (fallbackFxRes.ok) {
          const fallbackFxJson = await fallbackFxRes.json();
          const rates = fallbackFxJson?.rates || {};
          for (const curr of missingCurrencies) {
            if (typeof rates[curr] === "number" && rates[curr] > 0) {
              fxRateMap[curr] = rates[curr];
            }
          }
        }
      } catch (fxErr) {
        console.warn("Aviso en respaldo FX:", fxErr.message);
      }
    }

    // 6. Actualizar share_price en PostgreSQL para acciones USD
    const updatedList = [];
    for (const sym of Object.keys(priceMap)) {
      const newPrice = Number(priceMap[sym].toFixed(4));
      await query(
        `UPDATE shipping_company_financials
         SET share_price = $1
         WHERE UPPER(${symbolColumn}) = $2`,
        [newPrice, sym]
      );
      updatedList.push({ symbol: sym, share_price: newPrice });
    }

    // 7. Guardar/actualizar tipos de cambio en tabla fx_rates
    const updatedFx = [];
    for (const [currCode, rateVal] of Object.entries(fxRateMap)) {
      const cleanRate = Number(rateVal.toFixed(6));
      await query(
        `INSERT INTO fx_rates (currency_code, usd_to_currency, updated_at)
         VALUES ($1, $2, NOW())
         ON CONFLICT (currency_code)
         DO UPDATE SET usd_to_currency = EXCLUDED.usd_to_currency, updated_at = NOW()`,
        [currCode, cleanRate]
      );
      updatedFx.push({ currency: currCode, usd_to_currency: cleanRate });
    }

    return NextResponse.json({
      ok: true,
      nyTime: marketStatus.nyTime,
      forced: forceRun,
      creditsUsed,
      requestedSymbols: uniqueStockSymbols,
      updatedCount: updatedList.length,
      updated: updatedList,
      updatedFx,
      skippedManual: ["DIS", "CAPT"],
    });
  } catch (error) {
    console.error("Error en GET /api/cron/update-prices:", error);
    return NextResponse.json(
      { error: "Error interno actualizando precios", details: error.message },
      { status: 500 }
    );
  }
}