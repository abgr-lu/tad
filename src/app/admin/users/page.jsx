// src/app/admin/users/page.jsx
"use client";

import { useEffect, useState } from "react";

export default function AdminUsersPage() {
  const [users, setUsers] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    country: "",
    shipping_access: false,
    shipping_expires_at: "",
    mining_access: false,
    mining_expires_at: "",
    excel_access: false,
    excel_expires_at: "",
    trial_ends_at: "",
  });

  const isDateActive = (isoString) => {
    if (!isoString) return false;
    return new Date(isoString) > new Date();
  };

  // Carga usuarios y desactiva automáticamente en BD los checks cuya fecha ya venció
  const fetchUsers = async () => {
    try {
      const res = await fetch("/api/admin/read?table=users", { cache: "no-store" });
      const data = await res.json();
      const list = Array.isArray(data) ? data : [];

      let needsRefresh = false;

      // Comprobar si algún usuario tiene check en true con fecha ya expirada
      for (const u of list) {
        const updates = {};
        if (u.shipping_access && u.shipping_expires_at && !isDateActive(u.shipping_expires_at)) {
          updates.shipping_access = false;
        }
        if (u.mining_access && u.mining_expires_at && !isDateActive(u.mining_expires_at)) {
          updates.mining_access = false;
        }
        if (u.excel_access && u.excel_expires_at && !isDateActive(u.excel_expires_at)) {
          updates.excel_access = false;
        }

        if (Object.keys(updates).length > 0) {
          needsRefresh = true;
          await fetch("/api/admin/update", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ table: "users", id: u.id, data: updates }),
          });
        }
      }

      if (needsRefresh) {
        const refreshedRes = await fetch("/api/admin/read?table=users", { cache: "no-store" });
        const refreshedData = await refreshedRes.json();
        setUsers(Array.isArray(refreshedData) ? refreshedData : []);
      } else {
        setUsers(list);
      }
    } catch (err) {
      console.error("Error al cargar usuarios:", err);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const startEdit = (user) => {
    setEditingId(user.id);
    setFormData({
      name: user.name || "",
      email: user.email || "",
      country: user.country || "",
      shipping_access: Boolean(user.shipping_access) && isDateActive(user.shipping_expires_at),
      shipping_expires_at: user.shipping_expires_at || "",
      mining_access: Boolean(user.mining_access) && isDateActive(user.mining_expires_at),
      mining_expires_at: user.mining_expires_at || "",
      excel_access: Boolean(user.excel_access) && isDateActive(user.excel_expires_at),
      excel_expires_at: user.excel_expires_at || "",
      trial_ends_at: user.trial_ends_at || "",
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setFormData({
      name: "",
      email: "",
      country: "",
      shipping_access: false,
      shipping_expires_at: "",
      mining_access: false,
      mining_expires_at: "",
      excel_access: false,
      excel_expires_at: "",
      trial_ends_at: "",
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const sanitizedData = {
      ...formData,
      shipping_expires_at: formData.shipping_expires_at ? new Date(formData.shipping_expires_at).toISOString() : null,
      mining_expires_at: formData.mining_expires_at ? new Date(formData.mining_expires_at).toISOString() : null,
      excel_expires_at: formData.excel_expires_at ? new Date(formData.excel_expires_at).toISOString() : null,
      trial_ends_at: formData.trial_ends_at ? new Date(formData.trial_ends_at).toISOString() : null,
    };

    const res = await fetch("/api/admin/update", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ table: "users", id: editingId, data: sanitizedData }),
    });

    if (res.ok) {
      alert("Usuario actualizado correctamente");
      cancelEdit();
      fetchUsers();
    } else {
      const err = await res.json().catch(() => ({}));
      alert(`Error al actualizar: ${err.error || "Fallo en el servidor"}`);
    }
  };

  // Alternar checkbox de módulo al vuelo
  const toggleStatus = async (userId, field, currentValue) => {
    await fetch("/api/admin/update", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        table: "users",
        id: userId,
        data: { [field]: !currentValue },
      }),
    });
    fetchUsers();
  };

  // Guardar fecha modificada directamente desde la tabla (y desactivar check si la nueva fecha ya venció)
  const updateDateField = async (user, dateField, accessField, newDateValue) => {
    const formattedDate = newDateValue ? new Date(newDateValue).toISOString() : null;
    const updatePayload = { [dateField]: formattedDate };

    // Si la fecha puesta es pasada o vacía, apagamos también el check automáticamente
    if (!formattedDate || !isDateActive(formattedDate)) {
      updatePayload[accessField] = false;
    }

    await fetch("/api/admin/update", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        table: "users",
        id: user.id,
        data: updatePayload,
      }),
    });
    fetchUsers();
  };

  const handleDelete = async (id) => {
    if (confirm("¿Estás seguro de que quieres eliminar a este usuario?")) {
      const res = await fetch("/api/admin/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ table: "users", id }),
      });
      if (res.ok) {
        fetchUsers();
      } else {
        alert("Error al eliminar");
      }
    }
  };

  const formatDateForInput = (isoString) => {
    if (!isoString) return "";
    try {
      const date = new Date(isoString);
      const offset = date.getTimezoneOffset() * 60000;
      return new Date(date.getTime() - offset).toISOString().slice(0, 16);
    } catch {
      return "";
    }
  };

  return (
    <div style={{ padding: "20px", fontFamily: "sans-serif" }}>
      <h1 style={{ color: editingId ? "#0066cc" : "inherit" }}>
        {editingId ? `Editando Usuario: ${formData.email}` : "Gestión de Módulos y Usuarios"}
      </h1>

      {/* FORMULARIO SUPERIOR */}
      {editingId && (
        <form
          onSubmit={handleSubmit}
          style={{
            background: "#e3f2fd",
            color: "black",
            padding: "20px",
            borderRadius: "8px",
            marginBottom: "20px",
            border: "1px solid #2196f3",
          }}
        >
          <h3>Editar Accesos y Expiraciones</h3>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
              gap: "15px",
            }}
          >
            <div>
              <label style={{ fontWeight: "bold", fontSize: "12px" }}>Nombre</label>
              <input
                type="text"
                value={formData.name || ""}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                style={{ width: "100%", color: "black", padding: "6px" }}
              />
            </div>
            <div>
              <label style={{ fontWeight: "bold", fontSize: "12px" }}>Email</label>
              <input
                type="email"
                value={formData.email || ""}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                style={{ width: "100%", color: "black", padding: "6px" }}
              />
            </div>
            <div>
              <label style={{ fontWeight: "bold", fontSize: "12px" }}>País</label>
              <input
                type="text"
                value={formData.country || ""}
                onChange={(e) => setFormData({ ...formData, country: e.target.value })}
                style={{ width: "100%", color: "black", padding: "6px" }}
              />
            </div>
            <div>
              <label style={{ fontWeight: "bold", fontSize: "12px" }}>Expiración Free Trial (24h)</label>
              <input
                type="datetime-local"
                value={formatDateForInput(formData.trial_ends_at)}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    trial_ends_at: e.target.value ? new Date(e.target.value).toISOString() : null,
                  })
                }
                style={{ width: "100%", color: "black", padding: "6px" }}
              />
            </div>
            <div>
              <label style={{ fontWeight: "bold", fontSize: "12px" }}>Expiración Shipping</label>
              <input
                type="datetime-local"
                value={formatDateForInput(formData.shipping_expires_at)}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    shipping_expires_at: e.target.value ? new Date(e.target.value).toISOString() : null,
                  })
                }
                style={{ width: "100%", color: "black", padding: "6px" }}
              />
            </div>
            <div>
              <label style={{ fontWeight: "bold", fontSize: "12px" }}>Expiración Mining</label>
              <input
                type="datetime-local"
                value={formatDateForInput(formData.mining_expires_at)}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    mining_expires_at: e.target.value ? new Date(e.target.value).toISOString() : null,
                  })
                }
                style={{ width: "100%", color: "black", padding: "6px" }}
              />
            </div>
            <div>
              <label style={{ fontWeight: "bold", fontSize: "12px" }}>Expiración Excel Platform</label>
              <input
                type="datetime-local"
                value={formatDateForInput(formData.excel_expires_at)}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    excel_expires_at: e.target.value ? new Date(e.target.value).toISOString() : null,
                  })
                }
                style={{ width: "100%", color: "black", padding: "6px" }}
              />
            </div>
          </div>

          <div style={{ marginTop: "15px", display: "flex", gap: "20px" }}>
            <label style={{ display: "flex", alignItems: "center", gap: "6px", fontWeight: "bold" }}>
              <input
                type="checkbox"
                checked={Boolean(formData.shipping_access)}
                onChange={(e) => setFormData({ ...formData, shipping_access: e.target.checked })}
              />
              Módulo Shipping
            </label>
            <label style={{ display: "flex", alignItems: "center", gap: "6px", fontWeight: "bold" }}>
              <input
                type="checkbox"
                checked={Boolean(formData.mining_access)}
                onChange={(e) => setFormData({ ...formData, mining_access: e.target.checked })}
              />
              Módulo Mining
            </label>
            <label style={{ display: "flex", alignItems: "center", gap: "6px", fontWeight: "bold" }}>
              <input
                type="checkbox"
                checked={Boolean(formData.excel_access)}
                onChange={(e) => setFormData({ ...formData, excel_access: e.target.checked })}
              />
              Excel Platform
            </label>
          </div>

          <div style={{ marginTop: "20px", display: "flex", gap: "10px" }}>
            <button
              type="submit"
              style={{
                background: "#2196f3",
                color: "white",
                border: "none",
                padding: "10px 20px",
                borderRadius: "4px",
                cursor: "pointer",
                fontWeight: "bold",
              }}
            >
              ACTUALIZAR
            </button>
            <button
              type="button"
              onClick={cancelEdit}
              style={{
                background: "#666",
                color: "white",
                border: "none",
                padding: "10px 20px",
                borderRadius: "4px",
                cursor: "pointer",
                fontWeight: "bold",
              }}
            >
              CANCELAR
            </button>
          </div>
        </form>
      )}

      {/* TABLA PRINCIPAL */}
      <table border="1" style={{ width: "100%", borderCollapse: "collapse", marginTop: "20px", fontSize: "13px" }}>
        <thead style={{ background: "#222", color: "white" }}>
          <tr>
            <th style={{ padding: "10px" }}>ID</th>
            <th style={{ padding: "10px" }}>Nombre / Email</th>
            <th style={{ padding: "10px" }}>Free Trial (24h)</th>
            <th style={{ padding: "10px" }}>Shipping Module</th>
            <th style={{ padding: "10px" }}>Mining Module</th>
            <th style={{ padding: "10px" }}>Excel Platform</th>
            <th style={{ padding: "10px" }}>Acciones</th>
          </tr>
        </thead>
        <tbody>
          {users.map((u) => {
            const trialActive = isDateActive(u.trial_ends_at);
            // DOBLE CONDICIÓN OBLIGATORIA: Check activado Y fecha vigente
            const shippingActive = Boolean(u.shipping_access) && isDateActive(u.shipping_expires_at);
            const miningActive = Boolean(u.mining_access) && isDateActive(u.mining_expires_at);
            const excelActive = Boolean(u.excel_access) && isDateActive(u.excel_expires_at);

            return (
              <tr
                key={u.id}
                style={{
                  textAlign: "center",
                  background: editingId === u.id ? "#e3f2fd" : "transparent",
                  color: editingId === u.id ? "black" : "inherit",
                }}
              >
                <td style={{ padding: "8px" }}>{u.id}</td>
                <td style={{ padding: "8px", textAlign: "left" }}>
                  <div style={{ fontWeight: "bold" }}>{u.name || "Sin nombre"}</div>
                  <div style={{ fontSize: "11px", color: editingId === u.id ? "#333" : "#aaa" }}>{u.email}</div>
                  <div style={{ fontSize: "10px", color: editingId === u.id ? "#555" : "#888" }}>{u.country || "País no asignado"}</div>
                </td>

                {/* FREE TRIAL */}
                <td style={{ padding: "8px" }}>
                  <span
                    style={{
                      display: "inline-block",
                      padding: "2px 8px",
                      borderRadius: "10px",
                      fontSize: "11px",
                      fontWeight: "bold",
                      background: trialActive ? "#d4edda" : "#f8d7da",
                      color: trialActive ? "#155724" : "#721c24",
                      marginBottom: "4px",
                    }}
                  >
                    {trialActive ? "Prueba Activa" : "Vencida"}
                  </span>
                  <br />
                  <input
                    type="datetime-local"
                    value={formatDateForInput(u.trial_ends_at)}
                    onChange={(e) => updateDateField(u, "trial_ends_at", "has_used_trial", e.target.value)}
                    style={{ fontSize: "11px", padding: "2px", color: "black" }}
                  />
                </td>

                {/* SHIPPING */}
                <td style={{ padding: "8px" }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "6px", marginBottom: "4px" }}>
                    <input
                      type="checkbox"
                      checked={Boolean(u.shipping_access)}
                      onChange={() => toggleStatus(u.id, "shipping_access", u.shipping_access)}
                    />
                    <span style={{ fontWeight: "bold", color: shippingActive ? "#28a745" : "#888" }}>
                      {shippingActive ? "Activo" : "Inactivo"}
                    </span>
                  </div>
                  <input
                    type="datetime-local"
                    value={formatDateForInput(u.shipping_expires_at)}
                    onChange={(e) => updateDateField(u, "shipping_expires_at", "shipping_access", e.target.value)}
                    style={{ fontSize: "11px", padding: "2px", color: "black" }}
                  />
                </td>

                {/* MINING */}
                <td style={{ padding: "8px" }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "6px", marginBottom: "4px" }}>
                    <input
                      type="checkbox"
                      checked={Boolean(u.mining_access)}
                      onChange={() => toggleStatus(u.id, "mining_access", u.mining_access)}
                    />
                    <span style={{ fontWeight: "bold", color: miningActive ? "#28a745" : "#888" }}>
                      {miningActive ? "Activo" : "Inactivo"}
                    </span>
                  </div>
                  <input
                    type="datetime-local"
                    value={formatDateForInput(u.mining_expires_at)}
                    onChange={(e) => updateDateField(u, "mining_expires_at", "mining_access", e.target.value)}
                    style={{ fontSize: "11px", padding: "2px", color: "black" }}
                  />
                </td>

                {/* EXCEL PLATFORM */}
                <td style={{ padding: "8px" }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "6px", marginBottom: "4px" }}>
                    <input
                      type="checkbox"
                      checked={Boolean(u.excel_access)}
                      onChange={() => toggleStatus(u.id, "excel_access", u.excel_access)}
                    />
                    <span style={{ fontWeight: "bold", color: excelActive ? "#28a745" : "#888" }}>
                      {excelActive ? "Activo" : "Inactivo"}
                    </span>
                  </div>
                  <input
                    type="datetime-local"
                    value={formatDateForInput(u.excel_expires_at)}
                    onChange={(e) => updateDateField(u, "excel_expires_at", "excel_access", e.target.value)}
                    style={{ fontSize: "11px", padding: "2px", color: "black" }}
                  />
                </td>

                {/* ACCIONES */}
                <td style={{ padding: "8px" }}>
                  <div style={{ display: "flex", gap: "6px", justifyContent: "center" }}>
                    <button
                      onClick={() => startEdit(u)}
                      style={{
                        background: "#007bff",
                        color: "white",
                        border: "none",
                        padding: "5px 10px",
                        borderRadius: "4px",
                        cursor: "pointer",
                        fontWeight: "bold",
                      }}
                    >
                      Editar
                    </button>
                    <button
                      onClick={() => handleDelete(u.id)}
                      style={{
                        background: "#ff4d4d",
                        color: "white",
                        border: "none",
                        padding: "5px 10px",
                        borderRadius: "4px",
                        cursor: "pointer",
                        fontWeight: "bold",
                      }}
                    >
                      Eliminar
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}