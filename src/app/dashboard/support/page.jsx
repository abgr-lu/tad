// src/app/dashboard/support/page.jsx
"use client";
import { useState } from "react";

// Iconos SVG profesionales
const Icons = {
  Support: () => (
    <svg className="w-5 h-5 text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M8.625 12a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H8.25m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H12m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0h-.375M21 12c0 4.556-4.03 8.25-9 8.25a9.764 9.764 0 01-2.555-.337A5.972 5.972 0 015.41 20.97a5.969 5.969 0 01-.474-.065 4.48 4.48 0 00.978-2.025c.09-.38-.132-.77-.47-1.04C3.856 16.255 3 14.225 3 12c0-4.556 4.03-8.25 9-8.25s9 3.694 9 8.25z" />
    </svg>
  ),
  Clock: () => (
    <svg className="w-4 h-4 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  ),
  ShieldCheck: () => (
    <svg className="w-4 h-4 text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
    </svg>
  ),
  Sparkles: () => (
    <svg className="w-4 h-4 text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z" />
    </svg>
  ),
};

const QUICK_TOPICS = [
  "Valuation Model / TCE Simulator",
  "Excel Financial Model Download",
  "Market Data & Company Request",
  "Subscription & Billing",
];

export default function SupportPage() {
  const [form, setForm] = useState({ subject: "", message: "" });
  const [status, setStatus] = useState({ submitting: false, success: false, error: "" });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatus({ submitting: true, success: false, error: "" });
    try {
      const res = await fetch("/api/support", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (res.ok) {
        setStatus({ submitting: false, success: true, error: "" });
        setForm({ subject: "", message: "" });
      } else {
        const data = await res.json();
        throw new Error(data.error || "Failed to dispatch message.");
      }
    } catch (error) {
      setStatus({ submitting: false, success: false, error: error.message });
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto animate-fade-in pb-14 font-sans">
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
                Institutional Support Desk
              </span>
            </div>

            <h1 className="text-xl sm:text-2xl md:text-3xl font-[900] tracking-tight text-white uppercase italic">
              Client Assistance{" "}
              <span className="bg-gradient-to-r from-amber-200 via-amber-400 to-amber-500 bg-clip-text text-transparent">
                Desk
              </span>
            </h1>

            <p className="mt-1 text-xs text-slate-300/90 font-medium max-w-2xl">
              Direct communication channel with Ourios institutional engineers and platform administrators.
            </p>
          </div>

          <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/[0.04] border border-white/10 text-[11px] font-bold text-slate-200 self-start sm:self-center shrink-0">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            <span>Priority Desk Online</span>
          </div>
        </div>
      </header>

      {/* GRID PRINCIPAL DE 2 COLUMNAS EN ESCRITORIO */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* COLUMNA IZQUIERDA (7 cols): FORMULARIO DE SOPORTE */}
        <div className="lg:col-span-7 relative overflow-hidden bg-white dark:bg-gradient-to-b dark:from-[#0E1E36] dark:to-[#091426] border border-slate-200 dark:border-blue-400/20 rounded-2xl p-6 sm:p-8 shadow-[0_14px_35px_rgba(2,12,27,0.4)]">
          <div className="absolute inset-x-8 top-0 h-[2px] bg-gradient-to-r from-transparent via-amber-400 to-transparent opacity-80" />

          <div className="mb-5 flex items-center justify-between gap-2">
            <h2 className="text-xs font-black tracking-[0.18em] text-slate-900 dark:text-white uppercase flex items-center gap-2.5">
              <Icons.Support /> Dispatch Support Ticket
            </h2>
            <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400">
              Direct Queue
            </span>
          </div>

          {status.success && (
            <div className="mb-6 p-4 bg-emerald-500/15 border border-emerald-400/40 rounded-xl text-xs font-bold text-emerald-700 dark:text-emerald-300 tracking-wide flex items-center justify-between">
              <span>
                ✅ Inquiry dispatched successfully. Our team will review your ticket and respond shortly.
              </span>
              <button
                type="button"
                onClick={() => setStatus((prev) => ({ ...prev, success: false }))}
                className="ml-3 font-black hover:opacity-75 cursor-pointer"
              >
                ✕
              </button>
            </div>
          )}

          {status.error && (
            <div className="mb-6 p-4 bg-rose-500/15 border border-rose-400/40 rounded-xl text-xs font-bold text-rose-700 dark:text-rose-300 tracking-wide flex items-center justify-between">
              <span>❌ Error: {status.error}</span>
              <button
                type="button"
                onClick={() => setStatus((prev) => ({ ...prev, error: "" }))}
                className="ml-3 font-black hover:opacity-75 cursor-pointer"
              >
                ✕
              </button>
            </div>
          )}

          {/* SELECTOR RÁPIDO DE TEMAS */}
          <div className="mb-5">
            <span className="block text-[10px] font-extrabold uppercase tracking-widest text-slate-500 dark:text-slate-400 mb-2">
              Quick Topic Presets
            </span>
            <div className="flex flex-wrap gap-2">
              {QUICK_TOPICS.map((topic) => {
                const isSelected = form.subject === topic;
                return (
                  <button
                    key={topic}
                    type="button"
                    onClick={() => setForm((prev) => ({ ...prev, subject: topic }))}
                    className={`px-3 py-1.5 rounded-full text-[11px] font-bold transition-all cursor-pointer ${
                      isSelected
                        ? "bg-amber-400 text-slate-950 shadow-[0_0_15px_rgba(251,191,36,0.35)]"
                        : "bg-slate-100 dark:bg-slate-800/90 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-white/10 hover:border-amber-400/50"
                    }`}
                  >
                    {topic}
                  </button>
                );
              })}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-[10px] font-extrabold uppercase tracking-widest text-slate-500 dark:text-slate-400 mb-1.5">
                Inquiry Subject / Topic
              </label>
              <input
                type="text"
                required
                placeholder="e.g., Valuation Algorithm API Inquiries"
                value={form.subject}
                onChange={(e) => setForm({ ...form, subject: e.target.value })}
                className="w-full bg-slate-50 dark:bg-slate-800/90 border border-slate-300 dark:border-blue-400/35 text-slate-900 dark:text-white rounded-xl px-4 py-3 text-xs sm:text-sm font-semibold focus:outline-none focus:border-amber-400 transition-colors placeholder:text-slate-400 dark:placeholder:text-slate-400"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-[10px] font-extrabold uppercase tracking-widest text-slate-500 dark:text-slate-400">
                  Detailed Description
                </label>
                <span className="text-[10px] font-mono text-slate-400">
                  {form.message.length} chars
                </span>
              </div>
              <textarea
                required
                rows={5}
                placeholder="Provide specific technical parameters, ticker symbol, or system details..."
                value={form.message}
                onChange={(e) => setForm({ ...form, message: e.target.value })}
                className="w-full bg-slate-50 dark:bg-slate-800/90 border border-slate-300 dark:border-blue-400/35 text-slate-900 dark:text-white rounded-xl px-4 py-3 text-xs sm:text-sm font-medium leading-relaxed focus:outline-none focus:border-amber-400 transition-colors placeholder:text-slate-400 dark:placeholder:text-slate-400 resize-none"
              />
            </div>

            <button
              type="submit"
              disabled={status.submitting}
              className="w-full mt-2 py-3.5 bg-gradient-to-r from-amber-300 via-amber-400 to-amber-500 hover:from-amber-200 hover:to-amber-400 text-slate-950 text-xs font-black tracking-widest uppercase rounded-xl transition-all shadow-[0_6px_20px_rgba(251,191,36,0.3)] hover:shadow-[0_8px_25px_rgba(251,191,36,0.5)] cursor-pointer disabled:opacity-50"
            >
              {status.submitting ? "Transmitting Data..." : "Submit Support Ticket"}
            </button>
          </form>
        </div>

        {/* COLUMNA DERECHA (5 cols): PANEL DE COBERTURA Y GARANTÍAS */}
        <div className="lg:col-span-5 space-y-5">
          <div className="relative overflow-hidden bg-white dark:bg-gradient-to-b dark:from-[#0E1E36] dark:to-[#091426] border border-slate-200 dark:border-blue-400/20 rounded-2xl p-6 shadow-[0_14px_35px_rgba(2,12,27,0.4)] space-y-4">
            <div className="absolute inset-x-6 top-0 h-[2px] bg-gradient-to-r from-transparent via-blue-400 to-transparent opacity-80" />

            <h3 className="text-xs font-black tracking-[0.18em] text-slate-900 dark:text-white uppercase flex items-center gap-2">
              <Icons.Sparkles /> Institutional SLA &amp; Coverage
            </h3>

            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Every ticket goes directly to our maritime equity modeling &amp; engineering team—no automated chatbots or generic call centers.
            </p>

            <div className="space-y-3 pt-2">
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#050F1E]/85 border border-slate-200/80 dark:border-white/10 flex items-start gap-3">
                <div className="mt-0.5 shrink-0">
                  <Icons.Clock />
                </div>
                <div>
                  <span className="block text-xs font-extrabold text-slate-900 dark:text-white">
                    Fast Analyst Turnaround
                  </span>
                  <span className="block text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Typical response within 1 business day for model inquiries, ticker additions, and data reconciliations.
                  </span>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#050F1E]/85 border border-slate-200/80 dark:border-white/10 flex items-start gap-3">
                <div className="mt-0.5 shrink-0">
                  <Icons.ShieldCheck />
                </div>
                <div>
                  <span className="block text-xs font-extrabold text-slate-900 dark:text-white">
                    Full Platform Scope
                  </span>
                  <span className="block text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Assistance covering NAV &amp; TCE valuation engines, Excel financial spreadsheets, Vessel Valuations, and Stripe billing.
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* TIP RÁPIDO PARA AGILIZAR EL SOPORTE */}
          <div className="rounded-2xl bg-gradient-to-r from-[#061326] to-[#0B2142] border border-amber-400/25 p-5 shadow-md">
            <span className="block text-[10px] font-black uppercase tracking-[0.2em] text-amber-400 mb-1.5">
              Pro Tip · Faster Resolution
            </span>
            <p className="text-xs text-slate-200 leading-relaxed">
              Include the <strong className="text-white font-mono">Ticker Symbol</strong> (e.g.{" "}
              <span className="text-amber-300 font-mono">DHT</span>,{" "}
              <span className="text-amber-300 font-mono">HAUTO.OL</span>) and the target quarter if your question refers to a specific fleet or valuation metric.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}