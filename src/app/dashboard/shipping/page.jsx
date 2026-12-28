// src/app/dashboard/shipping/page.jsx
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { query } from "@/lib/db";
import { getUserPermissions } from "@/lib/permissions";
import ShippingClientDirectory from "./ShippingClientDirectory";

// Forzamos lectura fresca de la base de datos en cada visita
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

function parseDecimal(val, fallback = 0) {
  if (val === null || val === undefined) return fallback;
  const str = String(val).trim().replace(",", ".");
  if (str === "") return fallback;
  const num = Number(str);
  return Number.isFinite(num) ? num : fallback;
}

function computeDefaultEvEbitda(row, fleetRows, fxMap) {
  const rawCurrency = row.currency
    ? String(row.currency).trim().toUpperCase()
    : "USD";
  const lookupCurrency = rawCurrency === "EURO" ? "EUR" : rawCurrency;
  const fxRate =
    lookupCurrency === "USD"
      ? 1
      : fxMap[lookupCurrency] > 0
      ? fxMap[lookupCurrency]
      : DEFAULT_FX_FALLBACK[lookupCurrency] || 1;
  const sharePrice = parseDecimal(row.share_price, 0);
  const dilutedShares = parseDecimal(row.diluted_shares, 0);
  const sharePriceUsd = sharePrice / fxRate;
  const marketCapUsd = sharePriceUsd * dilutedShares;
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

  // Ingresos por trimestre usando los rates por defecto
  const quarterRevenueMap = {};
  activeQuarters.forEach((q) => {
    quarterRevenueMap[q] = 0;
  });
  fleetRows.forEach((f) => {
    if (quarterRevenueMap[f.quarter] !== undefined) {
      const units = parseDecimal(f.operating_days, 0);
      const defaultRate = parseDecimal(f.default_tce, 0);
      quarterRevenueMap[f.quarter] += units * defaultRate;
    }
  });

  const otherRevenuesQ = parseDecimal(row.other_revenues, 0);
  const generalExpensesQ = parseDecimal(row.general_expenses_q, 0);
  const quarterlyDa = parseDecimal(row.da_q, 0);
  const interestQ = parseDecimal(row.interest_q, 0);
  const taxesQ = parseDecimal(row.taxes_q, 0);
  const divCols = [
    parseDecimal(row.dividend_q1, 0),
    parseDecimal(row.dividend_q2, 0),
    parseDecimal(row.dividend_q3, 0),
    parseDecimal(row.dividend_q4, 0),
  ];
  const capexCols = [
    parseDecimal(row.capex_q1, 0),
    parseDecimal(row.capex_q2, 0),
    parseDecimal(row.capex_q3, 0),
    parseDecimal(row.capex_q4, 0),
  ];
  const debtCols = [
    parseDecimal(row.debt_repaid_q1, 0),
    parseDecimal(row.debt_repaid_q2, 0),
    parseDecimal(row.debt_repaid_q3, 0),
    parseDecimal(row.debt_repaid_q4, 0),
  ];
  const dbPolicy = String(row.dividend_policy || "fixed").toLowerCase();
  const dbRatio = parseDecimal(row.dividend_payout_ratio, 0.5);
  let rollingDebt = parseDecimal(row.total_debt, 0);
  let rollingCash = parseDecimal(row.cash_and_equivalents, 0);
  let prevQuarterDividendPerShareUsd = parseDecimal(row.dividend_q0, 0);
  let ntmEbitda = 0;

  activeQuarters.forEach((q, idx) => {
    const totalQuarterRevenue = (quarterRevenueMap[q] || 0) + otherRevenuesQ;
    const ebitda = totalQuarterRevenue - generalExpensesQ;
    const ebit = ebitda - quarterlyDa;
    const netIncome = ebit - interestQ - taxesQ;
    const epsUsd = dilutedShares > 0 ? netIncome / dilutedShares : 0;
    const ocf = netIncome + quarterlyDa;
    const ocfPerShareUsd = dilutedShares > 0 ? ocf / dilutedShares : 0;
    const qCapex = capexCols[idx] ?? 0;
    const qDebtRepaid = debtCols[idx] ?? 0;
    const fcf = ocf - qCapex;
    const fcfPerShareUsd = dilutedShares > 0 ? fcf / dilutedShares : 0;
    let declaredDividendPerShareUsd = 0;
    if (dbPolicy === "payout_eps") {
      declaredDividendPerShareUsd = Math.max(0, epsUsd * dbRatio);
    } else if (dbPolicy === "payout_ocf") {
      declaredDividendPerShareUsd = Math.max(0, ocfPerShareUsd * dbRatio);
    } else if (dbPolicy === "payout_fcf") {
      declaredDividendPerShareUsd = Math.max(0, fcfPerShareUsd * dbRatio);
    } else {
      declaredDividendPerShareUsd = divCols[idx] ?? 0;
    }
    const paidDividendTotalUsd = prevQuarterDividendPerShareUsd * dilutedShares;
    const endDebt = Math.max(0, rollingDebt - qDebtRepaid);
    rollingDebt = endDebt;
    rollingCash =
      rollingCash +
      netIncome +
      quarterlyDa -
      qCapex -
      qDebtRepaid -
      paidDividendTotalUsd;
    prevQuarterDividendPerShareUsd = declaredDividendPerShareUsd;
    ntmEbitda += ebitda;
  });

  const ntmEnterpriseValueUsd = marketCapUsd + rollingDebt - rollingCash;
  const ntmAdjEvEbitda =
    ntmEnterpriseValueUsd > 0 && ntmEbitda > 0
      ? ntmEnterpriseValueUsd / ntmEbitda
      : null;
  const ntmAdjEvEbitdaNeg = ntmEnterpriseValueUsd < 0 || ntmEbitda < 0;

  return {
    ev_ebitda: ntmAdjEvEbitda,
    ev_ebitda_neg: ntmAdjEvEbitdaNeg,
    ev_usd: ntmEnterpriseValueUsd,
    ebitda_usd: ntmEbitda,
  };
}

export default async function ShippingDirectoryPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get("session_token")?.value;
  if (!token) {
    redirect("/login");
  }

  // Verificar permisos reales en servidor antes de entregar los datos
  const userRes = await query(
    `SELECT u.*
     FROM users u
     JOIN sessions s ON u.id = s.user_id
     WHERE s.session_token = $1
     LIMIT 1`,
    [token]
  );
  const user = userRes.rows?.[0];
  const perms = getUserPermissions(user);
  if (!perms.canAccessShipping) {
    redirect("/dashboard");
  }

  let companies = [];
  let initialAlerts = {};

  try {
    const [compRes, fleetRes, fxRes, alertsRes] = await Promise.all([
      query(
        `SELECT *,
                COALESCE(NULLIF(TRIM(currency), ''), 'USD') AS currency,
                (
                  (sec_cik IS NOT NULL AND TRIM(sec_cik) <> '')
                  OR (newsweb_issuer_id IS NOT NULL AND TRIM(newsweb_issuer_id) <> '')
                  OR UPPER(TRIM(COALESCE(filing_source, ''))) IN ('NEWSWEB', 'BORSA_IT')
                  OR UPPER(TRIM(ticker)) = 'DIS.MI'
                ) AS has_sec_alerts
         FROM shipping_company_financials
         ORDER BY name ASC`
      ),
      query(
        `SELECT UPPER(TRIM(company_ticker)) AS company_ticker,
                quarter, quarter_order, id, operating_days, default_tce
         FROM shipping_quarterly_fleet
         WHERE is_visible = true
         ORDER BY company_ticker ASC, quarter_order ASC, id ASC`
      ),
      query(
        `SELECT UPPER(currency_code) AS currency_code, usd_to_currency FROM fx_rates`
      ),
      query(
        `SELECT UPPER(TRIM(ticker)) AS ticker, only_important
         FROM user_company_alerts
         WHERE user_id = $1`,
        [user.id]
      ),
    ]);

    const fxMap = {};
    for (const fxRow of fxRes.rows || []) {
      const rate = Number(fxRow.usd_to_currency);
      if (rate > 0) {
        fxMap[String(fxRow.currency_code).trim().toUpperCase()] = rate;
      }
    }

    const fleetByTicker = {};
    for (const fRow of fleetRes.rows || []) {
      const tk = fRow.company_ticker;
      if (!fleetByTicker[tk]) fleetByTicker[tk] = [];
      fleetByTicker[tk].push(fRow);
    }

    companies = (compRes.rows || []).map((row) => {
      const tk = String(row.ticker).trim().toUpperCase();
      const metrics = computeDefaultEvEbitda(row, fleetByTicker[tk] || [], fxMap);
      return {
        ticker: row.ticker,
        name: row.name,
        currency: row.currency,
        segment: row.segment,
        share_price: row.share_price,
        has_sec_alerts: row.has_sec_alerts,
        ...metrics,
      };
    });

    for (const row of alertsRes.rows || []) {
      initialAlerts[row.ticker] = {
        subscribed: true,
        onlyImportant: Boolean(row.only_important),
      };
    }
  } catch (error) {
    console.error("Error al leer shipping_company_financials en servidor:", error);
  }

  return (
    <ShippingClientDirectory
      initialCompanies={companies}
      initialAlerts={initialAlerts}
      initialRsiAlertsEnabled={Boolean(user?.rsi_alerts_enabled)}
    />
  );
}