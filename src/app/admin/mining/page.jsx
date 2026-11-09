"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import Papa from "papaparse";
import { COLORS } from "@/lib/ui-constants";

export default function AdminMiningPage() {
  // 3 Pestañas: 'companies', 'projects', 'forecasts'
  const [activeTab, setActiveTab] = useState("companies");

  const [companiesData, setCompaniesData] = useState([]);
  const [projectsData, setProjectsData] = useState([]);
  const [forecastsData, setForecastsData] = useState([]);
  const [loading, setLoading] = useState(false);

  const cleanNum = (v, defaultVal = 0) => {
    if (v === undefined || v === null || v === "") return defaultVal;
    const parsed = parseFloat(String(v).replace(/[^0-9.-]/g, ""));
    return isNaN(parsed) ? defaultVal : parsed;
  };

  // 1. CARGA DE DATOS DESDE POSTGRESQL
  const loadAllMiningData = useCallback(async () => {
    try {
      const [resComp, resProj, resFor] = await Promise.all([
        fetch(`/api/admin/read?table=mining_companies&limit=200&offset=0`),
        fetch(`/api/admin/read?table=mining_projects&limit=400&offset=0`),
        fetch(`/api/admin/read?table=mining_project_forecasts&limit=1000&offset=0`),
      ]);
      const [jsonComp, jsonProj, jsonFor] = await Promise.all([
        resComp.json(),
        resProj.json(),
        resFor.json(),
      ]);
      if (Array.isArray(jsonComp)) setCompaniesData(jsonComp);
      if (Array.isArray(jsonProj)) setProjectsData(jsonProj);
      if (Array.isArray(jsonFor)) setForecastsData(jsonFor);
    } catch (e) {
      console.error("Error cargando datos de minería:", e);
    }
  }, []);

  useEffect(() => {
    loadAllMiningData();
  }, [loadAllMiningData]);

  // 2A. SUBIR CSV TABLA 1: EMPRESAS MINERAS Y DATOS DE MERCADO
  const handleCompaniesCSV = (e) => {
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
          .map((r) => ({
            ticker: String(r.ticker).trim().toUpperCase(),
            exchange: r.exchange ? String(r.exchange).trim().toUpperCase() : "TSX-V",
            name: String(r.name).trim(),
            country: r.country ? String(r.country).trim() : "",
            currency: r.currency ? String(r.currency).trim().toUpperCase() : "USD",
            share_price: cleanNum(r.share_price),
            shares_outstanding: cleanNum(r.shares_outstanding),
            cash_and_equivalents: cleanNum(r.cash_and_equivalents),
            total_debt: cleanNum(r.total_debt),
            gold_default: cleanNum(r.gold_default, 3200),
            silver_default: cleanNum(r.silver_default, 35),
            tax_rate_default: cleanNum(r.tax_rate_default, 25),
          }));

        const res = await fetch("/api/admin/bulk-insert", {
          method: "POST",
          body: JSON.stringify({ table: "mining_companies", data: formattedData }),
        });

        if (res.ok) {
          alert("Mineras cargadas correctamente");
          loadAllMiningData();
        } else {
          alert("Error al subir CSV de Mineras");
        }
        setLoading(false);
        e.target.value = "";
      },
    });
  };

  // 2B. SUBIR CSV TABLA 2: PROYECTOS Y RECURSOS R&R CONSOLIDADOS (SIN INFERRED)
  const handleProjectsCSV = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setLoading(true);

    Papa.parse(file, {
      header: true,
      skipEmptyLines: "greedy",
      transformHeader: (h) => h.trim().toLowerCase(),
      complete: async (results) => {
        const formattedData = results.data
          .filter((r) => r.company_ticker && r.project_name)
          .map((r) => ({
            company_ticker: String(r.company_ticker).trim().toUpperCase(),
            project_name: String(r.project_name).trim(),
            country: r.country ? String(r.country).trim() : "",
            operating_status: r.operating_status
              ? String(r.operating_status).trim().toLowerCase()
              : "producing",
            main_mineral: r.main_mineral ? String(r.main_mineral).trim() : "Gold",
            ownership_pct: cleanNum(r.ownership_pct, 100),
            display_order: parseInt(r.display_order) || 1,
            gold_ounces: cleanNum(r.gold_ounces),
            silver_ounces: cleanNum(r.silver_ounces),
            other_metals_usd: cleanNum(r.other_metals_usd),
          }));

        const res = await fetch("/api/admin/bulk-insert", {
          method: "POST",
          body: JSON.stringify({ table: "mining_projects", data: formattedData }),
        });

        if (res.ok) {
          alert("Proyectos y R&R cargados correctamente");
          loadAllMiningData();
        } else {
          alert("Error al subir CSV de Proyectos (asegúrate de haber subido antes la empresa en la Pestaña 1)");
        }
        setLoading(false);
        e.target.value = "";
      },
    });
  };

  // 2C. SUBIR CSV TABLA 3: PROYECCIONES ANUALES (2026-2035)
  const handleForecastsCSV = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setLoading(true);

    Papa.parse(file, {
      header: true,
      skipEmptyLines: "greedy",
      transformHeader: (h) => h.trim().toLowerCase(),
      complete: async (results) => {
        const formattedData = results.data
          .filter((r) => r.company_ticker && r.project_name && r.forecast_year)
          .map((r) => ({
            company_ticker: String(r.company_ticker).trim().toUpperCase(),
            project_name: String(r.project_name).trim(),
            forecast_year: parseInt(r.forecast_year),
            production_oz: cleanNum(r.production_oz),
            is_already_aueq:
              r.is_already_aueq === undefined ||
              String(r.is_already_aueq).toLowerCase() === "true" ||
              String(r.is_already_aueq) === "1",
            aisc_usd: cleanNum(r.aisc_usd),
            growth_capex_usd: cleanNum(r.growth_capex_usd),
          }));

        const res = await fetch("/api/admin/bulk-insert", {
          method: "POST",
          body: JSON.stringify({ table: "mining_project_forecasts", data: formattedData }),
        });

        if (res.ok) {
          alert("Proyecciones anuales (2026-2035) cargadas correctamente");
          loadAllMiningData();
        } else {
          alert("Error al subir CSV de Proyecciones");
        }
        setLoading(false);
        e.target.value = "";
      },
    });
  };

  // 3. ELIMINAR FILA
  const handleDelete = async (table, id) => {
    if (!confirm("¿Eliminar este registro?")) return;
    const res = await fetch("/api/admin/delete", {
      method: "DELETE",
      body: JSON.stringify({ table, id }),
    });
    if (res.ok) loadAllMiningData();
  };

  // 4. DESCARGAR PLANTILLAS CSV DE EJEMPLO
  const downloadTemplate = (type) => {
    let csvContent = "";
    let filename = "";

    if (type === "companies") {
      csvContent =
        "ticker,exchange,name,country,currency,share_price,shares_outstanding,cash_and_equivalents,total_debt,gold_default,silver_default,tax_rate_default\n" +
        "CERT,TSX-V,CERRADO GOLD INC.,Canada,USD,0.45,190000000,12300000,52000000,3200,35,25";
      filename = "1_plantilla_mining_companies.csv";
    } else if (type === "projects") {
      csvContent =
        "company_ticker,project_name,country,operating_status,main_mineral,ownership_pct,display_order,gold_ounces,silver_ounces,other_metals_usd\n" +
        "CERT,Minera Don Nicolás,Argentina,producing,Gold,100,1,490000,0,0\n" +
        "CERT,Lagoa Salgada,Portugal,development,Gold,80,2,1250000,0,0\n" +
        "CERT,Mont Sorcier,Canada,development,Gold,100,3,5900000,0,0";
      filename = "2_plantilla_mining_projects_rr.csv";
    } else {
      csvContent =
        "company_ticker,project_name,forecast_year,production_oz,is_already_aueq,aisc_usd,growth_capex_usd\n" +
        "CERT,Minera Don Nicolás,2026,55000,true,1700,10000000\n" +
        "CERT,Minera Don Nicolás,2027,56000,true,1700,8000000\n" +
        "CERT,Lagoa Salgada,2026,0,true,0,45000000\n" +
        "CERT,Lagoa Salgada,2029,35000,true,1450,10000000";
      filename = "3_plantilla_mining_forecasts.csv";
    }

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="text-black" style={{ padding: "20px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
        <h1 style={{ color: COLORS.primary, margin: 0, fontWeight: "bold", fontSize: "22px" }}>
          Admin: Mining Valuation Models (En Pantalla)
        </h1>
        <Link href="/admin" style={{ fontSize: "12px", fontWeight: "bold", color: "#555", textDecoration: "none" }}>
          ← Volver al Panel Admin
        </Link>
      </div>

      {/* SELECTOR DE LAS 3 TABLAS DE MINERÍA */}
      <div style={{ display: "flex", gap: "10px", marginBottom: "20px", flexWrap: "wrap" }}>
        <button
          onClick={() => setActiveTab("companies")}
          style={{
            ...tabBtnStyle,
            background: activeTab === "companies" ? COLORS.primary : "#e2e8f0",
            color: activeTab === "companies" ? "white" : "#334155",
          }}
        >
          1. Empresas y Mercado ({companiesData.length})
        </button>
        <button
          onClick={() => setActiveTab("projects")}
          style={{
            ...tabBtnStyle,
            background: activeTab === "projects" ? COLORS.primary : "#e2e8f0",
            color: activeTab === "projects" ? "white" : "#334155",
          }}
        >
          2. Minas y R&R Consolidado ({projectsData.length})
        </button>
        <button
          onClick={() => setActiveTab("forecasts")}
          style={{
            ...tabBtnStyle,
            background: activeTab === "forecasts" ? COLORS.primary : "#e2e8f0",
            color: activeTab === "forecasts" ? "white" : "#334155",
          }}
        >
          3. Proyecciones Anuales 2026-2035 ({forecastsData.length})
        </button>
      </div>

      {/* PESTAÑA 1: EMPRESAS */}
      {activeTab === "companies" && (
        <>
          <div style={toolBarStyle}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
              <div>
                <label style={labelStyle}>Cargar CSV — Tabla 1: Empresas Mineras (Precio, Acciones, Caja, Deuda)</label>
                <input type="file" accept=".csv" onChange={handleCompaniesCSV} disabled={loading} />
              </div>
              <button onClick={() => downloadTemplate("companies")} style={templateBtnStyle}>
                📥 Descargar Plantilla CSV (Empresas)
              </button>
            </div>
          </div>

          <div style={{ overflowX: "auto", background: "white", borderRadius: "8px", boxShadow: "0 2px 8px rgba(0,0,0,0.05)" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", minWidth: "1000px" }}>
              <thead style={{ background: COLORS.primary, color: "white" }}>
                <tr>
                  {["Ticker", "Exchange", "Name", "Price", "Shares (M)", "Cash ($M)", "Debt ($M)", "Gold Def.", "Silver Def.", "Tax (%)", "Acciones"].map((h) => (
                    <th key={h} style={thStyle}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {companiesData.map((item) => (
                  <tr key={item.ticker} style={{ borderBottom: "1px solid #eee" }}>
                    <td style={{ ...tdStyle, fontWeight: "bold" }}>{item.ticker}</td>
                    <td style={tdStyle}>{item.exchange}</td>
                    <td style={tdStyle}>{item.name}</td>
                    <td style={tdStyle}>${Number(item.share_price).toFixed(2)}</td>
                    <td style={tdStyle}>{(Number(item.shares_outstanding) / 1e6).toFixed(2)}M</td>
                    <td style={tdStyle}>${(Number(item.cash_and_equivalents) / 1e6).toFixed(2)}M</td>
                    <td style={tdStyle}>${(Number(item.total_debt) / 1e6).toFixed(2)}M</td>
                    <td style={tdStyle}>${item.gold_default}</td>
                    <td style={tdStyle}>${item.silver_default}</td>
                    <td style={tdStyle}>{item.tax_rate_default}%</td>
                    <td style={{ ...tdStyle, display: "flex", gap: "6px" }}>
                      <Link href={`/dashboard/mining/${item.ticker}`} style={previewBtnStyle}>
                        👁️ Ver
                      </Link>
                      <button onClick={() => handleDelete("mining_companies", item.id)} style={deleteBtnStyle}>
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

      {/* PESTAÑA 2: PROYECTOS Y RECURSOS R&R */}
      {activeTab === "projects" && (
        <>
          <div style={toolBarStyle}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
              <div>
                <label style={labelStyle}>Cargar CSV — Tabla 2: Proyectos y Fila Consolidada de R&R (Sin Inferred)</label>
                <input type="file" accept=".csv" onChange={handleProjectsCSV} disabled={loading} />
              </div>
              <button onClick={() => downloadTemplate("projects")} style={templateBtnStyle}>
                📥 Descargar Plantilla CSV (Proyectos y R&R)
              </button>
            </div>
          </div>

          <div style={{ overflowX: "auto", background: "white", borderRadius: "8px", boxShadow: "0 2px 8px rgba(0,0,0,0.05)" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", minWidth: "1000px" }}>
              <thead style={{ background: COLORS.primary, color: "white" }}>
                <tr>
                  {["Ticker", "Project Name", "Country", "Status", "Main Mineral", "Ownership %", "Gold (oz)", "Silver (oz)", "Other ($)", "Action"].map((h) => (
                    <th key={h} style={thStyle}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {projectsData.map((item) => (
                  <tr key={item.id} style={{ borderBottom: "1px solid #eee" }}>
                    <td style={{ ...tdStyle, fontWeight: "bold" }}>{item.company_ticker}</td>
                    <td style={{ ...tdStyle, fontWeight: "bold" }}>{item.project_name}</td>
                    <td style={tdStyle}>{item.country}</td>
                    <td style={tdStyle}>{item.operating_status}</td>
                    <td style={tdStyle}>{item.main_mineral}</td>
                    <td style={tdStyle}>{item.ownership_pct}%</td>
                    <td style={tdStyle}>{Number(item.gold_ounces).toLocaleString("en-US")}</td>
                    <td style={tdStyle}>{Number(item.silver_ounces).toLocaleString("en-US")}</td>
                    <td style={tdStyle}>${Number(item.other_metals_usd).toLocaleString("en-US")}</td>
                    <td style={tdStyle}>
                      <button onClick={() => handleDelete("mining_projects", item.id)} style={deleteBtnStyle}>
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

      {/* PESTAÑA 3: PROYECCIONES ANUALES */}
      {activeTab === "forecasts" && (
        <>
          <div style={toolBarStyle}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
              <div>
                <label style={labelStyle}>Cargar CSV — Tabla 3: Proyecciones Anuales por Mina (Producción, AISC y Growth CapEx)</label>
                <input type="file" accept=".csv" onChange={handleForecastsCSV} disabled={loading} />
              </div>
              <button onClick={() => downloadTemplate("forecasts")} style={templateBtnStyle}>
                📥 Descargar Plantilla CSV (Proyecciones)
              </button>
            </div>
          </div>

          <div style={{ overflowX: "auto", background: "white", borderRadius: "8px", boxShadow: "0 2px 8px rgba(0,0,0,0.05)" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", minWidth: "900px" }}>
              <thead style={{ background: COLORS.primary, color: "white" }}>
                <tr>
                  {["Ticker", "Project Name", "Year", "Production (oz)", "Already AuEq?", "AISC ($/oz)", "Growth CapEx ($)", "Action"].map((h) => (
                    <th key={h} style={thStyle}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {forecastsData.map((item) => (
                  <tr key={item.id} style={{ borderBottom: "1px solid #eee" }}>
                    <td style={{ ...tdStyle, fontWeight: "bold" }}>{item.company_ticker}</td>
                    <td style={tdStyle}>{item.project_name}</td>
                    <td style={{ ...tdStyle, fontWeight: "bold" }}>{item.forecast_year}</td>
                    <td style={tdStyle}>{Number(item.production_oz).toLocaleString("en-US")}</td>
                    <td style={tdStyle}>{item.is_already_aueq ? "✅ Sí (AuEq)" : "🔄 Convertir"}</td>
                    <td style={tdStyle}>${Number(item.aisc_usd).toLocaleString("en-US")}</td>
                    <td style={tdStyle}>${Number(item.growth_capex_usd).toLocaleString("en-US")}</td>
                    <td style={tdStyle}>
                      <button onClick={() => handleDelete("mining_project_forecasts", item.id)} style={deleteBtnStyle}>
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