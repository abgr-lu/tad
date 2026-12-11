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

// Corrige caracteres de codificación CSV (ej. Hegh -> Höegh, DAmico -> D'Amico) respetando mayúsculas/minúsculas
function formatCompanyName(rawName = "") {
  return String(rawName || "")
    .replace(/H[\uFFFD?]EGH/g, "HÖEGH")
    .replace(/H[\uFFFD?]egh/gi, "Höegh")
    .replace(/\uFFFD/g, "'")
    .replace(/[\u2018\u2019\u00B4`]/g, "'")
    .trim();
}

// Asigna una paleta visual con buen contraste tanto en modo claro como en modo oscuro
function getSegmentAccent(segment = "") {
  const s = String(segment || "").toLowerCase();
  if (s.includes("tanker")) {
    return {
      topBar: "via-sky-400",
      badge: "bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/30 dark:border-sky-400/25",
      dot: "bg-sky-400",
    };
  }
  if (s.includes("bulk")) {
    return {
      topBar: "via-amber-400",
      badge: "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30 dark:border-amber-400/25",
      dot: "bg-amber-400",
    };
  }
  if (s.includes("lng") || s.includes("lpg") || s.includes("gas")) {
    return {
      topBar: "via-cyan-400",
      badge: "bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 border-cyan-500/30 dark:border-cyan-400/25",
      dot: "bg-cyan-400",
    };
  }
  if (s.includes("offshore")) {
    return {
      topBar: "via-emerald-400",
      badge: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 dark:border-emerald-400/25",
      dot: "bg-emerald-400",
    };
  }
  if (s.includes("container")) {
    return {
      topBar: "via-indigo-400",
      badge: "bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border-indigo-500/30 dark:border-indigo-400/25",
      dot: "bg-indigo-400",
    };
  }
  return {
    topBar: "via-blue-400",
    badge: "bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/30 dark:border-blue-400/25",
    dot: "bg-blue-400",
  };
}

export default function ShippingClientDirectory({ initialCompanies = [] }) {
  const [searchQuery, setSearchQuery] = useState("");

  // Extrae los sectores únicos disponibles en la base de datos para crear píldoras de acceso rápido
  const availableSegments = useMemo(() => {
    const set = new Set();
    initialCompanies.forEach((c) => {
      if (c.segment && String(c.segment).trim()) {
        set.add(String(c.segment).trim());
      }
    });
    return Array.from(set).sort();
  }, [initialCompanies]);

  // Filtrado reactivo en tiempo real por ticker, nombre, segmento o moneda
  const filteredCompanies = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return initialCompanies;
    return initialCompanies.filter((c) => {
      const cleanName = formatCompanyName(c.name).toLowerCase();
      return (
        cleanName.includes(q) ||
        (c.name && c.name.toLowerCase().includes(q)) ||
        (c.ticker && c.ticker.toLowerCase().includes(q)) ||
        (c.segment && c.segment.toLowerCase().includes(q)) ||
        (c.currency && c.currency.toLowerCase().includes(q))
      );
    });
  }, [initialCompanies, searchQuery]);

  return (
    <div className="space-y-6 max-w-7xl mx-auto animate-fade-in pb-14 font-sans">
      {/* CABECERA COMPACTA Y 100% RESPONSIVE */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#07162C] via-[#0B2142] to-[#07162C] border border-blue-400/25 p-5 sm:p-6 shadow-lg">
        {/* Línea superior luminosa */}
        <div className="absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-amber-400/75 to-transparent pointer-events-none" />

        {/* Fila superior: Título compacto a la izquierda + Buscador de alto contraste a la derecha */}
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
              <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.2em] text-blue-300">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                Valuation Terminal
              </span>
              <span className="text-slate-600">•</span>
              <span className="text-[11px] font-semibold text-slate-300">
                Showing <strong className="text-amber-400">{filteredCompanies.length}</strong> of{" "}
                <strong className="text-white">{initialCompanies.length}</strong> companies
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl md:text-3xl font-[900] tracking-tight text-white uppercase italic leading-tight">
              Shipping Companies{" "}
              <span className="bg-gradient-to-r from-amber-200 via-amber-400 to-amber-500 bg-clip-text text-transparent">
                Directory
              </span>
            </h1>
            <p className="text-xs text-slate-300/90 mt-1 font-medium max-w-2xl">
              Select a listed shipping company to access its financial valuation model, fleet TCE simulator, and NTM multiples.
            </p>
          </div>

          {/* BUSCADOR DE ALTO CONTRASTE */}
          <div className="w-full md:w-80 shrink-0">
            <div className="relative group">
              <svg
                className="w-4 h-4 text-amber-400 group-focus-within:text-amber-300 transition-colors absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2.2}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M21 21l-4.35-4.35m0 0A7.5 7.5 0 103.5 10.5a7.5 7.5 0 0013.15 6.15z"
                />
              </svg>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search ticker, name, sector or currency..."
                className="w-full bg-slate-800/90 hover:bg-slate-800 focus:bg-slate-800 border border-blue-400/45 focus:border-amber-400 rounded-xl pl-10 pr-9 py-2.5 text-xs sm:text-sm font-medium text-white placeholder-slate-300 focus:outline-none focus:ring-2 focus:ring-amber-400/25 transition-all shadow-md"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  title="Clear search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-300 hover:text-amber-300 transition-colors cursor-pointer"
                >
                  ✕
                </button>
              )}
            </div>
          </div>
        </div>

        {/* BARRA DE BOTONES POR SECTOR ADAPTABLE */}
        {availableSegments.length > 0 && (
          <div className="relative z-10 mt-4 pt-3.5 border-t border-white/10 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className={`px-3 py-1 rounded-full text-[11px] font-extrabold uppercase tracking-wider transition-all cursor-pointer ${
                searchQuery.trim() === ""
                  ? "bg-amber-400 text-slate-950 shadow-[0_0_15px_rgba(251,191,36,0.35)]"
                  : "bg-slate-800/80 text-slate-200 border border-white/15 hover:border-amber-400/50 hover:text-white"
              }`}
            >
              All ({initialCompanies.length})
            </button>
            {availableSegments.map((seg) => {
              const isActive = searchQuery.trim().toLowerCase() === seg.toLowerCase();
              return (
                <button
                  key={seg}
                  type="button"
                  translate="no"
                  onClick={() => setSearchQuery(isActive ? "" : seg)}
                  className={`px-3 py-1 rounded-full text-[11px] font-bold tracking-wide transition-all cursor-pointer ${
                    isActive
                      ? "bg-blue-500 text-white border border-blue-300 shadow-[0_0_15px_rgba(59,130,246,0.4)]"
                      : "bg-slate-800/80 text-slate-200 border border-white/15 hover:border-blue-400/50 hover:text-white"
                  }`}
                >
                  {seg}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* GRID DE COMPAÑÍAS CON TARJETAS DE ALTO IMPACTO */}
      {filteredCompanies.length === 0 ? (
        <div className="bg-white dark:bg-[#0B192E] border border-slate-200 dark:border-blue-500/20 rounded-2xl p-12 text-center shadow-lg">
          <p className="text-slate-600 dark:text-slate-300 text-sm font-medium">
            No shipping companies match your search &quot;
            <span translate="no" className="text-amber-500 dark:text-amber-400 font-bold">
              {searchQuery}
            </span>
            &quot;.
          </p>
          <button
            type="button"
            onClick={() => setSearchQuery("")}
            className="mt-4 px-4 py-2 rounded-xl bg-amber-400 text-slate-950 text-xs font-extrabold uppercase tracking-wider hover:bg-amber-300 transition-colors cursor-pointer"
          >
            Reset Filter
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredCompanies.map((company) => {
            const tickerUpper = String(company.ticker).toUpperCase();
            const stockCurrency = String(company.currency || "USD").trim().toUpperCase();
            const displayName = formatCompanyName(company.name);
            const accent = getSegmentAccent(company.segment);

            return (
              <Link
                key={tickerUpper}
                href={`/dashboard/shipping/${tickerUpper}`}
                className="group relative overflow-hidden bg-white dark:bg-gradient-to-b dark:from-[#0E1E36] dark:to-[#091426] border border-slate-200 dark:border-blue-400/20 hover:border-amber-400/60 rounded-2xl p-6 shadow-sm hover:shadow-[0_18px_40px_rgba(2,12,27,0.55)] hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between cursor-pointer"
              >
                <div
                  className={`absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent ${accent.topBar} to-transparent opacity-60 group-hover:opacity-100 transition-opacity`}
                />
                <div className="absolute -right-10 -top-10 w-28 h-28 rounded-full bg-blue-500/0 group-hover:bg-blue-500/10 blur-2xl transition-all duration-300 pointer-events-none" />

                <div>
                  <div className="flex items-center justify-between gap-2 mb-3.5">
                    <span
                      translate="no"
                      className="inline-flex items-center gap-1.5 text-xs font-black tracking-wider uppercase px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-[#050E1D] text-blue-700 dark:text-amber-300 border border-blue-200 dark:border-amber-400/30 font-mono shadow-inner shrink-0"
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${accent.dot}`} />
                      {tickerUpper}
                    </span>

                    {company.segment && (
                      <span
                        translate="no"
                        className={`text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full border shrink-0 ${accent.badge}`}
                      >
                        {company.segment}
                      </span>
                    )}
                  </div>

                  {/* translate="no" evita que Chrome traduzca nombres de navieras (ej. Frontline, Golden Ocean, Star Bulk...) */}
                  <h2
                    translate="no"
                    className="text-base sm:text-[17px] font-extrabold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-amber-300 transition-colors tracking-tight line-clamp-2 leading-snug"
                  >
                    {displayName}
                  </h2>
                </div>

                {/* BLOQUE INFERIOR DE COTIZACIÓN + ACCESO AL MODELO */}
                <div className="pt-4 mt-6 border-t border-slate-100 dark:border-white/10 flex items-center justify-between gap-2">
                  <div className="px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/5 shrink-0">
                    <span className="block text-[9px] uppercase font-bold tracking-wider text-slate-500 dark:text-slate-400">
                      Share Price
                    </span>
                    <span
                      translate="no"
                      className="text-sm font-black font-mono text-slate-900 dark:text-white tabular-nums"
                    >
                      {formatSharePrice(company.share_price, stockCurrency)}
                    </span>
                  </div>

                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 dark:bg-blue-500/10 group-hover:bg-amber-400 text-blue-600 dark:text-blue-300 group-hover:text-slate-950 font-extrabold text-xs transition-all duration-200 shrink-0 whitespace-nowrap">
                    <span>Open Model</span>
                    <span className="transition-transform duration-200 group-hover:translate-x-0.5">
                      &rarr;
                    </span>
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