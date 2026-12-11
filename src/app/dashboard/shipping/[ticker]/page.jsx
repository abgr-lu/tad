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

function formatSharePrice(val, currencyCode = "USD") {
  const num = Number(val) || 0;
  const code = String(currencyCode || "USD").trim().toUpperCase();
  if (code === "USD") return `$${num.toFixed(2)}`;
  if (code === "EUR" || code === "EURO") return `€${num.toFixed(2)}`;
  if (code === "GBP") return `£${num.toFixed(2)}`;
  return `${code} ${num.toFixed(2)}`;
}

// Corrige caracteres de codificación CSV (ej. Hegh -> Höegh, DAmico -> D'Amico) respetando mayúsculas/minúsculas
function formatCompanyName(rawName = "") {
  return String(rawName || "")
    .replace(/H[\uFFFD?]EGH/g, "HÖEGH")
    .replace(/H[\uFFFD?]egh/gi, "Höegh")
    .replace(/\uFFFD/g, "'")
    .replace(/[\u2018\u2019\u00B4`]/g, "'")
    .trim();
}

// Devuelve configuración del deslizador según si es tarifa diaria ('day'), contenedor ('teu'/'ffe') o volumen ('cbm')
function getSliderConfig(vessel, companySegment = "") {
  const unit = String(vessel.pricingUnit || "day").trim().toLowerCase();
  if (unit === "cbm" || unit === "cbt") {
    return {
      isVolumeUnit: true,
      isCbmUnit: true,
      unitLabel: "CBM",
      minRate: 10,
      maxRate: 500,
      step: 1,
      minLabel: "$10",
      maxLabel: "$500",
    };
  }
  if (unit === "teu" || unit === "ffe") {
    return {
      isVolumeUnit: true,
      isCbmUnit: false,
      unitLabel: unit.toUpperCase(),
      minRate: 200,
      maxRate: 6000,
      step: 25,
      minLabel: "$200",
      maxLabel: "$6,000",
    };
  }

  const normalizedType = String(vessel.type || "").toLowerCase();
  const normalizedSegment = String(companySegment || "").toLowerCase();
  const isOffshoreOrHighRate =
    normalizedSegment.includes("offshore") ||
    normalizedType.includes("vlcc") ||
    normalizedType.includes("suezmax") ||
    normalizedType.includes("drillship") ||
    normalizedType.includes("semisub") ||
    normalizedType.includes("semi-sub") ||
    normalizedType.includes("jackup") ||
    normalizedType.includes("jack-up") ||
    normalizedType.includes("offshore") ||
    normalizedType.includes("psv") ||
    normalizedType.includes("ahts") ||
    normalizedType.includes("osv") ||
    normalizedType.includes("subsea") ||
    normalizedType.includes("rov") ||
    normalizedType.includes("msv") ||
    normalizedType.includes("csv") ||
    normalizedType.includes("fpso") ||
    normalizedType.includes("fso") ||
    normalizedType.includes("rig") ||
    normalizedType.includes("flng");

  const maxDaily = isOffshoreOrHighRate
    ? 1000000
    : normalizedType.includes("aframax") ||
      normalizedType.includes("lr2") ||
      normalizedType.includes("lng")
    ? 300000
    : 200000;

  return {
    isVolumeUnit: false,
    isCbmUnit: false,
    unitLabel: "d",
    minRate: vessel.minTce || 5000,
    maxRate: maxDaily,
    step: maxDaily >= 1000000 ? 2500 : 500,
    minLabel: "$5k",
    maxLabel: `$${Math.round(maxDaily / 1000).toLocaleString("en-US")}k`,
  };
}

const NAV_SENSITIVITY_SHOCKS = [
  { key: "minus20", label: "-20%", pct: -0.2 },
  { key: "minus10", label: "-10%", pct: -0.1 },
  { key: "plus10", label: "+10%", pct: 0.1 },
  { key: "plus20", label: "+20%", pct: 0.2 },
];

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

  // Coeficiente de ajuste sobre el valor de la flota trimestre a trimestre
  const fleetAdjCoeff = useMemo(() => {
    if (!company) return 1;
    const candidates = [
      company.fleetAdjCoefficient,
      company.fleet_adj_coefficient,
      company.fleetCoefficient,
      company.fleet_coefficient,
    ];
    const found = candidates.find(
      (val) => val !== undefined && val !== null && String(val).trim() !== ""
    );
    if (found === undefined) return 1;
    const parsed = Number(String(found).trim().replace(",", "."));
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
  }, [company]);

  // Controla si se muestra NAV, cálculo detallado del NAV, P/NAV y NAV SENSITIVE (1 = mostrar, 0 = ocultar)
  const showNav = useMemo(() => {
    if (!company) return true;
    const rawFlag = company.showNav !== undefined ? company.showNav : company.show_nav;
    if (rawFlag === undefined || rawFlag === null || rawFlag === "") return true;
    return Number(rawFlag) !== 0 && rawFlag !== false;
  }, [company]);

  // Detecta el tipo de unidad predominante en la flota ('cbm', 'container' o 'day')
  const fleetRateMode = useMemo(() => {
    const vessels = company?.vesselTypes || [];
    if (
      vessels.some((v) => {
        const u = String(v.pricingUnit || "day").trim().toLowerCase();
        return u === "cbm" || u === "cbt";
      })
    ) {
      return "cbm";
    }
    if (
      vessels.some((v) => {
        const u = String(v.pricingUnit || "day").trim().toLowerCase();
        return u === "teu" || u === "ffe";
      })
    ) {
      return "container";
    }
    return "day";
  }, [company]);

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
    const quarterlyDa = Number(company.daQ) || 0;
    const workingCap = Number(company.workingCapital) || 0;
    const scrubbersVal = Number(company.scrubbersValue) || 0;

    // Valor base de flota del primer trimestre (Q1) para proyección acumulativa
    const q1Key = quarters[0];
    const rawFleetQ1 =
      q1Key &&
      company.fleetValueByQuarter?.[q1Key] !== undefined &&
      company.fleetValueByQuarter?.[q1Key] !== null &&
      Number(String(company.fleetValueByQuarter[q1Key]).replace(",", ".")) > 0
        ? company.fleetValueByQuarter[q1Key]
        : company.fleetValue ?? 0;
    const baseFleetQ1 = Number(String(rawFleetQ1).replace(",", ".")) || 0;
    let rollingFleet = baseFleetQ1;

    quarters.forEach((q, idx) => {
      let quarterRevenue = 0;

      (company.vesselTypes || []).forEach((v) => {
        const units = v.daysByQuarter?.[q] || 0;
        const defaultRate = v.defaultTceByQuarter?.[q] || 0;
        const userRate = tceByQuarter[q]?.[v.type] ?? defaultRate;
        quarterRevenue += units * userRate;
      });

      const totalQuarterRevenue = quarterRevenue + otherRevenuesQ;
      const ebitda = totalQuarterRevenue - company.generalExpensesQ;
      const ebit = ebitda - quarterlyDa;
      const netIncome = ebit - company.interestQ - company.taxesQ;
      const epsUsd = company.dilutedShares > 0 ? netIncome / company.dilutedShares : 0;

      const ocf = netIncome + quarterlyDa;
      const ocfPerShareUsd = company.dilutedShares > 0 ? ocf / company.dilutedShares : 0;

      const qCapex = Number(company.capexByQuarter?.[q]) || 0;
      const qDebtRepaid = Number(company.debtRepaidByQuarter?.[q]) || 0;

      const fcf = ocf - qCapex;
      const fcfPerShareUsd = company.dilutedShares > 0 ? fcf / company.dilutedShares : 0;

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

      const declaredDividendPerShareLocal = declaredDividendPerShareUsd * fxRate;
      const paidDividendPerShareUsd = prevQuarterDividendPerShareUsd;
      const paidDividendTotalUsd = paidDividendPerShareUsd * company.dilutedShares;

      const endDebt = Math.max(0, rollingDebt - qDebtRepaid);
      rollingDebt = endDebt;

      const endCash =
        rollingCash + netIncome + quarterlyDa - qCapex - qDebtRepaid - paidDividendTotalUsd;
      rollingCash = endCash;

      prevQuarterDividendPerShareUsd = declaredDividendPerShareUsd;

      const rawFleetQ =
        company.fleetValueByQuarter?.[q] !== undefined &&
        company.fleetValueByQuarter?.[q] !== null
          ? company.fleetValueByQuarter[q]
          : company.fleetValue ?? 0;
      const baseFleetValueQ = Number(String(rawFleetQ).replace(",", ".")) || 0;

      let adjustedFleetValue;
      if (fleetAdjCoeff !== 1) {
        if (idx === 0) {
          rollingFleet = baseFleetQ1;
        } else {
          rollingFleet = Math.max(0, rollingFleet * fleetAdjCoeff - quarterlyDa + qCapex);
        }
        adjustedFleetValue = rollingFleet;
      } else {
        adjustedFleetValue = baseFleetValueQ;
      }

      const netAssetsUsd =
        adjustedFleetValue - endDebt + endCash + workingCap + scrubbersVal;
      const navPerShareUsd =
        company.dilutedShares > 0 ? netAssetsUsd / company.dilutedShares : 0;
      const navPerShareLocal = navPerShareUsd * fxRate;

      const priceToNav =
        navPerShareLocal > 0 ? company.sharePrice / navPerShareLocal : null;

      // Cálculo de sensibilidad del NAV (-20%, -10%, +10%, +20% sobre Adjusted Fleet Value)
      const sensitivityByShock = {};
      NAV_SENSITIVITY_SHOCKS.forEach(({ key, pct }) => {
        const shockedFleetValue = adjustedFleetValue * (1 + pct);
        const shockedNetAssetsUsd =
          shockedFleetValue - endDebt + endCash + workingCap + scrubbersVal;
        const shockedNavPerShareUsd =
          company.dilutedShares > 0 ? shockedNetAssetsUsd / company.dilutedShares : 0;
        const shockedNavPerShareLocal = shockedNavPerShareUsd * fxRate;
        const shockedPriceToNav =
          shockedNavPerShareLocal > 0
            ? company.sharePrice / shockedNavPerShareLocal
            : null;

        sensitivityByShock[key] = {
          fleetValue: shockedFleetValue,
          netAssets: shockedNetAssetsUsd,
          navPerShare: shockedNavPerShareLocal,
          priceToNav: shockedPriceToNav,
          isNegativeNav: shockedNavPerShareLocal < 0,
        };
      });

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
        baseFleetValueQ,
        adjustedFleetValue,
        netAssets: netAssetsUsd,
        navPerShare: navPerShareLocal,
        priceToNav,
        sensitivityByShock,
      };

      ntmRevenues += quarterRevenue;
      ntmGeneralExpenses += company.generalExpensesQ;
      ntmEbitda += ebitda;
      ntmDa += quarterlyDa;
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

    const ntmEnterpriseValueUsd = marketCapUsd + rollingDebt - rollingCash;
    const ntmEpsUsd = company.dilutedShares > 0 ? ntmNetIncome / company.dilutedShares : 0;
    const ntmOcfPerShareUsd = company.dilutedShares > 0 ? ntmOcf / company.dilutedShares : 0;
    const ntmFcfPerShareUsd = company.dilutedShares > 0 ? ntmFcf / company.dilutedShares : 0;

    // Múltiplos NTM
    const ntmAdjPer =
      ntmNetIncome > 0 && marketCapUsd > 0 ? marketCapUsd / ntmNetIncome : null;
    const ntmAdjPerNeg = ntmNetIncome < 0;

    const ntmAdjEvEbitda =
      ntmEnterpriseValueUsd > 0 && ntmEbitda > 0
        ? ntmEnterpriseValueUsd / ntmEbitda
        : null;
    const ntmAdjEvEbitdaNeg = ntmEnterpriseValueUsd < 0 || ntmEbitda < 0;

    const ntmAdjPFcf =
      ntmFcf > 0 && marketCapUsd > 0 ? marketCapUsd / ntmFcf : null;
    const ntmAdjPFcfNeg = ntmFcf < 0;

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
        ntmAdjPerNeg,
        ntmAdjEvEbitda,
        ntmAdjEvEbitdaNeg,
        ntmAdjPFcf,
        ntmAdjPFcfNeg,
        endFleetValue: lastQ.adjustedFleetValue || 0,
        endNetAssets: lastQ.netAssets || 0,
        endNavPerShare: lastQ.navPerShare || 0,
        endPriceToNav: lastQ.priceToNav ?? null,
        endSensitivityByShock: lastQ.sensitivityByShock || {},
        endDebt: rollingDebt,
        endCash: rollingCash,
      },
    };
  }, [company, quarters, tceByQuarter, marketCapUsd, fxRate, fleetAdjCoeff]);

  const formatMillions = (val) => {
    const millions = (val || 0) / 1e6;
    return `${millions < 0 ? "-" : ""}$${Math.abs(millions).toFixed(2)}M`;
  };

  const formatCurrency = (val) => `$${Math.round(val || 0).toLocaleString("en-US")}`;

  if (loadingDb) {
    return (
      <div className="space-y-6 max-w-7xl mx-auto pb-12">
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#07162C] via-[#0B2142] to-[#07162C] border border-blue-400/25 p-6 shadow-lg flex items-center justify-between">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-blue-300 block mb-1">
              Loading Valuation Model...
            </span>
            <h1 translate="no" className="text-xl sm:text-2xl font-black tracking-tight text-white uppercase italic">
              {tickerParam}
            </h1>
          </div>
          <Link
            href="/dashboard/shipping"
            className="px-3.5 py-2 rounded-xl bg-white/[0.05] border border-white/10 text-xs font-bold text-slate-300 hover:text-white uppercase tracking-wider transition-colors"
          >
            &larr; Back to Directory
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="bg-[#0B192E] border border-blue-400/15 rounded-2xl p-4 text-center shadow-sm animate-pulse"
            >
              <div className="h-3 w-20 bg-slate-800 rounded mx-auto mb-2.5" />
              <div className="h-6 w-16 bg-slate-800 rounded mx-auto" />
            </div>
          ))}
        </div>

        <div className="bg-[#0B192E] border border-blue-400/15 rounded-2xl p-12 text-center shadow-sm">
          <div className="inline-block w-7 h-7 border-2 border-amber-400 border-t-transparent rounded-full animate-spin mb-3" />
          <p className="text-xs font-bold uppercase tracking-wider text-slate-300">
            Loading <span translate="no">{tickerParam}</span> financial model...
          </p>
        </div>
      </div>
    );
  }

  if (notFound || !company || !modelResults.ntm) {
    return (
      <div className="space-y-6 max-w-7xl mx-auto pb-12">
        <div className="bg-[#0B192E] border border-blue-400/20 rounded-2xl p-8 text-center shadow-lg space-y-4">
          <h1 className="text-xl font-black text-white uppercase">
            No financial data found for <span translate="no">{tickerParam}</span>
          </h1>
          <p className="text-xs text-slate-400">
            This company does not have financial records loaded in the database yet.
          </p>
          <Link
            href="/dashboard/shipping"
            className="inline-block px-5 py-2.5 rounded-xl bg-amber-400 text-slate-950 text-xs font-extrabold uppercase tracking-wider hover:bg-amber-300 transition-colors"
          >
            &larr; <span translate="no">Back to Shipping Directory</span>
          </Link>
        </div>
      </div>
    );
  }

  const currentQMetrics = modelResults.byQuarter[quarters[0]] || {
    navPerShare: 0,
    priceToNav: null,
  };

  const perDisplay =
    modelResults.ntm.ntmAdjPer !== null
      ? `${modelResults.ntm.ntmAdjPer.toFixed(1)}x`
      : modelResults.ntm.ntmAdjPerNeg
      ? "Neg."
      : "N/A";
  const perTooltip = modelResults.ntm.ntmAdjPerNeg
    ? "Negative NTM Net Income (Not Meaningful for P/E comparison)"
    : undefined;

  const evEbitdaDisplay =
    modelResults.ntm.ntmAdjEvEbitda !== null
      ? `${modelResults.ntm.ntmAdjEvEbitda.toFixed(1)}x`
      : modelResults.ntm.ntmAdjEvEbitdaNeg
      ? "Neg."
      : "N/A";
  const evEbitdaTooltip = modelResults.ntm.ntmAdjEvEbitdaNeg
    ? "Negative Enterprise Value or NTM EBITDA (Not Meaningful for EV/EBITDA comparison)"
    : undefined;

  const pfcfDisplay =
    modelResults.ntm.ntmAdjPFcf !== null
      ? `${modelResults.ntm.ntmAdjPFcf.toFixed(1)}x`
      : modelResults.ntm.ntmAdjPFcfNeg
      ? "Neg."
      : "N/A";
  const pfcfTooltip = modelResults.ntm.ntmAdjPFcfNeg
    ? "Negative NTM Free Cash Flow (Not Meaningful for P/FCF comparison)"
    : undefined;

  return (
    <div className="space-y-6 max-w-7xl mx-auto animate-fade-in pb-12 font-sans">
      {/* CABECERA INSTITUTIONAL COMMAND CENTER */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#07162C] via-[#0B2142] to-[#07162C] border border-blue-400/25 p-5 sm:p-6 shadow-[0_16px_40px_rgba(2,12,27,0.5)]">
        {/* Línea superior luminosa */}
        <div className="absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-amber-400/75 to-transparent pointer-events-none" />
        {/* Cuadrícula técnica sutil */}
        <div
          className="absolute inset-0 opacity-[0.05] pointer-events-none"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(148, 163, 184, 0.5) 1px, transparent 1px), linear-gradient(to bottom, rgba(148, 163, 184, 0.5) 1px, transparent 1px)",
            backgroundSize: "32px 32px",
          }}
        />
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
              <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.2em] text-blue-300">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                Interactive Valuation Model
              </span>
              {company.segment && (
                <span
                  translate="no"
                  className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-blue-500/15 text-blue-200 border border-blue-400/30"
                >
                  {company.segment}
                </span>
              )}
              <span
                translate="no"
                className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-amber-400/15 text-amber-300 border border-amber-400/30"
              >
                {stockCurrency}
              </span>
            </div>

            {/* Nombre propio y ticker protegidos contra traducción */}
            <h1
              translate="no"
              className="text-xl sm:text-2xl md:text-3xl font-[900] tracking-tight text-white normal-case leading-tight"
            >
              {formatCompanyName(company.name)}{" "}
              <span className="text-amber-400 font-mono text-lg sm:text-2xl">
                ({company.ticker})
              </span>
            </h1>

            {isNonUsd && (
              <div className="mt-2.5 inline-flex flex-wrap items-center gap-2 px-3 py-1 rounded-lg bg-amber-400/10 border border-amber-400/30 text-amber-200 text-[11px] font-semibold">
                <span>
                  FX Rate Applied:{" "}
                  <strong translate="no" className="font-mono text-amber-300">
                    1 USD = {fxRate.toFixed(4)} {stockCurrency}
                  </strong>
                </span>
                <span className="text-[10px] text-slate-300">
                  (Financials in <span translate="no">USD</span> • Share metrics in{" "}
                  <span translate="no">{stockCurrency}</span>)
                </span>
              </div>
            )}
          </div>

          <Link
            href="/dashboard/shipping"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-white/[0.05] hover:bg-amber-400 text-slate-200 hover:text-slate-950 border border-white/15 hover:border-amber-300 text-xs font-extrabold uppercase tracking-wider transition-all shrink-0 cursor-pointer"
          >
            <span>&larr;</span>
            <span translate="no">Shipping Directory</span>
          </Link>
        </div>
      </div>

      {/* TOP KPI CARDS DE ALTO IMPACTO (6 si showNav=1, 4 si showNav=0) */}
      <div
        className={`grid grid-cols-2 ${
          showNav ? "sm:grid-cols-3 lg:grid-cols-6" : "sm:grid-cols-2 lg:grid-cols-4"
        } gap-3.5`}
      >
        <KpiCard
          label="Share Price"
          value={formatSharePrice(company.sharePrice, stockCurrency)}
          accent="blue"
        />
        {showNav && (
          <>
            <KpiCard
              label={`${firstQuarterShort} NAV / Share`}
              noTranslateLabel
              value={formatSharePrice(currentQMetrics.navPerShare, stockCurrency)}
              accent="blue"
            />
            <KpiCard
              label={`${firstQuarterShort} P / NAV`}
              noTranslateLabel
              value={
                currentQMetrics.priceToNav !== null
                  ? `${currentQMetrics.priceToNav.toFixed(2)}x`
                  : "N/A"
              }
              highlight
            />
          </>
        )}
        <KpiCard
          label="NTM Adj. PER"
          noTranslateLabel
          value={perDisplay}
          tooltip={perTooltip}
          isNegative={modelResults.ntm.ntmAdjPerNeg}
          highlight
        />
        <KpiCard
          label="NTM Adj. EV / EBITDA"
          noTranslateLabel
          value={evEbitdaDisplay}
          tooltip={evEbitdaTooltip}
          isNegative={modelResults.ntm.ntmAdjEvEbitdaNeg}
          highlight
        />
        <KpiCard
          label="NTM Dividend Yield"
          noTranslateLabel
          value={`${modelResults.ntm.ntmDividendYieldPct.toFixed(1)}%`}
          highlight
          isGold
        />
      </div>

      {/* 1. DYNAMIC QUARTERLY SIMULATOR (SOPORTA $/d, $/TEU Y $/CBM) */}
      <div className="relative overflow-hidden bg-white dark:bg-gradient-to-b dark:from-[#0D1D35] dark:to-[#081324] border border-slate-200 dark:border-blue-400/25 rounded-2xl p-5 sm:p-6 shadow-[0_14px_35px_rgba(2,12,27,0.4)] space-y-5">
        <div className="absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-blue-400/60 to-transparent pointer-events-none" />
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-white/10 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-amber-400" />
              <span className="text-xs sm:text-sm font-black uppercase tracking-wider text-slate-900 dark:text-white">
                {fleetRateMode === "cbm" ? (
                  <>
                    Dynamic Quarterly Freight Rate (<span translate="no">$/CBM</span>) &amp; Volume Simulator
                  </>
                ) : fleetRateMode === "container" ? (
                  <>
                    Dynamic Quarterly Freight Rate (<span translate="no">$/TEU</span>) &amp;{" "}
                    <span translate="no">TCE</span> Simulator
                  </>
                ) : (
                  <>
                    Dynamic Quarterly <span translate="no">TCE</span> Rate Interactive Simulator
                  </>
                )}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-300 mt-1">
              {fleetRateMode === "cbm" ? (
                <>
                  Select a quarter below and adjust freight rates (<span translate="no">$/CBM</span>) for each vessel segment.
                </>
              ) : fleetRateMode === "container" ? (
                <>
                  Select a quarter below and adjust freight rates (<span translate="no">$/TEU</span>) or daily{" "}
                  <span translate="no">TCE</span> rates for each segment.
                </>
              ) : (
                <>
                  Select a quarter below and adjust daily <span translate="no">TCE</span> rates for each vessel segment.
                </>
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={handleResetRates}
            className="inline-flex items-center justify-center px-3.5 py-1.5 rounded-xl bg-blue-50 dark:bg-blue-500/10 hover:bg-amber-400 text-blue-600 dark:text-blue-300 hover:text-slate-950 border border-blue-200 dark:border-blue-400/30 hover:border-amber-300 text-xs font-extrabold uppercase tracking-wider transition-all cursor-pointer shrink-0"
          >
            Reset Default Rates
          </button>
        </div>

        {/* SELECTOR DE TRIMESTRE (Q4 2026, Q1 2027... siempre compacto) */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 mr-1">
            Target Quarter:
          </span>
          {quarters.map((q) => {
            const isSelected = activeSimulatorQuarter === q;
            return (
              <button
                key={q}
                type="button"
                translate="no"
                onClick={() => setActiveSimulatorQuarter(q)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold font-mono transition-all cursor-pointer ${
                  isSelected
                    ? "bg-amber-400 text-slate-950 shadow-[0_0_18px_rgba(251,191,36,0.4)]"
                    : "bg-slate-100 dark:bg-slate-800/90 text-slate-700 dark:text-slate-200 border border-transparent dark:border-white/10 hover:border-blue-400/40"
                }`}
              >
                {q}
              </button>
            );
          })}
        </div>

        {/* TARJETAS DE SLIDERS POR SEGMENTO */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-1">
          {(company.vesselTypes || []).map((vessel) => {
            const defaultRateForQ = vessel.defaultTceByQuarter?.[activeSimulatorQuarter] ?? 0;
            const currentRate =
              tceByQuarter[activeSimulatorQuarter]?.[vessel.type] ?? defaultRateForQ;
            const countInQ = vessel.countByQuarter?.[activeSimulatorQuarter] ?? 0;
            const unitsInQ = vessel.daysByQuarter?.[activeSimulatorQuarter] ?? 0;
            const sliderCfg = getSliderConfig(vessel, company.segment);
            const effectiveMaxRate = Math.max(sliderCfg.maxRate, defaultRateForQ);
            const effectiveMaxLabel = sliderCfg.isVolumeUnit
              ? sliderCfg.maxLabel
              : `$${Math.round(effectiveMaxRate / 1000).toLocaleString("en-US")}k`;
            const diffPct =
              defaultRateForQ > 0
                ? ((currentRate - defaultRateForQ) / defaultRateForQ) * 100
                : 0;

            return (
              <div
                key={vessel.type}
                className="bg-slate-50 dark:bg-[#050F1E]/90 border border-slate-200 dark:border-blue-400/20 hover:border-amber-400/50 rounded-2xl p-4 flex flex-col justify-between gap-3 transition-all shadow-inner"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span
                      translate="no"
                      className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-tight block truncate"
                    >
                      {vessel.type}
                    </span>
                    <span className="block text-[10px] text-slate-500 dark:text-slate-400 font-semibold mt-0.5">
                      <span translate="no">{activeSimulatorQuarter}</span>:{" "}
                      {sliderCfg.isVolumeUnit ? (
                        <span translate="no">
                          {countInQ}v ({unitsInQ.toLocaleString("en-US")} {sliderCfg.unitLabel}s)
                        </span>
                      ) : (
                        <>
                          {countInQ} vessels (<span translate="no">{unitsInQ.toLocaleString("en-US")} d</span>)
                        </>
                      )}
                    </span>
                  </div>
                  <div translate="no" className="flex items-center gap-1 shrink-0">
                    <span className="text-xs font-mono font-bold text-amber-400">$</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={Number(currentRate || 0).toLocaleString("en-US")}
                      onChange={(e) => {
                        const rawDigits = e.target.value.replace(/[^0-9]/g, "");
                        const numericVal =
                          rawDigits === "" ? 0 : Math.min(Number(rawDigits), effectiveMaxRate);
                        handleTceChange(activeSimulatorQuarter, vessel.type, numericVal);
                      }}
                      className="w-24 bg-white dark:bg-slate-800/95 border border-slate-300 dark:border-blue-400/40 rounded-lg px-2 py-1 text-xs font-mono font-extrabold text-blue-600 dark:text-white text-right tabular-nums focus:outline-none focus:border-amber-400"
                    />
                  </div>
                </div>

                <input
                  type="range"
                  min={sliderCfg.minRate}
                  max={effectiveMaxRate}
                  step={sliderCfg.step}
                  value={Math.min(currentRate, effectiveMaxRate)}
                  onChange={(e) =>
                    handleTceChange(activeSimulatorQuarter, vessel.type, e.target.value)
                  }
                  className="w-full accent-amber-400 cursor-pointer"
                />

                <div
                  translate="no"
                  className="flex items-center justify-between text-[10px] font-mono text-slate-400"
                >
                  <span>{sliderCfg.minLabel}</span>
                  <span className="text-blue-500 dark:text-blue-300 font-bold">
                    Base: {formatCurrency(defaultRateForQ)}/{sliderCfg.unitLabel}
                    {Math.abs(diffPct) >= 0.5 && (
                      <span
                        className={`ml-1 ${
                          diffPct > 0 ? "text-emerald-400" : "text-rose-400"
                        }`}
                      >
                        ({diffPct > 0 ? "+" : ""}
                        {diffPct.toFixed(0)}%)
                      </span>
                    )}
                  </span>
                  <span>{effectiveMaxLabel}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* TABLA PRINCIPAL DE DESGLOSE OPERATIVO Y VALORACIÓN */}
      <div className="bg-white dark:bg-[#0A1628] border border-slate-200 dark:border-blue-400/20 rounded-2xl overflow-hidden shadow-[0_14px_35px_rgba(2,12,27,0.4)]">
        <div className="w-full overflow-x-auto">
          <table className="w-full min-w-[760px] table-fixed text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100 dark:bg-[#050E1C] border-b border-slate-200 dark:border-blue-400/20 text-slate-700 dark:text-slate-200 font-black uppercase text-[10px] sm:text-[11px]">
                <th className="w-[35%] py-3.5 px-3 sm:px-4 tracking-wider">
                  OPERATING &amp; VALUATION BREAKDOWN
                </th>
                {quarters.map((q) => (
                  <th
                    key={q}
                    translate="no"
                    className="w-[13%] py-3.5 px-2 text-right font-mono tabular-nums"
                  >
                    {q}
                  </th>
                ))}
                <th
                  translate="no"
                  className="w-[13%] py-3.5 px-3 text-right font-mono tabular-nums bg-amber-400/15 text-amber-700 dark:text-amber-300 border-l border-amber-400/20"
                >
                  NTM (12M)
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/70 font-mono tabular-nums text-[11px] sm:text-xs">
              {/* BLOQUE: DYNAMIC BALANCE SHEET, NAV & NTM MULTIPLES */}
              <tr className="bg-slate-100/90 dark:bg-[#0F223D]">
                <td
                  colSpan={2 + quarters.length}
                  className="py-2.5 px-3 sm:px-4 font-sans font-black text-[10px] uppercase tracking-[0.15em] text-blue-700 dark:text-blue-300"
                >
                  {showNav ? (
                    <>
                      DYNAMIC BALANCE SHEET, <span translate="no">NAV</span> &amp;{" "}
                      <span translate="no">NTM</span> MULTIPLES
                    </>
                  ) : (
                    <>
                      DYNAMIC BALANCE SHEET &amp; <span translate="no">NTM</span> MULTIPLES
                    </>
                  )}
                </td>
              </tr>

              {/* Adjusted Fleet Value (solo si showNav = 1) */}
              {showNav && (
                <tr className="hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-colors">
                  <td className="py-2.5 px-3 sm:px-4 font-sans text-slate-600 dark:text-slate-300">
                    Adjusted Fleet Value
                    {fleetAdjCoeff !== 1 && (
                      <span translate="no" className="ml-1.5 text-[10px] font-mono font-bold text-amber-400">
                        (×{fleetAdjCoeff} - D&amp;A + CAPEX)
                      </span>
                    )}
                  </td>
                  {quarters.map((q) => (
                    <td
                      key={q}
                      translate="no"
                      className="py-2.5 px-2 text-right text-slate-600 dark:text-slate-300 whitespace-nowrap"
                    >
                      {formatMillions(modelResults.byQuarter[q]?.adjustedFleetValue)}
                    </td>
                  ))}
                  <td
                    translate="no"
                    className="py-2.5 px-3 text-right bg-amber-400/[0.04] border-l border-amber-400/10 text-slate-700 dark:text-slate-200 whitespace-nowrap"
                  >
                    {formatMillions(modelResults.ntm.endFleetValue)}
                  </td>
                </tr>
              )}

              {/* (-) Total Debt */}
              <tr className="hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-colors">
                <td className="py-2.5 px-3 sm:px-4 font-sans text-slate-600 dark:text-slate-300">
                  (-) Total Debt (Rolling Balance)
                </td>
                {quarters.map((q) => (
                  <td
                    key={q}
                    translate="no"
                    className="py-2.5 px-2 text-right text-slate-600 dark:text-slate-300 whitespace-nowrap"
                  >
                    {formatMillions(modelResults.byQuarter[q]?.endDebt)}
                  </td>
                ))}
                <td
                  translate="no"
                  className="py-2.5 px-3 text-right bg-amber-400/[0.04] border-l border-amber-400/10 text-slate-700 dark:text-slate-200 whitespace-nowrap"
                >
                  {formatMillions(modelResults.ntm.endDebt)}
                </td>
              </tr>

              {/* (+) Cash & Equivalents */}
              <tr className="hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-colors">
                <td className="py-2.5 px-3 sm:px-4 font-sans text-slate-600 dark:text-slate-300">
                  (+) Cash &amp; Equivalents (Rolling Balance)
                </td>
                {quarters.map((q) => (
                  <td
                    key={q}
                    translate="no"
                    className="py-2.5 px-2 text-right text-slate-600 dark:text-slate-300 whitespace-nowrap"
                  >
                    {formatMillions(modelResults.byQuarter[q]?.endCash)}
                  </td>
                ))}
                <td
                  translate="no"
                  className="py-2.5 px-3 text-right bg-amber-400/[0.04] border-l border-amber-400/10 text-slate-700 dark:text-slate-200 whitespace-nowrap"
                >
                  {formatMillions(modelResults.ntm.endCash)}
                </td>
              </tr>

              {/* Net Assets & NAV per Diluted Share (solo si showNav = 1) */}
              {showNav && (
                <>
                  {/* Net Assets */}
                  <tr className="hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-colors">
                    <td className="py-2.5 px-3 sm:px-4 font-sans text-slate-600 dark:text-slate-300">
                      Net Assets (Fleet - Debt + Cash + <span translate="no">WC</span> + Scrubbers)
                    </td>
                    {quarters.map((q) => (
                      <td
                        key={q}
                        translate="no"
                        className="py-2.5 px-2 text-right text-slate-600 dark:text-slate-300 whitespace-nowrap"
                      >
                        {formatMillions(modelResults.byQuarter[q]?.netAssets)}
                      </td>
                    ))}
                    <td
                      translate="no"
                      className="py-2.5 px-3 text-right bg-amber-400/[0.04] border-l border-amber-400/10 text-slate-700 dark:text-slate-200 whitespace-nowrap"
                    >
                      {formatMillions(modelResults.ntm.endNetAssets)}
                    </td>
                  </tr>

                  {/* NAV per Diluted Share */}
                  <tr className="hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-colors font-bold text-slate-900 dark:text-white">
                    <td
                      translate="no"
                      className="py-2.5 px-3 sm:px-4 font-sans font-bold text-slate-900 dark:text-white"
                    >
                      NAV / Diluted Share ({stockCurrency})
                    </td>
                    {quarters.map((q) => (
                      <td
                        key={q}
                        translate="no"
                        className="py-2.5 px-2 text-right font-bold text-slate-900 dark:text-white whitespace-nowrap"
                      >
                        {formatSharePrice(modelResults.byQuarter[q]?.navPerShare || 0, stockCurrency)}
                      </td>
                    ))}
                    <td
                      translate="no"
                      className="py-2.5 px-3 text-right font-bold bg-amber-400/[0.06] border-l border-amber-400/10 text-slate-900 dark:text-white whitespace-nowrap"
                    >
                      {formatSharePrice(modelResults.ntm.endNavPerShare, stockCurrency)}
                    </td>
                  </tr>
                </>
              )}

              {/* Projected Dividend / Share */}
              <tr className="hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-colors font-bold text-slate-900 dark:text-white">
                <td className="py-2.5 px-3 sm:px-4 font-sans font-bold text-slate-900 dark:text-white">
                  Projected Dividend / Share (<span translate="no">{stockCurrency}</span>)
                </td>
                {quarters.map((q) => (
                  <td
                    key={q}
                    translate="no"
                    className="py-2.5 px-2 text-right font-bold text-slate-900 dark:text-white whitespace-nowrap"
                  >
                    {formatSharePrice(
                      modelResults.byQuarter[q]?.declaredDividendPerShare || 0,
                      stockCurrency
                    )}
                  </td>
                ))}
                <td
                  translate="no"
                  className="py-2.5 px-3 text-right font-bold bg-amber-400/[0.06] border-l border-amber-400/10 text-slate-900 dark:text-white whitespace-nowrap"
                >
                  {formatSharePrice(modelResults.ntm.ntmDividendsDeclaredPerShare, stockCurrency)}
                </td>
              </tr>

              {/* BLOQUE EN VERDE: P/NAV (solo si showNav = 1) */}
              {showNav && (
                <tr className="bg-emerald-500/10 dark:bg-emerald-500/15 border-t border-emerald-500/30 font-bold text-emerald-700 dark:text-emerald-400">
                  <td
                    translate="no"
                    className="py-3 px-3 sm:px-4 font-sans font-bold text-emerald-700 dark:text-emerald-400"
                  >
                    P / NAV (Share Price / NAV)
                  </td>
                  {quarters.map((q) => {
                    const pnav = modelResults.byQuarter[q]?.priceToNav ?? null;
                    return (
                      <td
                        key={q}
                        translate="no"
                        className="py-3 px-2 text-right font-bold text-emerald-700 dark:text-emerald-400"
                      >
                        {pnav !== null ? `${pnav.toFixed(2)}x` : "N/A"}
                      </td>
                    );
                  })}
                  <td
                    translate="no"
                    className="py-3 px-3 text-right font-black text-emerald-700 dark:text-emerald-300 bg-emerald-500/20 border-l border-emerald-500/25"
                  >
                    {modelResults.ntm.endPriceToNav !== null
                      ? `${modelResults.ntm.endPriceToNav.toFixed(2)}x`
                      : "N/A"}
                  </td>
                </tr>
              )}

              {/* MÚLTIPLOS NTM (12M) */}
              <tr
                className={`${
                  !showNav ? "border-t border-slate-200 dark:border-slate-800" : ""
                } font-bold`}
              >
                <td
                  translate="no"
                  className="py-3 px-3 sm:px-4 font-sans font-bold text-emerald-700 dark:text-emerald-400"
                >
                  Projected Dividend Yield (NTM)
                </td>
                {quarters.map((q) => (
                  <td
                    key={q}
                    className="py-3 px-2 text-right bg-slate-100/75 dark:bg-[#050C17]/85 text-slate-300 dark:text-slate-700 select-none"
                  >
                    &bull;
                  </td>
                ))}
                <td
                  translate="no"
                  className="py-3 px-3 text-right font-black text-emerald-700 dark:text-emerald-300 bg-emerald-500/15 dark:bg-emerald-500/20 border-l border-emerald-500/30 text-sm"
                >
                  {modelResults.ntm.ntmDividendYieldPct.toFixed(1)}%
                </td>
              </tr>

              <tr className="font-bold">
                <td
                  translate="no"
                  className="py-3 px-3 sm:px-4 font-sans font-bold text-emerald-700 dark:text-emerald-400"
                >
                  Adjusted PER (NTM)
                </td>
                {quarters.map((q) => (
                  <td
                    key={q}
                    className="py-3 px-2 text-right bg-slate-100/75 dark:bg-[#050C17]/85 text-slate-300 dark:text-slate-700 select-none"
                  >
                    &bull;
                  </td>
                ))}
                <td
                  translate="no"
                  title={perTooltip}
                  className={`py-3 px-3 text-right font-black border-l text-sm ${
                    modelResults.ntm.ntmAdjPerNeg
                      ? "bg-slate-200/70 dark:bg-slate-800/80 border-slate-300 dark:border-slate-700 text-slate-500 dark:text-slate-400 cursor-help"
                      : "bg-emerald-500/15 dark:bg-emerald-500/20 border-emerald-500/30 text-emerald-700 dark:text-emerald-300"
                  }`}
                >
                  {perDisplay}
                </td>
              </tr>

              <tr className="font-bold">
                <td
                  translate="no"
                  className="py-3 px-3 sm:px-4 font-sans font-bold text-emerald-700 dark:text-emerald-400"
                >
                  Adjusted EV / EBITDA (NTM)
                </td>
                {quarters.map((q) => (
                  <td
                    key={q}
                    className="py-3 px-2 text-right bg-slate-100/75 dark:bg-[#050C17]/85 text-slate-300 dark:text-slate-700 select-none"
                  >
                    &bull;
                  </td>
                ))}
                <td
                  translate="no"
                  title={evEbitdaTooltip}
                  className={`py-3 px-3 text-right font-black border-l text-sm ${
                    modelResults.ntm.ntmAdjEvEbitdaNeg
                      ? "bg-slate-200/70 dark:bg-slate-800/80 border-slate-300 dark:border-slate-700 text-slate-500 dark:text-slate-400 cursor-help"
                      : "bg-emerald-500/15 dark:bg-emerald-500/20 border-emerald-500/30 text-emerald-700 dark:text-emerald-300"
                  }`}
                >
                  {evEbitdaDisplay}
                </td>
              </tr>

              <tr className="font-bold">
                <td
                  translate="no"
                  className="py-3 px-3 sm:px-4 font-sans font-bold text-emerald-700 dark:text-emerald-400"
                >
                  Adjusted P / FCF (NTM)
                </td>
                {quarters.map((q) => (
                  <td
                    key={q}
                    className="py-3 px-2 text-right bg-slate-100/75 dark:bg-[#050C17]/85 text-slate-300 dark:text-slate-700 select-none"
                  >
                    &bull;
                  </td>
                ))}
                <td
                  translate="no"
                  title={pfcfTooltip}
                  className={`py-3 px-3 text-right font-black border-l text-sm ${
                    modelResults.ntm.ntmAdjPFcfNeg
                      ? "bg-slate-200/70 dark:bg-slate-800/80 border-slate-300 dark:border-slate-700 text-slate-500 dark:text-slate-400 cursor-help"
                      : "bg-emerald-500/15 dark:bg-emerald-500/20 border-emerald-500/30 text-emerald-700 dark:text-emerald-300"
                  }`}
                >
                  {pfcfDisplay}
                </td>
              </tr>

              {/* Adjusted EBITDA */}
              <tr className="bg-slate-50/80 dark:bg-[#0D1E36] font-bold text-slate-900 dark:text-white border-t-2 border-slate-300 dark:border-blue-400/25">
                <td
                  translate="no"
                  className="py-3 px-3 sm:px-4 font-sans font-bold text-slate-900 dark:text-white"
                >
                  Adjusted EBITDA
                </td>
                {quarters.map((q) => (
                  <td
                    key={q}
                    translate="no"
                    className="py-3 px-2 text-right font-bold text-slate-900 dark:text-white whitespace-nowrap"
                  >
                    {formatMillions(modelResults.byQuarter[q]?.ebitda)}
                  </td>
                ))}
                <td
                  translate="no"
                  className="py-3 px-3 text-right font-black bg-amber-400/10 border-l border-amber-400/20 text-slate-900 dark:text-amber-300 whitespace-nowrap"
                >
                  {formatMillions(modelResults.ntm.ntmEbitda)}
                </td>
              </tr>

              {/* Adjusted Net Income */}
              <tr className="bg-slate-50 dark:bg-[#0D1E36] font-bold text-slate-900 dark:text-white border-b-2 border-slate-300 dark:border-blue-400/25">
                <td className="py-3 px-3 sm:px-4 font-sans font-bold text-slate-900 dark:text-white">
                  Adjusted Net Income
                </td>
                {quarters.map((q) => (
                  <td
                    key={q}
                    translate="no"
                    className="py-3 px-2 text-right font-bold text-slate-900 dark:text-white whitespace-nowrap"
                  >
                    {formatMillions(modelResults.byQuarter[q]?.netIncome || 0)}
                  </td>
                ))}
                <td
                  translate="no"
                  className="py-3 px-3 text-right font-black bg-amber-400/10 border-l border-amber-400/20 text-slate-900 dark:text-amber-300 whitespace-nowrap"
                >
                  {formatMillions(modelResults.ntm.ntmNetIncome)}
                </td>
              </tr>

              {/* BLOQUE DE FLOTA: DÍAS/TCE, VOLUMEN TEUs O VOLUMEN CBMs */}
              <tr className="bg-slate-100/90 dark:bg-[#0F223D]">
                <td
                  colSpan={2 + quarters.length}
                  className="py-2.5 px-3 sm:px-4 font-sans font-black text-[10px] uppercase tracking-[0.15em] text-blue-700 dark:text-blue-300"
                >
                  {fleetRateMode === "cbm" ? (
                    <>
                      FLEET VOLUME (<span translate="no">CBMs</span>) &amp; FREIGHT REVENUES
                    </>
                  ) : fleetRateMode === "container" ? (
                    <>
                      FLEET VOLUME (<span translate="no">TEUs</span>) &amp; FREIGHT REVENUES
                    </>
                  ) : (
                    <>
                      FLEET OPERATING DAYS &amp; <span translate="no">TCE</span> REVENUES
                    </>
                  )}
                </td>
              </tr>

              {(company.vesselTypes || []).map((vessel) => {
                const sliderCfg = getSliderConfig(vessel, company.segment);
                const totalNtmUnits = quarters.reduce(
                  (acc, q) => acc + (vessel.daysByQuarter?.[q] || 0),
                  0
                );
                return (
                  <tr
                    key={`days-${vessel.type}`}
                    className="hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-colors"
                  >
                    <td className="py-2.5 px-3 sm:px-4 font-sans text-slate-700 dark:text-slate-300">
                      <span
                        translate="no"
                        className="font-bold text-slate-900 dark:text-white"
                      >
                        {vessel.type}
                      </span>{" "}
                      —{" "}
                      {sliderCfg.isVolumeUnit ? (
                        <>
                          Volume &amp; <span translate="no">$/{sliderCfg.unitLabel}</span>
                        </>
                      ) : (
                        <>
                          Days &amp; <span translate="no">TCE</span>
                        </>
                      )}
                    </td>
                    {quarters.map((q) => {
                      const qRate =
                        tceByQuarter[q]?.[vessel.type] ??
                        vessel.defaultTceByQuarter?.[q] ??
                        0;
                      const qUnits = vessel.daysByQuarter?.[q] || 0;
                      const qCount = vessel.countByQuarter?.[q] || 0;
                      return (
                        <td
                          key={q}
                          translate="no"
                          className="py-2.5 px-2 text-right text-slate-600 dark:text-slate-400 whitespace-nowrap"
                        >
                          <span className="block text-[10px] text-blue-600 dark:text-amber-300 font-mono font-semibold">
                            {sliderCfg.isVolumeUnit
                              ? `$${Math.round(qRate).toLocaleString("en-US")}/${sliderCfg.unitLabel} (${qCount}v)`
                              : `$${(qRate / 1000).toFixed(1)}k/d (${qCount}v)`}
                          </span>
                          {qUnits.toLocaleString("en-US")}{" "}
                          {sliderCfg.isVolumeUnit ? `${sliderCfg.unitLabel}s` : "d"}
                        </td>
                      );
                    })}
                    <td
                      translate="no"
                      className="py-2.5 px-3 text-right font-semibold bg-amber-400/[0.04] border-l border-amber-400/10 text-slate-700 dark:text-slate-200 whitespace-nowrap"
                    >
                      {totalNtmUnits.toLocaleString("en-US")}{" "}
                      {sliderCfg.isVolumeUnit ? `${sliderCfg.unitLabel}s` : "d"}
                    </td>
                  </tr>
                );
              })}

              <tr className="bg-slate-50 dark:bg-[#0D1E36] font-bold text-slate-900 dark:text-white border-t border-slate-300 dark:border-blue-400/25">
                <td className="py-3 px-3 sm:px-4 font-sans font-black">
                  {fleetRateMode !== "day" ? (
                    <>
                      Total Freight &amp; <span translate="no">TCE</span> Revenues
                    </>
                  ) : (
                    <>
                      Total <span translate="no">TCE</span> Revenues
                    </>
                  )}
                </td>
                {quarters.map((q) => (
                  <td
                    key={q}
                    translate="no"
                    className="py-3 px-2 text-right text-blue-600 dark:text-blue-300 font-bold whitespace-nowrap"
                  >
                    {formatMillions(modelResults.byQuarter[q]?.quarterRevenue)}
                  </td>
                ))}
                <td
                  translate="no"
                  className="py-3 px-3 text-right bg-amber-400/10 border-l border-amber-400/20 text-blue-700 dark:text-amber-300 font-black whitespace-nowrap"
                >
                  {formatMillions(modelResults.ntm.ntmRevenues)}
                </td>
              </tr>

              {/* BLOQUE: NAV SENSITIVE (solo si showNav = 1) */}
              {showNav && (
                <>
                  <tr className="bg-slate-100/90 dark:bg-[#0F223D] border-t-2 border-slate-300 dark:border-blue-400/25">
                    <td
                      colSpan={2 + quarters.length}
                      className="py-2.5 px-3 sm:px-4 font-sans font-black text-[10px] uppercase tracking-[0.15em] text-blue-700 dark:text-blue-300"
                    >
                      <span translate="no">NAV</span> SENSITIVE — ADJUSTED FLEET VALUE SHOCKS &amp; IMPLIED{" "}
                      <span translate="no">P / NAV</span>
                    </td>
                  </tr>
                  {NAV_SENSITIVITY_SHOCKS.map((shock) => {
                    const isDownside = shock.pct < 0;
                    const endSens = modelResults.ntm.endSensitivityByShock?.[shock.key] || {};
                    const endPnavText =
                      endSens.priceToNav !== null && endSens.priceToNav !== undefined
                        ? `${endSens.priceToNav.toFixed(2)}x`
                        : endSens.isNegativeNav
                        ? "Neg."
                        : "N/A";
                    return (
                      <tr
                        key={`nav-sens-${shock.key}`}
                        className="hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-colors"
                      >
                        <td className="py-2.5 px-3 sm:px-4 font-sans text-slate-700 dark:text-slate-300">
                          <span
                            translate="no"
                            className={`inline-block w-12 text-center font-mono font-extrabold text-[11px] px-1.5 py-0.5 rounded mr-2 ${
                              isDownside
                                ? "bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/25"
                                : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/25"
                            }`}
                          >
                            {shock.label}
                          </span>
                          <span className="font-semibold text-slate-800 dark:text-slate-200">
                            Fleet Value (<span translate="no">{shock.label}</span>)
                          </span>
                          <span className="block text-[10px] text-slate-400 mt-0.5 pl-14">
                            Implied <span translate="no">NAV / Share</span> &amp;{" "}
                            <span translate="no">P / NAV</span>
                          </span>
                        </td>
                        {quarters.map((q) => {
                          const sens =
                            modelResults.byQuarter[q]?.sensitivityByShock?.[shock.key] || {};
                          const qPnavText =
                            sens.priceToNav !== null && sens.priceToNav !== undefined
                              ? `${sens.priceToNav.toFixed(2)}x`
                              : sens.isNegativeNav
                              ? "Neg."
                              : "N/A";
                          return (
                            <td
                              key={`${shock.key}-${q}`}
                              translate="no"
                              className="py-2.5 px-2 text-right text-slate-600 dark:text-slate-300 whitespace-nowrap"
                            >
                              <span className="block text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                                {formatMillions(sens.fleetValue)}
                              </span>
                              <span
                                className={`font-bold ${
                                  sens.isNegativeNav
                                    ? "text-slate-400"
                                    : isDownside
                                    ? "text-rose-600 dark:text-rose-400"
                                    : "text-emerald-700 dark:text-emerald-400"
                                }`}
                              >
                                {formatSharePrice(sens.navPerShare || 0, stockCurrency)} ({qPnavText})
                              </span>
                            </td>
                          );
                        })}
                        <td
                          translate="no"
                          className="py-2.5 px-3 text-right bg-amber-400/[0.04] border-l border-amber-400/10 text-slate-700 dark:text-slate-200 whitespace-nowrap"
                        >
                          <span className="block text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                            {formatMillions(endSens.fleetValue)}
                          </span>
                          <span
                            className={`font-black ${
                              endSens.isNegativeNav
                                ? "text-slate-400"
                                : isDownside
                                ? "text-rose-600 dark:text-rose-400"
                                : "text-emerald-700 dark:text-emerald-300"
                            }`}
                          >
                            {formatSharePrice(endSens.navPerShare || 0, stockCurrency)} ({endPnavText})
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function KpiCard({
  label,
  value,
  noTranslateLabel = false,
  highlight = false,
  isGold = false,
  isNegative = false,
  tooltip = undefined,
}) {
  const topLineGradient = isGold
    ? "via-amber-400"
    : isNegative
    ? "via-slate-400"
    : highlight
    ? "via-emerald-400"
    : "via-blue-400";

  const valueColor = isGold
    ? "text-amber-600 dark:text-amber-400"
    : isNegative
    ? "text-slate-500 dark:text-slate-400"
    : highlight
    ? "text-emerald-600 dark:text-emerald-400"
    : "text-slate-900 dark:text-white";

  return (
    <div
      title={tooltip}
      className={`relative overflow-hidden bg-white dark:bg-gradient-to-b dark:from-[#0E1E36] dark:to-[#091426] border border-slate-200 dark:border-blue-400/20 hover:border-amber-400/50 rounded-2xl p-4 text-center shadow-sm hover:shadow-[0_12px_28px_rgba(2,12,27,0.45)] hover:-translate-y-0.5 transition-all duration-200 flex flex-col justify-center ${
        tooltip ? "cursor-help" : ""
      }`}
    >
      <div
        className={`absolute inset-x-4 top-0 h-[2px] bg-gradient-to-r from-transparent ${topLineGradient} to-transparent opacity-80`}
      />
      <div
        translate={noTranslateLabel ? "no" : undefined}
        className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5 leading-snug"
      >
        {label}
      </div>
      <div
        translate="no"
        className={`text-lg sm:text-xl font-black tracking-tight tabular-nums ${valueColor}`}
      >
        {value}
      </div>
    </div>
  );
}