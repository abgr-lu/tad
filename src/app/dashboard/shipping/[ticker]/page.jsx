// src/app/dashboard/shipping/[ticker]/page.jsx
"use client";
import React, { useState, useEffect, useMemo } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";

function buildInitialTceMap(comp) {
  const initial = {};
  if (!comp) return initial;
  (comp.quarters || []).forEach((q) => {
    initial[q] = {};
    (comp.vesselTypes || []).forEach((v) => {
      initial[q][v.type] = v.defaultTceByQuarter?.[q] ?? 0;
    });
  });
  return initial;
}

function formatShortQuarter(qStr) {
  if (!qStr) return "Q1";
  const parts = String(qStr).trim().split(/\s+/);
  if (parts.length === 2 && parts[1].length === 4) {
    return `${parts[0]}/${parts[1].slice(2)}`;
  }
  return qStr;
}

// Formatea precios y métricas por acción según la moneda de cotización (USD, NOK, EUR, GBP, etc.)
function formatSharePrice(val, currencyCode = "USD") {
  const num = Number(val) || 0;
  const code = String(currencyCode || "USD").trim().toUpperCase();
  if (code === "USD") return `$${num.toFixed(2)}`;
  if (code === "EUR" || code === "EURO") return `€${num.toFixed(2)}`;
  if (code === "GBP") return `£${num.toFixed(2)}`;
  return `${code} ${num.toFixed(2)}`;
}

// Devuelve el límite máximo del deslizador interactivo según el tipo de buque
function getVesselMaxTce(vessel) {
  const normalized = String(vessel.type || "").toLowerCase();
  if (normalized.includes("vlcc") || normalized.includes("suezmax")) return 1000000;
  if (normalized.includes("aframax") || normalized.includes("lr2")) return 300000;
  return 200000;
}

export default function ShippingCompanyDetailPage() {
  const params = useParams();
  const tickerParam = params?.ticker ? String(params.ticker).toUpperCase() : "";
  const [company, setCompany] = useState(null);
  const [loadingDb, setLoadingDb] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [tceByQuarter, setTceByQuarter] = useState({});
  const [activeSimulatorQuarter, setActiveSimulatorQuarter] = useState("");

  useEffect(() => {
    if (!tickerParam) return;
    let isMounted = true;
    async function fetchShippingCompany() {
      setLoadingDb(true);
      setNotFound(false);
      setCompany(null);
      try {
        const res = await fetch(`/api/shipping/${tickerParam}`, {
          cache: "no-store",
        });
        if (res.ok) {
          const dbData = await res.json();
          if (isMounted && dbData && dbData.foundInDb) {
            setCompany(dbData);
            setTceByQuarter(buildInitialTceMap(dbData));
            if (dbData.quarters?.length > 0) {
              setActiveSimulatorQuarter(dbData.quarters[0]);
            }
            setLoadingDb(false);
            return;
          }
        }
        if (isMounted) {
          setNotFound(true);
          setLoadingDb(false);
        }
      } catch (err) {
        console.error("Error cargando datos desde PostgreSQL para", tickerParam, err);
        if (isMounted) {
          setNotFound(true);
          setLoadingDb(false);
        }
      }
    }
    fetchShippingCompany();
    return () => {
      isMounted = false;
    };
  }, [tickerParam]);

  const quarters = company?.quarters || [];
  const firstQuarterShort = formatShortQuarter(quarters[0]);
  const stockCurrency = String(company?.currency || "USD").trim().toUpperCase();
  const isNonUsd = stockCurrency !== "USD";
  const fxRate = isNonUsd && Number(company?.fxRate) > 0 ? Number(company.fxRate) : 1;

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
    if (company) {
      setTceByQuarter(buildInitialTceMap(company));
    }
  };

  // Precio en USD para calcular el Market Cap en USD (consistente con EBITDA, Net Income y FCF en USD)
  const sharePriceUsd = company ? company.sharePrice / fxRate : 0;
  const marketCapUsd = company ? sharePriceUsd * company.dilutedShares : 0;

  // MOTOR FINANCIERO TRIMESTRE A TRIMESTRE
  const modelResults = useMemo(() => {
    if (!company) {
      return { byQuarter: {}, ntm: null };
    }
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
    let ntmDividendsDeclaredPerShareLocal = 0;
    let ntmDividendsPaidTotalUsd = 0;
    let rollingDebt = company.totalDebt;
    let rollingCash = company.cashAndEquivalents;
    let prevQuarterDividendPerShareUsd = company.dividendQ0 || 0;
    const dbPolicy = (company.dividendPolicy || "fixed").toLowerCase();
    const dbRatio = Number(company.dividendPayoutRatio) || 0;
    const otherRevenuesQ = Number(company.otherRevenues) || 0;

    quarters.forEach((q) => {
      let quarterRevenue = 0;
      (company.vesselTypes || []).forEach((v) => {
        const days = v.daysByQuarter?.[q] || 0;
        const defaultRate = v.defaultTceByQuarter?.[q] || 0;
        const userRate = tceByQuarter[q]?.[v.type] ?? defaultRate;
        quarterRevenue += days * userRate;
      });

      const totalQuarterRevenue = quarterRevenue + otherRevenuesQ;
      const ebitda = totalQuarterRevenue - company.generalExpensesQ;
      const ebit = ebitda - company.daQ;
      const netIncome = ebit - company.interestQ - company.taxesQ;
      const epsUsd = company.dilutedShares > 0 ? netIncome / company.dilutedShares : 0;
      const ocf = netIncome + company.daQ;
      const ocfPerShareUsd = company.dilutedShares > 0 ? ocf / company.dilutedShares : 0;
      const qCapex = company.capexByQuarter?.[q] || 0;
      const qDebtRepaid = company.debtRepaidByQuarter?.[q] || 0;
      const fcf = ocf - qCapex;
      const fcfPerShareUsd = company.dilutedShares > 0 ? fcf / company.dilutedShares : 0;

      // Dividendo declarado en USD (derivado de los estados financieros en USD)
      let declaredDividendPerShareUsd = 0;
      if (dbPolicy === "payout_eps") {
        declaredDividendPerShareUsd = Math.max(0, epsUsd * dbRatio);
      } else if (dbPolicy === "payout_ocf") {
        declaredDividendPerShareUsd = Math.max(0, ocfPerShareUsd * dbRatio);
      } else if (dbPolicy === "payout_fcf") {
        declaredDividendPerShareUsd = Math.max(0, fcfPerShareUsd * dbRatio);
      } else {
        declaredDividendPerShareUsd = company.fixedDividendsByQuarter?.[q] || 0;
      }

      // Convertido a moneda local de la acción para visualización y Dividend Yield
      const declaredDividendPerShareLocal = declaredDividendPerShareUsd * fxRate;

      const paidDividendPerShareUsd = prevQuarterDividendPerShareUsd;
      const paidDividendTotalUsd = paidDividendPerShareUsd * company.dilutedShares;
      const endDebt = Math.max(0, rollingDebt - qDebtRepaid);
      rollingDebt = endDebt;
      const endCash =
        rollingCash + netIncome + company.daQ - qCapex - qDebtRepaid - paidDividendTotalUsd;
      rollingCash = endCash;
      prevQuarterDividendPerShareUsd = declaredDividendPerShareUsd;

      // Fleet Value manual del trimestre × coeficiente de descuento (en USD)
      const baseFleetValueQ =
        company.fleetValueByQuarter?.[q] ?? company.fleetValue ?? 0;
      const adjustedFleetValue =
        baseFleetValueQ * (company.fleetAdjCoefficient ?? 1);

      const netAssetsUsd =
        adjustedFleetValue -
        endDebt +
        endCash +
        company.workingCapital +
        company.scrubbersValue;

      // NAV por acción en USD y convertido a moneda local de la acción (EUR, NOK, etc.)
      const navPerShareUsd =
        company.dilutedShares > 0 ? netAssetsUsd / company.dilutedShares : 0;
      const navPerShareLocal = navPerShareUsd * fxRate;
      const priceToNav =
        navPerShareLocal > 0 ? company.sharePrice / navPerShareLocal : null;

      byQuarter[q] = {
        quarterRevenue,
        totalQuarterRevenue,
        ebitda,
        ebit,
        netIncome,
        epsUsd,
        ocf,
        ocfPerShareUsd,
        qCapex,
        qDebtRepaid,
        fcf,
        fcfPerShareUsd,
        declaredDividendPerShare: declaredDividendPerShareLocal,
        paidDividendPerShareUsd,
        paidDividendTotalUsd,
        endDebt,
        endCash,
        adjustedFleetValue,
        netAssets: netAssetsUsd,
        navPerShare: navPerShareLocal,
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
      ntmDividendsDeclaredPerShareLocal += declaredDividendPerShareLocal;
      ntmDividendsPaidTotalUsd += paidDividendTotalUsd;
    });

    // NTM Enterprise Value en USD (usando Market Cap en USD + rollingDebt - rollingCash)
    const ntmEnterpriseValueUsd = marketCapUsd + rollingDebt - rollingCash;

    const ntmEpsUsd = company.dilutedShares > 0 ? ntmNetIncome / company.dilutedShares : 0;
    const ntmOcfPerShareUsd = company.dilutedShares > 0 ? ntmOcf / company.dilutedShares : 0;
    const ntmFcfPerShareUsd = company.dilutedShares > 0 ? ntmFcf / company.dilutedShares : 0;
    const ntmAdjPer = ntmNetIncome > 0 ? marketCapUsd / ntmNetIncome : null;
    const ntmAdjEvEbitda = ntmEbitda > 0 ? ntmEnterpriseValueUsd / ntmEbitda : null;
    const ntmAdjPFcf = ntmFcf > 0 ? marketCapUsd / ntmFcf : null;
    const ntmDividendYieldPct =
      company.sharePrice > 0
        ? (ntmDividendsDeclaredPerShareLocal / company.sharePrice) * 100
        : 0;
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
        ntmEpsUsd,
        ntmOcf,
        ntmOcfPerShareUsd,
        ntmCapex,
        ntmDebtRepaid,
        ntmFcf,
        ntmFcfPerShareUsd,
        ntmDividendsDeclaredPerShare: ntmDividendsDeclaredPerShareLocal,
        ntmDividendsPaidTotalUsd,
        ntmDividendYieldPct,
        ntmEnterpriseValueUsd,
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
  }, [company, quarters, tceByQuarter, marketCapUsd, fxRate]);

  const formatMillions = (val) => {
    const millions = (val || 0) / 1e6;
    return `${millions < 0 ? "-" : ""}$${Math.abs(millions).toFixed(2)}M`;
  };
  const formatCurrency = (val) => `$${Math.round(val || 0).toLocaleString("en-US")}`;

  // 1. PANTALLA DE CARGA LIMPIA MIENTRAS LLEGAN LOS DATOS REALES DE POSTGRESQL
  if (loadingDb) {
    return (
      <div className="space-y-6 max-w-7xl mx-auto pb-10">
        <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-blue-600 dark:text-blue-400 block mb-1">
              Loading Valuation Model...
            </span>
            <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 dark:text-white uppercase italic">
              {tickerParam}
            </h1>
          </div>
          <Link
            href="/dashboard/shipping"
            className="text-xs font-bold text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-white uppercase tracking-wider transition-colors"
          >
            ← Back to Shipping Directory
          </Link>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 text-center shadow-sm animate-pulse"
            >
              <div className="h-3 w-20 bg-slate-200 dark:bg-slate-800 rounded mx-auto mb-2" />
              <div className="h-6 w-16 bg-slate-200 dark:bg-slate-800 rounded mx-auto" />
            </div>
          ))}
        </div>
        <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl p-12 text-center shadow-sm">
          <div className="inline-block w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mb-3" />
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Loading {tickerParam} financial model...
          </p>
        </div>
      </div>
    );
  }

  // 2. AVISO LIMPIO SI EL TICKER NO EXISTE EN LA BASE DE DATOS
  if (notFound || !company || !modelResults.ntm) {
    return (
      <div className="space-y-6 max-w-7xl mx-auto pb-10">
        <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center shadow-sm space-y-4">
          <h1 className="text-xl font-black text-slate-900 dark:text-white uppercase">
            No financial data found for {tickerParam}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            This company does not have financial records loaded in the database yet.
          </p>
          <Link
            href="/dashboard/shipping"
            className="inline-block px-5 py-2.5 rounded-lg bg-blue-600 text-white text-xs font-bold uppercase tracking-wider hover:bg-blue-500 transition-colors"
          >
            ← Back to Shipping Directory
          </Link>
        </div>
      </div>
    );
  }

  const currentQMetrics = modelResults.byQuarter[quarters[0]] || {
    navPerShare: 0,
    priceToNav: null,
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto animate-fade-in pb-10">
      {/* HEADER: SOLO NOMBRE Y TICKER + AVISO FX SI LA MONEDA NO ES USD */}
      <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-blue-600 dark:text-blue-400 block mb-1">
            Interactive Shipping Valuation Model — {company.segment}
          </span>
          <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 dark:text-white uppercase italic">
            {company.name} ({company.ticker})
          </h1>
          {isNonUsd && (
            <div className="mt-2 inline-flex items-center gap-2 px-2.5 py-1 rounded-md bg-amber-500/10 border border-amber-500/25 text-amber-700 dark:text-amber-300 text-[11px] font-semibold">
              <span>
                FX Rate Applied: <strong className="font-mono">1 USD = {fxRate.toFixed(4)} {stockCurrency}</strong>
              </span>
              <span className="text-[10px] opacity-80">
                (Financials in USD • Share metrics in {stockCurrency})
              </span>
            </div>
          )}
        </div>
        <Link
          href="/dashboard/shipping"
          className="text-xs font-bold text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-white uppercase tracking-wider transition-colors shrink-0"
        >
          ← Back to Shipping Directory
        </Link>
      </div>

      {/* 6 TOP KPI CARDS: 2 primeras en blanco y negrita, 4 siguientes en verde y negrita */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <KpiCard
          label="Share Price:"
          value={formatSharePrice(company.sharePrice, stockCurrency)}
        />
        <KpiCard
          label={`${firstQuarterShort} NAV/Share:`}
          value={formatSharePrice(currentQMetrics.navPerShare, stockCurrency)}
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

      {/* 1. DYNAMIC QUARTERLY TCE RATE INTERACTIVE SIMULATOR */}
      <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800/80 pb-3">
          <div>
            <span className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-200">
              DYNAMIC QUARTERLY TCE RATE INTERACTIVE SIMULATOR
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
          {(company.vesselTypes || []).map((vessel) => {
            const defaultRateForQ = vessel.defaultTceByQuarter?.[activeSimulatorQuarter] ?? 0;
            const currentRate =
              tceByQuarter[activeSimulatorQuarter]?.[vessel.type] ?? defaultRateForQ;
            const countInQ = vessel.countByQuarter?.[activeSimulatorQuarter] ?? 0;
            const daysInQ = vessel.daysByQuarter?.[activeSimulatorQuarter] ?? 0;
            const maxSliderRate = getVesselMaxTce(vessel);
            const maxLabel =
              maxSliderRate === 1000000 ? "$1,000k" : `$${Math.round(maxSliderRate / 1000)}k`;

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
                      type="text"
                      inputMode="numeric"
                      value={Number(currentRate || 0).toLocaleString("en-US")}
                      onChange={(e) => {
                        const rawDigits = e.target.value.replace(/[^0-9]/g, "");
                        const numericVal =
                          rawDigits === "" ? 0 : Math.min(Number(rawDigits), maxSliderRate);
                        handleTceChange(activeSimulatorQuarter, vessel.type, numericVal);
                      }}
                      className="w-24 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-2 py-1 text-xs font-mono font-bold text-blue-600 dark:text-blue-400 text-right tabular-nums focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </div>
                <input
                  type="range"
                  min={vessel.minTce || 5000}
                  max={maxSliderRate}
                  step={500}
                  value={Math.min(currentRate, maxSliderRate)}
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
                  <span>{maxLabel}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* TABLA PRINCIPAL CON AGRUPACIÓN CROMÁTICA CONTINUA */}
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
              {/* BLOQUE: DYNAMIC BALANCE SHEET, NAV & NTM MULTIPLES */}
              <tr className="bg-slate-100/80 dark:bg-slate-900/80">
                <td
                  colSpan={2 + quarters.length}
                  className="py-2 px-3 sm:px-4 font-sans font-black text-[10px] uppercase tracking-wider text-slate-700 dark:text-slate-300"
                >
                  DYNAMIC BALANCE SHEET, NAV & NTM MULTIPLES
                </td>
              </tr>

              {/* Adjusted Fleet Value */}
              <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                <td className="py-2.5 px-3 sm:px-4 font-sans text-slate-600 dark:text-slate-400">
                  Adjusted Fleet Value (Coeff: {company.fleetAdjCoefficient}x)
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

              {/* (-) Total Debt */}
              <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                <td className="py-2.5 px-3 sm:px-4 font-sans text-slate-600 dark:text-slate-400">
                  (-) Total Debt (Rolling Balance)
                </td>
                {quarters.map((q) => (
                  <td key={q} className="py-2.5 px-2 text-right text-slate-600 dark:text-slate-300">
                    {formatMillions(modelResults.byQuarter[q]?.endDebt)}
                  </td>
                ))}
                <td className="py-2.5 px-3 text-right bg-blue-50/30 dark:bg-blue-950/15 text-slate-600 dark:text-slate-300">
                  {formatMillions(modelResults.ntm.endDebt)}
                </td>
              </tr>

              {/* (+) Cash & Equivalents */}
              <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                <td className="py-2.5 px-3 sm:px-4 font-sans text-slate-600 dark:text-slate-400">
                  (+) Cash & Equivalents (Rolling Balance)
                </td>
                {quarters.map((q) => (
                  <td key={q} className="py-2.5 px-2 text-right text-slate-600 dark:text-slate-300">
                    {formatMillions(modelResults.byQuarter[q]?.endCash)}
                  </td>
                ))}
                <td className="py-2.5 px-3 text-right bg-blue-50/30 dark:bg-blue-950/15 text-slate-600 dark:text-slate-300">
                  {formatMillions(modelResults.ntm.endCash)}
                </td>
              </tr>

              {/* Net Assets */}
              <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                <td className="py-2.5 px-3 sm:px-4 font-sans text-slate-600 dark:text-slate-400">
                  Net Assets (Fleet - Debt + Cash + WC + Scrubbers)
                </td>
                {quarters.map((q) => (
                  <td key={q} className="py-2.5 px-2 text-right text-slate-600 dark:text-slate-300">
                    {formatMillions(modelResults.byQuarter[q]?.netAssets)}
                  </td>
                ))}
                <td className="py-2.5 px-3 text-right bg-blue-50/30 dark:bg-blue-950/15 text-slate-600 dark:text-slate-300">
                  {formatMillions(modelResults.ntm.endNetAssets)}
                </td>
              </tr>

              {/* 1. NAV per Diluted Share -> En blanco y negrita en moneda local */}
              <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors font-bold text-slate-900 dark:text-white">
                <td className="py-2.5 px-3 sm:px-4 font-sans font-bold text-slate-900 dark:text-white">
                  NAV per Diluted Share ({stockCurrency})
                </td>
                {quarters.map((q) => (
                  <td key={q} className="py-2.5 px-2 text-right font-bold text-slate-900 dark:text-white">
                    {formatSharePrice(modelResults.byQuarter[q]?.navPerShare || 0, stockCurrency)}
                  </td>
                ))}
                <td className="py-2.5 px-3 text-right font-bold bg-blue-50/30 dark:bg-blue-950/15 text-slate-900 dark:text-white">
                  {formatSharePrice(modelResults.ntm.endNavPerShare, stockCurrency)}
                </td>
              </tr>

              {/* 2. Projected Dividend / Share -> En blanco y negrita en moneda local */}
              <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors font-bold text-slate-900 dark:text-white">
                <td className="py-2.5 px-3 sm:px-4 font-sans font-bold text-slate-900 dark:text-white">
                  Projected Dividend / Share ({stockCurrency})
                </td>
                {quarters.map((q) => (
                  <td key={q} className="py-2.5 px-2 text-right font-bold text-slate-900 dark:text-white">
                    {formatSharePrice(
                      modelResults.byQuarter[q]?.declaredDividendPerShare || 0,
                      stockCurrency
                    )}
                  </td>
                ))}
                <td className="py-2.5 px-3 text-right font-bold bg-blue-50/30 dark:bg-blue-950/15 text-slate-900 dark:text-white">
                  {formatSharePrice(modelResults.ntm.ntmDividendsDeclaredPerShare, stockCurrency)}
                </td>
              </tr>

              {/* 3. BLOQUE CONTINUO EN VERDE Y NEGRITA: P / NAV + LOS 4 MÚLTIPLOS NTM */}
              <tr className="bg-emerald-500/10 dark:bg-emerald-500/15 border-t border-emerald-500/30 font-bold text-emerald-600 dark:text-emerald-400">
                <td className="py-3 px-3 sm:px-4 font-sans font-bold text-emerald-600 dark:text-emerald-400">
                  P / NAV (Share Price / NAV)
                </td>
                {quarters.map((q) => {
                  const pnav = modelResults.byQuarter[q]?.priceToNav ?? null;
                  return (
                    <td key={q} className="py-3 px-2 text-right font-bold text-emerald-600 dark:text-emerald-400">
                      {pnav !== null ? `${pnav.toFixed(2)}x` : "N/A"}
                    </td>
                  );
                })}
                <td className="py-3 px-3 text-right font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/20">
                  {modelResults.ntm.endPriceToNav !== null
                    ? `${modelResults.ntm.endPriceToNav.toFixed(2)}x`
                    : "N/A"}
                </td>
              </tr>

              <tr className="bg-emerald-500/10 dark:bg-emerald-500/15 font-bold text-emerald-600 dark:text-emerald-400">
                <td className="py-3 px-3 sm:px-4 font-sans font-bold text-emerald-600 dark:text-emerald-400">
                  Projected Dividend Yield (NTM)
                </td>
                {quarters.map((q) => (
                  <td key={q} className="py-3 px-2 text-right text-slate-400 font-normal">
                    —
                  </td>
                ))}
                <td className="py-3 px-3 text-right font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/20 text-sm">
                  {modelResults.ntm.ntmDividendYieldPct.toFixed(1)}%
                </td>
              </tr>

              <tr className="bg-emerald-500/10 dark:bg-emerald-500/15 font-bold text-emerald-600 dark:text-emerald-400">
                <td className="py-3 px-3 sm:px-4 font-sans font-bold text-emerald-600 dark:text-emerald-400">
                  Adjusted PER (NTM)
                </td>
                {quarters.map((q) => (
                  <td key={q} className="py-3 px-2 text-right text-slate-400 font-normal">
                    —
                  </td>
                ))}
                <td className="py-3 px-3 text-right font-bold bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-sm">
                  {modelResults.ntm.ntmAdjPer !== null
                    ? `${modelResults.ntm.ntmAdjPer.toFixed(1)}x`
                    : "N/A"}
                </td>
              </tr>

              <tr className="bg-emerald-500/10 dark:bg-emerald-500/15 font-bold text-emerald-600 dark:text-emerald-400">
                <td className="py-3 px-3 sm:px-4 font-sans font-bold text-emerald-600 dark:text-emerald-400">
                  Adjusted EV / EBITDA (NTM)
                </td>
                {quarters.map((q) => (
                  <td key={q} className="py-3 px-2 text-right text-slate-400 font-normal">
                    —
                  </td>
                ))}
                <td className="py-3 px-3 text-right font-bold bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-sm">
                  {modelResults.ntm.ntmAdjEvEbitda !== null
                    ? `${modelResults.ntm.ntmAdjEvEbitda.toFixed(1)}x`
                    : "N/A"}
                </td>
              </tr>

              <tr className="bg-emerald-500/10 dark:bg-emerald-500/15 font-bold text-emerald-600 dark:text-emerald-400">
                <td className="py-3 px-3 sm:px-4 font-sans font-bold text-emerald-600 dark:text-emerald-400">
                  Adjusted P / FCF (NTM)
                </td>
                {quarters.map((q) => (
                  <td key={q} className="py-3 px-2 text-right text-slate-400 font-normal">
                    —
                  </td>
                ))}
                <td className="py-3 px-3 text-right font-bold bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-sm">
                  {modelResults.ntm.ntmAdjPFcf !== null
                    ? `${modelResults.ntm.ntmAdjPFcf.toFixed(1)}x`
                    : "N/A"}
                </td>
              </tr>

              {/* Línea horizontal antes de Adjusted EBITDA + blanco y negrita */}
              <tr className="bg-slate-50/80 dark:bg-slate-900/40 font-bold text-slate-900 dark:text-white border-t-2 border-slate-300 dark:border-slate-700">
                <td className="py-3 px-3 sm:px-4 font-sans font-bold text-slate-900 dark:text-white">
                  Adjusted EBITDA
                </td>
                {quarters.map((q) => (
                  <td key={q} className="py-3 px-2 text-right font-bold text-slate-900 dark:text-white">
                    {formatMillions(modelResults.byQuarter[q]?.ebitda)}
                  </td>
                ))}
                <td className="py-3 px-3 text-right font-bold bg-blue-50/60 dark:bg-blue-950/30 text-slate-900 dark:text-white">
                  {formatMillions(modelResults.ntm.ntmEbitda)}
                </td>
              </tr>

              {/* Adjusted Net Income en blanco y negrita + línea horizontal después */}
              <tr className="bg-slate-50 dark:bg-slate-900/60 font-bold text-slate-900 dark:text-white border-b-2 border-slate-300 dark:border-slate-700">
                <td className="py-3 px-3 sm:px-4 font-sans font-bold text-slate-900 dark:text-white">
                  Adjusted Net Income
                </td>
                {quarters.map((q) => (
                  <td key={q} className="py-3 px-2 text-right font-bold text-slate-900 dark:text-white">
                    {formatMillions(modelResults.byQuarter[q]?.netIncome || 0)}
                  </td>
                ))}
                <td className="py-3 px-3 text-right font-bold bg-blue-50/60 dark:bg-blue-950/30 text-slate-900 dark:text-white">
                  {formatMillions(modelResults.ntm.ntmNetIncome)}
                </td>
              </tr>

              {/* FLEET OPERATING DAYS & TCE REVENUES */}
              <tr className="bg-slate-100/80 dark:bg-slate-900/80">
                <td
                  colSpan={2 + quarters.length}
                  className="py-2 px-3 sm:px-4 font-sans font-black text-[10px] uppercase tracking-wider text-slate-700 dark:text-slate-300"
                >
                  FLEET OPERATING DAYS & TCE REVENUES
                </td>
              </tr>

              {(company.vesselTypes || []).map((vessel) => {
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
          highlight ? "text-emerald-600 dark:text-emerald-400" : "text-slate-900 dark:text-white"
        }`}
      >
        {value}
      </div>
    </div>
  );
}