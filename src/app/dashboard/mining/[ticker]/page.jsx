// src/app/dashboard/mining/[ticker]/page.jsx
"use client";
import React, { useState, useMemo } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";

// 1. HORIZONTE COMPLETO DE 10 AÑOS (2026 - 2035)
const ALL_FORECAST_YEARS = [2026, 2027, 2028, 2029, 2030, 2031, 2032, 2033, 2034, 2035];

// 2. PRECIOS BASE POR DEFECTO DE COMMODITIES (vendrán de la tabla mining_commodity_prices)
const FALLBACK_COMMODITIES = [
  {
    commodity: "Gold",
    unit: "USD/oz",
    prices: {
      2026: 3200, 2027: 3300, 2028: 3400, 2029: 3400, 2030: 3400,
      2031: 3400, 2032: 3400, 2033: 3400, 2034: 3400, 2035: 3400,
    },
  },
  {
    commodity: "Silver",
    unit: "USD/oz",
    prices: {
      2026: 35, 2027: 36, 2028: 38, 2029: 38, 2030: 38,
      2031: 38, 2032: 38, 2033: 38, 2034: 38, 2035: 38,
    },
  },
  {
    commodity: "Copper",
    unit: "USD/lb",
    prices: {
      2026: 4.5, 2027: 4.7, 2028: 4.9, 2029: 5.0, 2030: 5.0,
      2031: 5.0, 2032: 5.0, 2033: 5.0, 2034: 5.0, 2035: 5.0,
    },
  },
];

// 3. DATOS DE PRUEBA (Cerrado Gold - solo acciones diluidas y tax fijo por proyecto)
const FALLBACK_COMPANY_DATA = {
  ticker: "CRDOF",
  exchange: "OTC / TSX-V: CERT",
  name: "CERRADO GOLD INC.",
  sharePrice: 1.51,
  sharesOutstanding: 190000000, // Fully diluted
  cashAndEquivalents: 12300000,
  totalDebt: 52000000,
  projects: [
    {
      id: "p1",
      name: "Minera Don Nicolás",
      country: "Argentina",
      ownershipPct: 100,
      status: "producing",
      mainMineral: "Gold",
      taxRate: 35.0,
      resources: { goldOunces: 490000, silverOunces: 0, otherMetalsUsd: 0 },
      forecasts: {
        2026: { prod: 55000, isAuEq: true, aisc: 1700, capex: 10000000 },
        2027: { prod: 56000, isAuEq: true, aisc: 1700, capex: 8000000 },
        2028: { prod: 63000, isAuEq: true, aisc: 1700, capex: 10000000 },
        2029: { prod: 50000, isAuEq: true, aisc: 1720, capex: 5000000 },
        2030: { prod: 45000, isAuEq: true, aisc: 1620, capex: 4000000 },
        2031: { prod: 40000, isAuEq: true, aisc: 1620, capex: 4000000 },
        2032: { prod: 35000, isAuEq: true, aisc: 1620, capex: 3000000 },
        2033: { prod: 30000, isAuEq: true, aisc: 1620, capex: 3000000 },
        2034: { prod: 25000, isAuEq: true, aisc: 1620, capex: 2000000 },
        2035: { prod: 20000, isAuEq: true, aisc: 1620, capex: 2000000 },
      },
    },
    {
      id: "p2",
      name: "Lagoa Salgada",
      country: "Portugal",
      ownershipPct: 80,
      status: "development",
      mainMineral: "Gold",
      taxRate: 21.0,
      resources: { goldOunces: 1250000, silverOunces: 0, otherMetalsUsd: 0 },
      forecasts: {
        2026: { prod: 0, isAuEq: true, aisc: 0, capex: 45000000 },
        2027: { prod: 0, isAuEq: true, aisc: 0, capex: 50000000 },
        2028: { prod: 0, isAuEq: true, aisc: 0, capex: 30000000 },
        2029: { prod: 35000, isAuEq: true, aisc: 1450, capex: 10000000 },
        2030: { prod: 72600, isAuEq: true, aisc: 1420, capex: 5000000 },
        2031: { prod: 75300, isAuEq: true, aisc: 1420, capex: 5000000 },
        2032: { prod: 75300, isAuEq: true, aisc: 1420, capex: 5000000 },
        2033: { prod: 72500, isAuEq: true, aisc: 1420, capex: 5000000 },
        2034: { prod: 68500, isAuEq: true, aisc: 1420, capex: 5000000 },
        2035: { prod: 68500, isAuEq: true, aisc: 1420, capex: 5000000 },
      },
    },
    {
      id: "p3",
      name: "Mont Sorcier",
      country: "Canada",
      ownershipPct: 100,
      status: "development",
      mainMineral: "Gold",
      taxRate: 26.5,
      resources: { goldOunces: 5900000, silverOunces: 0, otherMetalsUsd: 0 },
      forecasts: {
        2026: { prod: 0, isAuEq: true, aisc: 0, capex: 15000000 },
        2027: { prod: 0, isAuEq: true, aisc: 0, capex: 25000000 },
        2028: { prod: 0, isAuEq: true, aisc: 0, capex: 80000000 },
        2029: { prod: 0, isAuEq: true, aisc: 0, capex: 120000000 },
        2030: { prod: 55000, isAuEq: true, aisc: 1580, capex: 20000000 },
        2031: { prod: 150000, isAuEq: true, aisc: 1550, capex: 15000000 },
        2032: { prod: 150000, isAuEq: true, aisc: 1550, capex: 15000000 },
        2033: { prod: 270000, isAuEq: true, aisc: 1520, capex: 15000000 },
        2034: { prod: 270000, isAuEq: true, aisc: 1520, capex: 15000000 },
        2035: { prod: 270000, isAuEq: true, aisc: 1520, capex: 15000000 },
      },
    },
  ],
};

// 4. COMPONENTE PRINCIPAL
export default function MiningCompanyDetailPage() {
  const params = useParams();
  const company = FALLBACK_COMPANY_DATA;

  // Estados del Simulador (solo 2 sliders globales + overrides opcionales por año)
  const [metalAdjPct, setMetalAdjPct] = useState(0); // -30% a +50%
  const [aiscAdjPct, setAiscAdjPct] = useState(0);   // -25% a +35%
  const [commodityOverrides, setCommodityOverrides] = useState({}); // { Gold: { 2026: 3500 } }
  const [showCommodityInputs, setShowCommodityInputs] = useState(false);

  // Selector de horizonte: 'first5' (2026-2030), 'second5' (2031-2035) o 'all10'
  const [yearRangeView, setYearRangeView] = useState("first5");

  const visibleYears = useMemo(() => {
    if (yearRangeView === "first5") return ALL_FORECAST_YEARS.slice(0, 5);
    if (yearRangeView === "second5") return ALL_FORECAST_YEARS.slice(5, 10);
    return ALL_FORECAST_YEARS;
  }, [yearRangeView]);

  // Función para obtener el precio efectivo de un metal en un año concreto
  const getCommodityPrice = (commodityName, year) => {
    const override = commodityOverrides[commodityName]?.[year];
    const baseRow = FALLBACK_COMMODITIES.find(
      (c) => c.commodity.toLowerCase() === commodityName.toLowerCase()
    );
    const basePrice = override !== undefined ? override : (baseRow?.prices?.[year] ?? 0);
    return basePrice * (1 + metalAdjPct / 100);
  };

  const handleOverrideChange = (commodityName, year, rawVal) => {
    const num = Number(rawVal);
    if (Number.isNaN(num) || num < 0) return;
    setCommodityOverrides((prev) => ({
      ...prev,
      [commodityName]: {
        ...(prev[commodityName] || {}),
        [year]: num,
      },
    }));
  };

  const handleReset = () => {
    setMetalAdjPct(0);
    setAiscAdjPct(0);
    setCommodityOverrides({});
  };

  // A. Métricas corporativas de cabecera
  const marketCap = company.sharePrice * company.sharesOutstanding;
  const enterpriseValue = marketCap + company.totalDebt - company.cashAndEquivalents;

  // B. R&R en AuEq usando el precio de 2026 como referencia spot
  const refGold2026 = getCommodityPrice("Gold", 2026) || 1;
  const refSilver2026 = getCommodityPrice("Silver", 2026);

  const projectsWithAuEqResources = useMemo(() => {
    return company.projects.map((proj) => {
      const goldOz = proj.resources.goldOunces || 0;
      const silverInAuEq = ((proj.resources.silverOunces || 0) * refSilver2026) / refGold2026;
      const otherInAuEq = (proj.resources.otherMetalsUsd || 0) / refGold2026;
      return {
        ...proj,
        totalRRAuEq: goldOz + silverInAuEq + otherInAuEq,
      };
    });
  }, [company.projects, refGold2026, refSilver2026]);

  const totalCompanyRRAuEq = useMemo(
    () => projectsWithAuEqResources.reduce((acc, p) => acc + p.totalRRAuEq, 0),
    [projectsWithAuEqResources]
  );

  // C. Cálculos dinámicos sobre los 10 años (tax fijo por proyecto + AISC y precios por año)
  const yearlyMetrics = useMemo(() => {
    const resultByYear = {};

    ALL_FORECAST_YEARS.forEach((year) => {
      const goldPriceYear = getCommodityPrice("Gold", year) || 1;
      const silverPriceYear = getCommodityPrice("Silver", year);

      let totalProdAuEq = 0;
      let weightedAiscSum = 0;
      let totalOperatingFCF = 0;
      let totalGrowthCapex = 0;

      projectsWithAuEqResources.forEach((proj) => {
        const cell = proj.forecasts[year] || { prod: 0, isAuEq: true, aisc: 0, capex: 0 };
        const projectTaxRate = proj.taxRate ?? 25.0;
        const taxMultiplier = 1 - projectTaxRate / 100;

        let prodAuEq = cell.prod;
        if (!cell.isAuEq && proj.mainMineral?.toLowerCase() === "silver") {
          prodAuEq = (cell.prod * silverPriceYear) / goldPriceYear;
        }

        const effectiveAisc = cell.aisc > 0 ? cell.aisc * (1 + aiscAdjPct / 100) : 0;

        totalProdAuEq += prodAuEq;
        weightedAiscSum += prodAuEq * effectiveAisc;
        totalGrowthCapex += cell.capex || 0;

        if (prodAuEq > 0) {
          const mineMargin = prodAuEq * (goldPriceYear - effectiveAisc);
          const mineAfterTaxFCF = mineMargin > 0 ? mineMargin * taxMultiplier : mineMargin;
          totalOperatingFCF += mineAfterTaxFCF;
        }
      });

      const weightedAisc = totalProdAuEq > 0 ? weightedAiscSum / totalProdAuEq : 0;
      const netFCF = totalOperatingFCF - totalGrowthCapex;
      const mcapToOperatingFCF = totalOperatingFCF > 0 ? marketCap / totalOperatingFCF : null;
      const pricePerOzInGround = totalCompanyRRAuEq > 0 ? marketCap / totalCompanyRRAuEq : 0;
      const resourceValToMcap =
        marketCap > 0 ? (totalCompanyRRAuEq * goldPriceYear) / marketCap : 0;

      resultByYear[year] = {
        totalProdAuEq,
        weightedAisc,
        totalOperatingFCF,
        totalGrowthCapex,
        netFCF,
        mcapToOperatingFCF,
        pricePerOzInGround,
        resourceValToMcap,
      };
    });

    return resultByYear;
  }, [projectsWithAuEqResources, commodityOverrides, metalAdjPct, aiscAdjPct, marketCap, totalCompanyRRAuEq]);

  const formatMillions = (val) => `$${(val / 1e6).toFixed(2)}M`;
  const formatK = (val) => (val > 0 ? `${(val / 1000).toFixed(1).replace(".0", "")}k` : "-");
  const formatCurrency = (val) => (val > 0 ? `$${Math.round(val).toLocaleString("en-US")}` : "-");

  const firstColWidthClass = yearRangeView === "all10" ? "w-[28%]" : "w-[36%] sm:w-[32%]";
  const yearColWidthClass = yearRangeView === "all10" ? "w-[7.2%]" : "w-[12.8%] sm:w-[13.6%]";
  const hasChanges = metalAdjPct !== 0 || aiscAdjPct !== 0 || Object.keys(commodityOverrides).length > 0;

  return (
    <div className="space-y-6 max-w-7xl mx-auto animate-fade-in pb-10">
      {/* HEADER */}
      <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-blue-600 dark:text-blue-400 block mb-1">
            Mining Valuation Model
          </span>
          <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 dark:text-white uppercase italic">
            {company.name} ({params?.ticker || company.ticker})
          </h1>
          <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
            {company.exchange} · Diluted shares: {(company.sharesOutstanding / 1e6).toFixed(1)}M
          </span>
        </div>
        <Link
          href="/dashboard/mining"
          className="text-xs font-bold text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-white uppercase tracking-wider transition-colors self-start sm:self-center"
        >
          ← Back to Mining Directory
        </Link>
      </div>

      {/* 6 TOP KPI CARDS */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <KpiCard label="Share Price:" value={`$${company.sharePrice.toFixed(2)}`} />
        <KpiCard label="Market Cap:" value={formatMillions(marketCap)} />
        <KpiCard label="Cash:" value={formatMillions(company.cashAndEquivalents)} />
        <KpiCard label="Total Debt:" value={formatMillions(company.totalDebt)} />
        <KpiCard label="Enterprise Value:" value={formatMillions(enterpriseValue)} />
        <KpiCard
          label="Total R&R (M&I):"
          value={`${(totalCompanyRRAuEq / 1e6).toFixed(2)}M oz AuEq`}
          highlight
        />
      </div>

      {/* DYNAMIC SCENARIO SIMULATOR (2 SLIDERS LIMPIOS) */}
      <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm flex flex-col lg:flex-row items-start lg:items-center justify-between gap-5">
        <div className="flex items-center gap-3 shrink-0">
          <span className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-200">
            DYNAMIC SCENARIO SIMULATOR
          </span>
          {hasChanges && (
            <button
              type="button"
              onClick={handleReset}
              className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-blue-600 hover:text-white transition-colors cursor-pointer"
            >
              Reset
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 w-full">
          {/* Metals Curve Adjustment */}
          <div className="flex items-center gap-3">
            <label className="text-xs text-slate-600 dark:text-slate-400 font-semibold shrink-0 w-32">
              Metals Prices:
            </label>
            <span className="w-14 text-center font-mono text-xs font-bold px-2 py-1 rounded bg-slate-100 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white tabular-nums">
              {metalAdjPct > 0 ? `+${metalAdjPct}%` : `${metalAdjPct}%`}
            </span>
            <input
              type="range"
              min={-30}
              max={50}
              step={1}
              value={metalAdjPct}
              onChange={(e) => setMetalAdjPct(Number(e.target.value))}
              className="w-full accent-blue-600 cursor-pointer"
            />
          </div>

          {/* AISC Adjustment */}
          <div className="flex items-center gap-3">
            <label className="text-xs text-slate-600 dark:text-slate-400 font-semibold shrink-0 w-32">
              AISC Stress:
            </label>
            <span className="w-14 text-center font-mono text-xs font-bold px-2 py-1 rounded bg-slate-100 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white tabular-nums">
              {aiscAdjPct > 0 ? `+${aiscAdjPct}%` : `${aiscAdjPct}%`}
            </span>
            <input
              type="range"
              min={-25}
              max={35}
              step={1}
              value={aiscAdjPct}
              onChange={(e) => setAiscAdjPct(Number(e.target.value))}
              className="w-full accent-amber-500 cursor-pointer"
            />
          </div>
        </div>
      </div>

      {/* MATRIX TABLE */}
      <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-sm">
        {/* BARRA SUPERIOR DE HORIZONTE Y EDICIÓN DE COMMODITIES */}
        <div className="px-4 py-3 bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 flex-wrap">
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-400">
              Projection Horizon:
            </span>
            <span className="text-xs font-bold text-blue-600 dark:text-blue-400 font-mono">
              {visibleYears[0]} – {visibleYears[visibleYears.length - 1]}
            </span>
            <button
              type="button"
              onClick={() => setShowCommodityInputs((prev) => !prev)}
              className="text-[10px] font-bold uppercase px-2.5 py-1 rounded-lg border border-blue-500/40 bg-blue-500/10 text-blue-600 dark:text-blue-400 hover:bg-blue-600 hover:text-white transition-colors cursor-pointer"
            >
              {showCommodityInputs ? "Hide Commodity Inputs" : "Edit Prices by Year"}
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setYearRangeView("first5")}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold font-mono transition-all cursor-pointer ${
                yearRangeView === "first5"
                  ? "bg-blue-600 text-white shadow-sm"
                  : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-blue-500"
              }`}
            >
              2026 – 2030 (5Y)
            </button>
            <button
              type="button"
              onClick={() => setYearRangeView("second5")}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold font-mono transition-all cursor-pointer ${
                yearRangeView === "second5"
                  ? "bg-blue-600 text-white shadow-sm"
                  : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-blue-500"
              }`}
            >
              2031 – 2035 (+5Y)
            </button>
            <button
              type="button"
              onClick={() => setYearRangeView("all10")}
              className={`hidden lg:inline-block px-3 py-1.5 rounded-lg text-xs font-bold font-mono transition-all cursor-pointer ${
                yearRangeView === "all10"
                  ? "bg-blue-600 text-white shadow-sm"
                  : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-blue-500"
              }`}
            >
              Full 10Y
            </button>
          </div>
        </div>

        <div className="w-full overflow-x-auto">
          <table className="w-full min-w-[640px] table-fixed text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 font-black uppercase text-[10px] sm:text-[11px]">
                <th className={`${firstColWidthClass} py-3 px-2.5 sm:px-4`}>
                  MODEL ASSUMPTIONS & METRICS
                </th>
                {visibleYears.map((year) => (
                  <th
                    key={year}
                    className={`${yearColWidthClass} py-3 px-1.5 sm:px-3 text-right font-mono tabular-nums`}
                  >
                    {year}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/60 font-mono tabular-nums text-[11px] sm:text-xs">
              {/* SECTION 0: COMMODITY PRICE ASSUMPTIONS (POR AÑO) */}
              <tr className="bg-blue-500/10 dark:bg-blue-500/10 border-b border-blue-500/20">
                <td
                  colSpan={1 + visibleYears.length}
                  className="py-2 px-2.5 sm:px-4 font-sans font-black text-[10px] sm:text-[11px] uppercase tracking-wider text-blue-700 dark:text-blue-400"
                >
                  COMMODITY PRICE ASSUMPTIONS (By Year)
                </td>
              </tr>
              {FALLBACK_COMMODITIES.map((row) => (
                <tr key={row.commodity} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="py-2.5 px-2.5 sm:px-4 font-sans text-slate-700 dark:text-slate-300 bg-white dark:bg-[#0F172A]">
                    {row.commodity}{" "}
                    <span className="text-[10px] text-slate-400">({row.unit})</span>
                  </td>
                  {visibleYears.map((year) => {
                    const effectivePrice = getCommodityPrice(row.commodity, year);
                    const rawInputVal =
                      commodityOverrides[row.commodity]?.[year] ?? row.prices[year];
                    return (
                      <td key={year} className="py-2 px-1.5 sm:px-3 text-right whitespace-nowrap">
                        {showCommodityInputs ? (
                          <input
                            type="number"
                            step={row.commodity === "Copper" ? "0.1" : "1"}
                            value={rawInputVal}
                            onChange={(e) =>
                              handleOverrideChange(row.commodity, year, e.target.value)
                            }
                            className="w-16 sm:w-20 bg-slate-50 dark:bg-slate-950 border border-blue-500/40 rounded px-1.5 py-1 text-right text-[11px] font-mono font-bold text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                          />
                        ) : (
                          <span className="text-blue-600 dark:text-blue-400 font-semibold">
                            ${row.commodity === "Copper"
                              ? effectivePrice.toFixed(2)
                              : Math.round(effectivePrice).toLocaleString("en-US")}
                          </span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}

              {/* SECTION 1: PROJECTS & RESOURCES (con el % de Tax fijo de cada mina) */}
              <tr className="bg-slate-100/80 dark:bg-slate-900/80 border-t border-b border-slate-200 dark:border-slate-800">
                <td
                  colSpan={1 + visibleYears.length}
                  className="py-2 px-2.5 sm:px-4 font-sans font-black text-[10px] sm:text-[11px] uppercase tracking-wider text-slate-700 dark:text-slate-300"
                >
                  PROJECTS & RESOURCES (M&I)
                </td>
              </tr>
              {projectsWithAuEqResources.map((proj) => (
                <tr
                  key={`res-${proj.id}`}
                  className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <td className="py-3 px-2.5 sm:px-4 font-sans bg-white dark:bg-[#0F172A]">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                      <div>
                        <span className="font-semibold text-slate-800 dark:text-slate-200 leading-tight block">
                          {proj.name}{" "}
                          {proj.ownershipPct < 100 ? `(${proj.ownershipPct}%)` : ""} ({proj.country})
                        </span>
                        <span className="text-[10px] font-mono text-slate-400">
                          Tax rate: {proj.taxRate}%
                        </span>
                      </div>
                      <StatusBadge status={proj.status} />
                    </div>
                  </td>
                  {visibleYears.map((year) => (
                    <td
                      key={year}
                      className="py-3 px-1.5 sm:px-3 text-right text-slate-600 dark:text-slate-300 whitespace-nowrap"
                    >
                      {(proj.totalRRAuEq / 1e6).toFixed(2)}M oz
                    </td>
                  ))}
                </tr>
              ))}

              {/* SECTION 2: ANNUAL PRODUCTION FORECAST */}
              <tr className="bg-slate-100/80 dark:bg-slate-900/80 border-t border-b border-slate-200 dark:border-slate-800">
                <td
                  colSpan={1 + visibleYears.length}
                  className="py-2 px-2.5 sm:px-4 font-sans font-black text-[10px] sm:text-[11px] uppercase tracking-wider text-slate-700 dark:text-slate-300"
                >
                  ANNUAL PRODUCTION FORECAST (oz AuEq)
                </td>
              </tr>
              {projectsWithAuEqResources.map((proj) => (
                <tr
                  key={`prod-${proj.id}`}
                  className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <td className="py-3 px-2.5 sm:px-4 font-sans bg-white dark:bg-[#0F172A]">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                      <span className="font-medium text-slate-700 dark:text-slate-300 leading-tight">
                        {proj.name}
                      </span>
                      <StatusBadge status={proj.status} />
                    </div>
                  </td>
                  {visibleYears.map((year) => (
                    <td
                      key={year}
                      className="py-3 px-1.5 sm:px-3 text-right text-slate-600 dark:text-slate-300 whitespace-nowrap"
                    >
                      {formatK(proj.forecasts[year]?.prod || 0)}
                    </td>
                  ))}
                </tr>
              ))}
              <tr className="bg-slate-50 dark:bg-slate-900/60 font-bold text-slate-900 dark:text-white border-t border-slate-300 dark:border-slate-700">
                <td className="py-3 px-2.5 sm:px-4 font-sans font-black bg-slate-50 dark:bg-[#131d33]">
                  Consolidated Production
                </td>
                {visibleYears.map((year) => (
                  <td
                    key={year}
                    className="py-3 px-1.5 sm:px-3 text-right font-bold text-slate-900 dark:text-white whitespace-nowrap"
                  >
                    {formatK(yearlyMetrics[year].totalProdAuEq)}
                  </td>
                ))}
              </tr>

              {/* SECTION 3: PROJECTED AISC (incluye el slider de AISC Stress) */}
              <tr className="bg-slate-100/80 dark:bg-slate-900/80 border-t border-b border-slate-200 dark:border-slate-800">
                <td
                  colSpan={1 + visibleYears.length}
                  className="py-2 px-2.5 sm:px-4 font-sans font-black text-[10px] sm:text-[11px] uppercase tracking-wider text-slate-700 dark:text-slate-300"
                >
                  PROJECTED AISC (USD/oz AuEq)
                  {aiscAdjPct !== 0 && (
                    <span className="ml-2 text-amber-500">
                      ({aiscAdjPct > 0 ? `+${aiscAdjPct}%` : `${aiscAdjPct}%`} stress)
                    </span>
                  )}
                </td>
              </tr>
              {projectsWithAuEqResources.map((proj) => (
                <tr
                  key={`aisc-${proj.id}`}
                  className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <td className="py-2.5 px-2.5 sm:px-4 font-sans text-slate-600 dark:text-slate-400 bg-white dark:bg-[#0F172A]">
                    AISC — {proj.name}
                  </td>
                  {visibleYears.map((year) => {
                    const baseAisc = proj.forecasts[year]?.aisc || 0;
                    const effAisc = baseAisc > 0 ? baseAisc * (1 + aiscAdjPct / 100) : 0;
                    return (
                      <td
                        key={year}
                        className="py-2.5 px-1.5 sm:px-3 text-right text-slate-500 dark:text-slate-400 whitespace-nowrap"
                      >
                        {formatCurrency(effAisc)}
                      </td>
                    );
                  })}
                </tr>
              ))}
              <tr className="bg-slate-50 dark:bg-slate-900/60 font-bold text-slate-900 dark:text-white border-t border-slate-300 dark:border-slate-700">
                <td className="py-3 px-2.5 sm:px-4 font-sans font-black bg-slate-50 dark:bg-[#131d33]">
                  Weighted Average AISC
                </td>
                {visibleYears.map((year) => (
                  <td
                    key={year}
                    className="py-3 px-1.5 sm:px-3 text-right font-bold text-slate-900 dark:text-white whitespace-nowrap"
                  >
                    {formatCurrency(yearlyMetrics[year].weightedAisc)}
                  </td>
                ))}
              </tr>

              {/* SECTION 4: VALUATION METRICS & FREE CASH FLOW */}
              <tr className="bg-slate-100/80 dark:bg-slate-900/80 border-t border-b border-slate-200 dark:border-slate-800">
                <td
                  colSpan={1 + visibleYears.length}
                  className="py-2 px-2.5 sm:px-4 font-sans font-black text-[10px] sm:text-[11px] uppercase tracking-wider text-slate-700 dark:text-slate-300"
                >
                  VALUATION METRICS & FREE CASH FLOW
                </td>
              </tr>
              <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                <td className="py-3 px-2.5 sm:px-4 font-sans text-slate-700 dark:text-slate-300 bg-white dark:bg-[#0F172A]">
                  Operating FCF (after project tax)
                </td>
                {visibleYears.map((year) => (
                  <td key={year} className="py-3 px-1.5 sm:px-3 text-right whitespace-nowrap">
                    {formatMillions(yearlyMetrics[year].totalOperatingFCF)}
                  </td>
                ))}
              </tr>
              <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                <td className="py-3 px-2.5 sm:px-4 font-sans text-slate-700 dark:text-slate-300 bg-white dark:bg-[#0F172A]">
                  Growth CapEx
                </td>
                {visibleYears.map((year) => (
                  <td key={year} className="py-3 px-1.5 sm:px-3 text-right whitespace-nowrap">
                    {formatMillions(yearlyMetrics[year].totalGrowthCapex)}
                  </td>
                ))}
              </tr>
              <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40 font-semibold">
                <td className="py-3 px-2.5 sm:px-4 font-sans text-slate-800 dark:text-slate-200 bg-white dark:bg-[#0F172A]">
                  Net FCF (post-CapEx)
                </td>
                {visibleYears.map((year) => {
                  const net = yearlyMetrics[year].netFCF;
                  return (
                    <td
                      key={year}
                      className={`py-3 px-1.5 sm:px-3 text-right whitespace-nowrap ${
                        net >= 0
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-rose-600 dark:text-rose-400"
                      }`}
                    >
                      {formatMillions(net)}
                    </td>
                  );
                })}
              </tr>
              <tr className="bg-amber-500/10 dark:bg-amber-500/15 border-t border-b border-amber-500/30 font-bold">
                <td className="py-3 px-2.5 sm:px-4 font-sans font-black text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-[#251f17]">
                  MCap / Operating FCF
                </td>
                {visibleYears.map((year) => {
                  const mult = yearlyMetrics[year].mcapToOperatingFCF;
                  return (
                    <td
                      key={year}
                      className="py-3 px-1.5 sm:px-3 text-right text-amber-700 dark:text-amber-400 whitespace-nowrap"
                    >
                      {mult !== null ? `${mult.toFixed(1)}x` : "N/A"}
                    </td>
                  );
                })}
              </tr>
              <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                <td className="py-3 px-2.5 sm:px-4 font-sans text-slate-700 dark:text-slate-300 bg-white dark:bg-[#0F172A]">
                  Price / oz in Ground ($)
                </td>
                {visibleYears.map((year) => (
                  <td key={year} className="py-3 px-1.5 sm:px-3 text-right whitespace-nowrap">
                    ${yearlyMetrics[year].pricePerOzInGround.toFixed(2)}
                  </td>
                ))}
              </tr>
              <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                <td className="py-3 px-2.5 sm:px-4 font-sans text-slate-700 dark:text-slate-300 bg-white dark:bg-[#0F172A]">
                  Resource Val. / MCap
                </td>
                {visibleYears.map((year) => (
                  <td key={year} className="py-3 px-1.5 sm:px-3 text-right whitespace-nowrap">
                    {yearlyMetrics[year].resourceValToMcap.toFixed(1)}x
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// SUBCOMPONENTES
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

function StatusBadge({ status }) {
  const isProducing = status?.toLowerCase() === "producing";
  return (
    <span
      className={`text-[9px] font-black uppercase px-1.5 py-0.5 rounded tracking-wider shrink-0 self-start sm:self-auto ${
        isProducing
          ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30"
          : "bg-blue-500/15 text-blue-700 dark:text-blue-400 border border-blue-500/30"
      }`}
    >
      {status}
    </span>
  );
}