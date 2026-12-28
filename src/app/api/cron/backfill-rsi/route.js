// src/app/api/cron/backfill-rsi/route.js
import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { calculateWilderRSI } from "@/lib/rsi";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

const TICKER_TO_MARKETSTACK = {
  HLAG: "HLAG.DE",
  MAERSKB: "MAERSK-B.CO",
};

const EUROPEAN_EOD_V2_TICKERS = new Set([
  "DIS.MI",
  "DNORD.CO",
  "HAUTO.OL",
  "HLAG.DE",
  "MAERSK-B.CO",
  "MPCC.OL",
  "WAWI.OL",
]);

const EXCLUDED_FROM_MARKETSTACK = new Set(["CAPT.OL", "COSH.OL"]);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function formatDateYMD(dateObj) {
  return dateObj.toISOString().slice(0, 10);
}

export async function GET(request) {
  const startedAt = Date.now();
  try {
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
      return NextResponse.json({ error: "Falta MARKETSTACK_API_KEY" }, { status: 500 });
    }

    const market = (searchParams.get("market") || "us").trim().toLowerCase(); // "us" | "eu"
    const onlyTicker = searchParams.get("ticker")?.trim().toUpperCase() || null;
    const offset = Math.max(0, parseInt(searchParams.get("offset") || "0", 10) || 0);
    const limit = Math.min(25, Math.max(1, parseInt(searchParams.get("limit") || "15", 10) || 15));

    // Últimos ~120 días naturales (~80 sesiones bursátiles, suficiente para estabilizar Wilder RSI 14)
    const dateTo = new Date();
    const dateFrom = new Date();
    dateFrom.setDate(dateTo.getDate() - 120);
    const fromStr = formatDateYMD(dateFrom);
    const toStr = formatDateYMD(dateTo);

    const shippingRes = await query(
      `SELECT ticker FROM shipping_company_financials ORDER BY ticker ASC`
    );

    const targets = [];
    for (const r of shippingRes.rows || []) {
      const dbTicker = String(r.ticker || "").trim().toUpperCase();
      if (!dbTicker || EXCLUDED_FROM_MARKETSTACK.has(dbTicker)) continue;
      if (onlyTicker && dbTicker !== onlyTicker) continue;

      const msSymbol = (TICKER_TO_MARKETSTACK[dbTicker] || dbTicker).toUpperCase();
      const isEuV2 = EUROPEAN_EOD_V2_TICKERS.has(msSymbol);
      if (!isEuV2 && dbTicker.includes(".")) continue;

      if (!onlyTicker) {
        if (market === "eu" && !isEuV2) continue;
        if (market === "us" && isEuV2) continue;
      }

      targets.push({ dbTicker, msSymbol, isEuV2 });
    }

    const slice = onlyTicker ? targets : targets.slice(offset, offset + limit);
    const results = [];
    const errors = [];

    for (let i = 0; i < slice.length; i++) {
      const { dbTicker, msSymbol, isEuV2 } = slice[i];
      const base = isEuV2
        ? "https://api.marketstack.com/v2/eod"
        : "https://api.marketstack.com/v1/eod";
      const url = `${base}?access_key=${apiKey}&symbols=${encodeURIComponent(
        msSymbol
      )}&date_from=${fromStr}&date_to=${toStr}&sort=ASC&limit=200`;

      try {
        const res = await fetch(url, { cache: "no-store" });
        if (!res.ok) {
          const txt = await res.text().catch(() => "");
          errors.push({ ticker: dbTicker, status: res.status, details: txt.slice(0, 150) });
          continue;
        }

        const json = await res.json();
        const rows = Array.isArray(json?.data) ? json.data : [];

        const validCloses = [];
        const dates = [];
        const prices = [];

        for (const item of rows) {
          const close = Number(item?.close);
          const dateStr = item?.date ? String(item.date).slice(0, 10) : null;
          if (!dateStr || !Number.isFinite(close) || close <= 0) continue;
          dates.push(dateStr);
          prices.push(close);
          validCloses.push(close);
        }

        if (dates.length > 0) {
          await query(
            `INSERT INTO daily_prices (ticker, trade_date, close_price, source)
             SELECT $1, UNNEST($2::date[]), UNNEST($3::numeric[]), 'marketstack_eod_backfill'
             ON CONFLICT (ticker, trade_date) DO UPDATE SET
               close_price = EXCLUDED.close_price`,
            [dbTicker, dates, prices]
          );
        }

        const rsi14 = calculateWilderRSI(validCloses, 14);
        if (rsi14 !== null) {
          await query(
            `UPDATE shipping_company_financials
             SET rsi_14 = $1, rsi_updated_at = NOW()
             WHERE UPPER(ticker) = $2`,
            [rsi14, dbTicker]
          );
        }

        results.push({
          ticker: dbTicker,
          msSymbol,
          daysSaved: dates.length,
          lastDate: dates[dates.length - 1] || null,
          lastClose: prices[prices.length - 1] || null,
          rsi14,
        });
      } catch (err) {
        errors.push({ ticker: dbTicker, error: err.message });
      }

      // Pausa de cortesía para no disparar 429 en Marketstack Basic
      if (i < slice.length - 1) {
        await sleep(1100);
      }
    }

    return NextResponse.json({
      ok: true,
      market,
      range: { fromStr, toStr },
      totalEligible: targets.length,
      processedRange: onlyTicker
        ? onlyTicker
        : `${offset}..${offset + slice.length - 1}`,
      durationMs: Date.now() - startedAt,
      results,
      errors: errors.length > 0 ? errors : undefined,
    });
  } catch (error) {
    console.error("Error en GET /api/cron/backfill-rsi:", error);
    return NextResponse.json(
      { error: "Error en backfill RSI", details: error.message },
      { status: 500 }
    );
  }
}