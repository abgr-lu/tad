// src/app/admin/affiliates/page.jsx
"use client";
import { useEffect, useState } from "react";

function formatMoney(amount, currency = "USD") {
  const num = Number(amount || 0);
  const code = String(currency || "USD").trim().toUpperCase();
  if (code === "EUR") return `€${num.toFixed(2)}`;
  if (code === "GBP") return `£${num.toFixed(2)}`;
  if (code === "USD") return `$${num.toFixed(2)}`;
  return `${num.toFixed(2)} ${code}`;
}

export default function AdminAffiliatesPage() {
  const [affiliates, setAffiliates] = useState([]);
  const [availableUsers, setAvailableUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [expandedId, setExpandedId] = useState(null);

  // Formulario de alta
  const [newForm, setNewForm] = useState({
    userId: "",
    code: "",
    discountPct: 20,
    commissionPct: 20,
  });

  // Edición en línea por afiliado
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({
    code: "",
    discountPct: 0,
    commissionPct: 0,
    isActive: true,
  });

  // Formulario de transferencia manual por afiliado
  const [payoutForms, setPayoutForms] = useState({});

  const loadData = async () => {
    try {
      const res = await fetch("/api/admin/affiliates", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setAffiliates(data.affiliates || []);
        setAvailableUsers(data.availableUsers || []);
      }
    } catch (err) {
      console.error("Error cargando afiliados:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const showNotice = (msg) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(""), 3500);
  };

  const getPayoutForm = (affId) =>
    payoutForms[affId] || { amount: "", note: "" };

  const setPayoutField = (affId, field, value) => {
    setPayoutForms((prev) => ({
      ...prev,
      [affId]: { ...getPayoutForm(affId), [field]: value },
    }));
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!newForm.userId || !newForm.code.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/affiliates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: Number(newForm.userId),
          code: newForm.code.trim().toUpperCase(),
          discountPct: Number(newForm.discountPct),
          commissionPct: Number(newForm.commissionPct),
          isActive: true,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok) {
        setNewForm({ userId: "", code: "", discountPct: 20, commissionPct: 20 });
        showNotice("Afiliado creado correctamente.");
        await loadData();
      } else {
        alert(data.error || "No se pudo crear el afiliado");
      }
    } catch (err) {
      alert("Error de red creando el afiliado");
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (aff) => {
    setEditingId(aff.id);
    setEditForm({
      code: aff.code,
      discountPct: aff.discount_pct,
      commissionPct: aff.commission_pct,
      isActive: aff.is_active,
    });
  };

  const handleSaveEdit = async (id) => {
    setSaving(true);
    try {
      const res = await fetch("/api/admin/affiliates", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id,
          code: editForm.code.trim().toUpperCase(),
          discountPct: Number(editForm.discountPct),
          commissionPct: Number(editForm.commissionPct),
          isActive: Boolean(editForm.isActive),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok) {
        setEditingId(null);
        showNotice("Cambios guardados.");
        await loadData();
      } else {
        alert(data.error || "No se pudo actualizar");
      }
    } catch (err) {
      alert("Error de red actualizando afiliado");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (aff) => {
    setSaving(true);
    try {
      const res = await fetch("/api/admin/affiliates", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: aff.id,
          code: aff.code,
          discountPct: aff.discount_pct,
          commissionPct: aff.commission_pct,
          isActive: !aff.is_active,
        }),
      });
      if (res.ok) {
        showNotice(aff.is_active ? "Afiliado desactivado." : "Afiliado activado.");
        await loadData();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleRecordPayout = async (e, affId) => {
    e.preventDefault();
    const form = getPayoutForm(affId);
    const amountNum = Number(form.amount);
    if (!Number.isFinite(amountNum) || amountNum <= 0) {
      alert("Introduce un importe válido mayor que 0.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/admin/affiliates", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "record_payout",
          affiliateId: affId,
          amount: amountNum,
          currency: "USD",
          note: form.note,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok) {
        setPayoutForms((prev) => ({ ...prev, [affId]: { amount: "", note: "" } }));
        showNotice(`Transferencia de ${formatMoney(amountNum)} registrada.`);
        await loadData();
      } else {
        alert(data.error || "No se pudo registrar la transferencia");
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePayout = async (payoutId) => {
    if (!confirm("¿Eliminar este registro de transferencia?")) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/affiliates", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "delete_payout",
          payoutId,
        }),
      });
      if (res.ok) {
        showNotice("Transferencia eliminada.");
        await loadData();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (aff) => {
    if (!confirm(`¿Eliminar al afiliado ${aff.user_email} (${aff.code}) y todo su historial?`)) {
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/admin/affiliates", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: aff.id }),
      });
      if (res.ok) {
        showNotice("Afiliado eliminado.");
        await loadData();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8 animate-fade-in">
      <header className="border-b border-slate-800 pb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-[900] tracking-tighter text-white uppercase italic">
            Gestión de Afiliados
          </h1>
          <p className="mt-1.5 text-xs font-bold text-slate-400">
            Asigna códigos, porcentajes de descuento/comisión y registra transferencias manuales cuando superen el importe mínimo.
          </p>
        </div>
        {feedback && (
          <span className="px-3.5 py-2 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 text-xs font-bold self-start sm:self-center">
            {feedback}
          </span>
        )}
      </header>

      {/* FORMULARIO DE ALTA */}
      <section className="bg-[#0F172A] border border-slate-800 rounded-2xl p-6 space-y-4">
        <h2 className="text-xs font-black uppercase tracking-[0.2em] text-blue-400">
          Dar de alta nuevo afiliado
        </h2>
        <form onSubmit={handleCreate} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <div className="lg:col-span-2">
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
              Usuario
            </label>
            <select
              required
              value={newForm.userId}
              onChange={(e) => setNewForm({ ...newForm, userId: e.target.value })}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-blue-500"
            >
              <option value="">Selecciona un usuario...</option>
              {availableUsers.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.email} {u.name ? `(${u.name})` : ""} [ID {u.id}]
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
              Código (Stripe)
            </label>
            <input
              type="text"
              required
              placeholder="Ej: CARLOS20"
              value={newForm.code}
              onChange={(e) => setNewForm({ ...newForm, code: e.target.value.toUpperCase() })}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-xs font-mono text-white focus:outline-none focus:border-blue-500"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                Desc. %
              </label>
              <input
                type="number"
                step="0.5"
                min="0"
                max="100"
                required
                value={newForm.discountPct}
                onChange={(e) => setNewForm({ ...newForm, discountPct: e.target.value })}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-2.5 text-xs font-mono text-white text-center focus:outline-none focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                Comis. %
              </label>
              <input
                type="number"
                step="0.5"
                min="0"
                max="100"
                required
                value={newForm.commissionPct}
                onChange={(e) => setNewForm({ ...newForm, commissionPct: e.target.value })}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-2.5 text-xs font-mono text-white text-center focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-black uppercase tracking-wider transition-colors cursor-pointer disabled:opacity-50"
          >
            {saving ? "Guardando..." : "Activar afiliado"}
          </button>
        </form>
      </section>

      {/* LISTA DE AFILIADOS */}
      <section className="space-y-4">
        <h2 className="text-xs font-black uppercase tracking-[0.2em] text-slate-400">
          Afiliados registrados ({affiliates.length})
        </h2>

        {loading ? (
          <div className="bg-[#0F172A] border border-slate-800 rounded-2xl p-10 text-center text-xs text-slate-400">
            Cargando afiliados...
          </div>
        ) : affiliates.length === 0 ? (
          <div className="bg-[#0F172A] border border-slate-800 rounded-2xl p-10 text-center text-xs text-slate-400">
            Todavía no hay afiliados dados de alta.
          </div>
        ) : (
          <div className="space-y-4">
            {affiliates.map((aff) => {
              const isEditing = editingId === aff.id;
              const isExpanded = expandedId === aff.id;
              const pForm = getPayoutForm(aff.id);

              return (
                <div
                  key={aff.id}
                  className="bg-[#0F172A] border border-slate-800 rounded-2xl overflow-hidden"
                >
                  <div className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-black text-white">
                          {aff.user_name || aff.user_email}
                        </span>
                        <span className="text-[11px] font-mono text-slate-400">
                          {aff.user_email}
                        </span>
                        <span
                          className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full border ${
                            aff.is_active
                              ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                              : "bg-slate-800 text-slate-400 border-slate-700"
                          }`}
                        >
                          {aff.is_active ? "Activo" : "Inactivo"}
                        </span>
                      </div>

                      {isEditing ? (
                        <div className="flex flex-wrap items-center gap-2 pt-2">
                          <input
                            type="text"
                            value={editForm.code}
                            onChange={(e) =>
                              setEditForm({ ...editForm, code: e.target.value.toUpperCase() })
                            }
                            className="w-40 bg-slate-950 border border-slate-600 rounded-lg px-2.5 py-1.5 text-xs font-mono text-white"
                          />
                          <label className="text-[10px] text-slate-400 flex items-center gap-1">
                            Desc.%
                            <input
                              type="number"
                              step="0.5"
                              value={editForm.discountPct}
                              onChange={(e) =>
                                setEditForm({ ...editForm, discountPct: e.target.value })
                              }
                              className="w-16 bg-slate-950 border border-slate-600 rounded-lg px-2 py-1.5 text-xs font-mono text-white text-center"
                            />
                          </label>
                          <label className="text-[10px] text-slate-400 flex items-center gap-1">
                            Comis.%
                            <input
                              type="number"
                              step="0.5"
                              value={editForm.commissionPct}
                              onChange={(e) =>
                                setEditForm({ ...editForm, commissionPct: e.target.value })
                              }
                              className="w-16 bg-slate-950 border border-slate-600 rounded-lg px-2 py-1.5 text-xs font-mono text-white text-center"
                            />
                          </label>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => handleSaveEdit(aff.id)}
                            className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-black uppercase cursor-pointer"
                          >
                            Guardar
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-300 text-[11px] font-bold uppercase cursor-pointer"
                          >
                            Cancelar
                          </button>
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center gap-3 text-xs pt-1">
                          <span className="font-mono font-black text-emerald-300 bg-emerald-500/10 border border-emerald-500/25 px-2.5 py-0.5 rounded-lg">
                            {aff.code}
                          </span>
                          <span className="text-slate-300">
                            Desc: <strong>{aff.discount_pct}%</strong>
                          </span>
                          <span className="text-slate-300">
                            Comis: <strong>{aff.commission_pct}%</strong>
                          </span>
                          <span className="text-slate-400">
                            Usos: <strong className="text-white">{aff.total_uses}</strong>
                          </span>
                          <span className="text-slate-400">
                            Ventas:{" "}
                            <strong className="text-white">
                              {formatMoney(aff.total_sales)}
                            </strong>
                          </span>
                          <span className="text-amber-300">
                            Pend: <strong>{formatMoney(aff.pending_commission)}</strong>
                          </span>
                          <span className="text-emerald-300">
                            Pagado: <strong>{formatMoney(aff.paid_commission)}</strong>
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : aff.id)}
                        className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-bold uppercase cursor-pointer"
                      >
                        {isExpanded ? "Ocultar detalle" : "Pagos / Meses"}
                      </button>
                      <button
                        type="button"
                        onClick={() => startEdit(aff)}
                        className="px-3 py-1.5 rounded-lg bg-blue-500/15 hover:bg-blue-500/25 text-blue-300 border border-blue-500/30 text-[11px] font-bold uppercase cursor-pointer"
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => handleToggleActive(aff)}
                        className="px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 text-[11px] font-bold uppercase cursor-pointer"
                      >
                        {aff.is_active ? "Desactivar" : "Activar"}
                      </button>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => handleDelete(aff)}
                        className="px-3 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/25 text-rose-400 border border-rose-500/25 text-[11px] font-bold uppercase cursor-pointer"
                      >
                        Eliminar
                      </button>
                    </div>
                  </div>

                  {/* DETALLE: REGISTRAR TRANSFERENCIA + HISTORIAL + MESES */}
                  {isExpanded && (
                    <div className="border-t border-slate-800 bg-slate-950/60 p-5 space-y-6">
                      {/* Registrar nueva transferencia */}
                      <form
                        onSubmit={(e) => handleRecordPayout(e, aff.id)}
                        className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3"
                      >
                        <div className="w-full sm:w-40">
                          <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                            Importe transferido ($)
                          </label>
                          <input
                            type="number"
                            step="0.01"
                            min="0.01"
                            required
                            placeholder="Ej: 150.00"
                            value={pForm.amount}
                            onChange={(e) => setPayoutField(aff.id, "amount", e.target.value)}
                            className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-emerald-400"
                          />
                        </div>
                        <div className="flex-1">
                          <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                            Nota / Referencia (opcional)
                          </label>
                          <input
                            type="text"
                            placeholder="Ej: Transferencia bancaria dic 2026"
                            value={pForm.note}
                            onChange={(e) => setPayoutField(aff.id, "note", e.target.value)}
                            className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-400"
                          />
                        </div>
                        <button
                          type="submit"
                          disabled={saving}
                          className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black uppercase tracking-wider cursor-pointer disabled:opacity-50 shrink-0"
                        >
                          Registrar pago
                        </button>
                      </form>

                      {/* Historial de transferencias realizadas */}
                      <div>
                        <h3 className="text-[10px] font-black uppercase tracking-wider text-emerald-400 mb-2">
                          Transferencias realizadas ({aff.payouts?.length || 0})
                        </h3>
                        <div className="overflow-x-auto rounded-xl border border-slate-800">
                          <table className="w-full text-left border-collapse text-xs">
                            <thead>
                              <tr className="border-b border-slate-800 bg-slate-900/60 text-[10px] font-black uppercase tracking-wider text-slate-400">
                                <th className="py-2 px-4">Fecha</th>
                                <th className="py-2 px-4">Nota</th>
                                <th className="py-2 px-4 text-right">Importe</th>
                                <th className="py-2 px-4 text-right">Acción</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-800/70">
                              {!aff.payouts || aff.payouts.length === 0 ? (
                                <tr>
                                  <td colSpan={4} className="py-4 px-4 text-center text-slate-500">
                                    Aún no hay transferencias registradas.
                                  </td>
                                </tr>
                              ) : (
                                aff.payouts.map((p) => (
                                  <tr key={p.id}>
                                    <td className="py-2 px-4 font-mono text-slate-300">
                                      {String(p.paid_at).slice(0, 10)}
                                    </td>
                                    <td className="py-2 px-4 text-slate-400">
                                      {p.note || "-"}
                                    </td>
                                    <td className="py-2 px-4 text-right font-mono font-black text-emerald-300">
                                      {formatMoney(p.amount, p.currency)}
                                    </td>
                                    <td className="py-2 px-4 text-right">
                                      <button
                                        type="button"
                                        disabled={saving}
                                        onClick={() => handleDeletePayout(p.id)}
                                        className="text-[11px] font-bold text-rose-400 hover:underline cursor-pointer"
                                      >
                                        Eliminar
                                      </button>
                                    </td>
                                  </tr>
                                ))
                              )}
                            </tbody>
                          </table>
                        </div>
                      </div>

                      {/* Desglose mensual de comisiones generadas */}
                      <div>
                        <h3 className="text-[10px] font-black uppercase tracking-wider text-slate-400 mb-2">
                          Comisiones generadas por mes ({aff.monthly?.length || 0})
                        </h3>
                        <div className="overflow-x-auto rounded-xl border border-slate-800">
                          <table className="w-full text-left border-collapse text-xs">
                            <thead>
                              <tr className="border-b border-slate-800 bg-slate-900/60 text-[10px] font-black uppercase tracking-wider text-slate-400">
                                <th className="py-2 px-4">Mes</th>
                                <th className="py-2 px-4 text-right">Usos</th>
                                <th className="py-2 px-4 text-right">Ventas</th>
                                <th className="py-2 px-4 text-right">Comisión</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-800/70 font-mono">
                              {!aff.monthly || aff.monthly.length === 0 ? (
                                <tr>
                                  <td colSpan={4} className="py-4 px-4 text-center font-sans text-slate-500">
                                    Sin comisiones registradas todavía.
                                  </td>
                                </tr>
                              ) : (
                                aff.monthly.map((m) => (
                                  <tr key={`${aff.id}-${m.month}`}>
                                    <td className="py-2 px-4 font-bold text-white">{m.month}</td>
                                    <td className="py-2 px-4 text-right text-slate-300">{m.uses}</td>
                                    <td className="py-2 px-4 text-right text-slate-300">
                                      {formatMoney(m.sales_total, m.currency)}
                                    </td>
                                    <td className="py-2 px-4 text-right font-black text-emerald-300">
                                      {formatMoney(m.commission_total, m.currency)}
                                    </td>
                                  </tr>
                                ))
                              )}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}