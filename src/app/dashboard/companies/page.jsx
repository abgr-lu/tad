// src/app/dashboard/companies/page.jsx
"use client";
import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useLanguage } from "@/context/LanguageContext";

const Icons = {
  Download: () => (
    <svg className="w-3.5 h-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.4}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" />
    </svg>
  ),
  Spreadsheet: () => (
    <svg className="w-4 h-4 text-amber-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M3.375 19.5h17.25m-17.25 0a1.125 1.125 0 01-1.125-1.125M3.375 19.5h7.5c.621 0 1.125-.504 1.125-1.125m-9.75 0V5.625m0 12.75v-1.5c0-.621.504-1.125 1.125-1.125m18.375 2.625V5.625m0 12.75c0 .621-.504 1.125-1.125 1.125m1.125-1.125v-1.5c0-.621-.504-1.125-1.125-1.125m0 3.75h-7.5A1.125 1.125 0 0112 18.375m9.75-12.75c0-.621-.504-1.125-1.125-1.125H3.375c-.621 0-1.125.504-1.125 1.125m19.5 0v1.5c0 .621-.504 1.125-1.125 1.125M2.25 5.625v1.5c0 .621.504 1.125 1.125 1.125m0 0h17.25m-17.25 0h7.5c.621 0 1.125.504 1.125 1.125M3.375 8.25c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125m17.25-3.75h-7.5c-.621 0-1.125.504-1.125 1.125m8.625-1.5c.621 0 1.125.504 1.125 1.125v1.5c0 .621-.504 1.125-1.125 1.125m-17.25 0h7.5m-7.5 0c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125M12 10.875v-1.5m0 1.5c0 .621-.504 1.125-1.125 1.125M12 10.875c0 .621.504 1.125 1.125 1.125m-2.25 0c.621 0 1.125.504 1.125 1.125M13.125 12h7.5m-7.5 0c-.621 0-1.125.504-1.125 1.125M20.625 12c.621 0 1.125.504 1.125 1.125v1.5c0 .621-.504 1.125-1.125 1.125m-17.25 0h7.5M12 14.625v-1.5m0 1.5c0 .621-.504 1.125-1.125 1.125M12 14.625c0 .621.504 1.125 1.125 1.125m-2.25 0c.621 0 1.125.504 1.125 1.125m0 1.5v-1.5m0 0c0-.621.504-1.125 1.125-1.125m0 0h7.5" />
    </svg>
  ),
  Lock: () => (
    <svg className="w-6 h-6 text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
    </svg>
  ),
};

export default function CompaniesDashboard() {
  const { lang, t } = useLanguage();
  const E = t.excelPlatform;

  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [downloadingFile, setDownloadingFile] = useState(null);
  const [activeSector, setActiveSector] = useState("Tankers");
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [isAuthorized, setIsAuthorized] = useState(false);

  const sectors = ["Tankers", "DB", "Master"];

  useEffect(() => {
    const verifyAccess = async () => {
      try {
        const res = await fetch("/api/auth/verify-subscription", {
          method: "POST",
        });
        if (res.ok) {
          const authData = await res.json();
          if (authData.super || authData.canAccessExcel) {
            setIsAuthorized(true);
          } else {
            setIsAuthorized(false);
          }
        } else {
          setIsAuthorized(false);
        }
      } catch (error) {
        console.error("Error verifying Excel platform access:", error);
        setIsAuthorized(false);
      } finally {
        setCheckingAuth(false);
      }
    };
    verifyAccess();
  }, []);

  const loadCompanies = useCallback(async () => {
    if (!isAuthorized) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/read?table=companies&limit=200`);
      const allData = await res.json();
      if (Array.isArray(allData)) {
        const filtered = allData
          .filter((item) => item.sector === activeSector)
          .sort((a, b) => a.id - b.id);
        setData(filtered);
      }
    } catch (error) {
      console.error("Error loading companies:", error);
    } finally {
      setLoading(false);
    }
  }, [activeSector, isAuthorized]);

  useEffect(() => {
    if (isAuthorized) {
      loadCompanies();
    }
  }, [isAuthorized, loadCompanies]);

  const localeMap = {
    en: "en-US",
    es: "es-ES",
    el: "el-GR",
    no: "nb-NO",
    sv: "sv-SE",
    da: "da-DK",
    nl: "nl-NL",
    fr: "fr-FR",
    pt: "pt-PT",
    it: "it-IT",
  };

  const formatDate = (dateString) => {
    if (!dateString) return "-";
    try {
      const date = new Date(dateString);
      if (isNaN(date.getTime())) return dateString;
      return new Intl.DateTimeFormat(localeMap[lang] || "en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "numeric",
        hour12: lang === "en",
      }).format(date);
    } catch (e) {
      return dateString;
    }
  };

  const handleDownload = async (filename) => {
    if (!filename) return;
    try {
      setDownloadingFile(filename);
      const res = await fetch(`/api/download/${encodeURIComponent(filename)}`);
      if (!res.ok) {
        let errorMessage = E.errUnable;
        try {
          const errorJson = await res.json();
          errorMessage = errorJson.error || errorMessage;
        } catch {
          const errorText = await res.text();
          if (errorText) errorMessage = errorText;
        }
        if (res.status === 403) {
          alert(`${E.errRestrictedPrefix} ${errorMessage}`);
        } else if (res.status === 401) {
          alert(E.errSessionExpired);
        } else {
          alert(`Error ${res.status}: ${errorMessage}`);
        }
        return;
      }
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.style.display = "none";
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        window.URL.revokeObjectURL(url);
        if (a.parentNode) {
          document.body.removeChild(a);
        }
      }, 200);
    } catch (error) {
      console.error("Download function error:", error);
      alert(E.errConnection);
    } finally {
      setDownloadingFile(null);
    }
  };

  if (checkingAuth) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3 text-slate-400 font-sans">
        <span className="inline-block animate-spin rounded-full h-7 w-7 border-2 border-amber-400 border-t-transparent" />
        <span className="text-xs font-mono tracking-widest uppercase">
          {E.verifyingAccess}
        </span>
      </div>
    );
  }

  if (!isAuthorized) {
    return (
      <div className="max-w-2xl mx-auto mt-10 relative overflow-hidden rounded-2xl bg-gradient-to-b from-[#0B1E38] to-[#061122] border border-amber-400/30 p-8 sm:p-10 shadow-[0_20px_50px_rgba(2,12,27,0.55)] text-center space-y-5 font-sans">
        <div className="absolute inset-x-12 top-0 h-px bg-gradient-to-r from-transparent via-amber-400/80 to-transparent pointer-events-none" />
        <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-400/10 border border-amber-400/35 flex items-center justify-center shadow-inner">
          <Icons.Lock />
        </div>
        <h2 className="text-xl sm:text-2xl font-[900] tracking-tight text-white uppercase italic">
          {E.restrictedTitle}
        </h2>
        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-md mx-auto">
          {E.restrictedBodyBefore}
          <span className="font-bold text-amber-300">
            Excel Financial Modeling Platform
          </span>
          {E.restrictedBodyAfter}
        </p>
        <div className="pt-2">
          <Link
            href="/dashboard"
            className="inline-flex items-center justify-center bg-gradient-to-r from-amber-300 via-amber-400 to-amber-500 hover:from-amber-200 hover:to-amber-400 text-slate-950 font-black text-xs uppercase tracking-widest px-6 py-3 rounded-xl transition-all shadow-[0_6px_20px_rgba(251,191,36,0.3)]"
          >
            {E.backToDashboard}
          </Link>
        </div>
      </div>
    );
  }

  const sectorAccent =
    activeSector === "DB"
      ? {
          topBar: "via-amber-400/80",
          dot: "bg-amber-400",
          labelColor: "text-amber-500 dark:text-amber-400",
        }
      : activeSector === "Master"
      ? {
          topBar: "via-emerald-400/80",
          dot: "bg-emerald-400",
          labelColor: "text-emerald-600 dark:text-emerald-400",
        }
      : {
          topBar: "via-sky-400/80",
          dot: "bg-sky-400",
          labelColor: "text-blue-600 dark:text-sky-400",
        };

  const readyFilesCount = data.filter((item) => Boolean(item.excel_path)).length;

  return (
    <div className="space-y-6 max-w-6xl mx-auto animate-fade-in pb-14 font-sans">
      {/* CABECERA INSTITUTIONAL COMMAND CENTER */}
      <header className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#07162C] via-[#0B2142] to-[#07162C] border border-blue-400/25 p-5 sm:p-6 shadow-[0_16px_40px_rgba(2,12,27,0.5)]">
        <div className="absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-amber-400/75 to-transparent pointer-events-none" />
        <div
          className="absolute inset-0 opacity-[0.05] pointer-events-none"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(148, 163, 184, 0.5) 1px, transparent 1px), linear-gradient(to bottom, rgba(148, 163, 184, 0.5) 1px, transparent 1px)",
            backgroundSize: "32px 32px",
          }}
        />
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 mb-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-blue-300">
                {E.badge}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl md:text-3xl font-[900] tracking-tight text-white uppercase italic">
              {E.titleStart}{" "}
              <span className="bg-gradient-to-r from-amber-200 via-amber-400 to-amber-500 bg-clip-text text-transparent">
                {E.titleHighlight}
              </span>
            </h1>
            <p className="text-xs text-slate-300/90 mt-1 font-medium">
              {E.subtitle}
            </p>
          </div>
          <div className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-white/[0.04] border border-white/10 text-[11px] font-bold text-slate-200 self-start sm:self-center shrink-0">
            <Icons.Spreadsheet />
            <span>{E.suiteActive}</span>
          </div>
        </div>
      </header>

      {/* SELECTOR DE SECTORES (TABS) + CONTADOR EN VIVO */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex flex-wrap gap-1.5 p-1.5 bg-[#08162B] w-fit rounded-2xl border border-blue-400/20 shadow-inner">
          {sectors.map((sector) => {
            const isActive = activeSector === sector;
            return (
              <button
                key={sector}
                type="button"
                onClick={() => setActiveSector(sector)}
                className={`px-5 sm:px-6 py-2 rounded-xl text-xs font-black tracking-wider uppercase transition-all duration-200 cursor-pointer ${
                  isActive
                    ? sector === "DB"
                      ? "bg-amber-400 text-slate-950 shadow-[0_0_20px_rgba(251,191,36,0.4)]"
                      : sector === "Master"
                      ? "bg-emerald-400 text-slate-950 shadow-[0_0_20px_rgba(16,185,129,0.4)]"
                      : "bg-blue-500 text-white shadow-[0_0_20px_rgba(59,130,246,0.45)]"
                    : "text-slate-300 hover:text-white hover:bg-white/[0.04]"
                }`}
              >
                {sector === "DB" ? "Dry Bulk" : sector}
              </button>
            );
          })}
        </div>
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-white dark:bg-[#0B192E] border border-slate-200 dark:border-blue-400/20 text-[11px] font-semibold text-slate-600 dark:text-slate-300 w-fit">
          <span>{E.categoryLabel}</span>
          <strong className={sectorAccent.labelColor}>
            {activeSector === "DB" ? "Dry Bulk" : activeSector}
          </strong>
          {!loading && data.length > 0 && (
            <>
              <span className="text-slate-400">•</span>
              <span className="font-mono font-bold text-slate-800 dark:text-white">
                {readyFilesCount} {E.readyLabel} / {data.length} {E.totalLabel}
              </span>
            </>
          )}
        </div>
      </div>

      {/* CONTENEDOR PRINCIPAL: TARJETAS EN MÓVIL + TABLA EN ESCRITORIO */}
      <div className="relative overflow-hidden bg-white dark:bg-gradient-to-b dark:from-[#0D1D35] dark:to-[#081324] border border-slate-200 dark:border-blue-400/25 rounded-2xl shadow-[0_14px_35px_rgba(2,12,27,0.4)]">
        <div
          className={`absolute inset-x-10 top-0 h-[2px] bg-gradient-to-r from-transparent ${sectorAccent.topBar} to-transparent pointer-events-none`}
        />

        {/* VISTA MÓVIL (TARJETAS SIN SCROLL HORIZONTAL) */}
        <div className="md:hidden divide-y divide-slate-200/80 dark:divide-slate-800/70">
          {data.length > 0 ? (
            data.map((company) => (
              <div key={company.id} className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="inline-flex items-start gap-2 font-extrabold text-slate-900 dark:text-white tracking-tight text-sm leading-snug">
                    <span
                      className={`w-1.5 h-1.5 rounded-full shrink-0 mt-1.5 ${sectorAccent.dot}`}
                    />
                    <span>{company.name}</span>
                  </div>
                  <span className="font-mono text-[11px] inline-flex items-center px-2 py-0.5 rounded-lg bg-blue-50 dark:bg-[#050E1D] text-blue-700 dark:text-amber-300 border border-blue-200 dark:border-amber-400/30 font-black tracking-wider shrink-0">
                    {company.ticket_1 || "-"}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="inline-block px-2 py-1 rounded-lg bg-slate-100 dark:bg-white/[0.04] text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-white/10 font-mono text-[11px] font-semibold tracking-tight">
                    {formatDate(company.created_at)}
                  </span>

                  {company.excel_path ? (
                    <button
                      type="button"
                      onClick={() => handleDownload(company.excel_path)}
                      disabled={downloadingFile === company.excel_path}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-[11px] font-black tracking-wider uppercase bg-gradient-to-r from-emerald-500 via-emerald-400 to-teal-400 text-slate-950 shadow-[0_4px_15px_rgba(16,185,129,0.25)] disabled:opacity-50 transition-all cursor-pointer shrink-0"
                    >
                      {downloadingFile === company.excel_path ? (
                        <>
                          <span className="inline-block animate-spin rounded-full h-3.5 w-3.5 border-2 border-slate-950 border-t-transparent" />
                          <span>{E.downloadingBtn}</span>
                        </>
                      ) : (
                        <>
                          <Icons.Download />
                          <span>{E.downloadBtn}</span>
                        </>
                      )}
                    </button>
                  ) : (
                    <span className="inline-block px-3 py-1.5 rounded-xl text-[10px] font-black tracking-widest uppercase bg-slate-100 dark:bg-white/[0.04] text-slate-400 border border-slate-200 dark:border-white/10 shrink-0">
                      {E.comingSoonBtn}
                    </span>
                  )}
                </div>
              </div>
            ))
          ) : (
            <div className="py-12 px-4 text-center">
              {loading ? (
                <div className="flex flex-col items-center gap-2.5">
                  <span className="inline-block animate-spin rounded-full h-6 w-6 border-2 border-amber-400 border-t-transparent" />
                  <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tracking-wider uppercase">
                    {E.queryingVault}
                  </span>
                </div>
              ) : (
                <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tracking-wider uppercase">
                  {E.noRecordsFor} {activeSector === "DB" ? "Dry Bulk" : activeSector}.
                </span>
              )}
            </div>
          )}
        </div>

        {/* VISTA ESCRITORIO (TABLA ORIGINAL) */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full border-collapse text-left min-w-[680px]">
            <thead>
              <tr className="bg-slate-100 dark:bg-[#050E1C] border-b border-slate-200 dark:border-blue-400/20 text-[10px] sm:text-[11px] font-black tracking-[0.14em] text-slate-500 dark:text-slate-300 uppercase">
                <th className="py-4 px-6 text-slate-800 dark:text-white">{E.colCompany}</th>
                <th className="py-4 px-6">{E.colTicker}</th>
                <th className="py-4 px-6">{E.colUpdated}</th>
                <th className="py-4 px-6 text-right">{E.colFile}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800/70 text-sm font-medium">
              {data.length > 0 ? (
                data.map((company) => (
                  <tr
                    key={company.id}
                    className="group hover:bg-blue-50/60 dark:hover:bg-blue-500/[0.07] transition-colors duration-150"
                  >
                    <td className="py-4 px-6">
                      <div className="inline-flex items-center gap-2.5 font-extrabold text-slate-900 dark:text-white tracking-tight">
                        <span
                          className={`w-1.5 h-1.5 rounded-full shrink-0 ${sectorAccent.dot}`}
                        />
                        <span>{company.name}</span>
                      </div>
                    </td>
                    <td className="py-4 px-6 font-mono text-xs">
                      <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-[#050E1D] text-blue-700 dark:text-amber-300 border border-blue-200 dark:border-amber-400/30 font-black tracking-wider">
                        {company.ticket_1 || "-"}
                      </span>
                    </td>
                    <td className="py-4 px-6 font-mono text-xs">
                      <span className="inline-block px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-white/[0.04] text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-white/10 font-semibold tracking-tight">
                        {formatDate(company.created_at)}
                      </span>
                    </td>
                    <td className="py-4 px-6 text-right">
                      {company.excel_path ? (
                        <button
                          type="button"
                          onClick={() => handleDownload(company.excel_path)}
                          disabled={downloadingFile === company.excel_path}
                          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs font-black tracking-wider uppercase bg-gradient-to-r from-emerald-500 via-emerald-400 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-slate-950 shadow-[0_4px_15px_rgba(16,185,129,0.25)] hover:shadow-[0_6px_22px_rgba(16,185,129,0.4)] disabled:opacity-50 transition-all cursor-pointer"
                        >
                          {downloadingFile === company.excel_path ? (
                            <>
                              <span className="inline-block animate-spin rounded-full h-3.5 w-3.5 border-2 border-slate-950 border-t-transparent" />
                              <span>{E.downloadingBtn}</span>
                            </>
                          ) : (
                            <>
                              <Icons.Download />
                              <span>{E.downloadBtn}</span>
                            </>
                          )}
                        </button>
                      ) : (
                        <span className="inline-block px-3.5 py-1.5 rounded-xl text-[10px] font-black tracking-widest uppercase bg-slate-100 dark:bg-white/[0.04] text-slate-400 dark:text-slate-400 border border-slate-200 dark:border-white/10">
                          {E.comingSoonBtn}
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={4} className="py-16 text-center">
                    {loading ? (
                      <div className="flex flex-col items-center gap-2.5">
                        <span className="inline-block animate-spin rounded-full h-6 w-6 border-2 border-amber-400 border-t-transparent" />
                        <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tracking-wider uppercase">
                          {E.queryingVault}
                        </span>
                      </div>
                    ) : (
                      <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tracking-wider uppercase">
                        {E.noRecordsFor} {activeSector === "DB" ? "Dry Bulk" : activeSector}.
                      </span>
                    )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* PIE DE PÁGINA */}
      <footer className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-500 dark:text-slate-400 tracking-wider uppercase px-1">
        <span>{E.footerNote}</span>
      </footer>
    </div>
  );
}