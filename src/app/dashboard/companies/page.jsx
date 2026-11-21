// src/app/dashboard/companies/[id]/page.jsx
"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";

export default function CompaniesDashboard() {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [downloadingFile, setDownloadingFile] = useState(null);
  const [activeSector, setActiveSector] = useState("Tankers");

  // Estados para el control de acceso estricto al módulo Excel
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [isAuthorized, setIsAuthorized] = useState(false);

  const sectors = ["Tankers", "DB", "Master"];

  // 1. VERIFICACIÓN DE PERMISOS ANTES DE MOSTRAR LA PLATAFORMA
  useEffect(() => {
    const verifyAccess = async () => {
      try {
        const res = await fetch("/api/auth/verify-subscription", {
          method: "POST",
        });

        if (res.ok) {
          const authData = await res.json();
          // Solo autoriza si es Super Admin O si tiene excel_access activo + fecha vigente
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

  // 2. CARGA DE DATOS DESDE LA API CON SECTORES (SOLO SI ESTÁ AUTORIZADO)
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

  // Función auxiliar para formatear la fecha a estilo inglés, sin segundos y sin la "T"
  const formatDate = (dateString) => {
    if (!dateString) return "-";
    try {
      const date = new Date(dateString);
      if (isNaN(date.getTime())) return dateString;
      return new Intl.DateTimeFormat("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "numeric",
        hour12: true,
      }).format(date);
    } catch (e) {
      return dateString;
    }
  };

  // 3. DESCARGA SEGURA DE ARCHIVOS (BLOB) OPTIMIZADA
  const handleDownload = async (filename) => {
    if (!filename) return;
    try {
      setDownloadingFile(filename);
      const res = await fetch(`/api/download/${encodeURIComponent(filename)}`);

      if (!res.ok) {
        let errorMessage = "Unable to download file.";
        try {
          const errorJson = await res.json();
          errorMessage = errorJson.error || errorMessage;
        } catch {
          const errorText = await res.text();
          if (errorText) errorMessage = errorText;
        }

        if (res.status === 403) {
          alert(`⚠️ Access Restricted: ${errorMessage}`);
        } else if (res.status === 401) {
          alert("⚠️ Your session has expired. Please sign in again.");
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
      alert("Connection error during download.");
    } finally {
      setDownloadingFile(null);
    }
  };

  // PANTALLA DE CARGA MIENTRAS SE VERIFICA LA SUSCRIPCIÓN
  if (checkingAuth) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3 text-slate-400">
        <span className="inline-block animate-spin rounded-full h-7 w-7 border-2 border-blue-500 border-t-transparent" />
        <span className="text-xs font-mono tracking-widest uppercase">
          Verifying Excel Platform Access...
        </span>
      </div>
    );
  }

  // PANTALLA DE ACCESO RESTRINGIDO SI NO CUMPLE LAS CONDICIONES
  if (!isAuthorized) {
    return (
      <div className="max-w-2xl mx-auto mt-12 p-8 bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-lg text-center space-y-5">
        <div className="w-14 h-14 mx-auto rounded-full bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-500 text-2xl font-black">
          !
        </div>
        <h2 className="text-xl sm:text-2xl font-[900] tracking-tight text-slate-900 dark:text-white uppercase">
          Access Restricted
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-md mx-auto">
          Your current plan does not include active access to the{" "}
          <span className="font-bold text-slate-900 dark:text-white">
            Excel Financial Modeling Platform
          </span>
          . Please contact support or upgrade your subscription to unlock institutional Excel models.
        </p>
        <div className="pt-2">
          <Link
            href="/dashboard"
            className="inline-flex items-center justify-center bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs uppercase tracking-wider px-6 py-3 rounded-xl transition-colors"
          >
            &larr; Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  // CONTENIDO AUTORIZADO DE LA PLATAFORMA EXCEL
  return (
    <div className="space-y-8 max-w-5xl mx-auto animate-fade-in pb-12">
      {/* CABECERA CORPORATIVA */}
      <header className="border-b border-slate-200 dark:border-slate-800 pb-5">
        <h1 className="text-2xl sm:text-3xl font-[900] tracking-tighter text-slate-900 dark:text-white uppercase italic">
          Companies
        </h1>
      </header>

      {/* SELECTOR DE SECTORES (TABS) */}
      <div className="flex gap-2 p-1 bg-white dark:bg-[#0F172A] w-fit rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
        {sectors.map((sector) => (
          <button
            key={sector}
            onClick={() => setActiveSector(sector)}
            className={`px-6 py-2.5 rounded-lg text-xs font-black tracking-wider uppercase transition-all duration-150 cursor-pointer ${
              activeSector === sector
                ? "bg-blue-600 text-white shadow-sm"
                : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            {sector === "DB" ? "Dry Bulk" : sector}
          </button>
        ))}
      </div>

      {/* TABLA PRINCIPAL */}
      <div className="overflow-hidden bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left min-w-[700px]">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-800 text-[10px] font-black tracking-[0.15em] text-slate-400 dark:text-slate-500 uppercase">
                <th className="py-4 px-6">Company Name</th>
                <th className="py-4 px-6">Ticker / Symbol</th>
                <th className="py-4 px-6">Date</th>
                <th className="py-4 px-6">File</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 text-sm font-medium">
              {data.length > 0 ? (
                data.map((company) => (
                  <tr
                    key={company.id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors duration-150 group"
                  >
                    {/* NOMBRE DE LA EMPRESA */}
                    <td className="py-4 px-6">
                      <Link
                        href={`/dashboard/companies/${company.id}`}
                        className="font-black text-slate-900 dark:text-white tracking-tight hover:text-blue-600 dark:hover:text-blue-400 transition-colors block"
                      >
                        {company.name}
                      </Link>
                    </td>

                    {/* TICKER */}
                    <td className="py-4 px-6 font-mono text-xs">
                      <span className="text-blue-600 dark:text-blue-400 bg-blue-500/10 border border-blue-500/20 px-2.5 py-1 rounded-md font-bold tracking-wide">
                        {company.ticket_1 || "-"}
                      </span>
                    </td>

                    {/* FECHA FORMATEADA */}
                    <td className="py-4 px-6 font-mono text-xs">
                      <span className="text-blue-600 dark:text-blue-400 bg-blue-500/10 border border-blue-500/20 px-2.5 py-1 rounded-md font-bold tracking-wide inline-block">
                        {formatDate(company.created_at)}
                      </span>
                    </td>

                    {/* BOTÓN DE DESCARGA O ESTADO */}
                    <td className="py-4 px-6">
                      {company.excel_path ? (
                        <button
                          onClick={() => handleDownload(company.excel_path)}
                          disabled={downloadingFile === company.excel_path}
                          className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-black tracking-wider uppercase bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 hover:bg-emerald-500/20 disabled:opacity-50 transition-all cursor-pointer"
                        >
                          {downloadingFile === company.excel_path ? (
                            <>
                              <span className="inline-block animate-spin rounded-full h-3 w-3 border-2 border-emerald-500 border-t-transparent" />
                              Downloading...
                            </>
                          ) : (
                            "Download Excel"
                          )}
                        </button>
                      ) : (
                        <span className="inline-block px-3 py-1 rounded-md text-[10px] font-black tracking-widest uppercase bg-slate-100 dark:bg-slate-900 text-slate-400 dark:text-slate-500 border border-slate-200 dark:border-slate-800">
                          Coming Soon
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="4" className="py-16 text-center">
                    {loading ? (
                      <div className="flex flex-col items-center gap-2">
                        <span className="inline-block animate-spin rounded-full h-5 w-5 border-2 border-slate-400 border-t-transparent" />
                        <span className="text-xs text-slate-400 font-mono tracking-wider uppercase">
                          Querying database directory...
                        </span>
                      </div>
                    ) : (
                      <span className="text-xs text-slate-400 font-mono tracking-wider uppercase">
                        No records found for {activeSector === "DB" ? "Dry Bulk" : activeSector}.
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
      <footer className="text-[10px] font-mono text-slate-400 dark:text-slate-500 tracking-wider uppercase flex items-center gap-2"></footer>
    </div>
  );
}