// src/app/dashboard/shipping/[ticker]/page.jsx
"use client";
import React, { useState, useEffect, useMemo, useRef } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { useLanguage } from "@/context/LanguageContext";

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

function formatFilingDate(rawDate) {
  if (!rawDate) return "";
  return String(rawDate).slice(0, 10);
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

function formatCompanyName(rawName = "") {
  return String(rawName || "")
    .replace(/H[\uFFFD?]EGH/g, "HÖEGH")
    .replace(/H[\uFFFD?]egh/gi, "Höegh")
    .replace(/\uFFFD/g, "'")
    .replace(/[\u2018\u2019\u00B4`]/g, "'")
    .trim();
}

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
  const { lang, t } = useLanguage();
  const S = t.shippingDetail;
  const isEs = lang === "es";

  const [company, setCompany] = useState(null);
  const [loadingDb, setLoadingDb] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [tceByQuarter, setTceByQuarter] = useState({});
  const [activeSimulatorQuarter, setActiveSimulatorQuarter] = useState("");
  const [mobileTableQuarter, setMobileTableQuarter] = useState("");

  // Estados para Informes SEC EDGAR / Oslo Børs NewsWeb y Alertas por Email
  const [filings, setFilings] = useState([]);
  const [hasSecCoverage, setHasSecCoverage] = useState(false);
  const [filingSource, setFilingSource] = useState("SEC");
  const [loadingFilings, setLoadingFilings] = useState(true);
  const [filingsFilter, setFilingsFilter] = useState("important"); // "important" | "all"
  const [alertState, setAlertState] = useState({
    authenticated: false,
    subscribed: false,
    onlyImportant: true,
  });
  const [alertMenuOpen, setAlertMenuOpen] = useState(false);
  const [savingAlert, setSavingAlert] = useState(false);
  const [alertFeedback, setAlertFeedback] = useState("");
  const alertMenuRef = useRef(null);
  const isNewsWeb = filingSource === "NEWSWEB";

  useEffect(() => {
    const handleOutside = (e) => {
      if (alertMenuRef.current && !alertMenuRef.current.contains(e.target)) {
        setAlertMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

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
              setMobileTableQuarter(dbData.quarters[0]);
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

    async function fetchCompanyFilings() {
      setLoadingFilings(true);
      try {
        const res = await fetch(`/api/shipping/${tickerParam}/filings?limit=25`, {
          cache: "no-store",
        });
        if (res.ok && isMounted) {
          const json = await res.json();
          setHasSecCoverage(Boolean(json.hasSecCoverage));
          setFilingSource(json.filingSource || "SEC");
          setFilings(Array.isArray(json.filings) ? json.filings : []);
          if (json.alert) {
            setAlertState({
              authenticated: Boolean(json.alert.authenticated),
              subscribed: Boolean(json.alert.subscribed),
              onlyImportant:
                json.alert.onlyImportant === undefined
                  ? true
                  : Boolean(json.alert.onlyImportant),
            });
          }
        }
      } catch (err) {
        console.error("Error cargando informes oficiales:", err);
      } finally {
        if (isMounted) setLoadingFilings(false);
      }
    }

    fetchShippingCompany();
    fetchCompanyFilings();

    return () => {
      isMounted = false;
    };
  }, [tickerParam]);

  const handleSaveAlert = async (enabled, onlyImportant = true) => {
    if (!tickerParam || savingAlert) return;
    setSavingAlert(true);
    setAlertFeedback("");
    try {
      const res = await fetch(`/api/shipping/${tickerParam}/alert`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled, onlyImportant }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok) {
        setAlertState((prev) => ({
          ...prev,
          subscribed: Boolean(data.subscribed),
          onlyImportant: Boolean(data.onlyImportant),
        }));
        setAlertFeedback(
          data.subscribed
            ? isEs
              ? "Alerta activada"
              : "Alert enabled"
            : isEs
            ? "Alerta desactivada"
            : "Alert disabled"
        );
        setTimeout(() => setAlertFeedback(""), 2800);
      } else {
        setAlertFeedback(
          data.error || (isEs ? "No se pudo actualizar" : "Could not update")
        );
        setTimeout(() => setAlertFeedback(""), 3500);
      }
    } catch (err) {
      setAlertFeedback(isEs ? "Error de red" : "Network error");
      setTimeout(() => setAlertFeedback(""), 3500);
    } finally {
      setSavingAlert(false);
    }
  };

  const visibleFilings = useMemo(() => {
    if (filingsFilter === "all") return filings;
    const importantOnly = filings.filter((f) => f.is_important);
    return importantOnly.length > 0 ? importantOnly : filings;
  }, [filings, filingsFilter]);

  const quarters = company?.quarters || [];
  const firstQuarterShort = formatShortQuarter(quarters[0]);
  const stockCurrency = String(company?.currency || "USD").trim().toUpperCase();
  const isNonUsd = stockCurrency !== "USD";
  const fxRate = isNonUsd && Number(company?.fxRate) > 0 ? Number(company.fxRate) : 1;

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

  const showNav = useMemo(() => {
    if (!company) return true;
    const rawFlag = company.showNav !== undefined ? company.showNav : company.show_nav;
    if (rawFlag === undefined || rawFlag === null || rawFlag === "") return true;
    return Number(rawFlag) !== 0 && rawFlag !== false;
  }, [company]);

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
      <div className="w-full min-w-0 space-y-6 max-w-7xl mx-auto pb-12">
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#07162C] via-[#0B2142] to-[#07162C] border border-blue-400/25 p-5 sm:p-6 shadow-lg flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-blue-300 block mb-1">
              {S.loadingBadge}
            </span>
            <h1 className="text-xl sm:text-2xl font-black tracking-tight text-white uppercase italic">
              {tickerParam}
            </h1>
          </div>
          <Link
            href="/dashboard/shipping"
            className="px-3.5 py-2 rounded-xl bg-white/[0.05] border border-white/10 text-xs font-bold text-slate-300 hover:text-white uppercase tracking-wider transition-colors"
          >
            &larr; {S.backToDirectory}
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
            {S.loadingModelText.replace("{ticker}", tickerParam)}
          </p>
        </div>
      </div>
    );
  }

  if (notFound || !company || !modelResults.ntm) {
    return (
      <div className="w-full min-w-0 space-y-6 max-w-7xl mx-auto pb-12">
        <div className="bg-[#0B192E] border border-blue-400/20 rounded-2xl p-8 text-center shadow-lg space-y-4">
          <h1 className="text-xl font-black text-white uppercase">
            {S.notFoundTitle.replace("{ticker}", tickerParam)}
          </h1>
          <p className="text-xs text-slate-400">{S.notFoundDesc}</p>
          <Link
            href="/dashboard/shipping"
            className="inline-block px-5 py-2.5 rounded-xl bg-amber-400 text-slate-950 text-xs font-extrabold uppercase tracking-wider hover:bg-amber-300 transition-colors"
          >
            &larr; {S.backToDirectory}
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
  const perTooltip = modelResults.ntm.ntmAdjPerNeg ? S.perTooltipNeg : undefined;
  const evEbitdaDisplay =
    modelResults.ntm.ntmAdjEvEbitda !== null
      ? `${modelResults.ntm.ntmAdjEvEbitda.toFixed(1)}x`
      : modelResults.ntm.ntmAdjEvEbitdaNeg
      ? "Neg."
      : "N/A";
  const evEbitdaTooltip = modelResults.ntm.ntmAdjEvEbitdaNeg ? S.evEbitdaTooltipNeg : undefined;
  const pfcfDisplay =
    modelResults.ntm.ntmAdjPFcf !== null
      ? `${modelResults.ntm.ntmAdjPFcf.toFixed(1)}x`
      : modelResults.ntm.ntmAdjPFcfNeg
      ? "Neg."
      : "N/A";
  const pfcfTooltip = modelResults.ntm.ntmAdjPFcfNeg ? S.pfcfTooltipNeg : undefined;
  const selectedMobileQ = mobileTableQuarter || quarters[0];
  const qData = modelResults.byQuarter[selectedMobileQ] || {};
  const pnavMobile = qData.priceToNav ?? null;

  return (
    <div className="w-full min-w-0 space-y-5 sm:space-y-6 max-w-7xl mx-auto animate-fade-in pb-12 font-sans">
      {/* CABECERA INSTITUTIONAL COMMAND CENTER */}
      <div className="relative rounded-2xl bg-gradient-to-r from-[#07162C] via-[#0B2142] to-[#07162C] border border-blue-400/25 p-4 sm:p-6 shadow-[0_16px_40px_rgba(2,12,27,0.5)]">
        <div className="absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-amber-400/75 to-transparent pointer-events-none" />
        <div
          className="absolute inset-0 rounded-2xl opacity-[0.05] pointer-events-none"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(148, 163, 184, 0.5) 1px, transparent 1px), linear-gradient(to bottom, rgba(148, 163, 184, 0.5) 1px, transparent 1px)",
            backgroundSize: "32px 32px",
          }}
        />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
              <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.2em] text-blue-300">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                <span>{S.headerBadge}</span>
              </span>
              {company.segment && (
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-blue-500/15 text-blue-200 border border-blue-400/30">
                  {company.segment}
                </span>
              )}
              <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-amber-400/15 text-amber-300 border border-amber-400/30">
                {stockCurrency}
              </span>
            </div>
            <h1
              translate="no"
              className="notranslate text-xl sm:text-2xl md:text-3xl font-[900] tracking-tight text-white normal-case leading-tight break-words"
            >
              {formatCompanyName(company.name)}{" "}
              <span className="text-amber-400 font-mono text-lg sm:text-2xl">
                ({company.ticker})
              </span>
            </h1>
            {isNonUsd && (
              <div className="mt-2.5 inline-flex flex-wrap items-center gap-2 px-3 py-1 rounded-lg bg-amber-400/10 border border-amber-400/30 text-amber-200 text-[11px] font-semibold">
                <span>
                  {S.fxApplied}{" "}
                  <strong className="font-mono text-amber-300">
                    1 USD = {fxRate.toFixed(4)} {stockCurrency}
                  </strong>
                </span>
                <span className="text-[10px] text-slate-300">
                  ({S.fxFinancialsIn} USD • {S.fxShareMetricsIn} {stockCurrency})
                </span>
              </div>
            )}
          </div>
          {/* BOTONES DE ACCIÓN EN CABECERA: ALERTA EMAIL (SEC / OSLO BØRS) + VOLVER */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {hasSecCoverage && (
              <div ref={alertMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setAlertMenuOpen((prev) => !prev)}
                  className={`inline-flex items-center gap-2 px-3.5 py-2.5 sm:py-2 rounded-xl border text-xs font-extrabold uppercase tracking-wider transition-all cursor-pointer ${
                    alertState.subscribed
                      ? "bg-amber-400/15 border-amber-400/60 text-amber-300 hover:bg-amber-400/25 shadow-[0_0_20px_rgba(251,191,36,0.15)]"
                      : "bg-white/[0.05] border-white/15 text-slate-200 hover:border-amber-400/50 hover:text-white"
                  }`}
                >
                  <svg
                    className={`w-3.5 h-3.5 ${
                      alertState.subscribed ? "text-amber-400" : "text-slate-400"
                    }`}
                    fill={alertState.subscribed ? "currentColor" : "none"}
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M14.857 17.082a23.848 23.848 0 005.454-1.31A8.967 8.967 0 0118 9.75v-.7V9A6 6 0 006 9v.75a8.967 8.967 0 01-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 01-5.714 0m5.714 0a3 3 0 11-5.714 0"
                    />
                  </svg>
                  <span>
                    {alertState.subscribed
                      ? isEs
                        ? "Alertas Activas"
                        : "Alerts Active"
                      : isNewsWeb
                      ? isEs
                        ? "Alertas Oslo Børs"
                        : "Oslo Børs Alerts"
                      : isEs
                      ? "Alertas SEC"
                      : "SEC Alerts"}
                  </span>
                </button>
                {alertMenuOpen && (
                  <div className="absolute left-0 sm:left-auto sm:right-0 mt-2 w-[min(19rem,calc(100vw-2.5rem))] sm:w-72 rounded-2xl bg-[#09182E] border border-blue-400/35 shadow-[0_20px_50px_rgba(2,12,27,0.85)] p-4 z-50 space-y-3">
                    <div className="flex items-center justify-between border-b border-white/10 pb-2">
                      <span className="text-[11px] font-black uppercase tracking-wider text-white">
                        {isEs
                          ? `Alertas Email · ${company.ticker}`
                          : `Email Alerts · ${company.ticker}`}
                      </span>
                      {alertFeedback && (
                        <span className="text-[10px] font-bold text-emerald-400">
                          {alertFeedback}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-300 leading-relaxed">
                      {isNewsWeb
                        ? isEs
                          ? "Recibe un email automático cada vez que se publique un comunicado oficial en Oslo Børs / NewsWeb."
                          : "Receive an automatic email whenever an official notice is published on Oslo Børs / NewsWeb."
                        : isEs
                        ? "Recibe un email automático cada vez que se publique un informe oficial en la SEC."
                        : "Receive an automatic email whenever an official SEC filing is published."}
                    </p>
                    <div className="space-y-2">
                      <button
                        type="button"
                        disabled={savingAlert}
                        onClick={() => handleSaveAlert(true, true)}
                        className={`w-full text-left px-3 py-2 rounded-xl border text-xs transition-all cursor-pointer ${
                          alertState.subscribed && alertState.onlyImportant
                            ? "bg-amber-400 text-slate-950 border-amber-300 font-extrabold"
                            : "bg-white/[0.04] text-slate-200 border-white/10 hover:border-amber-400/40 font-semibold"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span>
                            {isEs ? "Solo informes relevantes" : "Key filings only"}
                          </span>
                          {alertState.subscribed && alertState.onlyImportant && (
                            <span className="text-[10px] font-black">✓</span>
                          )}
                        </div>
                        <span
                          className={`block text-[10px] mt-0.5 ${
                            alertState.subscribed && alertState.onlyImportant
                              ? "text-slate-800"
                              : "text-slate-400"
                          }`}
                        >
                          {isNewsWeb
                            ? "NEWSWEB, BUYBACK, MAJOR_SH"
                            : "6-K, 20-F, 8-K, 10-Q, 10-K, SC 13D/G"}
                        </span>
                      </button>
                      <button
                        type="button"
                        disabled={savingAlert}
                        onClick={() => handleSaveAlert(true, false)}
                        className={`w-full text-left px-3 py-2 rounded-xl border text-xs transition-all cursor-pointer ${
                          alertState.subscribed && !alertState.onlyImportant
                            ? "bg-amber-400 text-slate-950 border-amber-300 font-extrabold"
                            : "bg-white/[0.04] text-slate-200 border-white/10 hover:border-amber-400/40 font-semibold"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span>
                            {isNewsWeb
                              ? isEs
                                ? "Todos los comunicados"
                                : "All official notices"
                              : isEs
                              ? "Todos los informes SEC"
                              : "All SEC filings"}
                          </span>
                          {alertState.subscribed && !alertState.onlyImportant && (
                            <span className="text-[10px] font-black">✓</span>
                          )}
                        </div>
                        <span
                          className={`block text-[10px] mt-0.5 ${
                            alertState.subscribed && !alertState.onlyImportant
                              ? "text-slate-800"
                              : "text-slate-400"
                          }`}
                        >
                          {isNewsWeb
                            ? isEs
                              ? "Incluye insider trades y avisos rutinarios"
                              : "Includes insider trades & routine notices"
                            : isEs
                            ? "Incluye Form 4, prospectos y avisos menores"
                            : "Includes Form 4, prospectuses & routine notices"}
                        </span>
                      </button>
                    </div>
                    {alertState.subscribed && (
                      <button
                        type="button"
                        disabled={savingAlert}
                        onClick={() => handleSaveAlert(false, true)}
                        className="w-full py-1.5 rounded-lg text-[11px] font-bold text-rose-400 hover:bg-rose-500/10 border border-rose-500/20 transition-colors cursor-pointer"
                      >
                        {isEs ? "Desactivar alertas" : "Turn off alerts"}
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
            <Link
              href="/dashboard/shipping"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 sm:py-2 rounded-xl bg-white/[0.05] hover:bg-amber-400 text-slate-200 hover:text-slate-950 border border-white/15 hover:border-amber-300 text-xs font-extrabold uppercase tracking-wider transition-all shrink-0 cursor-pointer"
            >
              <span>&larr;</span>
              <span>{S.backToShippingDir}</span>
            </Link>
          </div>
        </div>
      </div>

      {/* TOP KPI CARDS DE ALTO IMPACTO */}
      <div
        className={`grid grid-cols-2 ${
          showNav ? "sm:grid-cols-3 lg:grid-cols-6" : "sm:grid-cols-2 lg:grid-cols-4"
        } gap-2.5 sm:gap-3.5`}
      >
        <KpiCard
          label={S.sharePrice}
          value={formatSharePrice(company.sharePrice, stockCurrency)}
          accent="blue"
        />
        {showNav && (
          <>
            <KpiCard
              label={`${firstQuarterShort} NAV / Share`}
              value={formatSharePrice(currentQMetrics.navPerShare, stockCurrency)}
              accent="blue"
            />
            <KpiCard
              label={`${firstQuarterShort} P / NAV`}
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
          value={perDisplay}
          tooltip={perTooltip}
          isNegative={modelResults.ntm.ntmAdjPerNeg}
          highlight
        />
        <KpiCard
          label="NTM Adj. EV / EBITDA"
          value={evEbitdaDisplay}
          tooltip={evEbitdaTooltip}
          isNegative={modelResults.ntm.ntmAdjEvEbitdaNeg}
          highlight
        />
        <KpiCard
          label="NTM Dividend Yield"
          value={`${modelResults.ntm.ntmDividendYieldPct.toFixed(1)}%`}
          highlight
          isGold
        />
      </div>

      {/* 1. DYNAMIC QUARTERLY SIMULATOR */}
      <div className="relative overflow-hidden bg-white dark:bg-gradient-to-b dark:from-[#0D1D35] dark:to-[#081324] border border-slate-200 dark:border-blue-400/25 rounded-2xl p-4 sm:p-6 shadow-[0_14px_35px_rgba(2,12,27,0.4)] space-y-5">
        <div className="absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-blue-400/60 to-transparent pointer-events-none" />
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-white/10 pb-4">
          <div className="min-w-0">
            <div className="flex items-start sm:items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-amber-400 mt-1 sm:mt-0 shrink-0" />
              <span className="text-xs sm:text-sm font-black uppercase tracking-wider text-slate-900 dark:text-white leading-snug">
                {fleetRateMode === "cbm"
                  ? S.simTitleCbm
                  : fleetRateMode === "container"
                  ? S.simTitleContainer
                  : S.simTitleDay}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-300 mt-1">
              {fleetRateMode === "cbm"
                ? S.simDescCbm
                : fleetRateMode === "container"
                ? S.simDescContainer
                : S.simDescDay}
            </p>
          </div>
          <button
            type="button"
            onClick={handleResetRates}
            className="w-full sm:w-auto inline-flex items-center justify-center px-3.5 py-2 sm:py-1.5 rounded-xl bg-blue-50 dark:bg-blue-500/10 hover:bg-amber-400 text-blue-600 dark:text-blue-300 hover:text-slate-950 border border-blue-200 dark:border-blue-400/30 hover:border-amber-300 text-xs font-extrabold uppercase tracking-wider transition-all cursor-pointer shrink-0"
          >
            {S.resetRates}
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 mr-1">
            {S.targetQuarter}
          </span>
          {quarters.map((q) => {
            const isSelected = activeSimulatorQuarter === q;
            return (
              <button
                key={q}
                type="button"
                onClick={() => {
                  setActiveSimulatorQuarter(q);
                  setMobileTableQuarter(q);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-extrabold font-mono transition-all cursor-pointer ${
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
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4 pt-1">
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
                className="min-w-0 bg-slate-50 dark:bg-[#050F1E]/90 border border-slate-200 dark:border-blue-400/20 hover:border-amber-400/50 rounded-2xl p-3.5 sm:p-4 flex flex-col justify-between gap-3 transition-all shadow-inner"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <span className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-tight block break-words">
                      {vessel.type}
                    </span>
                    <span className="block text-[10px] text-slate-500 dark:text-slate-400 font-semibold mt-0.5">
                      {activeSimulatorQuarter}:{" "}
                      {sliderCfg.isVolumeUnit
                        ? `${countInQ}v (${unitsInQ.toLocaleString("en-US")} ${sliderCfg.unitLabel}s)`
                        : `${countInQ} ${S.vesselsWord} (${unitsInQ.toLocaleString("en-US")} d)`}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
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
                      className="w-20 sm:w-24 bg-white dark:bg-slate-800/95 border border-slate-300 dark:border-blue-400/40 rounded-lg px-2 py-1 text-xs font-mono font-extrabold text-blue-600 dark:text-white text-right tabular-nums focus:outline-none focus:border-amber-400"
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
                <div className="flex items-center justify-between gap-1 text-[10px] font-mono text-slate-400">
                  <span className="shrink-0">{sliderCfg.minLabel}</span>
                  <span className="text-blue-500 dark:text-blue-300 font-bold text-center truncate">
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
                  <span className="shrink-0">{effectiveMaxLabel}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* VISTA MÓVIL SIN SCROLL HORIZONTAL (< md) */}
      <div className="md:hidden w-full bg-white dark:bg-[#0A1628] border border-slate-200 dark:border-blue-400/20 rounded-2xl overflow-hidden shadow-[0_14px_35px_rgba(2,12,27,0.4)]">
        <div className="bg-slate-100 dark:bg-[#050E1C] border-b border-slate-200 dark:border-blue-400/20 p-3 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
              {S.tableHeader}
            </span>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {quarters.map((q) => {
              const isActive = selectedMobileQ === q;
              return (
                <button
                  key={`mob-tab-${q}`}
                  type="button"
                  onClick={() => setMobileTableQuarter(q)}
                  className={`py-1.5 px-1 rounded-lg text-[11px] font-mono font-extrabold text-center transition-all cursor-pointer ${
                    isActive
                      ? "bg-amber-400 text-slate-950 shadow-sm"
                      : "bg-white dark:bg-slate-800/90 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-white/10"
                  }`}
                >
                  {formatShortQuarter(q)}
                </button>
              );
            })}
          </div>
        </div>
        <table className="w-full table-fixed text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-50 dark:bg-[#071222] border-b border-slate-200 dark:border-blue-400/20 text-[10px] font-black uppercase">
              <th className="w-[46%] py-2.5 px-3 text-slate-500 dark:text-slate-400">
                {S.metricCol}
              </th>
              <th className="w-[27%] py-2.5 px-2 text-right font-mono text-slate-900 dark:text-white">
                {selectedMobileQ}
              </th>
              <th className="w-[27%] py-2.5 px-3 text-right font-mono bg-amber-400/15 text-amber-700 dark:text-amber-300 border-l border-amber-400/20">
                NTM (12M)
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800/70 font-mono tabular-nums text-[11px]">
            <tr className="bg-slate-100/90 dark:bg-[#0F223D]">
              <td
                colSpan={3}
                className="py-2 px-3 font-sans font-black text-[9px] uppercase tracking-[0.14em] text-blue-700 dark:text-blue-300"
              >
                {showNav ? S.secBalanceNavMob : S.secBalanceNoNavMob}
              </td>
            </tr>
            {showNav && (
              <tr>
                <td className="py-2 px-3 font-sans text-slate-600 dark:text-slate-300 leading-snug">
                  {S.adjFleetValue}
                </td>
                <td className="py-2 px-2 text-right text-slate-600 dark:text-slate-300">
                  {formatMillions(qData.adjustedFleetValue)}
                </td>
                <td className="py-2 px-3 text-right bg-amber-400/[0.04] border-l border-amber-400/10 text-slate-700 dark:text-slate-200">
                  {formatMillions(modelResults.ntm.endFleetValue)}
                </td>
              </tr>
            )}
            <tr>
              <td className="py-2 px-3 font-sans text-slate-600 dark:text-slate-300 leading-snug">
                {S.totalDebtMob}
              </td>
              <td className="py-2 px-2 text-right text-slate-600 dark:text-slate-300">
                {formatMillions(qData.endDebt)}
              </td>
              <td className="py-2 px-3 text-right bg-amber-400/[0.04] border-l border-amber-400/10 text-slate-700 dark:text-slate-200">
                {formatMillions(modelResults.ntm.endDebt)}
              </td>
            </tr>
            <tr>
              <td className="py-2 px-3 font-sans text-slate-600 dark:text-slate-300 leading-snug">
                {S.cashEquivMob}
              </td>
              <td className="py-2 px-2 text-right text-slate-600 dark:text-slate-300">
                {formatMillions(qData.endCash)}
              </td>
              <td className="py-2 px-3 text-right bg-amber-400/[0.04] border-l border-amber-400/10 text-slate-700 dark:text-slate-200">
                {formatMillions(modelResults.ntm.endCash)}
              </td>
            </tr>
            {showNav && (
              <>
                <tr>
                  <td className="py-2 px-3 font-sans text-slate-600 dark:text-slate-300 leading-snug">
                    {S.netAssetsMob}
                  </td>
                  <td className="py-2 px-2 text-right text-slate-600 dark:text-slate-300">
                    {formatMillions(qData.netAssets)}
                  </td>
                  <td className="py-2 px-3 text-right bg-amber-400/[0.04] border-l border-amber-400/10 text-slate-700 dark:text-slate-200">
                    {formatMillions(modelResults.ntm.endNetAssets)}
                  </td>
                </tr>
                <tr className="font-bold text-slate-900 dark:text-white">
                  <td className="py-2.5 px-3 font-sans font-bold">
                    NAV / Share ({stockCurrency})
                  </td>
                  <td className="py-2.5 px-2 text-right font-bold">
                    {formatSharePrice(qData.navPerShare || 0, stockCurrency)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-bold bg-amber-400/[0.06] border-l border-amber-400/10">
                    {formatSharePrice(modelResults.ntm.endNavPerShare, stockCurrency)}
                  </td>
                </tr>
              </>
            )}
            <tr className="font-bold text-slate-900 dark:text-white">
              <td className="py-2.5 px-3 font-sans font-bold leading-snug">
                {S.divShareMob} ({stockCurrency})
              </td>
              <td className="py-2.5 px-2 text-right font-bold">
                {formatSharePrice(qData.declaredDividendPerShare || 0, stockCurrency)}
              </td>
              <td className="py-2.5 px-3 text-right font-bold bg-amber-400/[0.06] border-l border-amber-400/10">
                {formatSharePrice(modelResults.ntm.ntmDividendsDeclaredPerShare, stockCurrency)}
              </td>
            </tr>
            {showNav && (
              <tr className="bg-emerald-500/10 dark:bg-emerald-500/15 border-t border-emerald-500/30 font-bold text-emerald-700 dark:text-emerald-400">
                <td className="py-2.5 px-3 font-sans font-bold">P / NAV</td>
                <td className="py-2.5 px-2 text-right font-bold">
                  {pnavMobile !== null ? `${pnavMobile.toFixed(2)}x` : "N/A"}
                </td>
                <td className="py-2.5 px-3 text-right font-black text-emerald-700 dark:text-emerald-300 bg-emerald-500/20 border-l border-emerald-500/25">
                  {modelResults.ntm.endPriceToNav !== null
                    ? `${modelResults.ntm.endPriceToNav.toFixed(2)}x`
                    : "N/A"}
                </td>
              </tr>
            )}
            <tr className="font-bold">
              <td className="py-2.5 px-3 font-sans font-bold text-emerald-700 dark:text-emerald-400">
                Dividend Yield (NTM)
              </td>
              <td className="py-2.5 px-2 text-right bg-slate-100/75 dark:bg-[#050C17]/85 text-slate-300 dark:text-slate-700">
                &bull;
              </td>
              <td className="py-2.5 px-3 text-right font-black text-emerald-700 dark:text-emerald-300 bg-emerald-500/15 dark:bg-emerald-500/20 border-l border-emerald-500/30">
                {modelResults.ntm.ntmDividendYieldPct.toFixed(1)}%
              </td>
            </tr>
            <tr className="font-bold">
              <td className="py-2.5 px-3 font-sans font-bold text-emerald-700 dark:text-emerald-400">
                Adjusted PER (NTM)
              </td>
              <td className="py-2.5 px-2 text-right bg-slate-100/75 dark:bg-[#050C17]/85 text-slate-300 dark:text-slate-700">
                &bull;
              </td>
              <td className="py-2.5 px-3 text-right font-black text-emerald-700 dark:text-emerald-300 bg-emerald-500/15 dark:bg-emerald-500/20 border-l border-emerald-500/30">
                {perDisplay}
              </td>
            </tr>
            <tr className="font-bold">
              <td className="py-2.5 px-3 font-sans font-bold text-emerald-700 dark:text-emerald-400">
                Adj. EV / EBITDA (NTM)
              </td>
              <td className="py-2.5 px-2 text-right bg-slate-100/75 dark:bg-[#050C17]/85 text-slate-300 dark:text-slate-700">
                &bull;
              </td>
              <td className="py-2.5 px-3 text-right font-black text-emerald-700 dark:text-emerald-300 bg-emerald-500/15 dark:bg-emerald-500/20 border-l border-emerald-500/30">
                {evEbitdaDisplay}
              </td>
            </tr>
            <tr className="font-bold">
              <td className="py-2.5 px-3 font-sans font-bold text-emerald-700 dark:text-emerald-400">
                Adjusted P / FCF (NTM)
              </td>
              <td className="py-2.5 px-2 text-right bg-slate-100/75 dark:bg-[#050C17]/85 text-slate-300 dark:text-slate-700">
                &bull;
              </td>
              <td className="py-2.5 px-3 text-right font-black text-emerald-700 dark:text-emerald-300 bg-emerald-500/15 dark:bg-emerald-500/20 border-l border-emerald-500/30">
                {pfcfDisplay}
              </td>
            </tr>
            <tr className="bg-slate-50/80 dark:bg-[#0D1E36] font-bold text-slate-900 dark:text-white border-t-2 border-slate-300 dark:border-blue-400/25">
              <td className="py-2.5 px-3 font-sans font-bold">Adjusted EBITDA</td>
              <td className="py-2.5 px-2 text-right font-bold">
                {formatMillions(qData.ebitda)}
              </td>
              <td className="py-2.5 px-3 text-right font-black bg-amber-400/10 border-l border-amber-400/20 text-slate-900 dark:text-amber-300">
                {formatMillions(modelResults.ntm.ntmEbitda)}
              </td>
            </tr>
            <tr className="bg-slate-50 dark:bg-[#0D1E36] font-bold text-slate-900 dark:text-white border-b-2 border-slate-300 dark:border-blue-400/25">
              <td className="py-2.5 px-3 font-sans font-bold">{S.adjNetIncome}</td>
              <td className="py-2.5 px-2 text-right font-bold">
                {formatMillions(qData.netIncome || 0)}
              </td>
              <td className="py-2.5 px-3 text-right font-black bg-amber-400/10 border-l border-amber-400/20 text-slate-900 dark:text-amber-300">
                {formatMillions(modelResults.ntm.ntmNetIncome)}
              </td>
            </tr>
            <tr className="bg-slate-100/90 dark:bg-[#0F223D]">
              <td
                colSpan={3}
                className="py-2 px-3 font-sans font-black text-[9px] uppercase tracking-[0.14em] text-blue-700 dark:text-blue-300"
              >
                {fleetRateMode === "cbm"
                  ? S.secFleetCbmMob
                  : fleetRateMode === "container"
                  ? S.secFleetContainerMob
                  : S.secFleetDayMob}
              </td>
            </tr>
            {(company.vesselTypes || []).map((vessel) => {
              const sliderCfg = getSliderConfig(vessel, company.segment);
              const totalNtmUnits = quarters.reduce(
                (acc, q) => acc + (vessel.daysByQuarter?.[q] || 0),
                0
              );
              const qRate =
                tceByQuarter[selectedMobileQ]?.[vessel.type] ??
                vessel.defaultTceByQuarter?.[selectedMobileQ] ??
                0;
              const qUnits = vessel.daysByQuarter?.[selectedMobileQ] || 0;
              const qCount = vessel.countByQuarter?.[selectedMobileQ] || 0;
              return (
                <tr key={`mob-days-${vessel.type}`}>
                  <td className="py-2 px-3 font-sans text-slate-700 dark:text-slate-300">
                    <span className="font-bold text-slate-900 dark:text-white block">
                      {vessel.type}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {sliderCfg.isVolumeUnit
                        ? `${S.volAndRateMob} $/${sliderCfg.unitLabel}`
                        : S.daysAndTce}
                    </span>
                  </td>
                  <td className="py-2 px-2 text-right text-slate-600 dark:text-slate-400">
                    <span className="block text-[10px] text-blue-600 dark:text-amber-300 font-semibold">
                      {sliderCfg.isVolumeUnit
                        ? `$${Math.round(qRate).toLocaleString("en-US")}/${sliderCfg.unitLabel}`
                        : `$${(qRate / 1000).toFixed(1)}k/d (${qCount}v)`}
                    </span>
                    {qUnits.toLocaleString("en-US")}{" "}
                    {sliderCfg.isVolumeUnit ? `${sliderCfg.unitLabel}s` : "d"}
                  </td>
                  <td className="py-2 px-3 text-right font-semibold bg-amber-400/[0.04] border-l border-amber-400/10 text-slate-700 dark:text-slate-200">
                    {totalNtmUnits.toLocaleString("en-US")}{" "}
                    {sliderCfg.isVolumeUnit ? `${sliderCfg.unitLabel}s` : "d"}
                  </td>
                </tr>
              );
            })}
            <tr className="bg-slate-50 dark:bg-[#0D1E36] font-bold text-slate-900 dark:text-white border-t border-slate-300 dark:border-blue-400/25">
              <td className="py-2.5 px-3 font-sans font-black">
                {fleetRateMode !== "day" ? S.totalFreightTceMob : S.totalTce}
              </td>
              <td className="py-2.5 px-2 text-right text-blue-600 dark:text-blue-300 font-bold">
                {formatMillions(qData.quarterRevenue)}
              </td>
              <td className="py-2.5 px-3 text-right bg-amber-400/10 border-l border-amber-400/20 text-blue-700 dark:text-amber-300 font-black">
                {formatMillions(modelResults.ntm.ntmRevenues)}
              </td>
            </tr>
            {showNav && (
              <>
                <tr className="bg-slate-100/90 dark:bg-[#0F223D] border-t-2 border-slate-300 dark:border-blue-400/25">
                  <td
                    colSpan={3}
                    className="py-2 px-3 font-sans font-black text-[9px] uppercase tracking-[0.14em] text-blue-700 dark:text-blue-300"
                  >
                    {S.secNavSensMob}
                  </td>
                </tr>
                {NAV_SENSITIVITY_SHOCKS.map((shock) => {
                  const isDownside = shock.pct < 0;
                  const sens = qData.sensitivityByShock?.[shock.key] || {};
                  const endSens = modelResults.ntm.endSensitivityByShock?.[shock.key] || {};
                  const qPnavText =
                    sens.priceToNav !== null && sens.priceToNav !== undefined
                      ? `${sens.priceToNav.toFixed(2)}x`
                      : sens.isNegativeNav
                      ? "Neg."
                      : "N/A";
                  const endPnavText =
                    endSens.priceToNav !== null && endSens.priceToNav !== undefined
                      ? `${endSens.priceToNav.toFixed(2)}x`
                      : endSens.isNegativeNav
                      ? "Neg."
                      : "N/A";
                  return (
                    <tr key={`mob-sens-${shock.key}`}>
                      <td className="py-2 px-3 font-sans text-slate-700 dark:text-slate-300">
                        <span
                          className={`inline-block font-mono font-extrabold text-[10px] px-1.5 py-0.5 rounded mr-1.5 ${
                            isDownside
                              ? "bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/25"
                              : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/25"
                          }`}
                        >
                          {shock.label}
                        </span>
                        <span className="font-semibold">{S.fleetValueLabel}</span>
                      </td>
                      <td className="py-2 px-2 text-right">
                        <span className="block text-[10px] text-slate-500 dark:text-slate-400">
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
                      <td className="py-2 px-3 text-right bg-amber-400/[0.04] border-l border-amber-400/10">
                        <span className="block text-[10px] text-slate-500 dark:text-slate-400">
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

      {/* TABLA COMPLETA EN ESCRITORIO (>= md) */}
      <div className="hidden md:block w-full max-w-full min-w-0 bg-white dark:bg-[#0A1628] border border-slate-200 dark:border-blue-400/20 rounded-2xl overflow-hidden shadow-[0_14px_35px_rgba(2,12,27,0.4)]">
        <div className="w-full max-w-full overflow-x-auto overscroll-x-contain">
          <table className="w-full min-w-[760px] table-fixed text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100 dark:bg-[#050E1C] border-b border-slate-200 dark:border-blue-400/20 text-slate-700 dark:text-slate-200 font-black uppercase text-[10px] sm:text-[11px]">
                <th className="w-[35%] py-3.5 px-3 sm:px-4 tracking-wider">
                  {S.tableHeader}
                </th>
                {quarters.map((q) => (
                  <th
                    key={q}
                    className="w-[13%] py-3.5 px-2 text-right font-mono tabular-nums"
                  >
                    {q}
                  </th>
                ))}
                <th className="w-[13%] py-3.5 px-3 text-right font-mono tabular-nums bg-amber-400/15 text-amber-700 dark:text-amber-300 border-l border-amber-400/20">
                  NTM (12M)
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/70 font-mono tabular-nums text-[11px] sm:text-xs">
              <tr className="bg-slate-100/90 dark:bg-[#0F223D]">
                <td
                  colSpan={2 + quarters.length}
                  className="py-2.5 px-3 sm:px-4 font-sans font-black text-[10px] uppercase tracking-[0.15em] text-blue-700 dark:text-blue-300"
                >
                  {showNav ? S.secBalanceNav : S.secBalanceNoNav}
                </td>
              </tr>
              {showNav && (
                <tr className="hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-colors">
                  <td className="py-2.5 px-3 sm:px-4 font-sans text-slate-600 dark:text-slate-300">
                    {S.adjFleetValue}
                    {fleetAdjCoeff !== 1 && (
                      <span className="ml-1.5 text-[10px] font-mono font-bold text-amber-400">
                        (×{fleetAdjCoeff} - D&amp;A + CAPEX)
                      </span>
                    )}
                  </td>
                  {quarters.map((q) => (
                    <td
                      key={q}
                      className="py-2.5 px-2 text-right text-slate-600 dark:text-slate-300 whitespace-nowrap"
                    >
                      {formatMillions(modelResults.byQuarter[q]?.adjustedFleetValue)}
                    </td>
                  ))}
                  <td className="py-2.5 px-3 text-right bg-amber-400/[0.04] border-l border-amber-400/10 text-slate-700 dark:text-slate-200 whitespace-nowrap">
                    {formatMillions(modelResults.ntm.endFleetValue)}
                  </td>
                </tr>
              )}
              <tr className="hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-colors">
                <td className="py-2.5 px-3 sm:px-4 font-sans text-slate-600 dark:text-slate-300">
                  {S.totalDebt}
                </td>
                {quarters.map((q) => (
                  <td
                    key={q}
                    className="py-2.5 px-2 text-right text-slate-600 dark:text-slate-300 whitespace-nowrap"
                  >
                    {formatMillions(modelResults.byQuarter[q]?.endDebt)}
                  </td>
                ))}
                <td className="py-2.5 px-3 text-right bg-amber-400/[0.04] border-l border-amber-400/10 text-slate-700 dark:text-slate-200 whitespace-nowrap">
                  {formatMillions(modelResults.ntm.endDebt)}
                </td>
              </tr>
              <tr className="hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-colors">
                <td className="py-2.5 px-3 sm:px-4 font-sans text-slate-600 dark:text-slate-300">
                  {S.cashEquiv}
                </td>
                {quarters.map((q) => (
                  <td
                    key={q}
                    className="py-2.5 px-2 text-right text-slate-600 dark:text-slate-300 whitespace-nowrap"
                  >
                    {formatMillions(modelResults.byQuarter[q]?.endCash)}
                  </td>
                ))}
                <td className="py-2.5 px-3 text-right bg-amber-400/[0.04] border-l border-amber-400/10 text-slate-700 dark:text-slate-200 whitespace-nowrap">
                  {formatMillions(modelResults.ntm.endCash)}
                </td>
              </tr>
              {showNav && (
                <>
                  <tr className="hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-colors">
                    <td className="py-2.5 px-3 sm:px-4 font-sans text-slate-600 dark:text-slate-300">
                      {S.netAssetsFull}
                    </td>
                    {quarters.map((q) => (
                      <td
                        key={q}
                        className="py-2.5 px-2 text-right text-slate-600 dark:text-slate-300 whitespace-nowrap"
                      >
                        {formatMillions(modelResults.byQuarter[q]?.netAssets)}
                      </td>
                    ))}
                    <td className="py-2.5 px-3 text-right bg-amber-400/[0.04] border-l border-amber-400/10 text-slate-700 dark:text-slate-200 whitespace-nowrap">
                      {formatMillions(modelResults.ntm.endNetAssets)}
                    </td>
                  </tr>
                  <tr className="hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-colors font-bold text-slate-900 dark:text-white">
                    <td className="py-2.5 px-3 sm:px-4 font-sans font-bold text-slate-900 dark:text-white">
                      NAV / Diluted Share ({stockCurrency})
                    </td>
                    {quarters.map((q) => (
                      <td
                        key={q}
                        className="py-2.5 px-2 text-right font-bold text-slate-900 dark:text-white whitespace-nowrap"
                      >
                        {formatSharePrice(
                          modelResults.byQuarter[q]?.navPerShare || 0,
                          stockCurrency
                        )}
                      </td>
                    ))}
                    <td className="py-2.5 px-3 text-right font-bold bg-amber-400/[0.06] border-l border-amber-400/10 text-slate-900 dark:text-white whitespace-nowrap">
                      {formatSharePrice(modelResults.ntm.endNavPerShare, stockCurrency)}
                    </td>
                  </tr>
                </>
              )}
              <tr className="hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-colors font-bold text-slate-900 dark:text-white">
                <td className="py-2.5 px-3 sm:px-4 font-sans font-bold text-slate-900 dark:text-white">
                  {S.projDivShare} ({stockCurrency})
                </td>
                {quarters.map((q) => (
                  <td
                    key={q}
                    className="py-2.5 px-2 text-right font-bold text-slate-900 dark:text-white whitespace-nowrap"
                  >
                    {formatSharePrice(
                      modelResults.byQuarter[q]?.declaredDividendPerShare || 0,
                      stockCurrency
                    )}
                  </td>
                ))}
                <td className="py-2.5 px-3 text-right font-bold bg-amber-400/[0.06] border-l border-amber-400/10 text-slate-900 dark:text-white whitespace-nowrap">
                  {formatSharePrice(
                    modelResults.ntm.ntmDividendsDeclaredPerShare,
                    stockCurrency
                  )}
                </td>
              </tr>
              {showNav && (
                <tr className="bg-emerald-500/10 dark:bg-emerald-500/15 border-t border-emerald-500/30 font-bold text-emerald-700 dark:text-emerald-400">
                  <td className="py-3 px-3 sm:px-4 font-sans font-bold text-emerald-700 dark:text-emerald-400">
                    P / NAV (Share Price / NAV)
                  </td>
                  {quarters.map((q) => {
                    const pnav = modelResults.byQuarter[q]?.priceToNav ?? null;
                    return (
                      <td
                        key={q}
                        className="py-3 px-2 text-right font-bold text-emerald-700 dark:text-emerald-400"
                      >
                        {pnav !== null ? `${pnav.toFixed(2)}x` : "N/A"}
                      </td>
                    );
                  })}
                  <td className="py-3 px-3 text-right font-black text-emerald-700 dark:text-emerald-300 bg-emerald-500/20 border-l border-emerald-500/25">
                    {modelResults.ntm.endPriceToNav !== null
                      ? `${modelResults.ntm.endPriceToNav.toFixed(2)}x`
                      : "N/A"}
                  </td>
                </tr>
              )}
              <tr
                className={`${
                  !showNav ? "border-t border-slate-200 dark:border-slate-800" : ""
                } font-bold`}
              >
                <td className="py-3 px-3 sm:px-4 font-sans font-bold text-emerald-700 dark:text-emerald-400">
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
                <td className="py-3 px-3 text-right font-black text-emerald-700 dark:text-emerald-300 bg-emerald-500/15 dark:bg-emerald-500/20 border-l border-emerald-500/30 text-sm">
                  {modelResults.ntm.ntmDividendYieldPct.toFixed(1)}%
                </td>
              </tr>
              <tr className="font-bold">
                <td className="py-3 px-3 sm:px-4 font-sans font-bold text-emerald-700 dark:text-emerald-400">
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
                <td className="py-3 px-3 sm:px-4 font-sans font-bold text-emerald-700 dark:text-emerald-400">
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
                <td className="py-3 px-3 sm:px-4 font-sans font-bold text-emerald-700 dark:text-emerald-400">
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
              <tr className="bg-slate-50/80 dark:bg-[#0D1E36] font-bold text-slate-900 dark:text-white border-t-2 border-slate-300 dark:border-blue-400/25">
                <td className="py-3 px-3 sm:px-4 font-sans font-bold text-slate-900 dark:text-white">
                  Adjusted EBITDA
                </td>
                {quarters.map((q) => (
                  <td
                    key={q}
                    className="py-3 px-2 text-right font-bold text-slate-900 dark:text-white whitespace-nowrap"
                  >
                    {formatMillions(modelResults.byQuarter[q]?.ebitda)}
                  </td>
                ))}
                <td className="py-3 px-3 text-right font-black bg-amber-400/10 border-l border-amber-400/20 text-slate-900 dark:text-amber-300 whitespace-nowrap">
                  {formatMillions(modelResults.ntm.ntmEbitda)}
                </td>
              </tr>
              <tr className="bg-slate-50 dark:bg-[#0D1E36] font-bold text-slate-900 dark:text-white border-b-2 border-slate-300 dark:border-blue-400/25">
                <td className="py-3 px-3 sm:px-4 font-sans font-bold text-slate-900 dark:text-white">
                  {S.adjNetIncome}
                </td>
                {quarters.map((q) => (
                  <td
                    key={q}
                    className="py-3 px-2 text-right font-bold text-slate-900 dark:text-white whitespace-nowrap"
                  >
                    {formatMillions(modelResults.byQuarter[q]?.netIncome || 0)}
                  </td>
                ))}
                <td className="py-3 px-3 text-right font-black bg-amber-400/10 border-l border-amber-400/20 text-slate-900 dark:text-amber-300 whitespace-nowrap">
                  {formatMillions(modelResults.ntm.ntmNetIncome)}
                </td>
              </tr>
              <tr className="bg-slate-100/90 dark:bg-[#0F223D]">
                <td
                  colSpan={2 + quarters.length}
                  className="py-2.5 px-3 sm:px-4 font-sans font-black text-[10px] uppercase tracking-[0.15em] text-blue-700 dark:text-blue-300"
                >
                  {fleetRateMode === "cbm"
                    ? S.secFleetCbm
                    : fleetRateMode === "container"
                    ? S.secFleetContainer
                    : S.secFleetDay}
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
                      <span className="font-bold text-slate-900 dark:text-white">
                        {vessel.type}
                      </span>{" "}
                      —{" "}
                      {sliderCfg.isVolumeUnit
                        ? `${S.volAndRate} $/${sliderCfg.unitLabel}`
                        : S.daysAndTce}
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
                    <td className="py-2.5 px-3 text-right font-semibold bg-amber-400/[0.04] border-l border-amber-400/10 text-slate-700 dark:text-slate-200 whitespace-nowrap">
                      {totalNtmUnits.toLocaleString("en-US")}{" "}
                      {sliderCfg.isVolumeUnit ? `${sliderCfg.unitLabel}s` : "d"}
                    </td>
                  </tr>
                );
              })}
              <tr className="bg-slate-50 dark:bg-[#0D1E36] font-bold text-slate-900 dark:text-white border-t border-slate-300 dark:border-blue-400/25">
                <td className="py-3 px-3 sm:px-4 font-sans font-black">
                  {fleetRateMode !== "day" ? S.totalFreightTce : S.totalTce}
                </td>
                {quarters.map((q) => (
                  <td
                    key={q}
                    className="py-3 px-2 text-right text-blue-600 dark:text-blue-300 font-bold whitespace-nowrap"
                  >
                    {formatMillions(modelResults.byQuarter[q]?.quarterRevenue)}
                  </td>
                ))}
                <td className="py-3 px-3 text-right bg-amber-400/10 border-l border-amber-400/20 text-blue-700 dark:text-amber-300 font-black whitespace-nowrap">
                  {formatMillions(modelResults.ntm.ntmRevenues)}
                </td>
              </tr>
              {showNav && (
                <>
                  <tr className="bg-slate-100/90 dark:bg-[#0F223D] border-t-2 border-slate-300 dark:border-blue-400/25">
                    <td
                      colSpan={2 + quarters.length}
                      className="py-2.5 px-3 sm:px-4 font-sans font-black text-[10px] uppercase tracking-[0.15em] text-blue-700 dark:text-blue-300"
                    >
                      {S.secNavSens}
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
                            className={`inline-block w-12 text-center font-mono font-extrabold text-[11px] px-1.5 py-0.5 rounded mr-2 ${
                              isDownside
                                ? "bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/25"
                                : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/25"
                            }`}
                          >
                            {shock.label}
                          </span>
                          <span className="font-semibold text-slate-800 dark:text-slate-200">
                            {S.fleetValueLabel} ({shock.label})
                          </span>
                          <span className="block text-[10px] text-slate-400 mt-0.5 pl-14">
                            {S.impliedNavSub}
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
                        <td className="py-2.5 px-3 text-right bg-amber-400/[0.04] border-l border-amber-400/10 text-slate-700 dark:text-slate-200 whitespace-nowrap">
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

      {/* =====================================================================
          SECCIÓN DE INFORMES OFICIALES (SEC EDGAR / OSLO BØRS NEWSWEB)
         ===================================================================== */}
      {hasSecCoverage && (
        <div className="relative overflow-hidden bg-white dark:bg-gradient-to-b dark:from-[#0D1D35] dark:to-[#081324] border border-slate-200 dark:border-blue-400/25 rounded-2xl p-4 sm:p-6 shadow-[0_14px_35px_rgba(2,12,27,0.4)] space-y-4">
          <div className="absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-amber-400/60 to-transparent pointer-events-none" />
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-white/10 pb-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-blue-400 shrink-0" />
                <h2 className="text-xs sm:text-sm font-black uppercase tracking-wider text-slate-900 dark:text-white">
                  {isNewsWeb
                    ? isEs
                      ? "Últimos Comunicados Oficiales (Oslo Børs / NewsWeb)"
                      : "Latest Official Notices (Oslo Børs / NewsWeb)"
                    : isEs
                    ? "Últimos Informes Oficiales (SEC EDGAR)"
                    : "Latest Official Filings (SEC EDGAR)"}
                </h2>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-300 mt-1">
                {isNewsWeb
                  ? isEs
                    ? "Comunicados oficiales publicados en Oslo Børs / NewsWeb (resultados, dividendos, inside information y recompras)."
                    : "Official announcements published on Oslo Børs / NewsWeb (results, dividends, inside information & buybacks)."
                  : isEs
                  ? "Documentos oficiales presentados ante la SEC (resultados, comunicados 6-K, memorias 20-F y participaciones SC 13D/G)."
                  : "Official filings submitted to the U.S. SEC (earnings releases, 6-K reports, 20-F filings and SC 13D/G disclosures)."}
              </p>
            </div>
            {/* Filtro Relevantes vs Todos */}
            <div className="inline-flex items-center rounded-xl bg-slate-100 dark:bg-[#050F1E] p-1 border border-slate-200 dark:border-white/10 self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setFilingsFilter("important")}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-extrabold uppercase tracking-wider transition-all cursor-pointer ${
                  filingsFilter === "important"
                    ? "bg-amber-400 text-slate-950 shadow-xs"
                    : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                {isEs ? "Relevantes" : "Key Filings"}
              </button>
              <button
                type="button"
                onClick={() => setFilingsFilter("all")}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-extrabold uppercase tracking-wider transition-all cursor-pointer ${
                  filingsFilter === "all"
                    ? "bg-amber-400 text-slate-950 shadow-xs"
                    : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                {isEs ? `Todos (${filings.length})` : `All (${filings.length})`}
              </button>
            </div>
          </div>
          {loadingFilings ? (
            <div className="py-8 text-center text-xs text-slate-400">
              {isEs ? "Cargando informes oficiales..." : "Loading official filings..."}
            </div>
          ) : visibleFilings.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">
              {isEs
                ? "Aún no hay informes sincronizados para esta compañía."
                : "No filings synced yet for this company."}
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-white/10">
              {visibleFilings.map((item) => (
                <div
                  key={item.id || item.accession_number}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 hover:bg-slate-50/70 dark:hover:bg-white/[0.02] px-2 rounded-xl transition-colors"
                >
                  <div className="min-w-0 flex items-start sm:items-center gap-3">
                    <span
                      translate="no"
                      className={`notranslate shrink-0 px-2.5 py-1 rounded-lg font-mono text-[11px] font-black border ${
                        item.is_important
                          ? "bg-amber-400/15 text-amber-700 dark:text-amber-300 border-amber-400/35"
                          : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-white/10"
                      }`}
                    >
                      {item.form_type}
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                        {item.title}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                        <span>
                          {isEs ? "Presentado:" : "Filed:"}{" "}
                          <strong className="text-slate-700 dark:text-slate-300">
                            {formatFilingDate(item.filing_date)}
                          </strong>
                        </span>
                        {item.report_date && (
                          <span>
                            • {isEs ? "Periodo:" : "Period:"}{" "}
                            {formatFilingDate(item.report_date)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <a
                    href={item.document_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="self-start sm:self-center shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 dark:bg-blue-500/10 hover:bg-amber-400 text-blue-600 dark:text-blue-300 hover:text-slate-950 border border-blue-200 dark:border-blue-400/30 hover:border-amber-300 text-[11px] font-extrabold uppercase tracking-wider transition-all"
                  >
                    <span>
                      {isNewsWeb
                        ? isEs
                          ? "Ver NewsWeb"
                          : "Open NewsWeb"
                        : isEs
                        ? "Ver SEC"
                        : "Open SEC"}
                    </span>
                    <span>&#8599;</span>
                  </a>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          SECCIÓN DE DATOS TÉCNICOS (RSI 14 DIARIO)
         ===================================================================== */}
      {(() => {
        const rawRsi =
          company.rsi14 !== undefined ? company.rsi14 : company.rsi_14;
        const hasRsi =
          rawRsi !== null &&
          rawRsi !== undefined &&
          !Number.isNaN(Number(rawRsi));
        const rsiVal = hasRsi ? Number(rawRsi) : null;
        const clampedPct =
          rsiVal !== null ? Math.max(0, Math.min(100, rsiVal)) : 0;

        const isOversold = rsiVal !== null && rsiVal < 30;
        const isOverbought = rsiVal !== null && rsiVal > 70;

        const badgeClass = isOversold
          ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/35"
          : isOverbought
          ? "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/35"
          : "bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-white/15";

        const statusLabel = isOversold
          ? isEs
            ? "Sobreventa (< 30)"
            : "Oversold (< 30)"
          : isOverbought
          ? isEs
            ? "Sobrecompra (> 70)"
            : "Overbought (> 70)"
          : isEs
          ? "Neutral (30 – 70)"
          : "Neutral (30 – 70)";

        const rawRsiDate = company.rsiUpdatedAt || company.rsi_updated_at;
        const rsiDateStr = rawRsiDate ? String(rawRsiDate).slice(0, 10) : null;

        return (
          <div className="relative overflow-hidden bg-white dark:bg-gradient-to-b dark:from-[#0D1D35] dark:to-[#081324] border border-slate-200 dark:border-blue-400/25 rounded-2xl p-4 sm:p-6 shadow-[0_14px_35px_rgba(2,12,27,0.4)] space-y-4">
            <div className="absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-emerald-400/50 to-transparent pointer-events-none" />

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 dark:border-white/10 pb-3.5">
              <div>
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
                  <h2 className="text-xs sm:text-sm font-black uppercase tracking-wider text-slate-900 dark:text-white">
                    {isEs ? "Datos Técnicos" : "Technical Data"}
                  </h2>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-300 mt-1">
                  {isEs
                    ? "Indicadores de momentum calculados sobre el cierre diario (EOD) con método de Wilder."
                    : "Momentum indicators calculated from daily closing prices (EOD) using Wilder's method."}
                </p>
              </div>
              {rsiDateStr && (
                <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 shrink-0">
                  {isEs ? "Actualizado:" : "Updated:"}{" "}
                  <strong className="text-slate-700 dark:text-slate-300">
                    {rsiDateStr}
                  </strong>
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="bg-slate-50 dark:bg-[#050F1E]/90 border border-slate-200 dark:border-blue-400/20 rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    RSI (14D)
                  </span>
                  {hasRsi && (
                    <span
                      className={`text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${badgeClass}`}
                    >
                      {statusLabel}
                    </span>
                  )}
                </div>

                <div className="flex items-baseline gap-2">
                  <span
                    className={`text-2xl sm:text-3xl font-black font-mono tabular-nums ${
                      isOversold
                        ? "text-emerald-600 dark:text-emerald-400"
                        : isOverbought
                        ? "text-rose-600 dark:text-rose-400"
                        : "text-slate-900 dark:text-white"
                    }`}
                  >
                    {hasRsi ? rsiVal.toFixed(1) : "—"}
                  </span>
                  {!hasRsi && (
                    <span className="text-xs text-slate-400">
                      {isEs ? "Sin datos aún" : "No data yet"}
                    </span>
                  )}
                </div>

                {/* Barra visual 0 - 30 - 70 - 100 */}
                <div className="space-y-1.5 pt-1">
                  <div className="relative h-2.5 w-full rounded-full overflow-hidden flex bg-slate-200 dark:bg-slate-800">
                    <div className="w-[30%] bg-emerald-500/35" />
                    <div className="w-[40%] bg-slate-400/25 dark:bg-slate-600/35" />
                    <div className="w-[30%] bg-rose-500/35" />
                    {hasRsi && (
                      <div
                        className="absolute top-0 bottom-0 w-1 bg-slate-900 dark:bg-white rounded-full shadow"
                        style={{ left: `calc(${clampedPct}% - 2px)` }}
                      />
                    )}
                  </div>
                  <div className="flex justify-between text-[10px] font-mono text-slate-400">
                    <span>0</span>
                    <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                      30
                    </span>
                    <span className="text-rose-600 dark:text-rose-400 font-bold">
                      70
                    </span>
                    <span>100</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}

function KpiCard({
  label,
  value,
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
      className={`min-w-0 relative overflow-hidden bg-white dark:bg-gradient-to-b dark:from-[#0E1E36] dark:to-[#091426] border border-slate-200 dark:border-blue-400/20 hover:border-amber-400/50 rounded-2xl p-3.5 sm:p-4 text-center shadow-sm hover:shadow-[0_12px_28px_rgba(2,12,27,0.45)] hover:-translate-y-0.5 transition-all duration-200 flex flex-col justify-center ${
        tooltip ? "cursor-help" : ""
      }`}
    >
      <div
        className={`absolute inset-x-4 top-0 h-[2px] bg-gradient-to-r from-transparent ${topLineGradient} to-transparent opacity-80`}
      />
      <div className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5 leading-snug break-words">
        {label}
      </div>
      <div
        className={`text-base sm:text-xl font-black tracking-tight tabular-nums ${valueColor}`}
      >
        {value}
      </div>
    </div>
  );
}