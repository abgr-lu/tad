// src/components/AdminBroadcastEmail.jsx
"use client";
import React, { useState } from "react";

export default function AdminBroadcastEmail() {
  const [subject, setSubject] = useState("");
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [message, setMessage] = useState("");
  const [ctaText, setCtaText] = useState("");
  const [ctaUrl, setCtaUrl] = useState("https://ouriosanalytics.com/dashboard");
  const [testEmail, setTestEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const handleSend = async (mode) => {
    if (!subject.trim() || !message.trim()) {
      setFeedback({ type: "error", text: "Asunto y mensaje son obligatorios." });
      return;
    }

    if (mode === "broadcast") {
      const confirmed = window.confirm(
        "¿Seguro que quieres enviar este email a TODOS los usuarios registrados (tengan o no módulos activos)?"
      );
      if (!confirmed) return;
    }

    setLoading(true);
    setFeedback(null);

    try {
      const res = await fetch("/api/admin/broadcast-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          testEmail: testEmail.trim() || undefined,
          subject: subject.trim(),
          title: title.trim() || subject.trim(),
          subtitle: subtitle.trim(),
          message: message.trim(),
          ctaText: ctaText.trim(),
          ctaUrl: ctaUrl.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok || !data.ok) {
        setFeedback({
          type: "error",
          text: data.error || "No se pudo enviar el correo.",
        });
      } else {
        setFeedback({
          type: "success",
          text:
            mode === "test"
              ? `Prueba enviada correctamente (${data.sentCount} email).`
              : `Envío masivo completado: ${data.sentCount}/${data.totalRecipients} enviados.`,
        });
      }
    } catch (err) {
      setFeedback({ type: "error", text: "Error de red al enviar el correo." });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white dark:bg-[#0A1628] border border-slate-200 dark:border-blue-400/25 rounded-2xl p-5 sm:p-6 shadow-lg space-y-4">
      <div className="border-b border-slate-200 dark:border-white/10 pb-3">
        <h2 className="text-sm sm:text-base font-black uppercase tracking-wider text-slate-900 dark:text-white">
          Comunicado por Email a Todos los Usuarios
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          Envía un email con la misma cabecera y diseño de Ourios Analytics a todos los usuarios registrados, independientemente de los módulos que tengan activos.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1">
            Asunto del email *
          </label>
          <input
            type="text"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Ej: New Feature on Ourios Analytics"
            className="w-full rounded-xl bg-slate-50 dark:bg-[#050F1E] border border-slate-300 dark:border-blue-400/30 px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-amber-400"
          />
        </div>
        <div>
          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1">
            Título en cabecera (opcional)
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Si se deja vacío usa el asunto"
            className="w-full rounded-xl bg-slate-50 dark:bg-[#050F1E] border border-slate-300 dark:border-blue-400/30 px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-amber-400"
          />
        </div>
      </div>

      <div>
        <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1">
          Subtítulo cabecera (opcional)
        </label>
        <input
          type="text"
          value={subtitle}
          onChange={(e) => setSubtitle(e.target.value)}
          placeholder="Ej: Platform update · December 2026"
          className="w-full rounded-xl bg-slate-50 dark:bg-[#050F1E] border border-slate-300 dark:border-blue-400/30 px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-amber-400"
        />
      </div>

      <div>
        <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1">
          Mensaje *
        </label>
        <textarea
          rows={6}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder={"Hi everyone,\n\nWe have just launched a new feature..."}
          className="w-full rounded-xl bg-slate-50 dark:bg-[#050F1E] border border-slate-300 dark:border-blue-400/30 px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-amber-400"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1">
            Texto del botón (opcional)
          </label>
          <input
            type="text"
            value={ctaText}
            onChange={(e) => setCtaText(e.target.value)}
            placeholder="Ej: Open Dashboard"
            className="w-full rounded-xl bg-slate-50 dark:bg-[#050F1E] border border-slate-300 dark:border-blue-400/30 px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-amber-400"
          />
        </div>
        <div>
          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1">
            URL del botón (opcional)
          </label>
          <input
            type="url"
            value={ctaUrl}
            onChange={(e) => setCtaUrl(e.target.value)}
            placeholder="https://ouriosanalytics.com/dashboard"
            className="w-full rounded-xl bg-slate-50 dark:bg-[#050F1E] border border-slate-300 dark:border-blue-400/30 px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-amber-400"
          />
        </div>
      </div>

      <div className="pt-2 border-t border-slate-200 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <input
          type="email"
          value={testEmail}
          onChange={(e) => setTestEmail(e.target.value)}
          placeholder="Email de prueba (vacío = tu email)"
          className="sm:w-64 rounded-xl bg-slate-50 dark:bg-[#050F1E] border border-slate-300 dark:border-blue-400/30 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-amber-400"
        />

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={() => handleSend("test")}
            className="px-4 py-2 rounded-xl bg-slate-200 dark:bg-white/10 hover:bg-slate-300 dark:hover:bg-white/20 text-slate-800 dark:text-white text-xs font-extrabold uppercase tracking-wider transition-all cursor-pointer disabled:opacity-50"
          >
            {loading ? "Enviando..." : "Enviarme prueba"}
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => handleSend("broadcast")}
            className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold uppercase tracking-wider transition-all cursor-pointer disabled:opacity-50"
          >
            {loading ? "Enviando..." : "Enviar a todos"}
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-xl px-4 py-2.5 text-xs font-bold border ${
            feedback.type === "success"
              ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
              : "bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/30"
          }`}
        >
          {feedback.text}
        </div>
      )}
    </div>
  );
}