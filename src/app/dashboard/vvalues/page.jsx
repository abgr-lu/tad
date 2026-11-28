// src/app/dashboard/vvalues/page.jsx
"use client";
import { useEffect, useState, useCallback } from "react";

export default function VValuesDashboard() {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [latestInfo, setLatestInfo] = useState({ year: null, week: null });
  const [activeSector, setActiveSector] = useState("Tankers");
  const sectors = ["Tankers", "DB"];

  // 1. DATA LOADING LOGIC (Preserving exact dual-fetch sequence)
  const loadValues = useCallback(async () => {
    setLoading(true);
    try {
      // Step 1: Get latest metadata
      const resMetadata = await fetch(`/api/admin/read?table=vv&limit=1`);
      const latestEntry = await resMetadata.json();

      if (latestEntry && latestEntry.length > 0) {
        const { year, week } = latestEntry[0];
        setLatestInfo({ year, week });

        // Step 2: Fetch records for the latest week
        const resData = await fetch(`/api/admin/read?table=vv&limit=200`);
        const allData = await resData.json();

        // Step 3: Filter by week, year, and the active sector
        const filtered = allData
          .filter(
            (item) =>
              item.year === year &&
              item.week === week &&
              item.sector === activeSector
          )
          .sort((a, b) => a.id - b.id); // Order by ID ascending

        setData(filtered);
      }
    } catch (error) {
      console.error("Error loading VValues:", error);
    } finally {
      setLoading(false);
    }
  }, [activeSector]);

  useEffect(() => {
    loadValues();
  }, [loadValues]);

  const isDryBulk = activeSector === "DB";

  return (
    <div className="space-y-6 max-w-6xl mx-auto animate-fade-in pb-12 font-sans">
      {/* CABECERA INSTITUTIONAL COMMAND CENTER */}
      <header className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#07162C] via-[#0B2142] to-[#07162C] border border-blue-400/25 p-5 sm:p-6 shadow-[0_16px_40px_rgba(2,12,27,0.5)]">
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
          <div>
            <div className="inline-flex items-center gap-2 mb-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-blue-300">
                Fleet Market Benchmarks · FMV Matrix
              </span>
            </div>

            <h1 className="text-xl sm:text-2xl md:text-3xl font-[900] tracking-tight text-white uppercase italic">
              Vessel{" "}
              <span className="bg-gradient-to-r from-amber-200 via-amber-400 to-amber-500 bg-clip-text text-transparent">
                Valuations
              </span>
            </h1>

            <p className="text-xs text-slate-300/90 mt-1 font-medium">
              Benchmark newbuilding, resale, second-hand age curves, and demolition values in Million USD ($M).
            </p>
          </div>

          {/* TIMESTAMPS / METADATA BADGE */}
          {latestInfo.year && (
            <div className="inline-flex items-center gap-2.5 bg-[#040D1B]/90 border border-amber-400/35 px-4 py-2 rounded-xl text-xs font-extrabold text-amber-300 w-fit shrink-0 font-mono tracking-tight shadow-md">
              <span className="w-2 h-2 rounded-full bg-amber-400" />
              <span>
                Week {latestInfo.week}, {latestInfo.year}
              </span>
            </div>
          )}
        </div>
      </header>

      {/* BARRA DE SELECCIÓN DE SECTOR + RESUMEN DE CLASES */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex gap-2 p-1.5 bg-[#08162B] w-fit rounded-2xl border border-blue-400/20 shadow-inner">
          {sectors.map((sector) => {
            const isActive = activeSector === sector;
            return (
              <button
                key={sector}
                type="button"
                onClick={() => setActiveSector(sector)}
                className={`px-6 py-2 rounded-xl text-xs font-black tracking-wider uppercase transition-all duration-200 cursor-pointer ${
                  isActive
                    ? sector === "DB"
                      ? "bg-amber-400 text-slate-950 shadow-[0_0_20px_rgba(251,191,36,0.4)]"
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
          <span>Active Segment:</span>
          <strong className={isDryBulk ? "text-amber-500 dark:text-amber-400" : "text-blue-600 dark:text-sky-400"}>
            {isDryBulk ? "Dry Bulk" : "Tankers"}
          </strong>
          {!loading && data.length > 0 && (
            <>
              <span className="text-slate-400">•</span>
              <span className="font-mono font-bold text-slate-800 dark:text-white">
                {data.length} Vessel Classes
              </span>
            </>
          )}
        </div>
      </div>

      {/* HIGH-DENSITY TERMINAL GRID TABLE */}
      <div className="relative overflow-hidden bg-white dark:bg-gradient-to-b dark:from-[#0D1D35] dark:to-[#081324] border border-slate-200 dark:border-blue-400/25 rounded-2xl shadow-[0_14px_35px_rgba(2,12,27,0.4)]">
        {/* Línea superior luminosa dinámica según el sector */}
        <div
          className={`absolute inset-x-10 top-0 h-[2px] bg-gradient-to-r from-transparent ${
            isDryBulk ? "via-amber-400/80" : "via-sky-400/80"
          } to-transparent pointer-events-none`}
        />

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left min-w-[860px]">
            <thead>
              <tr className="bg-slate-100 dark:bg-[#050E1C] border-b border-slate-200 dark:border-blue-400/20 text-[10px] sm:text-[11px] font-black tracking-[0.14em] text-slate-500 dark:text-slate-300 uppercase">
                <th className="py-4 px-6 text-slate-800 dark:text-white">Vessel Type</th>
                <th className="py-4 px-4 text-right text-blue-700 dark:text-amber-300">NB</th>
                <th className="py-4 px-4 text-right text-blue-700 dark:text-sky-300">Resale</th>
                <th className="py-4 px-4 text-right">5 Years</th>
                <th className="py-4 px-4 text-right">10 Years</th>
                <th className="py-4 px-4 text-right">15 Years</th>
                <th className="py-4 px-4 text-right">20 Years</th>
                <th className="py-4 px-5 text-right text-slate-500 dark:text-slate-400 border-l border-slate-200/70 dark:border-white/5">
                  Scrap Value
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800/70 text-xs sm:text-sm font-medium font-mono tabular-nums">
              {data.length > 0 ? (
                data.map((item) => (
                  <tr
                    key={item.id}
                    className="group hover:bg-blue-50/60 dark:hover:bg-blue-500/[0.07] transition-colors duration-150 text-slate-700 dark:text-slate-200"
                  >
                    {/* VESSEL TYPE */}
                    <td className="py-3.5 px-6 font-sans font-extrabold text-slate-900 dark:text-white tracking-tight">
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`w-1.5 h-1.5 rounded-full transition-transform group-hover:scale-125 ${
                            isDryBulk ? "bg-amber-400" : "bg-sky-400"
                          }`}
                        />
                        <span className="group-hover:text-blue-600 dark:group-hover:text-amber-300 transition-colors">
                          {item.type}
                        </span>
                      </div>
                    </td>

                    {/* VALUATION HORIZONS */}
                    <td className="py-3.5 px-4 text-right font-extrabold text-slate-900 dark:text-amber-200">
                      {item.nb}
                    </td>
                    <td className="py-3.5 px-4 text-right font-extrabold text-slate-900 dark:text-sky-200">
                      {item.resale}
                    </td>
                    <td className="py-3.5 px-4 text-right font-bold text-slate-800 dark:text-slate-100">
                      {item["5"]}
                    </td>
                    <td className="py-3.5 px-4 text-right font-bold text-slate-800 dark:text-slate-100">
                      {item["10"]}
                    </td>
                    <td className="py-3.5 px-4 text-right font-bold text-slate-800 dark:text-slate-100">
                      {item["15"]}
                    </td>
                    <td className="py-3.5 px-4 text-right font-bold text-slate-800 dark:text-slate-100">
                      {item["20"]}
                    </td>

                    {/* SCRAP VALUE */}
                    <td className="py-3.5 px-5 text-right border-l border-slate-200/70 dark:border-white/5">
                      <span className="inline-block px-2.5 py-0.5 rounded-lg bg-slate-100 dark:bg-white/[0.04] border border-slate-200 dark:border-white/10 font-black text-xs text-slate-600 dark:text-slate-300">
                        {item.scrap}
                      </span>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={8} className="py-16 text-center font-sans">
                    {loading ? (
                      <div className="flex flex-col items-center gap-2.5">
                        <span className="inline-block animate-spin rounded-full h-6 w-6 border-2 border-amber-400 border-t-transparent" />
                        <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tracking-wider uppercase">
                          Loading fleet valuation matrix...
                        </span>
                      </div>
                    ) : (
                      <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tracking-wider uppercase">
                        No data discovered for this asset segment within the current epoch.
                      </span>
                    )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* FOOTER LEGEND */}
      <footer className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-500 dark:text-slate-400 tracking-wider uppercase px-1">
        <span>* All vessel valuations expressed in Million USD ($M)</span>
        <span className="text-[10px] text-slate-400 dark:text-slate-500">
          NB: Newbuilding · Resale: Prompt Delivery
        </span>
      </footer>
    </div>
  );
}