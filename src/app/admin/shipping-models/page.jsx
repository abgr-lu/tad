// src/app/admin/shipping-models/page.jsx
"use client";
import { useState, useEffect, useMemo } from "react";
import Link from "next/link";

const FINANCIALS_CSV_HEADERS = [
  "ticker",
  "name",
  "exchange",
  "segment",
  "share_price",
  "diluted_shares",
  "general_expenses_q",
  "da_q",
  "interest_q",
  "taxes_q",
  "capex_q",
  "dividend_q0",
  "dividend_q1",
  "dividend_q2",
  "dividend_q3",
  "dividend_q4",
  "fleet_value",
  "fleet_adj_coefficient",
  "total_debt",
  "cash_and_equivalents",
  "working_capital",
  "scrubbers_value",
  "is_published",
  "dividend_policy",
  "dividend_payout_ratio",
  "base_div_q1",
  "base_div_q2",
  "base_div_q3",
  "base_div_q4",
  "capex_q1",
  "capex_q2",
  "capex_q3",
  "capex_q4",
  "debt_repaid_q1",
  "debt_repaid_q2",
  "debt_repaid_q3",
  "debt_repaid_q4",
  "fleet_value_q1",
  "fleet_value_q2",
  "fleet_value_q3",
  "fleet_value_q4",
  "other_revenues",
  "currency",
  "show_nav",
];

const FLEET_CSV_HEADERS = [
  "company_ticker",
  "quarter",
  "vessel_type",
  "vessel_count",
  "operating_days",
  "default_tce",
  "pricing_unit",
];

export default function AdminShippingModelsPage() {
  const [activeTab, setActiveTab] = useState("financials"); // "financials" | "fleet"
  const [financials, setFinancials] = useState([]);
  const [fleet, setFleet] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusMsg, setStatusMsg] = useState(null);

  // Estados para subida de CSV
  const [uploading, setUploading] = useState(false);

  // Estados para filtrado rápido
  const [onlyNonUsd, setOnlyNonUsd] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");

  // Estados para edición en línea de share_price
  const [editingTicker, setEditingTicker] = useState(null);
  const [editPriceValue, setEditPriceValue] = useState("");
  const [savingPrice, setSavingPrice] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [finRes, flRes] = await Promise.all([
        fetch("/api/admin/read?table=shipping_company_financials&limit=200&offset=0", {
          cache: "no-store",
        }),
        fetch("/api/admin/read?table=shipping_quarterly_fleet&limit=600&offset=0", {
          cache: "no-store",
        }),
      ]);
      const finJson = await finRes.json();
      const flJson = await flRes.json();
      setFinancials(Array.isArray(finJson?.rows) ? finJson.rows : Array.isArray(finJson) ? finJson : []);
      setFleet(Array.isArray(flJson?.rows) ? flJson.rows : Array.isArray(flJson) ? flJson : []);
    } catch (err) {
      setStatusMsg({ type: "error", text: "Error cargando datos: " + err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Contador de empresas que no cotizan en USD
  const nonUsdCount = useMemo(() => {
    return financials.filter(
      (row) => String(row.currency || "USD").trim().toUpperCase() !== "USD"
    ).length;
  }, [financials]);

  // Lista filtrada para la pestaña Financials
  const filteredFinancials = useMemo(() => {
    return financials.filter((row) => {
      const curr = String(row.currency || "USD").trim().toUpperCase();
      if (onlyNonUsd && curr === "USD") return false;
      if (searchTerm.trim()) {
        const q = searchTerm.trim().toLowerCase();
        const t = String(row.ticker || "").toLowerCase();
        const n = String(row.name || "").toLowerCase();
        const s = String(row.segment || "").toLowerCase();
        return t.includes(q) || n.includes(q) || s.includes(q);
      }
      return true;
    });
  }, [financials, onlyNonUsd, searchTerm]);

  // Lista filtrada para la pestaña Fleet
  const filteredFleet = useMemo(() => {
    if (!searchTerm.trim()) return fleet;
    const q = searchTerm.trim().toLowerCase();
    return fleet.filter(
      (row) =>
        String(row.company_ticker || "").toLowerCase().includes(q) ||
        String(row.vessel_type || "").toLowerCase().includes(q)
    );
  }, [fleet, searchTerm]);

  // Descargar plantilla CSV con la columna show_nav incluida
  const handleDownloadTemplate = () => {
    const isFin = activeTab === "financials";
    const headers = isFin ? FINANCIALS_CSV_HEADERS : FLEET_CSV_HEADERS;
    const sampleRow = isFin
      ? [
          "TICKER",
          "Company Name",
          "NYSE",
          "Tankers",
          "15.50",
          "50000000",
          "5000000",
          "8000000",
          "3000000",
          "0",
          "0",
          "0.25",
          "0.25",
          "0.25",
          "0.25",
          "0.25",
          "800000000",
          "0.9950",
          "300000000",
          "100000000",
          "20000000",
          "0",
          "true",
          "fixed",
          "0.6000",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "0",
          "800000000",
          "800000000",
          "800000000",
          "800000000",
          "0",
          "USD",
          "1",
        ]
      : ["TICKER", "Q1 2027", "VLCC", "10", "900", "45000", "day"];

    const csvContent = "\uFEFF" + headers.join(",") + "\n" + sampleRow.join(",") + "\n";
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute(
      "download",
      isFin ? "template_shipping_financials.csv" : "template_shipping_quarterly_fleet.csv"
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Iniciar edición de precio de una fila
  const startEditing = (row) => {
    setEditingTicker(row.ticker);
    setEditPriceValue(String(row.share_price ?? ""));
    setStatusMsg(null);
  };

  const cancelEditing = () => {
    setEditingTicker(null);
    setEditPriceValue("");
  };

  // Guardar el nuevo precio en PostgreSQL
  const handleSavePrice = async (ticker) => {
    const parsed = Number(String(editPriceValue).replace(",", "."));
    if (isNaN(parsed) || parsed <= 0) {
      setStatusMsg({ type: "error", text: `Introduce un precio válido mayor que 0 para ${ticker}.` });
      return;
    }
    setSavingPrice(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/admin/update-price", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ticker, share_price: parsed }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error || "No se pudo actualizar el precio");
      }
      // Actualizar estado local al instante
      setFinancials((prev) =>
        prev.map((item) =>
          String(item.ticker).toUpperCase() === String(ticker).toUpperCase()
            ? { ...item, share_price: parsed }
            : item
        )
      );
      setEditingTicker(null);
      setEditPriceValue("");
      setStatusMsg({
        type: "success",
        text: `Precio de ${ticker} actualizado correctamente a ${parsed} ${json?.updated?.currency || ""}.`,
      });
    } catch (err) {
      setStatusMsg({ type: "error", text: err.message });
    } finally {
      setSavingPrice(false);
    }
  };

  // Borrar una fila (envía siempre { table, id: identifier })
  const handleDeleteRow = async (table, identifier) => {
    if (!identifier && identifier !== 0) {
      setStatusMsg({ type: "error", text: "Identificador no válido para eliminar." });
      return;
    }
    if (!window.confirm(`¿Seguro que deseas eliminar ${identifier} de ${table}?`)) return;
    try {
      const res = await fetch("/api/admin/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ table, id: identifier }),
      });
      if (!res.ok) {
        const errJson = await res.json();
        throw new Error(errJson?.error || "Error al eliminar el registro");
      }
      setStatusMsg({ type: "success", text: `Registro ${identifier} eliminado.` });
      loadData();
    } catch (err) {
      setStatusMsg({ type: "error", text: err.message });
    }
  };

  // Parseador CSV ligero que soporta `sep=,` y comillas
  const parseCsvText = (text) => {
    const cleanLines = text
      .replace(/^\uFEFF/, "")
      .split(/\r?\n/)
      .filter((l) => l.trim().length > 0 && !l.trim().toLowerCase().startsWith("sep="));
    if (cleanLines.length < 2) return [];
    const delimiter = cleanLines[0].includes(";") && !cleanLines[0].includes(",") ? ";" : ",";
    const splitLine = (line) => {
      const result = [];
      let current = "";
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
          inQuotes = !inQuotes;
        } else if (ch === delimiter && !inQuotes) {
          result.push(current.trim());
          current = "";
        } else {
          current += ch;
        }
      }
      result.push(current.trim());
      return result;
    };
    const headers = splitLine(cleanLines[0]);
    return cleanLines.slice(1).map((line) => {
      const values = splitLine(line);
      const obj = {};
      headers.forEach((h, idx) => {
        obj[h] = values[idx] !== undefined ? values[idx] : "";
      });
      return obj;
    });
  };

  const handleCsvUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setStatusMsg(null);
    try {
      const text = await file.text();
      const rawRows = parseCsvText(text);
      if (rawRows.length === 0) {
        throw new Error("El archivo CSV está vacío o no tiene filas válidas.");
      }
      const targetTable =
        activeTab === "financials"
          ? "shipping_company_financials"
          : "shipping_quarterly_fleet";

      // Normaliza show_nav a 1 o 0 cuando se sube el CSV de financials
      const rows =
        activeTab === "financials"
          ? rawRows.map((row) => ({
              ...row,
              show_nav:
                row.show_nav !== undefined && String(row.show_nav).trim() !== ""
                  ? Number(row.show_nav) === 0
                    ? 0
                    : 1
                  : 1,
            }))
          : rawRows;

      const res = await fetch("/api/admin/bulk-insert", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ table: targetTable, data: rows }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error || "Error importando CSV");
      }
      setStatusMsg({
        type: "success",
        text: `Importación completada en ${targetTable}: ${rows.length} filas procesadas.`,
      });
      await loadData();
    } catch (err) {
      setStatusMsg({ type: "error", text: err.message });
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  return (
    <div className="min-h-screen bg-[#031124] text-slate-100 p-6 md:p-10 font-sans">
      <div className="max-w-7xl mx-auto">
        {/* CABECERA */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-800">
          <div>
            <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
              Admin · Shipping Models
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 mt-1">
              Gestiona datos financieros, flota trimestral y precios manuales de acciones europeas (No-USD).
            </p>
          </div>
          <Link
            href="/"
            className="inline-flex items-center justify-center px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold uppercase tracking-wider text-slate-200 transition-colors"
          >
            &larr; Volver a la web
          </Link>
        </div>

        {/* MENSAJES DE ESTADO */}
        {statusMsg && (
          <div
            className={`mt-5 p-4 rounded-xl border text-sm font-medium flex items-center justify-between ${
              statusMsg.type === "error"
                ? "bg-rose-950/60 border-rose-500/40 text-rose-200"
                : "bg-emerald-950/60 border-emerald-500/40 text-emerald-200"
            }`}
          >
            <span>{statusMsg.text}</span>
            <button
              onClick={() => setStatusMsg(null)}
              className="text-xs uppercase font-bold opacity-75 hover:opacity-100 ml-4"
            >
              Cerrar
            </button>
          </div>
        )}

        {/* PESTAÑAS PRINCIPALES */}
        <div className="mt-6 flex flex-wrap items-center gap-3 border-b border-slate-800 pb-4">
          <button
            onClick={() => {
              setActiveTab("financials");
              cancelEditing();
            }}
            className={`px-5 py-2.5 rounded-xl text-xs font-extrabold uppercase tracking-wider transition-all ${
              activeTab === "financials"
                ? "bg-amber-400 text-slate-950 shadow-lg shadow-amber-500/20"
                : "bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800"
            }`}
          >
            1. Financials ({financials.length})
          </button>
          <button
            onClick={() => {
              setActiveTab("fleet");
              cancelEditing();
            }}
            className={`px-5 py-2.5 rounded-xl text-xs font-extrabold uppercase tracking-wider transition-all ${
              activeTab === "fleet"
                ? "bg-amber-400 text-slate-950 shadow-lg shadow-amber-500/20"
                : "bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800"
            }`}
          >
            2. Quarterly Fleet ({fleet.length})
          </button>
        </div>

        {/* BARRA DE HERRAMIENTAS: FILTRO NO-USD + BUSCADOR + PLANTILLA Y SUBIDA CSV */}
        <div className="mt-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-slate-900/70 border border-slate-800 p-4 rounded-2xl">
          <div className="flex flex-wrap items-center gap-3">
            {activeTab === "financials" && (
              <button
                type="button"
                onClick={() => setOnlyNonUsd((prev) => !prev)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold uppercase tracking-wider border transition-all cursor-pointer ${
                  onlyNonUsd
                    ? "bg-blue-500 text-white border-blue-400 shadow-md shadow-blue-500/25"
                    : "bg-slate-950 text-blue-300 border-blue-500/30 hover:border-blue-400"
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    onlyNonUsd ? "bg-amber-300 animate-pulse" : "bg-blue-400"
                  }`}
                />
                <span>
                  {onlyNonUsd
                    ? `Mostrando Solo No-USD (${nonUsdCount})`
                    : `Filtrar Solo No-USD / Europeas (${nonUsdCount})`}
                </span>
              </button>
            )}
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={
                activeTab === "financials"
                  ? "Buscar ticker, empresa o sector..."
                  : "Buscar ticker o tipo de buque..."
              }
              className="px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400 w-64"
            />
          </div>

          {/* BOTONES DESCARGAR PLANTILLA Y SUBIR CSV */}
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-extrabold text-xs uppercase tracking-wider cursor-pointer transition-colors"
            >
              Plantilla CSV ({activeTab})
            </button>
            <label className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs uppercase tracking-wider cursor-pointer transition-colors">
              <span>{uploading ? "Subiendo CSV..." : `Subir CSV (${activeTab})`}</span>
              <input
                type="file"
                accept=".csv"
                disabled={uploading}
                onChange={handleCsvUpload}
                className="hidden"
              />
            </label>
          </div>
        </div>

        {/* TABLA DE DATOS */}
        <div className="mt-6 bg-slate-900/80 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
          {loading ? (
            <div className="p-10 text-center text-sm text-slate-400">Cargando registros...</div>
          ) : activeTab === "financials" ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-950/90 border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                    <th className="py-3.5 px-4">Ticker</th>
                    <th className="py-3.5 px-4">Empresa</th>
                    <th className="py-3.5 px-4">Sector</th>
                    <th className="py-3.5 px-4 text-center">Moneda</th>
                    <th className="py-3.5 px-4 text-center">NAV</th>
                    <th className="py-3.5 px-4 text-right">Precio Acción (Local)</th>
                    <th className="py-3.5 px-4 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 text-xs">
                  {filteredFinancials.map((row) => {
                    const isEditing = editingTicker === row.ticker;
                    const curr = String(row.currency || "USD").toUpperCase();
                    const isNonUsd = curr !== "USD";
                    const hasNav =
                      row.show_nav === undefined || row.show_nav === null
                        ? true
                        : Number(row.show_nav) !== 0;
                    return (
                      <tr
                        key={row.ticker}
                        className={`transition-colors ${
                          isNonUsd
                            ? "bg-blue-950/20 hover:bg-blue-950/35"
                            : "hover:bg-slate-800/40"
                        }`}
                      >
                        <td className="py-3 px-4 font-black text-white">{row.ticker}</td>
                        <td className="py-3 px-4 text-slate-200 font-medium">{row.name}</td>
                        <td className="py-3 px-4 text-slate-400">{row.segment}</td>
                        <td className="py-3 px-4 text-center">
                          <span
                            className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                              isNonUsd
                                ? "bg-amber-400/15 text-amber-300 border border-amber-400/30"
                                : "bg-slate-800 text-slate-300"
                            }`}
                          >
                            {curr}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-center">
                          <span
                            className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                              hasNav
                                ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                                : "bg-slate-800 text-slate-400 border border-slate-700"
                            }`}
                          >
                            {hasNav ? "1 (Sí)" : "0 (No)"}
                          </span>
                        </td>

                        {/* CELDA DE PRECIO EDITABLE */}
                        <td className="py-3 px-4 text-right font-mono">
                          {isEditing ? (
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <input
                                type="number"
                                step="any"
                                value={editPriceValue}
                                onChange={(e) => setEditPriceValue(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") handleSavePrice(row.ticker);
                                  if (e.key === "Escape") cancelEditing();
                                }}
                                autoFocus
                                className="w-28 px-2.5 py-1 rounded-lg bg-slate-950 border border-amber-400 text-right text-white font-bold focus:outline-none"
                              />
                              <span className="text-[10px] text-slate-400">{curr}</span>
                            </div>
                          ) : (
                            <span className="font-bold text-slate-100">
                              {Number(row.share_price || 0).toLocaleString("en-US", {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 4,
                              })}{" "}
                              <span className="text-[10px] text-slate-400">{curr}</span>
                            </span>
                          )}
                        </td>

                        {/* BOTONES DE ACCIÓN */}
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center justify-end gap-2">
                            {isEditing ? (
                              <>
                                <button
                                  type="button"
                                  disabled={savingPrice}
                                  onClick={() => handleSavePrice(row.ticker)}
                                  className="px-3 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-[11px] uppercase transition-colors cursor-pointer"
                                >
                                  {savingPrice ? "..." : "Guardar"}
                                </button>
                                <button
                                  type="button"
                                  disabled={savingPrice}
                                  onClick={cancelEditing}
                                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-[11px] uppercase transition-colors cursor-pointer"
                                >
                                  Cancelar
                                </button>
                              </>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() => startEditing(row)}
                                  className="px-3 py-1 rounded-lg bg-amber-400/15 hover:bg-amber-400 hover:text-slate-950 text-amber-300 border border-amber-400/30 font-bold text-[11px] uppercase transition-colors cursor-pointer"
                                >
                                  Editar precio
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleDeleteRow("shipping_company_financials", row.ticker)
                                  }
                                  className="px-2.5 py-1 rounded-lg bg-rose-500/10 hover:bg-rose-500 hover:text-white text-rose-300 border border-rose-500/30 font-bold text-[11px] uppercase transition-colors cursor-pointer"
                                >
                                  Borrar
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredFinancials.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-400">
                        No hay empresas que coincidan con el filtro actual.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-950/90 border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                    <th className="py-3.5 px-4">Ticker</th>
                    <th className="py-3.5 px-4">Trimestre</th>
                    <th className="py-3.5 px-4">Tipo Buque</th>
                    <th className="py-3.5 px-4 text-right">Buques</th>
                    <th className="py-3.5 px-4 text-right">Días Op.</th>
                    <th className="py-3.5 px-4 text-right">TCE Default</th>
                    <th className="py-3.5 px-4 text-center">Unidad</th>
                    <th className="py-3.5 px-4 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 text-xs">
                  {filteredFleet.map((row, idx) => (
                    <tr key={row.id || idx} className="hover:bg-slate-800/40">
                      <td className="py-2.5 px-4 font-black text-white">{row.company_ticker}</td>
                      <td className="py-2.5 px-4 text-slate-300">{row.quarter}</td>
                      <td className="py-2.5 px-4 text-slate-200">{row.vessel_type}</td>
                      <td className="py-2.5 px-4 text-right text-slate-300">{row.vessel_count}</td>
                      <td className="py-2.5 px-4 text-right text-slate-300">{row.operating_days}</td>
                      <td className="py-2.5 px-4 text-right font-mono text-amber-300">
                        {Number(row.default_tce || 0).toLocaleString("en-US")}
                      </td>
                      <td className="py-2.5 px-4 text-center uppercase text-[10px] text-slate-400">
                        {row.pricing_unit || "day"}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        {row.id !== undefined && row.id !== null && (
                          <button
                            type="button"
                            onClick={() => handleDeleteRow("shipping_quarterly_fleet", row.id)}
                            className="px-2.5 py-1 rounded-lg bg-rose-500/10 hover:bg-rose-500 hover:text-white text-rose-300 border border-rose-500/30 font-bold text-[11px] uppercase transition-colors cursor-pointer"
                          >
                            Borrar
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                  {filteredFleet.length === 0 && (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-slate-400">
                        No hay registros de flota que coincidan con el filtro actual.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}