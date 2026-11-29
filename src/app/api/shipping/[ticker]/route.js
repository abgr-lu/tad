// src/app/api/shipping/[ticker]/route.js
import { NextResponse } from "next/server";
import { query } from "@/lib/db";

export const dynamic = "force-dynamic";

const DEFAULT_FX_FALLBACK = {
  USD: 1,
  EUR: 0.925,
  EURO: 0.925,
  NOK: 10.95,
  GBP: 0.785,
  CAD: 1.39,
  SEK: 10.85,
  DKK: 6.9,
};

export async function GET(request, { params }) {
  try {
    const resolvedParams = await params;
    const rawTicker = resolvedParams?.ticker || "";
    const ticker = String(rawTicker).trim().toUpperCase();
    if (!ticker) {
      return NextResponse.json({ error: "Ticker requerido" }, { status: 400 });
    }

    const companyRes = await query(
      `SELECT * FROM shipping_company_financials WHERE UPPER(ticker) = $1 LIMIT 1`,
      [ticker]
    );
    if (!companyRes.rows || companyRes.rows.length === 0) {
      return NextResponse.json(
        { error: "Naviera no encontrada en base de datos", foundInDb: false },
        { status: 404 }
      );
    }

    const row = companyRes.rows[0];
    const normalizedCurrency = row.currency
      ? String(row.currency).trim().toUpperCase()
      : "USD";
    const lookupCurrency = normalizedCurrency === "EURO" ? "EUR" : normalizedCurrency;

    let fxRate = 1;
    let fxUpdatedAt = null;
    if (lookupCurrency !== "USD") {
      try {
        const fxRes = await query(
          `SELECT usd_to_currency, updated_at FROM fx_rates WHERE UPPER(currency_code) = $1 LIMIT 1`,
          [lookupCurrency]
        );
        if (fxRes.rows && fxRes.rows.length > 0 && Number(fxRes.rows[0].usd_to_currency) > 0) {
          fxRate = Number(fxRes.rows[0].usd_to_currency);
          fxUpdatedAt = fxRes.rows[0].updated_at;
        } else {
          fxRate = DEFAULT_FX_FALLBACK[lookupCurrency] || 1;
        }
      } catch (fxErr) {
        console.warn("No se pudo leer fx_rates, usando respaldo:", fxErr.message);
        fxRate = DEFAULT_FX_FALLBACK[lookupCurrency] || 1;
      }
    }

    const fleetRes = await query(
      `SELECT * FROM shipping_quarterly_fleet 
       WHERE UPPER(company_ticker) = $1 AND is_visible = true 
       ORDER BY quarter_order ASC, id ASC`,
      [ticker]
    );

    const fleetRows = fleetRes.rows || [];
    const quartersList = [];
    const seenQuarters = new Set();
    fleetRows.forEach((f) => {
      if (!seenQuarters.has(f.quarter)) {
        seenQuarters.add(f.quarter);
        quartersList.push(f.quarter);
      }
    });

    const activeQuarters =
      quartersList.length > 0
        ? quartersList.slice(0, 4)
        : ["Q4 2026", "Q1 2027", "Q2 2027", "Q3 2027"];

    const vesselMap = new Map();
    fleetRows.forEach((f) => {
      if (!activeQuarters.includes(f.quarter)) return;
      const vType = f.vessel_type;
      const rawUnit = String(f.pricing_unit || "day").trim().toLowerCase();
      const unit = ["teu", "ffe", "cbm", "cbt"].includes(rawUnit) ? rawUnit : "day";
      const isVolumeCbm = unit === "cbm" || unit === "cbt";
      const isContainer = unit === "teu" || unit === "ffe";

      if (!vesselMap.has(vType)) {
        vesselMap.set(vType, {
          type: vType,
          pricingUnit: unit,
          minTce: isVolumeCbm ? 10 : isContainer ? 200 : 5000,
          maxTce: isVolumeCbm ? 500 : isContainer ? 6000 : 200000,
          countByQuarter: {},
          daysByQuarter: {},
          defaultTceByQuarter: {},
        });
      }
      const vObj = vesselMap.get(vType);
      vObj.countByQuarter[f.quarter] = Number(f.vessel_count) || 0;
      vObj.daysByQuarter[f.quarter] = Number(f.operating_days) || 0;
      vObj.defaultTceByQuarter[f.quarter] = Number(f.default_tce) || 0;
    });

    const fixedDividendsByQuarter = {};
    const capexByQuarter = {};
    const debtRepaidByQuarter = {};
    const fleetValueByQuarter = {};

    const divCols = [
      Number(row.dividend_q1) || 0,
      Number(row.dividend_q2) || 0,
      Number(row.dividend_q3) || 0,
      Number(row.dividend_q4) || 0,
    ];
    const capexCols = [
      Number(row.capex_q1) || 0,
      Number(row.capex_q2) || 0,
      Number(row.capex_q3) || 0,
      Number(row.capex_q4) || 0,
    ];
    const debtCols = [
      Number(row.debt_repaid_q1) || 0,
      Number(row.debt_repaid_q2) || 0,
      Number(row.debt_repaid_q3) || 0,
      Number(row.debt_repaid_q4) || 0,
    ];

    const fallbackFleetValue = Number(row.fleet_value) || 0;
    const fleetValueCols = [
      row.fleet_value_q1 !== null && row.fleet_value_q1 !== undefined && Number(row.fleet_value_q1) > 0
        ? Number(row.fleet_value_q1)
        : fallbackFleetValue,
      row.fleet_value_q2 !== null && row.fleet_value_q2 !== undefined && Number(row.fleet_value_q2) > 0
        ? Number(row.fleet_value_q2)
        : fallbackFleetValue,
      row.fleet_value_q3 !== null && row.fleet_value_q3 !== undefined && Number(row.fleet_value_q3) > 0
        ? Number(row.fleet_value_q3)
        : fallbackFleetValue,
      row.fleet_value_q4 !== null && row.fleet_value_q4 !== undefined && Number(row.fleet_value_q4) > 0
        ? Number(row.fleet_value_q4)
        : fallbackFleetValue,
    ];

    activeQuarters.forEach((qName, idx) => {
      fixedDividendsByQuarter[qName] = divCols[idx] ?? 0;
      capexByQuarter[qName] = capexCols[idx] ?? 0;
      debtRepaidByQuarter[qName] = debtCols[idx] ?? 0;
      fleetValueByQuarter[qName] = fleetValueCols[idx] ?? fallbackFleetValue;
    });

    const payoutRatioRaw = row.dividend_payout_ratio;
    const finalPayoutRatio =
      payoutRatioRaw !== null && payoutRatioRaw !== undefined && !isNaN(Number(payoutRatioRaw))
        ? Number(payoutRatioRaw)
        : 0.5;

    const fleetAdjRaw = row.fleet_adj_coefficient;
    const finalFleetAdj =
      fleetAdjRaw !== null && fleetAdjRaw !== undefined && !isNaN(Number(fleetAdjRaw))
        ? Number(fleetAdjRaw)
        : 0.995;

    const showNavFlag =
      row.show_nav !== null && row.show_nav !== undefined && Number(row.show_nav) === 0
        ? 0
        : 1;

    const formattedCompany = {
      foundInDb: true,
      ticker: row.ticker,
      currency: lookupCurrency,
      fxRate,
      fxUpdatedAt,
      name: row.name,
      segment: row.segment || "Shipping",
      showNav: showNavFlag,
      show_nav: showNavFlag,
      sharePrice: Number(row.share_price) || 0,
      dilutedShares: Number(row.diluted_shares) || 0,
      otherRevenues: Number(row.other_revenues) || 0,
      generalExpensesQ: Number(row.general_expenses_q) || 0,
      daQ: Number(row.da_q) || 0,
      interestQ: Number(row.interest_q) || 0,
      taxesQ: Number(row.taxes_q) || 0,
      dividendQ0: Number(row.dividend_q0) || 0,
      dividendPolicy: row.dividend_policy || "fixed",
      dividendPayoutRatio: finalPayoutRatio,
      fixedDividendsByQuarter,
      capexByQuarter,
      debtRepaidByQuarter,
      fleetValue: fallbackFleetValue,
      fleetValueByQuarter,
      fleetAdjCoefficient: finalFleetAdj,
      totalDebt: Number(row.total_debt) || 0,
      cashAndEquivalents: Number(row.cash_and_equivalents) || 0,
      workingCapital: Number(row.working_capital) || 0,
      scrubbersValue: Number(row.scrubbers_value) || 0,
      quarters: activeQuarters,
      vesselTypes: Array.from(vesselMap.values()),
    };

    return NextResponse.json(formattedCompany);
  } catch (error) {
    console.error("Error en GET /api/shipping/[ticker]:", error);
    return NextResponse.json(
      { error: "Error leyendo datos de la naviera", details: error.message },
      { status: 500 }
    );
  }
}