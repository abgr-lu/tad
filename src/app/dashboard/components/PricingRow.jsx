// src/app/dashboard/components/PricingRow.jsx
"use client";
import { useState } from "react";
import { useLanguage } from "@/context/LanguageContext";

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
  const { t } = useLanguage();
  const H = t.dashboardHub;
  const [loading, setLoading] = useState(false);

  const handleCheckout = async () => {
    if (!priceId) {
      alert(H.missingPriceIdAlert);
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
        alert(data.error || H.checkoutErrorAlert);
        setLoading(false);
      }
    } catch (error) {
      console.error("Error al conectar con /api/checkout:", error);
      alert(H.checkoutNetworkAlert);
      setLoading(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleCheckout}
      disabled={loading}
      className={`group w-full flex items-center justify-between px-4 sm:px-5 py-4 text-left transition-all duration-150 hover:bg-blue-50/70 dark:hover:bg-slate-800/60 active:scale-[0.99] cursor-pointer disabled:opacity-60 disabled:cursor-wait ${
        !isLast ? "border-b border-[#D8E6F5] dark:border-slate-800/60" : ""
      }`}
    >
      <div className="pr-2 min-w-0">
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <span className="text-[13px] font-black text-[#0A1F35] dark:text-white uppercase tracking-wide group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors whitespace-nowrap">
            {loading ? H.redirectingStripe : label}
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

      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <div className="flex items-baseline">
          {originalPrice && (
            <span className="relative inline-block tabular-nums text-sm sm:text-[15px] font-medium text-slate-500 dark:text-slate-300 mr-1.5 sm:mr-2 whitespace-nowrap select-none">
              {originalPrice}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute left-0 right-0 top-1/2 h-[1.5px] -translate-y-1/2 rotate-[15deg] bg-rose-500/80 dark:bg-rose-400/85 rounded-full"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute left-0 right-0 top-1/2 h-[1.5px] -translate-y-1/2 -rotate-[15deg] bg-rose-500/80 dark:bg-rose-400/85 rounded-full"
              />
            </span>
          )}
          <span className="w-[52px] sm:w-[56px] text-right tabular-nums text-lg sm:text-xl font-black text-[#0A1F35] dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
            {price}
          </span>
          <span className="w-[62px] sm:w-[66px] text-left text-[11px] font-semibold text-slate-500 dark:text-slate-400 ml-1 sm:ml-1.5 whitespace-nowrap">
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