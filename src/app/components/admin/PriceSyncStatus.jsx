// src/app/components/admin/PriceSyncStatus.jsx
"use client";

import { useEffect, useState } from "react";

export default function PriceSyncStatus() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(false);

  const loadStatus = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/price-status", { cache: "no-store" });
      const data = await res.json();
      if (data?.ok) setRows(data.rows || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStatus();
  }, []);

  const formatDate = (val) => {
    if (!val) return "Sin actualizar";
    return new Date(val).toLocaleString("es-ES", {
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  };

  const latestUpdate = rows[0]?.price_updated_at || null;
  const visibleRows = expanded ? rows : rows.slice(0, 12);

  return (
    <div className="bg-[#0F172A] border border-slate-800 rounded-xl p-6 shadow-sm space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-black text-white uppercase tracking-wider">
              Monitor de Actualización de Precios (Cron)
            </h3>
            <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              {loading ? "Cargando..." : `Último ciclo: ${formatDate(latestUpdate)}`}
            </span>
          </div>
          <p className="text-xs text-slate-400 font-medium mt-1">
            Ordenado por los tickers actualizados más recientemente en producción ({rows.length} compañías registradas).
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadStatus}
            className="text-xs font-bold uppercase tracking-wider px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors"
          >
            Refrescar
          </button>
          {rows.length > 12 && (
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="text-xs font-bold uppercase tracking-wider px-3 py-1.5 rounded-lg bg-blue-500/10 hover:bg-blue-500/20 text-blue-400 border border-blue-500/30 transition-colors"
            >
              {expanded ? "Ver últimos 12" : `Ver todos (${rows.length})`}
            </button>
          )}
        </div>
      </div>

      {!loading && rows.length > 0 && (
        <div className="overflow-x-auto border-t border-slate-800/80 pt-3">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="text-[10px] font-black uppercase tracking-wider text-slate-400 border-b border-slate-800">
                <th className="py-2 pr-4">Ticker</th>
                <th className="py-2 pr-4">Precio Guardado</th>
                <th className="py-2">Fecha y Hora de Actualización</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {visibleRows.map((r) => (
                <tr key={r.ticker} className="hover:bg-slate-800/30">
                  <td className="py-2 pr-4 font-black text-white">{r.ticker}</td>
                  <td className="py-2 pr-4 font-mono text-slate-300">
                    {r.share_price != null
                      ? `${Number(r.share_price).toFixed(2)} ${r.currency || "USD"}`
                      : "—"}
                  </td>
                  <td className="py-2 font-mono text-slate-400">
                    {formatDate(r.price_updated_at)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}