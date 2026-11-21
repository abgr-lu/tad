// src/app/admin/shipping-models/page.jsx
"use client";
import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import Papa from "papaparse";
import { COLORS } from "@/lib/ui-constants";

export default function AdminShippingModelsPage() {
  const [activeTab, setActiveTab] = useState("financials");
  const [financialsData, setFinancialsData] = useState([]);
  const [fleetData, setFleetData] = useState([]);
  const [loading, setLoading] = useState(false);

  const cleanNum = (v, defaultVal = 0) => {
    if (v === undefined || v === null || v === "") return defaultVal;
    const parsed = parseFloat(String(v).replace(/[^0-9.-]/g, ""));
    return isNaN(parsed) ? defaultVal : parsed;
  };

  // 1. CARGAR DATOS DESDE POSTGRESQL
  const loadFinancials = useCallback(async () => {
    try {
      const res = await fetch(`/api/admin/read?table=shipping_company_financials&limit=100&offset=0`);
      const json = await res.json();
      if (Array.isArray(json)) setFinancialsData(json);
    } catch (e) {
      console.error("Error cargando shipping_company_financials:", e);
    }
  }, []);

  const loadFleet = useCallback(async () => {
    try {
      const res = await fetch(`/api/admin/read?table=shipping_quarterly_fleet&limit=400&offset=0`);
      const json = await res.json();
      if (Array.isArray(json)) setFleetData(json);
    } catch (e) {
      console.error("Error cargando shipping_quarterly_fleet:", e);
    }
  }, []);

  useEffect(() => {
    loadFinancials();
    loadFleet();
  }, [loadFinancials, loadFleet]);

  // 2A. SUBIR CSV TABLA 1 (FINANCIEROS, OTHER_REVENUES, CAPEX Q1-Q4, DEUDA Q1-Q4, FLEET VALUE Q1-Q4 Y DIVIDENDOS)
  const handleFinancialsCSVUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setLoading(true);
    Papa.parse(file, {
      header: true,
      skipEmptyLines: "greedy",
      transformHeader: (h) => h.trim().toLowerCase(),
      complete: async (results) => {
        const formattedData = results.data
          .filter((r) => r.ticker && r.name)
          .map((r) => {
            const fallbackFleet = cleanNum(r.fleet_value);
            const fvQ1 =
              r.fleet_value_q1 !== undefined && r.fleet_value_q1 !== ""
                ? cleanNum(r.fleet_value_q1)
                : fallbackFleet;
            const fvQ2 =
              r.fleet_value_q2 !== undefined && r.fleet_value_q2 !== ""
                ? cleanNum(r.fleet_value_q2)
                : fvQ1;
            const fvQ3 =
              r.fleet_value_q3 !== undefined && r.fleet_value_q3 !== ""
                ? cleanNum(r.fleet_value_q3)
                : fvQ2;
            const fvQ4 =
              r.fleet_value_q4 !== undefined && r.fleet_value_q4 !== ""
                ? cleanNum(r.fleet_value_q4)
                : fvQ3;

            return {
              ticker: String(r.ticker).trim().toUpperCase(),
              name: String(r.name).trim(),
              exchange: r.exchange ? String(r.exchange).trim().toUpperCase() : "NYSE",
              segment: r.segment ? String(r.segment).trim() : "Tankers",
              share_price: cleanNum(r.share_price),
              diluted_shares: cleanNum(r.diluted_shares),
              other_revenues: cleanNum(r.other_revenues),
              general_expenses_q: cleanNum(r.general_expenses_q),
              da_q: cleanNum(r.da_q),
              interest_q: cleanNum(r.interest_q),
              taxes_q: cleanNum(r.taxes_q),
              dividend_q0: cleanNum(r.dividend_q0),
              dividend_q1: cleanNum(r.dividend_q1),
              dividend_q2: cleanNum(r.dividend_q2),
              dividend_q3: cleanNum(r.dividend_q3),
              dividend_q4: cleanNum(r.dividend_q4),
              // Política: 'fixed' (usa div_q1..q4), 'payout_eps', 'payout_ocf' o 'payout_fcf'
              dividend_policy: r.dividend_policy
                ? String(r.dividend_policy).trim().toLowerCase()
                : "fixed",
              dividend_payout_ratio: cleanNum(r.dividend_payout_ratio, 0.5),
              capex_q1: cleanNum(r.capex_q1),
              capex_q2: cleanNum(r.capex_q2),
              capex_q3: cleanNum(r.capex_q3),
              capex_q4: cleanNum(r.capex_q4),
              debt_repaid_q1: cleanNum(r.debt_repaid_q1),
              debt_repaid_q2: cleanNum(r.debt_repaid_q2),
              debt_repaid_q3: cleanNum(r.debt_repaid_q3),
              debt_repaid_q4: cleanNum(r.debt_repaid_q4),
              fleet_value: fvQ1,
              fleet_value_q1: fvQ1,
              fleet_value_q2: fvQ2,
              fleet_value_q3: fvQ3,
              fleet_value_q4: fvQ4,
              fleet_adj_coefficient: cleanNum(r.fleet_adj_coefficient, 0.995),
              total_debt: cleanNum(r.total_debt),
              cash_and_equivalents: cleanNum(r.cash_and_equivalents),
              working_capital: cleanNum(r.working_capital),
              scrubbers_value: cleanNum(r.scrubbers_value),
            };
          });

        const res = await fetch("/api/admin/bulk-insert", {
          method: "POST",
          body: JSON.stringify({
            table: "shipping_company_financials",
            data: formattedData,
          }),
        });

        if (res.ok) {
          alert("Sincronización de Financieros de Navieras exitosa");
          loadFinancials();
        } else {
          alert("Error en la carga de Financieros");
        }
        setLoading(false);
        e.target.value = "";
      },
    });
  };

  // 2B. SUBIR CSV TABLA 2 (FLOTA Y DÍAS POR TRIMESTRE)
  const handleFleetCSVUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setLoading(true);
    Papa.parse(file, {
      header: true,
      skipEmptyLines: "greedy",
      transformHeader: (h) => h.trim().toLowerCase(),
      complete: async (results) => {
        const formattedData = results.data
          .filter((r) => r.company_ticker && r.quarter && r.vessel_type)
          .map((r) => ({
            company_ticker: String(r.company_ticker).trim().toUpperCase(),
            quarter: String(r.quarter).trim(),
            quarter_order: parseInt(r.quarter_order) || 1,
            vessel_type: String(r.vessel_type).trim(),
            vessel_count: cleanNum(r.vessel_count),
            operating_days: cleanNum(r.operating_days),
            default_tce: cleanNum(r.default_tce),
            is_visible:
              r.is_visible === undefined ||
              String(r.is_visible).toLowerCase() === "true" ||
              String(r.is_visible) === "1",
          }));

        const res = await fetch("/api/admin/bulk-insert", {
          method: "POST",
          body: JSON.stringify({
            table: "shipping_quarterly_fleet",
            data: formattedData,
          }),
        });

        if (res.ok) {
          alert("Sincronización de Flota Trimestral exitosa");
          loadFleet();
        } else {
          alert("Error en la carga de Flota Trimestral");
        }
        setLoading(false);
        e.target.value = "";
      },
    });
  };

  // 3. ELIMINAR REGISTRO
  const handleDelete = async (table, id) => {
    if (!confirm("¿Eliminar este registro?")) return;
    const res = await fetch("/api/admin/delete", {
      method: "DELETE",
      body: JSON.stringify({ table, id }),
    });
    if (res.ok) {
      if (table === "shipping_company_financials") {
        setFinancialsData((prev) => prev.filter((i) => i.id !== id));
      } else {
        setFleetData((prev) => prev.filter((i) => i.id !== id));
      }
    }
  };

  // 4. DESCARGAR PLANTILLA CSV CON OTHER_REVENUES Y FLEET_VALUE_Q1..Q4
  const downloadTemplate = (type) => {
    let csvContent = "";
    let filename = "";
    if (type === "financials") {
      const headers = [
        "ticker",
        "name",
        "exchange",
        "segment",
        "share_price",
        "diluted_shares",
        "other_revenues",
        "general_expenses_q",
        "da_q",
        "interest_q",
        "taxes_q",
        "dividend_q0",
        "dividend_q1",
        "dividend_q2",
        "dividend_q3",
        "dividend_q4",
        "dividend_policy",
        "dividend_payout_ratio",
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
        "fleet_adj_coefficient",
        "total_debt",
        "cash_and_equivalents",
        "working_capital",
        "scrubbers_value",
      ];

      const sampleRow = [
        "INSW",
        "INTERNATIONAL SEAWAYS INC.",
        "NYSE",
        "Tankers",
        "46.50",
        "49200000",
        "2500000",
        "78000000",
        "34000000",
        "11500000",
        "0",
        "1.25",
        "1.25",
        "1.10",
        "1.20",
        "1.25",
        "fixed",
        "0.50",
        "15000000",
        "12000000",
        "18000000",
        "14000000",
        "20000000",
        "20000000",
        "20000000",
        "20000000",
        "3150000000",
        "3130000000",
        "3110000000",
        "3090000000",
        "0.95",
        "645000000",
        "185000000",
        "42000000",
        "65000000",
      ];

      csvContent = `${headers.join(",")}\n${sampleRow.join(",")}`;
      filename = "plantilla_shipping_financials.csv";
    } else {
      csvContent =
        "company_ticker,quarter,quarter_order,vessel_type,vessel_count,operating_days,default_tce,is_visible\n" +
        "INSW,Q4 2026,1,VLCC,11,990,48000,true\n" +
        "INSW,Q4 2026,1,Suezmax,13,1170,42000,true\n" +
        "INSW,Q1 2027,2,VLCC,11,980,48000,true\n" +
        "INSW,Q1 2027,2,Suezmax,13,1150,42000,true\n" +
        "INSW,Q2 2027,3,VLCC,11,990,48000,true\n" +
        "INSW,Q2 2027,3,Suezmax,13,1170,42000,true\n" +
        "INSW,Q3 2027,4,VLCC,11,1000,48000,true\n" +
        "INSW,Q3 2027,4,Suezmax,13,1180,42000,true";
      filename = "plantilla_shipping_quarterly_fleet.csv";
    }

    const blob = new Blob(["\uFEFF" + csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const fmtM = (v) => (v ? `$${(Number(v) / 1e6).toFixed(1)}M` : "$0.0M");

  return (
    <div className="text-black" style={{ padding: "20px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
        <h1 style={{ color: COLORS.primary, margin: 0, fontWeight: "bold", fontSize: "22px" }}>
          Admin: Shipping Valuation Models (En Pantalla)
        </h1>
        <Link href="/admin" style={{ fontSize: "12px", fontWeight: "bold", color: "#555", textDecoration: "none" }}>
          ← Volver al Panel Admin
        </Link>
      </div>

      {/* PESTAÑAS */}
      <div style={{ display: "flex", gap: "10px", marginBottom: "20px" }}>
        <button
          onClick={() => setActiveTab("financials")}
          style={{
            ...tabBtnStyle,
            background: activeTab === "financials" ? COLORS.primary : "#e2e8f0",
            color: activeTab === "financials" ? "white" : "#334155",
          }}
        >
          1. Datos Financieros, Other Rev, CapEx, Deuda, Fleet Value Q1-Q4 y Dividendos ({financialsData.length})
        </button>
        <button
          onClick={() => setActiveTab("fleet")}
          style={{
            ...tabBtnStyle,
            background: activeTab === "fleet" ? COLORS.primary : "#e2e8f0",
            color: activeTab === "fleet" ? "white" : "#334155",
          }}
        >
          2. Flota y Días Operativos por Trimestre ({fleetData.length})
        </button>
      </div>

      {activeTab === "financials" && (
        <>
          <div style={toolBarStyle}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
              <div>
                <label style={labelStyle}>
                  Cargar CSV Tabla 1 (Incluye other_revenues, dividend_q0..q4, capex_q1..q4, debt_repaid_q1..q4 y fleet_value_q1..q4)
                </label>
                <input type="file" accept=".csv" onChange={handleFinancialsCSVUpload} disabled={loading} />
                {loading && <span style={{ marginLeft: "10px", fontWeight: "bold" }}>Procesando...</span>}
              </div>
              <button onClick={() => downloadTemplate("financials")} style={templateBtnStyle}>
                📥 Descargar Plantilla CSV (Tabla 1)
              </button>
            </div>
          </div>

          <div style={{ overflowX: "auto", background: "white", borderRadius: "8px", boxShadow: "0 2px 8px rgba(0,0,0,0.05)" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", minWidth: "1780px" }}>
              <thead style={{ background: COLORS.primary, color: "white" }}>
                <tr>
                  {[
                    "Ticker",
                    "Name",
                    "Price",
                    "Shares",
                    "Other Rev/Q",
                    "Div Q0",
                    "Div Q1..Q4",
                    "Div Policy",
                    "CapEx (Q1..Q4)",
                    "Debt Repaid (Q1..Q4)",
                    "Fleet Val (Q1..Q4)",
                    "Adj Coeff",
                    "Debt Init",
                    "Cash Init",
                    "Acciones",
                  ].map((h) => (
                    <th key={h} style={thStyle}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {financialsData.map((item) => (
                  <tr key={item.ticker} style={{ borderBottom: "1px solid #eee" }}>
                    <td style={{ ...tdStyle, fontWeight: "bold" }}>{item.ticker}</td>
                    <td style={tdStyle}>{item.name}</td>
                    <td style={tdStyle}>${Number(item.share_price).toFixed(2)}</td>
                    <td style={tdStyle}>{(Number(item.diluted_shares) / 1e6).toFixed(2)}M</td>
                    <td style={tdStyle}>{fmtM(item.other_revenues)}</td>
                    <td style={tdStyle}>${Number(item.dividend_q0 || 0).toFixed(2)}</td>
                    <td style={tdStyle}>
                      ${item.dividend_q1} / ${item.dividend_q2} / ${item.dividend_q3} / ${item.dividend_q4}
                    </td>
                    <td style={tdStyle}>
                      <strong>{item.dividend_policy || "fixed"}</strong>{" "}
                      {item.dividend_policy && item.dividend_policy !== "fixed"
                        ? `(${Math.round(Number(item.dividend_payout_ratio) * 100)}%)`
                        : ""}
                    </td>
                    <td style={tdStyle}>
                      {fmtM(item.capex_q1)} / {fmtM(item.capex_q2)} / {fmtM(item.capex_q3)} / {fmtM(item.capex_q4)}
                    </td>
                    <td style={tdStyle}>
                      {fmtM(item.debt_repaid_q1)} / {fmtM(item.debt_repaid_q2)} / {fmtM(item.debt_repaid_q3)} / {fmtM(item.debt_repaid_q4)}
                    </td>
                    <td style={tdStyle}>
                      {fmtM(item.fleet_value_q1 ?? item.fleet_value)} /{" "}
                      {fmtM(item.fleet_value_q2 ?? item.fleet_value)} /{" "}
                      {fmtM(item.fleet_value_q3 ?? item.fleet_value)} /{" "}
                      {fmtM(item.fleet_value_q4 ?? item.fleet_value)}
                    </td>
                    <td style={tdStyle}>{Number(item.fleet_adj_coefficient || 1).toFixed(3)}x</td>
                    <td style={tdStyle}>{fmtM(item.total_debt)}</td>
                    <td style={tdStyle}>{fmtM(item.cash_and_equivalents)}</td>
                    <td style={{ ...tdStyle, display: "flex", gap: "6px" }}>
                      <Link href={`/dashboard/shipping/${item.ticker}`} style={previewBtnStyle}>
                        👁️ Ver
                      </Link>
                      <button
                        onClick={() => handleDelete("shipping_company_financials", item.id)}
                        style={deleteBtnStyle}
                      >
                        🗑️
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {activeTab === "fleet" && (
        <>
          <div style={toolBarStyle}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
              <div>
                <label style={labelStyle}>
                  Cargar CSV Tabla 2 (Barcos, Días Operativos y TCE por Trimestre)
                </label>
                <input type="file" accept=".csv" onChange={handleFleetCSVUpload} disabled={loading} />
              </div>
              <button onClick={() => downloadTemplate("fleet")} style={templateBtnStyle}>
                📥 Descargar Plantilla CSV (Tabla 2)
              </button>
            </div>
          </div>

          <div style={{ overflowX: "auto", background: "white", borderRadius: "8px", boxShadow: "0 2px 8px rgba(0,0,0,0.05)" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", minWidth: "900px" }}>
              <thead style={{ background: COLORS.primary, color: "white" }}>
                <tr>
                  {[
                    "Ticker",
                    "Quarter",
                    "Orden",
                    "Vessel Type",
                    "Vessels (#)",
                    "Operating Days",
                    "Default TCE ($/d)",
                    "Visible",
                    "Action",
                  ].map((h) => (
                    <th key={h} style={thStyle}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {fleetData.map((item) => (
                  <tr key={item.id} style={{ borderBottom: "1px solid #eee" }}>
                    <td style={{ ...tdStyle, fontWeight: "bold" }}>{item.company_ticker}</td>
                    <td style={tdStyle}>{item.quarter}</td>
                    <td style={tdStyle}>{item.quarter_order}</td>
                    <td style={{ ...tdStyle, fontWeight: "bold" }}>{item.vessel_type}</td>
                    <td style={tdStyle}>{item.vessel_count}</td>
                    <td style={tdStyle}>{item.operating_days}</td>
                    <td style={tdStyle}>${Number(item.default_tce).toLocaleString("en-US")}</td>
                    <td style={tdStyle}>{item.is_visible ? "✅ Sí" : "❌ Oculto"}</td>
                    <td style={tdStyle}>
                      <button
                        onClick={() => handleDelete("shipping_quarterly_fleet", item.id)}
                        style={deleteBtnStyle}
                      >
                        🗑️
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

const toolBarStyle = { marginBottom: "20px", padding: "15px", background: "#f8f9fa", borderRadius: "8px" };
const labelStyle = { display: "block", fontSize: "12px", fontWeight: "bold", marginBottom: "6px", color: "#444" };
const thStyle = { padding: "10px 12px", textAlign: "left", fontSize: "11px", textTransform: "uppercase" };
const tdStyle = { padding: "10px 12px", fontSize: "12px" };
const tabBtnStyle = { padding: "10px 16px", border: "none", borderRadius: "6px", cursor: "pointer", fontWeight: "bold", fontSize: "12px" };
const templateBtnStyle = { background: "#0ea5e9", color: "white", border: "none", padding: "8px 14px", borderRadius: "6px", cursor: "pointer", fontSize: "12px", fontWeight: "bold" };
const previewBtnStyle = { background: "#2563eb", color: "white", textDecoration: "none", padding: "5px 8px", borderRadius: "4px", fontSize: "11px", fontWeight: "bold" };
const deleteBtnStyle = { background: "#e74c3c", color: "white", border: "none", padding: "5px 8px", borderRadius: "4px", cursor: "pointer" };