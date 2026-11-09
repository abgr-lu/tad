// src/app/api/shipping/[ticker]/route.js
import { NextResponse } from "next/server";
import { query } from "@/lib/db";

export async function GET(request, { params }) {
  try {
    const resolvedParams = await Promise.resolve(params);
    const rawTicker = resolvedParams?.ticker || "";
    const ticker = String(rawTicker).trim().toUpperCase();

    if (!ticker) {
      return NextResponse.json({ error: "Ticker requerido" }, { status: 400 });
    }

    // 1. Leer datos financieros y balance de la naviera
    const companyRes = await query(
      `SELECT * FROM shipping_company_financials WHERE UPPER(ticker) = $1 LIMIT 1`,
      [ticker]
    );

    if (!companyRes.rows || companyRes.rows.length === 0) {
      return NextResponse.json(
        { error: "Naviera no encontrada en base de datos", found: false },
        { status: 404 }
      );
    }

    const row = companyRes.rows[0];

    // 2. Leer flota trimestral visible ordenada por quarter_order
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
      if (!vesselMap.has(vType)) {
        vesselMap.set(vType, {
          type: vType,
          minTce: 5000,
          maxTce: 200000,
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

    // 3. Mapear Dividendos por defecto, CapEx y Amortización de Deuda a los 4 trimestres activos
    const fixedDividendsByQuarter = {};
    const capexByQuarter = {};
    const debtRepaidByQuarter = {};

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

    activeQuarters.forEach((qName, idx) => {
      fixedDividendsByQuarter[qName] = divCols[idx] ?? 0;
      capexByQuarter[qName] = capexCols[idx] ?? 0;
      debtRepaidByQuarter[qName] = debtCols[idx] ?? 0;
    });

    const formattedCompany = {
      foundInDb: true,
      ticker: row.ticker,
      exchange: row.exchange || "NYSE",
      name: row.name,
      segment: row.segment || "Shipping",
      sharePrice: Number(row.share_price) || 0,
      dilutedShares: Number(row.diluted_shares) || 0,

      generalExpensesQ: Number(row.general_expenses_q) || 0,
      daQ: Number(row.da_q) || 0,
      interestQ: Number(row.interest_q) || 0,
      taxesQ: Number(row.taxes_q) || 0,

      dividendQ0: Number(row.dividend_q0) || 0,
      dividendPolicy: row.dividend_policy || "fixed", // 'fixed', 'payout_eps', 'payout_ocf', 'payout_fcf'
      dividendPayoutRatio: Number(row.dividend_payout_ratio) || 0.5,
      fixedDividendsByQuarter,

      capexByQuarter,
      debtRepaidByQuarter,

      fleetValue: Number(row.fleet_value) || 0,
      fleetAdjCoefficient: Number(row.fleet_adj_coefficient) || 0.995,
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