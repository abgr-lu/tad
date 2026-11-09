"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";

// DATOS DE PRUEBA (Se reemplazan automáticamente al cargar la naviera desde PostgreSQL)
const FALLBACK_SHIPPING_COMPANY = {
  foundInDb: false,
  ticker: "INSW",
  exchange: "NYSE",
  name: "INTERNATIONAL SEAWAYS, INC. (DEMO DATA)",
  segment: "Tankers",
  sharePrice: 46.50,
  dilutedShares: 49200000,

  generalExpensesQ: 78000000,
  daQ: 34000000,
  interestQ: 11500000,
  taxesQ: 0,

  // Configuración interna de dividendos (viene de tu CSV / Base de Datos, invisible para el usuario)
  dividendQ0: 1.25,            // Dividendo declarado en el trimestre anterior (se descuenta de caja en el primer trimestre)
  dividendPolicy: "payout_ocf",// 'fixed', 'payout_eps', 'payout_ocf', 'payout_fcf'
  dividendPayoutRatio: 0.50,   // Ej: 0.50 (50% sobre la métrica elegida en dividendPolicy)
  fixedDividendsByQuarter: {
    "Q4 2026": 1.25,
    "Q1 2027": 1.10,
    "Q2 2027": 1.20,
    "Q3 2027": 1.25,
  },

  capexByQuarter: {
    "Q4 2026": 15000000,
    "Q1 2027": 12000000,
    "Q2 2027": 18000000,
    "Q3 2027": 14000000,
  },

  debtRepaidByQuarter: {
    "Q4 2026": 20000000,
    "Q1 2027": 20000000,
    "Q2 2027": 20000000,
    "Q3 2027": 20000000,
  },

  fleetValue: 3150000000,
  fleetAdjCoefficient: 0.995,
  totalDebt: 645000000,
  cashAndEquivalents: 185000000,
  workingCapital: 42000000,
  scrubbersValue: 65000000,

  quarters: ["Q4 2026", "Q1 2027", "Q2 2027", "Q3 2027"],
  vesselTypes: [
    {
      type: "VLCC",
      minTce: 5000,
      maxTce: 200000,
      countByQuarter: { "Q4 2026": 11, "Q1 2027": 11, "Q2 2027": 11, "Q3 2027": 11 },
      daysByQuarter: { "Q4 2026": 990, "Q1 2027": 980, "Q2 2027": 990, "Q3 2027": 1000 },
      defaultTceByQuarter: { "Q4 2026": 48000, "Q1 2027": 48000, "Q2 2027": 48000, "Q3 2027": 48000 },
    },
    {
      type: "Suezmax",
      minTce: 5000,
      maxTce: 200000,
      countByQuarter: { "Q4 2026": 13, "Q1 2027": 13, "Q2 2027": 13, "Q3 2027": 13 },
      daysByQuarter: { "Q4 2026": 1170, "Q1 2027": 1150, "Q2 2027": 1170, "Q3 2027": 1180 },
      defaultTceByQuarter: { "Q4 2026": 42000, "Q1 2027": 42000, "Q2 2027": 42000, "Q3 2027": 42000 },
    },
    {
      type: "Aframax / LR2",
      minTce: 5000,
      maxTce: 200000,
      countByQuarter: { "Q4 2026": 10, "Q1 2027": 10, "Q2 2027": 10, "Q3 2027": 10 },
      daysByQuarter: { "Q4 2026": 900, "Q1 2027": 890, "Q2 2027": 900, "Q3 2027": 910 },
      defaultTceByQuarter: { "Q4 2026": 38000, "Q1 2027": 38000, "Q2 2027": 38000, "Q3 2027": 38000 },
    },
    {
      type: "MR Product",
      minTce: 5000,
      maxTce: 200000,
      countByQuarter: { "Q4 2026": 38, "Q1 2027": 38, "Q2 2027": 38, "Q3 2027": 38 },
      daysByQuarter: { "Q4 2026": 3420, "Q1 2027": 3380, "Q2 2027": 3420, "Q3 2027": 3450 },
      defaultTceByQuarter: { "Q4 2026": 26500, "Q1 2027": 26500, "Q2 2027": 26500, "Q3 2027": 26500 },
    },
  ],
};

function buildInitialTceMap(comp) {
  const initial = {};
  (comp.quarters || []).forEach((q) => {
    initial[q] = {};
    (comp.vesselTypes || []).forEach((v) => {
      initial[q][v.type] = v.defaultTceByQuarter?.[q] ?? 0;
    });
  });
  return initial;
}

// Convierte "Q4 2026" en "Q4/26" para las etiquetas de las tarjetas superiores
function formatShortQuarter(qStr) {
  if (!qStr) return "Q1";
  const parts = String(qStr).trim().split(/\s+/);
  if (parts.length === 2 && parts[1].length === 4) {
    return `${parts[0]}/${parts[1].slice(2)}`;
  }
  return qStr;
}

export default function ShippingCompanyDetailPage() {
  const params = useParams();
  const tickerParam = params?.ticker ? String(params.ticker).toUpperCase() : "INSW";

  const [company, setCompany] = useState(FALLBACK_SHIPPING_COMPANY);
  const [loadingDb, setLoadingDb] = useState(true);
  const [tceByQuarter, setTceByQuarter] = useState(() =>
    buildInitialTceMap(FALLBACK_SHIPPING_COMPANY)
  );
  const [activeSimulatorQuarter, setActiveSimulatorQuarter] = useState(
    FALLBACK_SHIPPING_COMPANY.quarters[0]
  );

  // Cargar datos de la naviera desde PostgreSQL
  useEffect(() => {
    let isMounted = true;
    async function fetchShippingCompany() {
      setLoadingDb(true);
      try {
        const res = await fetch(`/api/shipping/${tickerParam}`);
        if (res.ok) {
          const dbData = await res.json();
          if (isMounted && dbData && dbData.foundInDb) {
            setCompany(dbData);
            setTceByQuarter(buildInitialTceMap(dbData));
            if (dbData.quarters?.length > 0) {
              setActiveSimulatorQuarter(dbData.quarters[0]);
            }
          }
        }
      } catch (err) {
        console.error("Usando datos de respaldo para", tickerParam, err);
      } finally {
        if (isMounted) setLoadingDb(false);
      }
    }
    fetchShippingCompany();
    return () => {
      isMounted = false;
    };
  }, [tickerParam]);

  const quarters = company.quarters || ["Q4 2026", "Q1 2027", "Q2 2027", "Q3 2027"];
  const firstQuarterShort = formatShortQuarter(quarters[0]);

  const handleTceChange = (quarter, vesselType, newRate) => {
    setTceByQuarter((prev) => ({
      ...prev,
      [quarter]: {
        ...(prev[quarter] || {}),
        [vesselType]: Number(newRate),
      },
    }));
  };

  const handleResetRates = () => {
    setTceByQuarter(buildInitialTceMap(company));
  };

  const marketCap = company.sharePrice * company.dilutedShares;
  const enterpriseValue = marketCap + company.totalDebt - company.cashAndEquivalents;

  // MOTOR FINANCIERO TRIMESTRE A TRIMESTRE
  const modelResults = useMemo(() => {
    const byQuarter = {};
    let ntmRevenues = 0;
    let ntmGeneralExpenses = 0;
    let ntmEbitda = 0;
    let ntmDa = 0;
    let ntmEbit = 0;
    let ntmInterest = 0;
    let ntmTaxes = 0;
    let ntmNetIncome = 0;
    let ntmOcf = 0;
    let ntmCapex = 0;
    let ntmDebtRepaid = 0;
    let ntmFcf = 0;
    let ntmDividendsDeclaredPerShare = 0;
    let ntmDividendsPaidTotal = 0;

    // Saldos iniciales encadenados (Rolling Balance)
    let rollingDebt = company.totalDebt;
    let rollingCash = company.cashAndEquivalents;
    let prevQuarterDividendPerShare = company.dividendQ0 || 0;

    // Regla de dividendo configurada internamente en la base de datos
    const dbPolicy = (company.dividendPolicy || "fixed").toLowerCase();
    const dbRatio = Number(company.dividendPayoutRatio) || 0;

    quarters.forEach((q, idx) => {
      // 1. Ingresos por flete del trimestre según el TCE elegido por el usuario
      let quarterRevenue = 0;
      company.vesselTypes.forEach((v) => {
        const days = v.daysByQuarter?.[q] || 0;
        const defaultRate = v.defaultTceByQuarter?.[q] || 0;
        const userRate = tceByQuarter[q]?.[v.type] ?? defaultRate;
        quarterRevenue += days * userRate;
      });

      // 2. Cuenta de Resultados Ajustada
      const ebitda = quarterRevenue - company.generalExpensesQ;
      const ebit = ebitda - company.daQ;
      const netIncome = ebit - company.interestQ - company.taxesQ;
      const eps = company.dilutedShares > 0 ? netIncome / company.dilutedShares : 0;

      // Cash Flow Operativo (Net Income + D&A)
      const ocf = netIncome + company.daQ;
      const ocfPerShare = company.dilutedShares > 0 ? ocf / company.dilutedShares : 0;

      // CapEx y Amortización de Deuda del trimestre
      const qCapex = company.capexByQuarter?.[q] || 0;
      const qDebtRepaid = company.debtRepaidByQuarter?.[q] || 0;

      // Free Cash Flow (Net Income + D&A - CapEx)
      const fcf = ocf - qCapex;
      const fcfPerShare = company.dilutedShares > 0 ? fcf / company.dilutedShares : 0;

      // 3. Cálculo interno del Dividendo Declarado según la base de datos
      let declaredDividendPerShare = 0;
      if (dbPolicy === "payout_eps") {
        declaredDividendPerShare = Math.max(0, eps * dbRatio);
      } else if (dbPolicy === "payout_ocf") {
        declaredDividendPerShare = Math.max(0, ocfPerShare * dbRatio);
      } else if (dbPolicy === "payout_fcf") {
        declaredDividendPerShare = Math.max(0, fcfPerShare * dbRatio);
      } else {
        declaredDividendPerShare = company.fixedDividendsByQuarter?.[q] || 0;
      }

      // 4. Pago en caja del dividendo declarado en el trimestre ANTERIOR (en el primer trimestre paga dividend_q0)
      const paidDividendPerShare = prevQuarterDividendPerShare;
      const paidDividendTotal = paidDividendPerShare * company.dilutedShares;

      // 5. Evolución acumulada de Deuda y Caja
      const endDebt = Math.max(0, rollingDebt - qDebtRepaid);
      rollingDebt = endDebt;

      // Cash = Cash anterior + Net Income + D&A - CapEx trimestral - Deuda pagada trimestral - Dividendo trimestre anterior
      const endCash =
        rollingCash + netIncome + company.daQ - qCapex - qDebtRepaid - paidDividendTotal;
      rollingCash = endCash;

      // El dividendo declarado en este trimestre se pagará en el siguiente
      prevQuarterDividendPerShare = declaredDividendPerShare;

      // 6. Valor de Flota Ajustado y NAV dinámico
      const quarterNumber = idx + 1;
      const adjustedFleetValue =
        company.fleetValue * Math.pow(company.fleetAdjCoefficient, quarterNumber);

      const netAssets =
        adjustedFleetValue -
        endDebt +
        endCash +
        company.workingCapital +
        company.scrubbersValue;

      const navPerShare = company.dilutedShares > 0 ? netAssets / company.dilutedShares : 0;
      const priceToNav = navPerShare > 0 ? company.sharePrice / navPerShare : null;

      byQuarter[q] = {
        quarterRevenue,
        ebitda,
        ebit,
        netIncome,
        eps,
        ocf,
        ocfPerShare,
        qCapex,
        qDebtRepaid,
        fcf,
        fcfPerShare,
        declaredDividendPerShare,
        paidDividendPerShare,
        paidDividendTotal,
        endDebt,
        endCash,
        adjustedFleetValue,
        netAssets,
        navPerShare,
        priceToNav,
      };

      ntmRevenues += quarterRevenue;
      ntmGeneralExpenses += company.generalExpensesQ;
      ntmEbitda += ebitda;
      ntmDa += company.daQ;
      ntmEbit += ebit;
      ntmInterest += company.interestQ;
      ntmTaxes += company.taxesQ;
      ntmNetIncome += netIncome;
      ntmOcf += ocf;
      ntmCapex += qCapex;
      ntmDebtRepaid += qDebtRepaid;
      ntmFcf += fcf;
      ntmDividendsDeclaredPerShare += declaredDividendPerShare;
      ntmDividendsPaidTotal += paidDividendTotal;
    });

    const ntmEps = company.dilutedShares > 0 ? ntmNetIncome / company.dilutedShares : 0;
    const ntmOcfPerShare = company.dilutedShares > 0 ? ntmOcf / company.dilutedShares : 0;
    const ntmFcfPerShare = company.dilutedShares > 0 ? ntmFcf / company.dilutedShares : 0;

    const ntmAdjPer = ntmNetIncome > 0 ? marketCap / ntmNetIncome : null;
    const ntmAdjEvEbitda = ntmEbitda > 0 ? enterpriseValue / ntmEbitda : null;
    const ntmAdjPFcf = ntmFcf > 0 ? marketCap / ntmFcf : null;
    const ntmDividendYieldPct =
      company.sharePrice > 0 ? (ntmDividendsDeclaredPerShare / company.sharePrice) * 100 : 0;

    const lastQ = byQuarter[quarters[quarters.length - 1]] || {};

    return {
      byQuarter,
      ntm: {
        ntmRevenues,
        ntmGeneralExpenses,
        ntmEbitda,
        ntmDa,
        ntmEbit,
        ntmInterest,
        ntmTaxes,
        ntmNetIncome,
        ntmEps,
        ntmOcf,
        ntmOcfPerShare,
        ntmCapex,
        ntmDebtRepaid,
        ntmFcf,
        ntmFcfPerShare,
        ntmDividendsDeclaredPerShare,
        ntmDividendsPaidTotal,
        ntmDividendYieldPct,
        ntmAdjPer,
        ntmAdjEvEbitda,
        ntmAdjPFcf,
        endFleetValue: lastQ.adjustedFleetValue || 0,
        endNetAssets: lastQ.netAssets || 0,
        endNavPerShare: lastQ.navPerShare || 0,
        endPriceToNav: lastQ.priceToNav ?? null,
        endDebt: rollingDebt,
        endCash: rollingCash,
      },
    };
  }, [company, quarters, tceByQuarter, marketCap, enterpriseValue]);

  const formatMillions = (val) => {
    const millions = (val || 0) / 1e6;
    return `${millions < 0 ? "-" : ""}$${Math.abs(millions).toFixed(2)}M`;
  };
  const formatCurrency = (val) => `$${Math.round(val || 0).toLocaleString("en-US")}`;
  const formatPerShare = (val) => `${(val || 0) < 0 ? "-" : ""}$${Math.abs(val || 0).toFixed(2)}`;

  const currentQMetrics = modelResults.byQuarter[quarters[0]] || {
    navPerShare: 0,
    priceToNav: null,
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto animate-fade-in pb-10">
      
      {!loadingDb && !company.foundInDb && (
        <div className="bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-300 px-4 py-2.5 rounded-xl text-xs flex items-center justify-between">
          <span>
            <strong>Modo Demostración:</strong> El ticker <strong>{tickerParam}</strong> aún no tiene registros en PostgreSQL. Mostrando datos de ejemplo.
          </span>
          <Link href="/admin/shipping-models" className="underline font-bold ml-4 shrink-0">
            Ir a Subir CSV en Admin →
          </Link>
        </div>
      )}

      {/* HEADER */}
      <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-blue-600 dark:text-blue-400 block mb-1">
            Interactive Shipping Valuation Model — {company.segment}
          </span>
          <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 dark:text-white uppercase italic">
            {company.name} ({company.exchange}: {company.ticker})
          </h1>
        </div>
        <Link
          href="/dashboard"
          className="text-xs font-bold text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-white uppercase tracking-wider transition-colors"
        >
          ← Back to Dashboard
        </Link>
      </div>

      {/* 6 TOP KPI CARDS SOLICITADAS */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <KpiCard
          label="Share Price:"
          value={`$${company.sharePrice.toFixed(2)}`}
        />
        <KpiCard
          label={`${firstQuarterShort} P/NAV:`}
          value={
            currentQMetrics.priceToNav !== null
              ? `${currentQMetrics.priceToNav.toFixed(2)}x`
              : "N/A"
          }
          highlight
        />
        <KpiCard
          label={`${firstQuarterShort} NAV/Share:`}
          value={`$${currentQMetrics.navPerShare.toFixed(2)}`}
        />
        <KpiCard
          label="NTM Adj. PER:"
          value={
            modelResults.ntm.ntmAdjPer !== null
              ? `${modelResults.ntm.ntmAdjPer.toFixed(1)}x`
              : "N/A"
          }
          highlight
        />
        <KpiCard
          label="NTM Adj. EV/EBITDA:"
          value={
            modelResults.ntm.ntmAdjEvEbitda !== null
              ? `${modelResults.ntm.ntmAdjEvEbitda.toFixed(1)}x`
              : "N/A"
          }
          highlight
        />
        <KpiCard
          label="NTM Dividend Yield:"
          value={`${modelResults.ntm.ntmDividendYieldPct.toFixed(1)}%`}
          highlight
        />
      </div>

      {/* SIMULADOR HASTA $200K POR TRIMESTRE */}
      <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800/80 pb-3">
          <div>
            <span className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-200">
              DYNAMIC QUARTERLY TCE RATE SIMULATOR (UP TO $200K/DAY)
            </span>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Select a quarter below and adjust daily TCE rates for each vessel segment.
            </p>
          </div>
          <button
            type="button"
            onClick={handleResetRates}
            className="text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
          >
            Reset All Default Rates
          </button>
        </div>

        {/* SELECTOR DE TRIMESTRE */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <span className="text-xs font-bold text-slate-500 mr-2">Target Quarter:</span>
          {quarters.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => setActiveSimulatorQuarter(q)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold font-mono transition-all cursor-pointer shrink-0 ${
                activeSimulatorQuarter === q
                  ? "bg-blue-600 text-white shadow-sm"
                  : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
              }`}
            >
              {q}
            </button>
          ))}
        </div>

        {/* TARJETAS DE SLIDERS POR TIPO DE BARCO */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 pt-1">
          {company.vesselTypes.map((vessel) => {
            const defaultRateForQ = vessel.defaultTceByQuarter?.[activeSimulatorQuarter] ?? 0;
            const currentRate =
              tceByQuarter[activeSimulatorQuarter]?.[vessel.type] ?? defaultRateForQ;
            const countInQ = vessel.countByQuarter?.[activeSimulatorQuarter] ?? 0;
            const daysInQ = vessel.daysByQuarter?.[activeSimulatorQuarter] ?? 0;

            return (
              <div
                key={vessel.type}
                className="bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 rounded-xl p-3.5 flex flex-col justify-between gap-2.5"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-xs font-black text-slate-900 dark:text-white uppercase">
                      {vessel.type}
                    </span>
                    <span className="block text-[10px] text-slate-500 dark:text-slate-400 font-semibold">
                      {activeSimulatorQuarter}: {countInQ} vessels ({daysInQ} d)
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="text-xs font-mono font-bold text-slate-400">$</span>
                    <input
                      type="number"
                      step={500}
                      min={0}
                      value={currentRate}
                      onChange={(e) =>
                        handleTceChange(activeSimulatorQuarter, vessel.type, e.target.value)
                      }
                      className="w-24 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-2 py-1 text-xs font-mono font-bold text-blue-600 dark:text-blue-400 text-right tabular-nums focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </div>

                <input
                  type="range"
                  min={vessel.minTce || 5000}
                  max={200000}
                  step={500}
                  value={Math.min(currentRate, 200000)}
                  onChange={(e) =>
                    handleTceChange(activeSimulatorQuarter, vessel.type, e.target.value)
                  }
                  className="w-full accent-blue-600 cursor-pointer"
                />

                <div className="flex justify-between text-[10px] font-mono text-slate-400">
                  <span>$5k</span>
                  <span className="text-blue-500 font-bold">
                    Base: {formatCurrency(defaultRateForQ)}
                  </span>
                  <span>$200k+</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* MAIN TABLE */}
      <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-sm">
        <div className="w-full">
          <table className="w-full table-fixed text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 font-black uppercase text-[10px] sm:text-[11px]">
                <th className="w-[35%] py-3.5 px-3 sm:px-4">OPERATING & VALUATION BREAKDOWN</th>
                {quarters.map((q) => (
                  <th key={q} className="w-[13%] py-3.5 px-2 text-right font-mono tabular-nums">
                    {q}
                  </th>
                ))}
                <th className="w-[13%] py-3.5 px-3 text-right font-mono tabular-nums bg-blue-50/70 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300">
                  NTM (12M)
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/60 font-mono tabular-nums text-[11px] sm:text-xs">
              <tr className="bg-slate-100/80 dark:bg-slate-900/80">
                <td
                  colSpan={2 + quarters.length}
                  className="py-2 px-3 sm:px-4 font-sans font-black text-[10px] uppercase tracking-wider text-slate-700 dark:text-slate-300"
                >
                  FLEET OPERATING DAYS & TCE REVENUES
                </td>
              </tr>

              {company.vesselTypes.map((vessel) => {
                const totalNtmDays = quarters.reduce(
                  (acc, q) => acc + (vessel.daysByQuarter?.[q] || 0),
                  0
                );
                return (
                  <tr
                    key={`days-${vessel.type}`}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-2.5 px-3 sm:px-4 font-sans text-slate-700 dark:text-slate-300">
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {vessel.type}
                      </span>{" "}
                      — Days & TCE
                    </td>
                    {quarters.map((q) => {
                      const qRate =
                        tceByQuarter[q]?.[vessel.type] ??
                        vessel.defaultTceByQuarter?.[q] ??
                        0;
                      const qDays = vessel.daysByQuarter?.[q] || 0;
                      const qCount = vessel.countByQuarter?.[q] || 0;
                      return (
                        <td
                          key={q}
                          className="py-2.5 px-2 text-right text-slate-600 dark:text-slate-400"
                        >
                          <span className="block text-[10px] text-blue-500 font-mono">
                            ${(qRate / 1000).toFixed(1)}k/d ({qCount}v)
                          </span>
                          {qDays.toLocaleString("en-US")} d
                        </td>
                      );
                    })}
                    <td className="py-2.5 px-3 text-right font-semibold bg-blue-50/30 dark:bg-blue-950/15 text-slate-700 dark:text-slate-300">
                      {totalNtmDays.toLocaleString("en-US")} d
                    </td>
                  </tr>
                );
              })}

              <tr className="bg-slate-50 dark:bg-slate-900/60 font-bold text-slate-900 dark:text-white border-t border-slate-300 dark:border-slate-700">
                <td className="py-3 px-3 sm:px-4 font-sans font-black">Total TCE Revenues</td>
                {quarters.map((q) => (
                  <td key={q} className="py-3 px-2 text-right text-blue-600 dark:text-blue-400">
                    {formatMillions(modelResults.byQuarter[q]?.quarterRevenue)}
                  </td>
                ))}
                <td className="py-3 px-3 text-right bg-blue-50/60 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300">
                  {formatMillions(modelResults.ntm.ntmRevenues)}
                </td>
              </tr>

              <tr className="bg-slate-100/80 dark:bg-slate-900/80 border-t border-b border-slate-200 dark:border-slate-800">
                <td
                  colSpan={2 + quarters.length}
                  className="py-2 px-3 sm:px-4 font-sans font-black text-[10px] uppercase tracking-wider text-slate-700 dark:text-slate-300"
                >
                  ADJUSTED INCOME STATEMENT & CASH FLOW
                </td>
              </tr>

              <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                <td className="py-2.5 px-3 sm:px-4 font-sans text-slate-600 dark:text-slate-400">
                  (-) General Expenses (OPEX + G&A)
                </td>
                {quarters.map((q) => (
                  <td key={q} className="py-2.5 px-2 text-right text-slate-500">
                    {formatMillions(-company.generalExpensesQ)}
                  </td>
                ))}
                <td className="py-2.5 px-3 text-right bg-blue-50/30 dark:bg-blue-950/15 text-slate-500">
                  {formatMillions(-modelResults.ntm.ntmGeneralExpenses)}
                </td>
              </tr>

              <tr className="bg-slate-50/80 dark:bg-slate-900/40 font-semibold text-slate-900 dark:text-white">
                <td className="py-2.5 px-3 sm:px-4 font-sans font-bold">Adjusted EBITDA</td>
                {quarters.map((q) => (
                  <td key={q} className="py-2.5 px-2 text-right">
                    {formatMillions(modelResults.byQuarter[q]?.ebitda)}
                  </td>
                ))}
                <td className="py-2.5 px-3 text-right font-bold bg-blue-50/60 dark:bg-blue-950/30">
                  {formatMillions(modelResults.ntm.ntmEbitda)}
                </td>
              </tr>

              <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                <td className="py-2.5 px-3 sm:px-4 font-sans text-slate-600 dark:text-slate-400">
                  (-) Depreciation & Amortization (D&A)
                </td>
                {quarters.map((q) => (
                  <td key={q} className="py-2.5 px-2 text-right text-slate-500">
                    {formatMillions(-company.daQ)}
                  </td>
                ))}
                <td className="py-2.5 px-3 text-right bg-blue-50/30 dark:bg-blue-950/15 text-slate-500">
                  {formatMillions(-modelResults.ntm.ntmDa)}
                </td>
              </tr>

              <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors font-semibold">
                <td className="py-2.5 px-3 sm:px-4 font-sans text-slate-800 dark:text-slate-200">
                  Adjusted EBIT
                </td>
                {quarters.map((q) => (
                  <td key={q} className="py-2.5 px-2 text-right text-slate-800 dark:text-slate-200">
                    {formatMillions(modelResults.byQuarter[q]?.ebit)}
                  </td>
                ))}
                <td className="py-2.5 px-3 text-right bg-blue-50/30 dark:bg-blue-950/15 text-slate-800 dark:text-slate-200">
                  {formatMillions(modelResults.ntm.ntmEbit)}
                </td>
              </tr>

              <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                <td className="py-2.5 px-3 sm:px-4 font-sans text-slate-600 dark:text-slate-400">
                  (-) Net Interest & Taxes
                </td>
                {quarters.map((q) => (
                  <td key={q} className="py-2.5 px-2 text-right text-slate-500">
                    {formatMillions(-(company.interestQ + company.taxesQ))}
                  </td>
                ))}
                <td className="py-2.5 px-3 text-right bg-blue-50/30 dark:bg-blue-950/15 text-slate-500">
                  {formatMillions(-(modelResults.ntm.ntmInterest + modelResults.ntm.ntmTaxes))}
                </td>
              </tr>

              <tr className="bg-slate-50 dark:bg-slate-900/60 font-bold border-t border-slate-300 dark:border-slate-700">
                <td className="py-3 px-3 sm:px-4 font-sans font-black text-slate-900 dark:text-white">
                  Adjusted Net Income
                </td>
                {quarters.map((q) => {
                  const ni = modelResults.byQuarter[q]?.netIncome || 0;
                  return (
                    <td
                      key={q}
                      className={`py-3 px-2 text-right ${
                        ni >= 0 ? "text-emerald-600" : "text-rose-600"
                      }`}
                    >
                      {formatMillions(ni)}
                    </td>
                  );
                })}
                <td
                  className={`py-3 px-3 text-right bg-blue-50/60 dark:bg-blue-950/30 ${
                    modelResults.ntm.ntmNetIncome >= 0 ? "text-emerald-600" : "text-rose-600"
                  }`}
                >
                  {formatMillions(modelResults.ntm.ntmNetIncome)}
                </td>
              </tr>

              <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors font-semibold">
                <td className="py-2.5 px-3 sm:px-4 font-sans text-slate-700 dark:text-slate-300">
                  Adjusted EPS ($ / Diluted Share)
                </td>
                {quarters.map((q) => (
                  <td key={q} className="py-2.5 px-2 text-right text-slate-800 dark:text-slate-200">
                    {formatPerShare(modelResults.byQuarter[q]?.eps)}
                  </td>
                ))}
                <td className="py-2.5 px-3 text-right font-bold bg-blue-50/60 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300">
                  {formatPerShare(modelResults.ntm.ntmEps)}
                </td>
              </tr>

              <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors font-semibold">
                <td className="py-2.5 px-3 sm:px-4 font-sans text-slate-700 dark:text-slate-300">
                  Operating Cash Flow (Net Income + D&A)
                </td>
                {quarters.map((q) => (
                  <td key={q} className="py-2.5 px-2 text-right text-slate-800 dark:text-slate-200">
                    {formatMillions(modelResults.byQuarter[q]?.ocf)}
                  </td>
                ))}
                <td className="py-2.5 px-3 text-right font-bold bg-blue-50/30 dark:bg-blue-950/15 text-slate-800 dark:text-slate-200">
                  {formatMillions(modelResults.ntm.ntmOcf)}
                </td>
              </tr>

              <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                <td className="py-2.5 px-3 sm:px-4 font-sans text-slate-600 dark:text-slate-400">
                  Operating Cash Flow per Share ($ / sh)
                </td>
                {quarters.map((q) => (
                  <td key={q} className="py-2.5 px-2 text-right text-slate-700 dark:text-slate-300">
                    {formatPerShare(modelResults.byQuarter[q]?.ocfPerShare)}
                  </td>
                ))}
                <td className="py-2.5 px-3 text-right font-bold bg-blue-50/30 dark:bg-blue-950/15 text-slate-700 dark:text-slate-300">
                  {formatPerShare(modelResults.ntm.ntmOcfPerShare)}
                </td>
              </tr>

              <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                <td className="py-2.5 px-3 sm:px-4 font-sans text-slate-600 dark:text-slate-400">
                  (-) CapEx (Quarterly)
                </td>
                {quarters.map((q) => (
                  <td key={q} className="py-2.5 px-2 text-right text-slate-500">
                    {formatMillions(-(modelResults.byQuarter[q]?.qCapex || 0))}
                  </td>
                ))}
                <td className="py-2.5 px-3 text-right bg-blue-50/30 dark:bg-blue-950/15 text-slate-500">
                  {formatMillions(-modelResults.ntm.ntmCapex)}
                </td>
              </tr>

              <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                <td className="py-2.5 px-3 sm:px-4 font-sans text-slate-600 dark:text-slate-400">
                  (-) Debt Repayment (Quarterly)
                </td>
                {quarters.map((q) => (
                  <td key={q} className="py-2.5 px-2 text-right text-slate-500">
                    {formatMillions(-(modelResults.byQuarter[q]?.qDebtRepaid || 0))}
                  </td>
                ))}
                <td className="py-2.5 px-3 text-right bg-blue-50/30 dark:bg-blue-950/15 text-slate-500">
                  {formatMillions(-modelResults.ntm.ntmDebtRepaid)}
                </td>
              </tr>

              <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors text-amber-700 dark:text-amber-400">
                <td className="py-2.5 px-3 sm:px-4 font-sans">
                  (-) Prior Quarter Dividend Paid in Cash
                </td>
                {quarters.map((q) => (
                  <td key={q} className="py-2.5 px-2 text-right font-medium">
                    {formatMillions(-(modelResults.byQuarter[q]?.paidDividendTotal || 0))}
                  </td>
                ))}
                <td className="py-2.5 px-3 text-right bg-blue-50/30 dark:bg-blue-950/15 font-bold">
                  {formatMillions(-modelResults.ntm.ntmDividendsPaidTotal)}
                </td>
              </tr>

              <tr className="bg-slate-50 dark:bg-slate-900/60 font-bold border-t border-slate-200 dark:border-slate-700">
                <td className="py-3 px-3 sm:px-4 font-sans font-black text-slate-900 dark:text-white">
                  Free Cash Flow (Operating CF - CapEx)
                </td>
                {quarters.map((q) => {
                  const fcf = modelResults.byQuarter[q]?.fcf || 0;
                  return (
                    <td
                      key={q}
                      className={`py-3 px-2 text-right ${
                        fcf >= 0 ? "text-emerald-600" : "text-rose-600"
                      }`}
                    >
                      {formatMillions(fcf)}
                    </td>
                  );
                })}
                <td
                  className={`py-3 px-3 text-right bg-blue-50/60 dark:bg-blue-950/30 ${
                    modelResults.ntm.ntmFcf >= 0 ? "text-emerald-600" : "text-rose-600"
                  }`}
                >
                  {formatMillions(modelResults.ntm.ntmFcf)}
                </td>
              </tr>

              <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors font-semibold">
                <td className="py-2.5 px-3 sm:px-4 font-sans text-slate-700 dark:text-slate-300">
                  FCF per Share ($ / Diluted Share)
                </td>
                {quarters.map((q) => (
                  <td key={q} className="py-2.5 px-2 text-right text-slate-800 dark:text-slate-200">
                    {formatPerShare(modelResults.byQuarter[q]?.fcfPerShare)}
                  </td>
                ))}
                <td className="py-2.5 px-3 text-right font-bold bg-blue-50/60 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300">
                  {formatPerShare(modelResults.ntm.ntmFcfPerShare)}
                </td>
              </tr>

              {/* SECCIÓN DE BALANCE Y NAV DINÁMICO */}
              <tr className="bg-slate-100/80 dark:bg-slate-900/80 border-t border-b border-slate-200 dark:border-slate-800">
                <td
                  colSpan={2 + quarters.length}
                  className="py-2 px-3 sm:px-4 font-sans font-black text-[10px] uppercase tracking-wider text-slate-700 dark:text-slate-300"
                >
                  DYNAMIC BALANCE SHEET, NAV & NTM MULTIPLES
                </td>
              </tr>

              <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                <td className="py-2.5 px-3 sm:px-4 font-sans text-slate-600 dark:text-slate-400">
                  Adjusted Fleet Value (Coeff: {company.fleetAdjCoefficient}x / Q)
                </td>
                {quarters.map((q) => (
                  <td key={q} className="py-2.5 px-2 text-right text-slate-600 dark:text-slate-300">
                    {formatMillions(modelResults.byQuarter[q]?.adjustedFleetValue)}
                  </td>
                ))}
                <td className="py-2.5 px-3 text-right bg-blue-50/30 dark:bg-blue-950/15 text-slate-600 dark:text-slate-300">
                  {formatMillions(modelResults.ntm.endFleetValue)}
                </td>
              </tr>

              <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                <td className="py-2.5 px-3 sm:px-4 font-sans text-slate-600 dark:text-slate-400">
                  (-) Total Debt (Rolling Balance)
                </td>
                {quarters.map((q) => (
                  <td key={q} className="py-2.5 px-2 text-right text-slate-600 dark:text-slate-300">
                    {formatMillions(modelResults.byQuarter[q]?.endDebt)}
                  </td>
                ))}
                <td className="py-2.5 px-3 text-right bg-blue-50/30 dark:bg-blue-950/15 text-slate-600 dark:text-slate-300 font-bold">
                  {formatMillions(modelResults.ntm.endDebt)}
                </td>
              </tr>

              <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors text-emerald-700 dark:text-emerald-400">
                <td className="py-2.5 px-3 sm:px-4 font-sans font-semibold">
                  (+) Cash & Equivalents (Rolling Balance)
                </td>
                {quarters.map((q) => (
                  <td key={q} className="py-2.5 px-2 text-right font-bold">
                    {formatMillions(modelResults.byQuarter[q]?.endCash)}
                  </td>
                ))}
                <td className="py-2.5 px-3 text-right bg-blue-50/30 dark:bg-blue-950/15 font-black">
                  {formatMillions(modelResults.ntm.endCash)}
                </td>
              </tr>

              <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors font-bold">
                <td className="py-2.5 px-3 sm:px-4 font-sans text-slate-800 dark:text-slate-200">
                  Net Assets (Fleet - Debt + Cash + WC + Scrubbers)
                </td>
                {quarters.map((q) => (
                  <td key={q} className="py-2.5 px-2 text-right text-slate-800 dark:text-slate-200">
                    {formatMillions(modelResults.byQuarter[q]?.netAssets)}
                  </td>
                ))}
                <td className="py-2.5 px-3 text-right bg-blue-50/30 dark:bg-blue-950/15 text-slate-900 dark:text-white">
                  {formatMillions(modelResults.ntm.endNetAssets)}
                </td>
              </tr>

              <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors font-bold">
                <td className="py-2.5 px-3 sm:px-4 font-sans text-slate-900 dark:text-white">
                  NAV per Diluted Share ($)
                </td>
                {quarters.map((q) => (
                  <td key={q} className="py-2.5 px-2 text-right text-blue-600 dark:text-blue-400">
                    ${(modelResults.byQuarter[q]?.navPerShare || 0).toFixed(2)}
                  </td>
                ))}
                <td className="py-2.5 px-3 text-right bg-blue-50/30 dark:bg-blue-950/15 text-blue-700 dark:text-blue-300">
                  ${modelResults.ntm.endNavPerShare.toFixed(2)}
                </td>
              </tr>

              <tr className="bg-amber-500/10 dark:bg-amber-500/15 border-t border-b border-amber-500/30 font-bold">
                <td className="py-3 px-3 sm:px-4 font-sans font-black text-amber-700 dark:text-amber-400">
                  P / NAV (Share Price / NAV)
                </td>
                {quarters.map((q) => {
                  const pnav = modelResults.byQuarter[q]?.priceToNav ?? null;
                  return (
                    <td key={q} className="py-3 px-2 text-right text-amber-700 dark:text-amber-400">
                      {pnav !== null ? `${pnav.toFixed(2)}x` : "N/A"}
                    </td>
                  );
                })}
                <td className="py-3 px-3 text-right text-amber-700 dark:text-amber-400 bg-amber-500/20">
                  {modelResults.ntm.endPriceToNav !== null
                    ? `${modelResults.ntm.endPriceToNav.toFixed(2)}x`
                    : "N/A"}
                </td>
              </tr>

              <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors font-semibold">
                <td className="py-2.5 px-3 sm:px-4 font-sans text-slate-800 dark:text-slate-200">
                  Projected Dividend / Share ($)
                </td>
                {quarters.map((q) => (
                  <td key={q} className="py-2.5 px-2 text-right text-slate-800 dark:text-slate-200">
                    ${(modelResults.byQuarter[q]?.declaredDividendPerShare || 0).toFixed(2)}
                  </td>
                ))}
                <td className="py-2.5 px-3 text-right font-bold bg-blue-50/60 dark:bg-blue-950/30 text-slate-900 dark:text-white">
                  ${modelResults.ntm.ntmDividendsDeclaredPerShare.toFixed(2)}
                </td>
              </tr>

              <tr className="bg-emerald-500/10 dark:bg-emerald-500/15 border-t border-b border-emerald-500/30 font-bold">
                <td className="py-3 px-3 sm:px-4 font-sans font-black text-emerald-700 dark:text-emerald-400">
                  Projected Dividend Yield (NTM)
                </td>
                {quarters.map((q) => (
                  <td key={q} className="py-3 px-2 text-right text-slate-400">
                    —
                  </td>
                ))}
                <td className="py-3 px-3 text-right text-emerald-700 dark:text-emerald-400 bg-emerald-500/20 text-sm">
                  {modelResults.ntm.ntmDividendYieldPct.toFixed(1)}%
                </td>
              </tr>

              <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors font-bold">
                <td className="py-3 px-3 sm:px-4 font-sans text-slate-800 dark:text-slate-200">
                  Adjusted PER (NTM)
                </td>
                {quarters.map((q) => (
                  <td key={q} className="py-3 px-2 text-right text-slate-400">
                    —
                  </td>
                ))}
                <td className="py-3 px-3 text-right bg-blue-50/70 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 text-sm">
                  {modelResults.ntm.ntmAdjPer !== null
                    ? `${modelResults.ntm.ntmAdjPer.toFixed(1)}x`
                    : "N/A"}
                </td>
              </tr>

              <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors font-bold">
                <td className="py-3 px-3 sm:px-4 font-sans text-slate-800 dark:text-slate-200">
                  Adjusted EV / EBITDA (NTM)
                </td>
                {quarters.map((q) => (
                  <td key={q} className="py-3 px-2 text-right text-slate-400">
                    —
                  </td>
                ))}
                <td className="py-3 px-3 text-right bg-blue-50/70 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 text-sm">
                  {modelResults.ntm.ntmAdjEvEbitda !== null
                    ? `${modelResults.ntm.ntmAdjEvEbitda.toFixed(1)}x`
                    : "N/A"}
                </td>
              </tr>

              <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors font-bold">
                <td className="py-3 px-3 sm:px-4 font-sans text-slate-800 dark:text-slate-200">
                  Adjusted P / FCF (NTM)
                </td>
                {quarters.map((q) => (
                  <td key={q} className="py-3 px-2 text-right text-slate-400">
                    —
                  </td>
                ))}
                <td className="py-3 px-3 text-right bg-blue-50/70 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 text-sm">
                  {modelResults.ntm.ntmAdjPFcf !== null
                    ? `${modelResults.ntm.ntmAdjPFcf.toFixed(1)}x`
                    : "N/A"}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function KpiCard({ label, value, highlight = false }) {
  return (
    <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 text-center shadow-sm">
      <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
        {label}
      </div>
      <div
        className={`text-base sm:text-lg font-black tracking-tight tabular-nums ${
          highlight ? "text-blue-600 dark:text-blue-400" : "text-slate-900 dark:text-white"
        }`}
      >
        {value}
      </div>
    </div>
  );
}