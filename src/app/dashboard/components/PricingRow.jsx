// src/app/dashboard/components/PricingRow.jsx
"use client";

import { useState } from "react";

export default function PricingRow({
  label,
  sublabel = null,
  price,
  originalPrice = null,
  period,
  priceId,
  userEmail,
  badge = null,
  isLast = false,
}) {
  const [loading, setLoading] = useState(false);

  const handleCheckout = async () => {
    if (!priceId) {
      alert("Este plan aún no tiene configurado su Price ID de Stripe en las variables de entorno.");
      return;
    }

    try {
      setLoading(true);
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          priceId,
          email: userEmail,
          mode: "subscription",
        }),
      });

      const data = await res.json();

      if (res.ok && data.url) {
        window.location.href = data.url;
      } else {
        alert(data.error || "No se pudo iniciar la pasarela de pago de Stripe.");
        setLoading(false);
      }
    } catch (error) {
      console.error("Error al conectar con /api/checkout:", error);
      alert("Error de conexión al iniciar el pago. Inténtalo de nuevo.");
      setLoading(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleCheckout}
      disabled={loading}
      className={`group w-full flex items-center justify-between px-5 py-4 text-left transition-all duration-150 hover:bg-blue-50/70 dark:hover:bg-slate-800/60 active:scale-[0.99] cursor-pointer disabled:opacity-60 disabled:cursor-wait ${
        !isLast ? "border-b border-[#D8E6F5] dark:border-slate-800/60" : ""
      }`}
    >
      {/* COLUMNA IZQUIERDA: NOMBRE DEL PLAN + PÍLDORA DE DESCUENTO + SUBTÍTULO OPCIONAL */}
      <div className="pr-2 min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-[13px] font-black text-[#0A1F35] dark:text-white uppercase tracking-wide group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors whitespace-nowrap">
            {loading ? "Redirecting to Stripe..." : label}
          </span>
          {badge && !loading && (
            <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/25 text-emerald-600 dark:text-emerald-400 text-[9px] font-black uppercase tracking-wider whitespace-nowrap">
              {badge}
            </span>
          )}
        </div>
        {sublabel && (
          <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400 mt-0.5 truncate">
            {sublabel}
          </div>
        )}
      </div>

      {/* COLUMNA DERECHA: PRECIO ORIGINAL CON ASPA (X) + PRECIO FINAL + PERIODO */}
      <div className="flex items-center gap-2 shrink-0">
        <div className="flex items-baseline">
          {originalPrice && (
            <span className="relative inline-block tabular-nums text-[15px] font-medium text-slate-500 dark:text-slate-300 mr-2 whitespace-nowrap select-none">
              {originalPrice}
              {/* Trazo diagonal 1 de la X */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute left-0 right-0 top-1/2 h-[1.5px] -translate-y-1/2 rotate-[15deg] bg-rose-500/80 dark:bg-rose-400/85 rounded-full"
              />
              {/* Trazo diagonal 2 de la X */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute left-0 right-0 top-1/2 h-[1.5px] -translate-y-1/2 -rotate-[15deg] bg-rose-500/80 dark:bg-rose-400/85 rounded-full"
              />
            </span>
          )}
          <span className="w-[56px] text-right tabular-nums text-xl font-black text-[#0A1F35] dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
            {price}
          </span>
          <span className="w-[66px] text-left text-[11px] font-semibold text-slate-500 dark:text-slate-400 ml-1.5 whitespace-nowrap">
            {period}
          </span>
        </div>
        <svg
          className="w-4 h-4 text-slate-400 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors shrink-0"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2}
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
        </svg>
      </div>
    </button>
  );
}