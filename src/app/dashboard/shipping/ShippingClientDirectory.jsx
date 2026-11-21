// src/app/dashboard/shipping/ShippingClientDirectory.jsx
"use client";
import React, { useState, useMemo } from "react";
import Link from "next/link";

// Formatea el precio por acción según la moneda de cotización (USD, NOK, EUR, GBP, etc.)
function formatSharePrice(val, currencyCode = "USD") {
  const num = Number(val) || 0;
  const code = String(currencyCode || "USD").trim().toUpperCase();
  if (code === "USD") return `$${num.toFixed(2)}`;
  if (code === "EUR" || code === "EURO") return `€${num.toFixed(2)}`;
  if (code === "GBP") return `£${num.toFixed(2)}`;
  return `${code} ${num.toFixed(2)}`;
}

// Convierte nombres en mayúsculas a formato título elegante (ej. "D'AMICO INTERNATIONAL" -> "D'Amico International")
function formatCompanyName(rawName = "") {
  const cleaned = String(rawName || "")
    .replace(/\uFFFD/g, "'")
    .replace(/[\u2018\u2019\u00B4`]/g, "'")
    .trim();

  if (!cleaned) return "";

  const ACRONYMS = new Set(["INC.", "INC", "PLC", "ASA", "AS", "LTD.", "LTD", "LP", "LLC", "NV", "SA", "AG"]);

  return cleaned
    .split(/\s+/)
    .map((word) => {
      const upperWord = word.toUpperCase();
      if (ACRONYMS.has(upperWord)) return upperWord;

      // Manejo de nombres con apóstrofo como D'AMICO -> D'Amico
      if (word.includes("'")) {
        return word
          .split("'")
          .map((part) =>
            part ? part.charAt(0).toUpperCase() + part.slice(1).toLowerCase() : ""
          )
          .join("'");
      }

      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(" ");
}

export default function ShippingClientDirectory({ initialCompanies = [] }) {
  const [searchQuery, setSearchQuery] = useState("");

  // Filtrado reactivo en tiempo real por ticker, nombre, segmento o moneda
  const filteredCompanies = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return initialCompanies;
    return initialCompanies.filter(
      (c) =>
        (c.name && c.name.toLowerCase().includes(q)) ||
        (c.ticker && c.ticker.toLowerCase().includes(q)) ||
        (c.segment && c.segment.toLowerCase().includes(q)) ||
        (c.currency && c.currency.toLowerCase().includes(q))
    );
  }, [initialCompanies, searchQuery]);

  return (
    <div className="space-y-8 max-w-7xl mx-auto animate-fade-in pb-12 font-sans">
      {/* CABECERA */}
      <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-blue-600 dark:text-blue-400 block mb-1">
            Valuation Terminal
          </span>
          <h1 className="text-2xl sm:text-3xl font-[900] tracking-tight text-slate-900 dark:text-white uppercase italic">
            Shipping Companies Directory
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-2 font-medium">
            Select a listed shipping company to access its interactive financial valuation model, dynamic fleet TCE simulator, and NTM multiples.
          </p>
        </div>

        {/* BUSCADOR */}
        <div className="w-full md:w-72 shrink-0">
          <div className="relative">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by name, ticker or currency..."
              className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-4 py-2.5 text-xs sm:text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-blue-500 transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-3 top-2.5 text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                ✕
              </button>
            )}
          </div>
        </div>
      </div>

      {/* GRID DE COMPAÑÍAS */}
      {filteredCompanies.length === 0 ? (
        <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl p-12 text-center text-slate-500 dark:text-slate-400 text-sm">
          No shipping companies match your search &quot;{searchQuery}&quot;.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredCompanies.map((company) => {
            const tickerUpper = String(company.ticker).toUpperCase();
            const stockCurrency = String(company.currency || "USD").trim().toUpperCase();
            const displayName = formatCompanyName(company.name);

            return (
              <Link
                key={tickerUpper}
                href={`/dashboard/shipping/${tickerUpper}`}
                className="group bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 hover:border-blue-500/50 rounded-2xl p-6 shadow-sm hover:shadow-md transition-all duration-200 flex flex-col justify-between cursor-pointer"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="text-xs font-black tracking-wider uppercase px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-500/20 font-mono">
                      {tickerUpper}
                    </span>
                    {company.segment && (
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        {company.segment}
                      </span>
                    )}
                  </div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors tracking-tight line-clamp-2">
                    {displayName}
                  </h2>
                </div>

                {/* RAYITA HORIZONTAL + PRECIO CON SU MONEDA */}
                <div className="pt-6 mt-6 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between">
                  <div>
                    <span className="block text-[10px] uppercase font-bold text-slate-400">
                      Share Price
                    </span>
                    <span className="text-sm font-black font-mono text-slate-900 dark:text-white tabular-nums">
                      {formatSharePrice(company.share_price, stockCurrency)}
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 dark:text-blue-400 group-hover:translate-x-1 transition-transform">
                    Open Model &rarr;
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}