"use client";

import React, { useState, useMemo } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";

// 1. HORIZONTE COMPLETO DE 10 AÑOS (2026 - 2035)
const ALL_FORECAST_YEARS = [2026, 2027, 2028, 2029, 2030, 2031, 2032, 2033, 2034, 2035];

// 2. DATOS DE PRUEBA (Cerrado Gold)
const FALLBACK_COMPANY_DATA = {
  ticker: "CERT",
  exchange: "TSX-V",
  name: "CERRADO GOLD INC.",
  sharePrice: 0.45,
  sharesOutstanding: 190000000, // 190M shares -> $85.50M Market Cap
  cashAndEquivalents: 12300000, // $12.30M
  totalDebt: 52000000,          // $52.00M
  macroDefaults: {
    goldPrice: 3200,
    silverPrice: 35,
    taxRate: 25.0,
  },
  projects: [
    {
      id: "p1",
      name: "Minera Don Nicolás",
      country: "Argentina",
      ownershipPct: 100,
      status: "producing",
      mainMineral: "Gold",
      resources: {
        goldOunces: 490000,
        silverOunces: 0,
        otherMetalsUsd: 0,
      },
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
      resources: {
        goldOunces: 1250000,
        silverOunces: 0,
        otherMetalsUsd: 0,
      },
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
      resources: {
        goldOunces: 5900000,
        silverOunces: 0,
        otherMetalsUsd: 0,
      },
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

// 3. COMPONENTE PRINCIPAL DE LA PÁGINA
export default function MiningCompanyDetailPage() {
  const params = useParams();
  const company = FALLBACK_COMPANY_DATA;

  // Estados interactivos para el Simulador de Escenarios
  const [goldPrice, setGoldPrice] = useState(company.macroDefaults.goldPrice);
  const [silverPrice, setSilverPrice] = useState(company.macroDefaults.silverPrice);
  const [taxRate, setTaxRate] = useState(company.macroDefaults.taxRate);

  // Estado para alternar los tramos de años: 'first5' (2026-2030), 'second5' (2031-2035) o 'all10'
  const [yearRangeView, setYearRangeView] = useState("first5");

  // Determinamos qué años se pintan en las columnas según el botón seleccionado
  const visibleYears = useMemo(() => {
    if (yearRangeView === "first5") return ALL_FORECAST_YEARS.slice(0, 5); // 2026 a 2030
    if (yearRangeView === "second5") return ALL_FORECAST_YEARS.slice(5, 10); // 2031 a 2035
    return ALL_FORECAST_YEARS; // 2026 a 2035
  }, [yearRangeView]);

  // A. Métricas corporativas de cabecera
  const marketCap = company.sharePrice * company.sharesOutstanding;
  const enterpriseValue = marketCap + company.totalDebt - company.cashAndEquivalents;

  // B. Conversión y suma de Recursos y Reservas (R&R) a Oro Equivalente (AuEq)
  const projectsWithAuEqResources = useMemo(() => {
    const safeGoldPrice = goldPrice > 0 ? goldPrice : 1;
    return company.projects.map((proj) => {
      const goldOz = proj.resources.goldOunces || 0;
      const silverInAuEq = ((proj.resources.silverOunces || 0) * silverPrice) / safeGoldPrice;
      const otherInAuEq = (proj.resources.otherMetalsUsd || 0) / safeGoldPrice;
      const totalProjectAuEq = goldOz + silverInAuEq + otherInAuEq;

      return {
        ...proj,
        totalRRAuEq: totalProjectAuEq,
      };
    });
  }, [company.projects, goldPrice, silverPrice]);

  const totalCompanyRRAuEq = useMemo(() => {
    return projectsWithAuEqResources.reduce((acc, proj) => acc + proj.totalRRAuEq, 0);
  }, [projectsWithAuEqResources]);

  // C. Cálculos dinámicos sobre los 10 años completos
  const yearlyMetrics = useMemo(() => {
    const safeGoldPrice = goldPrice > 0 ? goldPrice : 1;
    const taxMultiplier = 1 - taxRate / 100;
    const resultByYear = {};

    ALL_FORECAST_YEARS.forEach((year) => {
      let totalProdAuEq = 0;
      let weightedAiscSum = 0;
      let totalOperatingFCF = 0;
      let totalGrowthCapex = 0;

      projectsWithAuEqResources.forEach((proj) => {
        const cell = proj.forecasts[year] || { prod: 0, isAuEq: true, aisc: 0, capex: 0 };

        let prodAuEq = cell.prod;
        if (!cell.isAuEq && proj.mainMineral.toLowerCase() === "silver") {
          prodAuEq = (cell.prod * silverPrice) / safeGoldPrice;
        }

        totalProdAuEq += prodAuEq;
        weightedAiscSum += prodAuEq * (cell.aisc || 0);
        totalGrowthCapex += cell.capex || 0;

        if (prodAuEq > 0) {
          const mineMargin = prodAuEq * (safeGoldPrice - (cell.aisc || 0));
          const mineAfterTaxFCF = mineMargin > 0 ? mineMargin * taxMultiplier : mineMargin;
          totalOperatingFCF += mineAfterTaxFCF;
        }
      });

      const weightedAisc = totalProdAuEq > 0 ? weightedAiscSum / totalProdAuEq : 0;
      const netFCF = totalOperatingFCF - totalGrowthCapex;

      const mcapToOperatingFCF = totalOperatingFCF > 0 ? marketCap / totalOperatingFCF : null;
      const pricePerOzInGround = totalCompanyRRAuEq > 0 ? marketCap / totalCompanyRRAuEq : 0;
      const resourceValToMcap = marketCap > 0 ? (totalCompanyRRAuEq * safeGoldPrice) / marketCap : 0;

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
  }, [projectsWithAuEqResources, goldPrice, silverPrice, taxRate, marketCap, totalCompanyRRAuEq]);

  // Funciones auxiliares de formato numérico
  const formatMillions = (val) => `$${(val / 1e6).toFixed(2)}M`;
  const formatK = (val) => (val > 0 ? `${(val / 1000).toFixed(1).replace(".0", "")}k` : "-");
  const formatCurrency = (val) => (val > 0 ? `$${Math.round(val).toLocaleString("en-US")}` : "-");

  // Clases dinámicas de ancho de columna según se muestren 5 años o 10 años
  const firstColWidthClass = yearRangeView === "all10" ? "w-[28%]" : "w-[35%] sm:w-[32%]";
  const yearColWidthClass = yearRangeView === "all10" ? "w-[7.2%]" : "w-[13%] sm:w-[13.6%]";

  return (
    <div className="space-y-6 max-w-7xl mx-auto animate-fade-in pb-10">
      
      {/* HEADER SECTION */}
      <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-blue-600 dark:text-blue-400 block mb-1">
            Mining Valuation Model
          </span>
          <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 dark:text-white uppercase italic">
            {company.name} ({company.exchange}: {params?.ticker || company.ticker})
          </h1>
        </div>
        <Link
          href="/dashboard"
          className="text-xs font-bold text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-white uppercase tracking-wider transition-colors self-start sm:self-center"
        >
          ← Back to Dashboard
        </Link>
      </div>

      {/* 6 TOP KPI CARDS */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <KpiCard label="Share Price:" value={`$${company.sharePrice.toFixed(2)}`} />
        <KpiCard label="Market Cap:" value={formatMillions(marketCap)} />
        <KpiCard label="Net Cash:" value={formatMillions(company.cashAndEquivalents)} />
        <KpiCard label="Total Debt:" value={formatMillions(company.totalDebt)} />
        <KpiCard label="Enterprise Value:" value={formatMillions(enterpriseValue)} />
        <KpiCard
          label="Total R&R (M&I):"
          value={`${(totalCompanyRRAuEq / 1e6).toFixed(2)}M oz AuEq`}
          highlight
        />
      </div>

      {/* INTERACTIVE CONTROLS: DYNAMIC SCENARIO SIMULATOR */}
      <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
        <span className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-200 shrink-0">
          DYNAMIC SCENARIO SIMULATOR
        </span>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 w-full">
          {/* Gold Price Control */}
          <div className="flex items-center gap-3">
            <label className="text-xs text-slate-600 dark:text-slate-400 font-semibold shrink-0">
              Gold (USD/oz):
            </label>
            <input
              type="number"
              value={goldPrice}
              onChange={(e) => setGoldPrice(Number(e.target.value))}
              className="w-20 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono font-bold text-slate-900 dark:text-white text-center tabular-nums focus:outline-none focus:border-blue-500"
            />
            <input
              type="range"
              min={1800}
              max={5000}
              step={25}
              value={goldPrice}
              onChange={(e) => setGoldPrice(Number(e.target.value))}
              className="w-full accent-blue-600 cursor-pointer"
            />
          </div>

          {/* Silver Price Control */}
          <div className="flex items-center gap-3">
            <label className="text-xs text-slate-600 dark:text-slate-400 font-semibold shrink-0">
              Silver (USD/oz):
            </label>
            <input
              type="number"
              step="0.5"
              value={silverPrice}
              onChange={(e) => setSilverPrice(Number(e.target.value))}
              className="w-20 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono font-bold text-slate-900 dark:text-white text-center tabular-nums focus:outline-none focus:border-blue-500"
            />
            <input
              type="range"
              min={15}
              max={80}
              step={0.5}
              value={silverPrice}
              onChange={(e) => setSilverPrice(Number(e.target.value))}
              className="w-full accent-blue-600 cursor-pointer"
            />
          </div>

          {/* Tax Rate Control */}
          <div className="flex items-center gap-3">
            <label className="text-xs text-slate-600 dark:text-slate-400 font-semibold shrink-0">
              Tax Rate (%):
            </label>
            <input
              type="number"
              step="1"
              value={taxRate}
              onChange={(e) => setTaxRate(Number(e.target.value))}
              className="w-16 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg px-2 py-1.5 text-xs font-mono font-bold text-slate-900 dark:text-white text-center tabular-nums focus:outline-none focus:border-blue-500"
            />
            <input
              type="range"
              min={0}
              max={50}
              step={1}
              value={taxRate}
              onChange={(e) => setTaxRate(Number(e.target.value))}
              className="w-full accent-blue-600 cursor-pointer"
            />
          </div>
        </div>
      </div>

      {/* MATRIX TABLE WITH 5-YEAR HORIZON SELECTOR */}
      <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-sm">
        
        {/* BARRA SUPERIOR DE SELECCIÓN DE HORIZONTE (5 AÑOS POR DEFECTO) */}
        <div className="px-4 py-3 bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-400">
              Projection Horizon:
            </span>
            <span className="text-xs font-bold text-blue-600 dark:text-blue-400 font-mono">
              {visibleYears[0]} – {visibleYears[visibleYears.length - 1]}
            </span>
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

            {/* Botón opcional para ver los 10 años juntos en monitores grandes */}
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

        {/* TABLA SIN PUNTOS SUSPENSIVOS EN LAS CIFRAS */}
        <div className="w-full">
          <table className="w-full table-fixed text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 font-black uppercase text-[10px] sm:text-[11px]">
                <th className={`${firstColWidthClass} py-3 px-2.5 sm:px-4`}>
                  PROJECTS & RESOURCES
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
              
              {/* SECTION 1: PROJECTS & RESOURCES INVENTORY */}
              {projectsWithAuEqResources.map((proj) => (
                <tr
                  key={`res-${proj.id}`}
                  className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <td className="py-3 px-2.5 sm:px-4 font-sans bg-white dark:bg-[#0F172A]">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                      <span className="font-semibold text-slate-800 dark:text-slate-200 leading-tight">
                        {proj.name}{" "}
                        {proj.ownershipPct < 100 ? `(${proj.ownershipPct}%)` : ""} ({proj.country})
                      </span>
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
                        {proj.name}{" "}
                        {proj.ownershipPct < 100 ? `(${proj.ownershipPct}%)` : ""} ({proj.country})
                      </span>
                      <StatusBadge status={proj.status} />
                    </div>
                  </td>
                  {visibleYears.map((year) => {
                    const prod = proj.forecasts[year]?.prod || 0;
                    return (
                      <td
                        key={year}
                        className="py-3 px-1.5 sm:px-3 text-right text-slate-600 dark:text-slate-300 whitespace-nowrap"
                      >
                        {formatK(prod)}
                      </td>
                    );
                  })}
                </tr>
              ))}

              {/* Consolidated Production Row */}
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

              {/* SECTION 3: PROJECTED AISC */}
              <tr className="bg-slate-100/80 dark:bg-slate-900/80 border-t border-b border-slate-200 dark:border-slate-800">
                <td
                  colSpan={1 + visibleYears.length}
                  className="py-2 px-2.5 sm:px-4 font-sans font-black text-[10px] sm:text-[11px] uppercase tracking-wider text-slate-700 dark:text-slate-300"
                >
                  PROJECTED AISC (USD/oz AuEq)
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
                    const aisc = proj.forecasts[year]?.aisc || 0;
                    return (
                      <td
                        key={year}
                        className="py-2.5 px-1.5 sm:px-3 text-right text-slate-500 dark:text-slate-400 whitespace-nowrap"
                      >
                        {formatCurrency(aisc)}
                      </td>
                    );
                  })}
                </tr>
              ))}

              {/* Weighted Average AISC Row */}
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

              {/* SECTION 4: VALUATION METRICS & FCF */}
              <tr className="bg-slate-100/80 dark:bg-slate-900/80 border-t border-b border-slate-200 dark:border-slate-800">
                <td
                  colSpan={1 + visibleYears.length}
                  className="py-2 px-2.5 sm:px-4 font-sans font-black text-[10px] sm:text-[11px] uppercase tracking-wider text-slate-700 dark:text-slate-300"
                >
                  VALUATION METRICS & FREE CASH FLOW
                </td>
              </tr>

              {/* Operating FCF */}
              <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                <td className="py-3 px-2.5 sm:px-4 font-sans text-slate-700 dark:text-slate-300 bg-white dark:bg-[#0F172A]">
                  Operating FCF
                </td>
                {visibleYears.map((year) => (
                  <td
                    key={year}
                    className="py-3 px-1.5 sm:px-3 text-right text-slate-700 dark:text-slate-200 whitespace-nowrap"
                  >
                    {formatMillions(yearlyMetrics[year].totalOperatingFCF)}
                  </td>
                ))}
              </tr>

              {/* Growth CapEx */}
              <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                <td className="py-3 px-2.5 sm:px-4 font-sans text-slate-700 dark:text-slate-300 bg-white dark:bg-[#0F172A]">
                  Growth CapEx
                </td>
                {visibleYears.map((year) => (
                  <td
                    key={year}
                    className="py-3 px-1.5 sm:px-3 text-right text-slate-600 dark:text-slate-300 whitespace-nowrap"
                  >
                    {formatMillions(yearlyMetrics[year].totalGrowthCapex)}
                  </td>
                ))}
              </tr>

              {/* Net FCF */}
              <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors font-semibold">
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

              {/* Highlighted Ratio: MCap / Operating FCF */}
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

              {/* Price / oz in Ground */}
              <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                <td className="py-3 px-2.5 sm:px-4 font-sans text-slate-700 dark:text-slate-300 bg-white dark:bg-[#0F172A]">
                  Price / oz in Ground ($)
                </td>
                {visibleYears.map((year) => (
                  <td
                    key={year}
                    className="py-3 px-1.5 sm:px-3 text-right text-slate-700 dark:text-slate-200 whitespace-nowrap"
                  >
                    ${yearlyMetrics[year].pricePerOzInGround.toFixed(2)}
                  </td>
                ))}
              </tr>

              {/* Resource Val. / MCap */}
              <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                <td className="py-3 px-2.5 sm:px-4 font-sans text-slate-700 dark:text-slate-300 bg-white dark:bg-[#0F172A]">
                  Resource Val. / MCap
                </td>
                {visibleYears.map((year) => (
                  <td
                    key={year}
                    className="py-3 px-1.5 sm:px-3 text-right text-slate-700 dark:text-slate-200 whitespace-nowrap"
                  >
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

// 4. SUBCOMPONENTE: TARJETAS SUPERIORES DE KPIS
function KpiCard({ label, value, highlight = false }) {
  return (
    <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 text-center shadow-sm">
      <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
        {label}
      </div>
      <div
        className={`text-base sm:text-lg font-black tracking-tight tabular-nums ${
          highlight
            ? "text-blue-600 dark:text-blue-400"
            : "text-slate-900 dark:text-white"
        }`}
      >
        {value}
      </div>
    </div>
  );
}

// 5. SUBCOMPONENTE: ETIQUETAS PRODUCING / DEVELOPMENT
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