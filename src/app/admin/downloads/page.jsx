// src/app/admin/downloads/page.jsx
"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { COLORS } from "@/lib/ui-constants";

export default function AdminDownloadsLogPage() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [offset, setOffset] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const LIMIT = 50;

  // 1. CARGA DE DATOS DESDE POSTGRESQL (Paginada de 50 en 50, más recientes primero)
  const loadLogs = useCallback(
    async (isInitial = false) => {
      setLoading(true);
      const currentOffset = isInitial ? 0 : offset;
      const url = `/api/admin/read?table=download_logs&limit=${LIMIT}&offset=${currentOffset}`;

      try {
        const res = await fetch(url);
        const json = await res.json();
        if (Array.isArray(json)) {
          if (isInitial) {
            setLogs(json);
            setOffset(LIMIT);
          } else {
            setLogs((prev) => [...prev, ...json]);
            setOffset(currentOffset + LIMIT);
          }
          setHasMore(json.length === LIMIT);
        }
      } catch (e) {
        console.error("Error cargando download_logs:", e);
      } finally {
        setLoading(false);
      }
    },
    [offset]
  );

  useEffect(() => {
    loadLogs(true);
  }, []);

  // 2. ELIMINAR UN REGISTRO DEL HISTORIAL
  const handleDelete = async (id) => {
    if (!confirm("¿Eliminar este registro del historial de descargas?")) return;
    try {
      const res = await fetch("/api/admin/delete", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ table: "download_logs", id }),
      });
      if (res.ok) {
        setLogs((prev) => prev.filter((item) => item.id !== id));
      } else {
        alert("No se pudo eliminar el registro");
      }
    } catch (err) {
      console.error("Error eliminando log:", err);
    }
  };

  // 3. FORMATEAR FECHA Y HORA LOCAL (Ej: 09/11/2026, 14:35:10)
  const formatDate = (dateStr) => {
    if (!dateStr) return "—";
    const d = new Date(dateStr);
    return d.toLocaleString("es-ES", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  };

  return (
    <div className="text-black" style={{ padding: "20px" }}>
      {/* CABECERA */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "20px",
          flexWrap: "wrap",
          gap: "10px",
        }}
      >
        <div>
          <h1 style={{ color: COLORS.primary, margin: 0, fontWeight: "bold", fontSize: "22px" }}>
            Admin: Log de Descargas de Modelos Excel
          </h1>
          <p style={{ fontSize: "12px", color: "#666", marginTop: "4px" }}>
            Registro automático de cada descarga realizada desde /dashboard/companies (identificado por email).
          </p>
        </div>

        <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
          <button
            onClick={() => loadLogs(true)}
            style={refreshBtnStyle}
            disabled={loading}
          >
            {loading ? "Cargando..." : "🔄 Actualizar Tabla"}
          </button>
          <Link
            href="/admin"
            style={{ fontSize: "12px", fontWeight: "bold", color: "#555", textDecoration: "none" }}
          >
            ← Volver a Overview
          </Link>
        </div>
      </div>

      {/* TABLA DE REGISTROS */}
      <div
        style={{
          overflowX: "auto",
          background: "white",
          borderRadius: "8px",
          boxShadow: "0 2px 8px rgba(0,0,0,0.05)",
        }}
      >
        <table style={{ width: "100%", borderCollapse: "collapse", minWidth: "750px" }}>
          <thead style={{ background: COLORS.primary, color: "white" }}>
            <tr>
              {[
                "ID",
                "Usuario (Email)",
                "Modelo / Archivo Descargado",
                "Fecha y Hora de Descarga",
                "Acción",
              ].map((h) => (
                <th key={h} style={thStyle}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {logs.length === 0 && !loading ? (
              <tr>
                <td
                  colSpan={5}
                  style={{
                    padding: "30px",
                    textAlign: "center",
                    color: "#888",
                    fontSize: "13px",
                  }}
                >
                  Todavía no se ha registrado ninguna descarga de Excel.
                </td>
              </tr>
            ) : (
              logs.map((item) => (
                <tr key={item.id} style={{ borderBottom: "1px solid #eee" }}>
                  <td style={{ ...tdStyle, color: "#666", width: "80px" }}>#{item.id}</td>
                  <td style={{ ...tdStyle, fontWeight: "bold" }}>{item.user_name}</td>
                  <td style={{ ...tdStyle, color: "#0369a1", fontWeight: "bold" }}>
                    📥 {item.model_name}
                  </td>
                  <td style={tdStyle}>{formatDate(item.downloaded_at)}</td>
                  <td style={{ ...tdStyle, width: "90px" }}>
                    <button
                      onClick={() => handleDelete(item.id)}
                      style={deleteBtnStyle}
                      title="Eliminar registro"
                    >
                      🗑️
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* BOTÓN DE PAGINACIÓN */}
      {hasMore && logs.length > 0 && !loading && (
        <button onClick={() => loadLogs(false)} style={loadMoreBtn}>
          Cargar más registros
        </button>
      )}
    </div>
  );
}

const thStyle = {
  padding: "12px",
  textAlign: "left",
  fontSize: "12px",
  textTransform: "uppercase",
};
const tdStyle = { padding: "12px", fontSize: "13px" };
const refreshBtnStyle = {
  background: "#0ea5e9",
  color: "white",
  border: "none",
  padding: "8px 14px",
  borderRadius: "6px",
  cursor: "pointer",
  fontSize: "12px",
  fontWeight: "bold",
};
const deleteBtnStyle = {
  background: "#e74c3c",
  color: "white",
  border: "none",
  padding: "5px 8px",
  borderRadius: "4px",
  cursor: "pointer",
};
const loadMoreBtn = {
  display: "block",
  margin: "20px auto",
  padding: "10px 20px",
  background: COLORS.primary,
  color: "white",
  border: "none",
  borderRadius: "6px",
  cursor: "pointer",
  fontWeight: "bold",
};