// src/app/dashboard/shipping/ShippingClientDirectory.jsx
"use client";
import React, { useState, useMemo, useRef, useEffect } from "react";
import Link from "next/link";
import { useLanguage } from "@/context/LanguageContext";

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
      badge:
        "bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/30 dark:border-sky-400/25",
      dot: "bg-sky-400",
    };
  }
  if (s.includes("bulk")) {
    return {
      topBar: "via-amber-400",
      badge:
        "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30 dark:border-amber-400/25",
      dot: "bg-amber-400",
    };
  }
  if (s.includes("lng") || s.includes("lpg") || s.includes("gas")) {
    return {
      topBar: "via-cyan-400",
      badge:
        "bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 border-cyan-500/30 dark:border-cyan-400/25",
      dot: "bg-cyan-400",
    };
  }
  if (s.includes("offshore")) {
    return {
      topBar: "via-emerald-400",
      badge:
        "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 dark:border-emerald-400/25",
      dot: "bg-emerald-400",
    };
  }
  if (s.includes("container")) {
    return {
      topBar: "via-indigo-400",
      badge:
        "bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border-indigo-500/30 dark:border-indigo-400/25",
      dot: "bg-indigo-400",
    };
  }
  return {
    topBar: "via-blue-400",
    badge:
      "bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/30 dark:border-blue-400/25",
    dot: "bg-blue-400",
  };
}

function BellIcon({ active = false, className = "w-3.5 h-3.5" }) {
  return (
    <svg
      className={className}
      fill={active ? "currentColor" : "none"}
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={2.1}
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M14.857 17.082a23.848 23.848 0 005.454-1.31A8.967 8.967 0 0118 9.75v-.7V9A6 6 0 006 9v.75a8.967 8.967 0 01-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 01-5.714 0m5.714 0a3 3 0 11-5.714 0"
      />
    </svg>
  );
}

export default function ShippingClientDirectory({
  initialCompanies = [],
  initialAlerts = {},
  initialRsiAlertsEnabled = false,
}) {
  const { lang, t } = useLanguage();
  const D = t.shippingDirectory;
  const isEs = lang === "es";
  const [searchQuery, setSearchQuery] = useState("");
  const [showEvEbitdaList, setShowEvEbitdaList] = useState(false);
  const [alertsMap, setAlertsMap] = useState(initialAlerts || {});
  const [preferredModeImportant, setPreferredModeImportant] = useState(true);
  const [togglingTicker, setTogglingTicker] = useState(null);
  const [bulkLoading, setBulkLoading] = useState(false);
  const [bulkMenuOpen, setBulkMenuOpen] = useState(false);
  const [rsiAlertEnabled, setRsiAlertEnabled] = useState(
    Boolean(initialRsiAlertsEnabled)
  );
  const [savingRsiAlert, setSavingRsiAlert] = useState(false);
  const bulkMenuRef = useRef(null);

  useEffect(() => {
    const handleOutside = (e) => {
      if (bulkMenuRef.current && !bulkMenuRef.current.contains(e.target)) {
        setBulkMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const handleToggleRsiAlert = async () => {
    if (savingRsiAlert) return;
    const nextVal = !rsiAlertEnabled;
    setSavingRsiAlert(true);
    setRsiAlertEnabled(nextVal);
    try {
      const res = await fetch("/api/user/rsi-alert", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled: nextVal }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        setRsiAlertEnabled(!nextVal);
      }
    } catch (err) {
      setRsiAlertEnabled(!nextVal);
    } finally {
      setSavingRsiAlert(false);
    }
  };

  // Tickers elegibles con cobertura SEC
  const eligibleSecTickers = useMemo(() => {
    return initialCompanies
      .filter((c) => Boolean(c.has_sec_alerts))
      .map((c) => String(c.ticker).trim().toUpperCase());
  }, [initialCompanies]);

  const activeAlertsCount = useMemo(() => {
    return eligibleSecTickers.filter((tk) => Boolean(alertsMap[tk]?.subscribed)).length;
  }, [eligibleSecTickers, alertsMap]);

  const allImportantActive = useMemo(() => {
    if (eligibleSecTickers.length === 0) return false;
    return eligibleSecTickers.every(
      (tk) => alertsMap[tk]?.subscribed && alertsMap[tk]?.onlyImportant === true
    );
  }, [eligibleSecTickers, alertsMap]);

  const allFullActive = useMemo(() => {
    if (eligibleSecTickers.length === 0) return false;
    return eligibleSecTickers.every(
      (tk) => alertsMap[tk]?.subscribed && alertsMap[tk]?.onlyImportant === false
    );
  }, [eligibleSecTickers, alertsMap]);

  // Activar/desactivar todas las alertas en bloque
  const handleBulkAlerts = async (enabled, onlyImportant = true) => {
    if (bulkLoading) return;
    setBulkLoading(true);
    if (enabled) {
      setPreferredModeImportant(onlyImportant);
    }
    try {
      const res = await fetch("/api/shipping/alerts/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled, onlyImportant }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok) {
        if (!enabled) {
          setAlertsMap({});
        } else {
          const nextMap = {};
          (data.subscribedTickers || []).forEach((tk) => {
            nextMap[String(tk).toUpperCase()] = {
              subscribed: true,
              onlyImportant: Boolean(data.onlyImportant),
            };
          });
          setAlertsMap(nextMap);
        }
        setBulkMenuOpen(false);
      }
    } catch (err) {
      console.error("Error en alerta masiva:", err);
    } finally {
      setBulkLoading(false);
    }
  };

  // Alternar alerta individual desde la tarjeta
  const handleToggleSingleAlert = async (e, tickerUpper) => {
    e.preventDefault();
    e.stopPropagation();
    if (togglingTicker === tickerUpper || bulkLoading) return;
    const currentlySubscribed = Boolean(alertsMap[tickerUpper]?.subscribed);
    const nextEnabled = !currentlySubscribed;
    const modeToUse = preferredModeImportant;
    setTogglingTicker(tickerUpper);

    // Actualización optimista instantánea
    setAlertsMap((prev) => {
      const copy = { ...prev };
      if (nextEnabled) {
        copy[tickerUpper] = { subscribed: true, onlyImportant: modeToUse };
      } else {
        delete copy[tickerUpper];
      }
      return copy;
    });

    try {
      const res = await fetch(`/api/shipping/${tickerUpper}/alert`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enabled: nextEnabled,
          onlyImportant: modeToUse,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        // Revertir si hubo error
        setAlertsMap((prev) => {
          const copy = { ...prev };
          if (currentlySubscribed) {
            copy[tickerUpper] = { subscribed: true, onlyImportant: modeToUse };
          } else {
            delete copy[tickerUpper];
          }
          return copy;
        });
      }
    } catch (err) {
      console.error("Error alternando alerta individual:", err);
    } finally {
      setTogglingTicker(null);
    }
  };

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

  // Ordenación para la vista EV/EBITDA (de menor a mayor múltiplo; Neg. y N/A al final)
  const evEbitdaSortedCompanies = useMemo(() => {
    return [...filteredCompanies].sort((a, b) => {
      const aVal =
        a.ev_ebitda !== null && a.ev_ebitda !== undefined && Number.isFinite(a.ev_ebitda)
          ? a.ev_ebitda
          : null;
      const bVal =
        b.ev_ebitda !== null && b.ev_ebitda !== undefined && Number.isFinite(b.ev_ebitda)
          ? b.ev_ebitda
          : null;
      if (aVal !== null && bVal !== null) return aVal - bVal;
      if (aVal !== null) return -1;
      if (bVal !== null) return 1;
      return formatCompanyName(a.name).localeCompare(formatCompanyName(b.name));
    });
  }, [filteredCompanies]);

  return (
    <div className="space-y-6 max-w-7xl mx-auto animate-fade-in pb-14 font-sans">
      {/* CABECERA COMPACTA Y 100% RESPONSIVE */}
      <div className="relative rounded-2xl bg-gradient-to-r from-[#07162C] via-[#0B2142] to-[#07162C] border border-blue-400/25 p-5 sm:p-6 shadow-lg">
        {/* Línea superior luminosa */}
        <div className="absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-amber-400/75 to-transparent pointer-events-none" />
        {/* Fila superior: Título compacto a la izquierda + Alertas SEC + Alertas RSI + Buscador a la derecha */}
        <div className="relative z-20 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
              <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.2em] text-blue-300">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                {D.badge}
              </span>
              <span className="text-slate-600">•</span>
              <span className="text-[11px] font-semibold text-slate-300">
                {D.showing} <strong className="text-amber-400">{filteredCompanies.length}</strong>{" "}
                {D.of} <strong className="text-white">{initialCompanies.length}</strong>{" "}
                {D.companies}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl md:text-3xl font-[900] tracking-tight text-white uppercase italic leading-tight">
              {D.titleStart}{" "}
              <span className="bg-gradient-to-r from-amber-200 via-amber-400 to-amber-500 bg-clip-text text-transparent">
                {D.titleHighlight}
              </span>
            </h1>
            <p className="text-xs text-slate-300/90 mt-1 font-medium max-w-2xl">
              {D.subtitle}
            </p>
          </div>

          {/* CONTROLES DERECHA: ALERTA GENERAL SEC + ALERTA DIARIA RSI + BUSCADOR */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
            {eligibleSecTickers.length > 0 && (
              <div ref={bulkMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setBulkMenuOpen((prev) => !prev)}
                  className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl border text-xs font-extrabold uppercase tracking-wider transition-all cursor-pointer ${
                    activeAlertsCount > 0
                      ? "bg-amber-400/15 border-amber-400/60 text-amber-300 hover:bg-amber-400/25 shadow-[0_0_18px_rgba(251,191,36,0.15)]"
                      : "bg-slate-800/90 border-blue-400/40 text-slate-200 hover:border-amber-400/60 hover:text-white"
                  }`}
                >
                  <BellIcon
                    active={activeAlertsCount > 0}
                    className={`w-4 h-4 ${
                      activeAlertsCount > 0 ? "text-amber-400" : "text-slate-300"
                    }`}
                  />
                  <span>{isEs ? "Alertas SEC" : "SEC Alerts"}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-md font-mono text-[10px] font-black ${
                      activeAlertsCount > 0
                        ? "bg-amber-400 text-slate-950"
                        : "bg-white/10 text-slate-300"
                    }`}
                  >
                    {activeAlertsCount}/{eligibleSecTickers.length}
                  </span>
                </button>
                {bulkMenuOpen && (
                  <div className="absolute left-0 sm:left-auto sm:right-0 mt-2 w-[min(20rem,calc(100vw-2.5rem))] sm:w-80 rounded-2xl bg-[#09182E] border border-blue-400/35 shadow-[0_20px_50px_rgba(2,12,27,0.88)] p-4 z-50 space-y-3">
                    <div className="border-b border-white/10 pb-2">
                      <span className="text-[11px] font-black uppercase tracking-wider text-white block">
                        {isEs
                          ? `Alertas Email Masivas (${eligibleSecTickers.length} navieras SEC)`
                          : `Bulk Email Alerts (${eligibleSecTickers.length} SEC companies)`}
                      </span>
                      <span className="text-[11px] text-slate-300 block mt-0.5">
                        {isEs
                          ? "Activa todas a la vez y ajusta después cada tarjeta individualmente."
                          : "Enable all at once, then fine-tune individual cards anytime."}
                      </span>
                    </div>
                    <div className="space-y-2">
                      <button
                        type="button"
                        disabled={bulkLoading}
                        onClick={() => handleBulkAlerts(true, true)}
                        className={`w-full text-left px-3 py-2.5 rounded-xl border text-xs transition-all cursor-pointer ${
                          allImportantActive
                            ? "bg-amber-400 text-slate-950 border-amber-300 font-extrabold"
                            : "bg-white/[0.04] text-slate-200 border-white/10 hover:border-amber-400/45 font-semibold"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span>
                            {isEs
                              ? "Activar todas · Solo Relevantes (KEY)"
                              : "Enable All · Key Filings Only"}
                          </span>
                          {allImportantActive && <span className="text-xs font-black">✓</span>}
                        </div>
                        <span
                          className={`block text-[10px] mt-0.5 ${
                            allImportantActive ? "text-slate-800" : "text-slate-400"
                          }`}
                        >
                          6-K, 20-F, 8-K, 10-Q, 10-K, SC 13D/G
                        </span>
                      </button>
                      <button
                        type="button"
                        disabled={bulkLoading}
                        onClick={() => handleBulkAlerts(true, false)}
                        className={`w-full text-left px-3 py-2.5 rounded-xl border text-xs transition-all cursor-pointer ${
                          allFullActive
                            ? "bg-amber-400 text-slate-950 border-amber-300 font-extrabold"
                            : "bg-white/[0.04] text-slate-200 border-white/10 hover:border-amber-400/45 font-semibold"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span>
                            {isEs
                              ? "Activar todas · Todos los informes SEC"
                              : "Enable All · All SEC Filings"}
                          </span>
                          {allFullActive && <span className="text-xs font-black">✓</span>}
                        </div>
                        <span
                          className={`block text-[10px] mt-0.5 ${
                            allFullActive ? "text-slate-800" : "text-slate-400"
                          }`}
                        >
                          {isEs
                            ? "Incluye Form 4, prospectos y avisos menores"
                            : "Includes Form 4, prospectuses & routine notices"}
                        </span>
                      </button>
                    </div>
                    {activeAlertsCount > 0 && (
                      <button
                        type="button"
                        disabled={bulkLoading}
                        onClick={() => handleBulkAlerts(false, true)}
                        className="w-full py-2 rounded-xl text-[11px] font-bold text-rose-400 hover:bg-rose-500/10 border border-rose-500/25 transition-colors cursor-pointer"
                      >
                        {bulkLoading
                          ? isEs
                            ? "Actualizando..."
                            : "Updating..."
                          : isEs
                          ? "Desactivar todas las alertas"
                          : "Turn off all alerts"}
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* ALERTA DIARIA GLOBAL DE RSI (14D) */}
            <button
              type="button"
              disabled={savingRsiAlert}
              onClick={handleToggleRsiAlert}
              title={
                isEs
                  ? "Recibir un email diario tras el cierre US con el RSI (14D) de todas las navieras"
                  : "Receive a daily email after US market close with the RSI (14D) for all companies"
              }
              className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl border text-xs font-extrabold uppercase tracking-wider transition-all cursor-pointer ${
                rsiAlertEnabled
                  ? "bg-emerald-500/15 border-emerald-400/60 text-emerald-300 hover:bg-emerald-500/25 shadow-[0_0_18px_rgba(52,211,153,0.15)]"
                  : "bg-slate-800/90 border-blue-400/40 text-slate-200 hover:border-emerald-400/60 hover:text-white"
              }`}
            >
              <BellIcon
                active={rsiAlertEnabled}
                className={`w-4 h-4 ${
                  rsiAlertEnabled ? "text-emerald-400" : "text-slate-300"
                }`}
              />
              <span>{isEs ? "Alertas RSI" : "RSI Alerts"}</span>
              <span
                className={`px-1.5 py-0.5 rounded-md font-mono text-[10px] font-black ${
                  rsiAlertEnabled
                    ? "bg-emerald-400 text-slate-950"
                    : "bg-white/10 text-slate-300"
                }`}
              >
                {rsiAlertEnabled ? "ON" : "OFF"}
              </span>
            </button>

            {/* BUSCADOR DE ALTO CONTRASTE */}
            <div className="w-full sm:w-72 md:w-80 shrink-0">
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
                  placeholder={D.searchPlaceholder}
                  className="w-full bg-slate-800/90 hover:bg-slate-800 focus:bg-slate-800 border border-blue-400/45 focus:border-amber-400 rounded-xl pl-10 pr-9 py-2.5 text-xs sm:text-sm font-medium text-white placeholder-slate-300 focus:outline-none focus:ring-2 focus:ring-amber-400/25 transition-all shadow-md"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    title={D.clearSearchTitle}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-300 hover:text-amber-300 transition-colors cursor-pointer"
                  >
                    ✕
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* BARRA DE BOTONES POR SECTOR + BOTÓN EV/EBITDA PEGADO A LA DERECHA */}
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
            {D.allFilter} ({initialCompanies.length})
          </button>
          {availableSegments.map((seg) => {
            const isActive = searchQuery.trim().toLowerCase() === seg.toLowerCase();
            return (
              <button
                key={seg}
                type="button"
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
          <button
            type="button"
            onClick={() => setShowEvEbitdaList((prev) => !prev)}
            className={`sm:ml-auto inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-[11px] font-extrabold uppercase tracking-wider border transition-all cursor-pointer ${
              showEvEbitdaList
                ? "bg-emerald-400 text-slate-950 border-emerald-300 shadow-[0_0_16px_rgba(52,211,153,0.4)]"
                : "bg-emerald-500/15 text-emerald-300 border-emerald-400/40 hover:bg-emerald-500/25 hover:text-white"
            }`}
          >
            <span>EV / EBITDA</span>
          </button>
        </div>
      </div>

      {/* CONTENIDO PRINCIPAL: LISTADO EV/EBITDA O GRID DE TARJETAS */}
      {filteredCompanies.length === 0 ? (
        <div className="bg-white dark:bg-[#0B192E] border border-slate-200 dark:border-blue-500/20 rounded-2xl p-12 text-center shadow-lg">
          <p className="text-slate-600 dark:text-slate-300 text-sm font-medium">
            {D.noResultsStart} &quot;
            <span className="text-amber-500 dark:text-amber-400 font-bold">
              {searchQuery}
            </span>
            &quot;.
          </p>
          <button
            type="button"
            onClick={() => setSearchQuery("")}
            className="mt-4 px-4 py-2 rounded-xl bg-amber-400 text-slate-950 text-xs font-extrabold uppercase tracking-wider hover:bg-amber-300 transition-colors cursor-pointer"
          >
            {D.resetFilter}
          </button>
        </div>
      ) : showEvEbitdaList ? (
        <div className="space-y-4">
          {/* AVISO LEGAL / CRITERIO DE RATES Y DD */}
          <div className="rounded-xl bg-amber-500/10 border border-amber-400/35 px-4 py-3 text-xs text-amber-800 dark:text-amber-200 leading-relaxed">
            <strong className="font-extrabold uppercase tracking-wider mr-1.5">
              {isEs ? "Nota importante:" : "Important note:"}
            </strong>
            {isEs
              ? "Los múltiplos NTM Adj. EV/EBITDA mostrados se calculan con los rates por defecto de cada naviera. Cada usuario puede y debe ajustar estos rates según su propio criterio dentro del modelo de cada compañía y realizar su propia Due Diligence (DD)."
              : "Displayed NTM Adj. EV/EBITDA multiples are calculated using each company's default rates. Every user can and should adjust these rates according to their own criteria inside each company model and conduct their own Due Diligence (DD)."}
          </div>
          {/* LISTADO UNA NAVIERA POR LÍNEA */}
          <div className="bg-white dark:bg-[#0A1628] border border-slate-200 dark:border-blue-400/25 rounded-2xl overflow-hidden shadow-lg">
            <div className="grid grid-cols-12 items-center px-4 sm:px-5 py-3 bg-slate-100 dark:bg-[#050E1C] border-b border-slate-200 dark:border-blue-400/20 text-[10px] sm:text-[11px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-300">
              <div className="col-span-7 sm:col-span-6">
                {isEs ? "Naviera" : "Company"}
              </div>
              <div className="hidden sm:block sm:col-span-3">
                {isEs ? "Sector" : "Segment"}
              </div>
              <div className="col-span-5 sm:col-span-3 text-right">
                EV / EBITDA (NTM)
              </div>
            </div>
            <div className="divide-y divide-slate-200 dark:divide-white/10">
              {evEbitdaSortedCompanies.map((company) => {
                const tickerUpper = String(company.ticker).toUpperCase();
                const displayName = formatCompanyName(company.name);
                const accent = getSegmentAccent(company.segment);
                const hasValidEv =
                  company.ev_ebitda !== null &&
                  company.ev_ebitda !== undefined &&
                  Number.isFinite(company.ev_ebitda);
                const evDisplay = hasValidEv
                  ? `${company.ev_ebitda.toFixed(1)}x`
                  : company.ev_ebitda_neg
                  ? "Neg."
                  : "N/A";
                return (
                  <Link
                    key={`ev-${tickerUpper}`}
                    href={`/dashboard/shipping/${tickerUpper}`}
                    className="grid grid-cols-12 items-center px-4 sm:px-5 py-3 hover:bg-slate-50 dark:hover:bg-white/[0.04] transition-colors group"
                  >
                    <div className="col-span-7 sm:col-span-6 flex items-center gap-2.5 min-w-0 pr-2">
                      <span
                        translate="no"
                        className="notranslate shrink-0 text-[11px] font-black font-mono px-2 py-0.5 rounded-md bg-blue-50 dark:bg-[#050E1D] text-blue-700 dark:text-amber-300 border border-blue-200 dark:border-amber-400/30"
                      >
                        {tickerUpper}
                      </span>
                      <span
                        translate="no"
                        className="notranslate text-xs sm:text-sm font-bold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-amber-300 truncate transition-colors"
                      >
                        {displayName}
                      </span>
                    </div>
                    <div className="hidden sm:block sm:col-span-3 min-w-0 pr-2">
                      {company.segment ? (
                        <span
                          className={`inline-block text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full border truncate max-w-full ${accent.badge}`}
                        >
                          {company.segment}
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400">-</span>
                      )}
                    </div>
                    <div className="col-span-5 sm:col-span-3 text-right font-mono tabular-nums">
                      <span
                        className={`inline-block text-xs sm:text-sm font-black px-2.5 py-1 rounded-lg border ${
                          hasValidEv
                            ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
                            : "bg-slate-100 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 border-slate-300 dark:border-slate-700"
                        }`}
                      >
                        {evDisplay}
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredCompanies.map((company) => {
            const tickerUpper = String(company.ticker).toUpperCase();
            const stockCurrency = String(company.currency || "USD").trim().toUpperCase();
            const displayName = formatCompanyName(company.name);
            const accent = getSegmentAccent(company.segment);
            const hasSecAlerts = Boolean(company.has_sec_alerts);
            const alertInfo = alertsMap[tickerUpper];
            const isAlertActive = Boolean(alertInfo?.subscribed);
            const isBusy = togglingTicker === tickerUpper;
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
                      className="notranslate inline-flex items-center gap-1.5 text-xs font-black tracking-wider uppercase px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-[#050E1D] text-blue-700 dark:text-amber-300 border border-blue-200 dark:border-amber-400/30 font-mono shadow-inner shrink-0"
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${accent.dot}`} />
                      {tickerUpper}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {company.segment && (
                        <span
                          className={`text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${accent.badge}`}
                        >
                          {company.segment}
                        </span>
                      )}
                      {/* CAMPANITA INDIVIDUAL (SOLO SI TIENE COBERTURA SEC) */}
                      {hasSecAlerts && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={(e) => handleToggleSingleAlert(e, tickerUpper)}
                          title={
                            isAlertActive
                              ? isEs
                                ? `Alerta SEC activa (${
                                    alertInfo.onlyImportant ? "Relevantes" : "Todos"
                                  }) · Clic para desactivar`
                                : `SEC alert active (${
                                    alertInfo.onlyImportant ? "Key" : "All"
                                  }) · Click to turn off`
                              : isEs
                              ? `Activar alerta email SEC para ${tickerUpper}`
                              : `Enable SEC email alert for ${tickerUpper}`
                          }
                          aria-label={`Toggle SEC alert for ${tickerUpper}`}
                          className={`inline-flex items-center gap-1 p-1.5 rounded-lg border transition-all cursor-pointer ${
                            isAlertActive
                              ? "bg-amber-400/15 border-amber-400/60 text-amber-500 dark:text-amber-300 hover:bg-amber-400/25 shadow-xs"
                              : "bg-slate-100 dark:bg-white/[0.04] border-slate-200 dark:border-white/10 text-slate-400 hover:text-amber-500 dark:hover:text-amber-300 hover:border-amber-400/40"
                          }`}
                        >
                          <BellIcon active={isAlertActive} className="w-3.5 h-3.5" />
                          {isAlertActive && alertInfo.onlyImportant === false && (
                            <span className="text-[8px] font-mono font-black uppercase pr-0.5">
                              ALL
                            </span>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                  {/* Nombre propio de la naviera intacto */}
                  <h2
                    translate="no"
                    className="notranslate text-base sm:text-[17px] font-extrabold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-amber-300 transition-colors tracking-tight line-clamp-2 leading-snug"
                  >
                    {displayName}
                  </h2>
                </div>
                {/* BLOQUE INFERIOR DE COTIZACIÓN + ACCESO AL MODELO */}
                <div className="pt-4 mt-6 border-t border-slate-100 dark:border-white/10 flex items-center justify-between gap-2">
                  <div className="px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/5 shrink-0">
                    <span className="block text-[9px] uppercase font-bold tracking-wider text-slate-500 dark:text-slate-400">
                      {D.sharePrice}
                    </span>
                    <span className="text-sm font-black font-mono text-slate-900 dark:text-white tabular-nums">
                      {formatSharePrice(company.share_price, stockCurrency)}
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 dark:bg-blue-500/10 group-hover:bg-amber-400 text-blue-600 dark:text-blue-300 group-hover:text-slate-950 font-extrabold text-xs transition-all duration-200 shrink-0 whitespace-nowrap">
                    <span>{D.openModel}</span>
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