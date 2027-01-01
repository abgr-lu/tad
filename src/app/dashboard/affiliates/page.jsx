// src/app/dashboard/affiliates/page.jsx
"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useLanguage } from "@/context/LanguageContext";

const Icons = {
  Users: () => (
    <svg className="w-5 h-5 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z" />
    </svg>
  ),
  Copy: () => (
    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M15.666 3.888A2.25 2.25 0 0013.5 2.25h-3c-1.03 0-1.9.693-2.166 1.638m7.332 0c.055.194.084.4.084.612v0a.75.75 0 01-.75.75H9a.75.75 0 01-.75-.75v0c0-.212.03-.418.084-.612m7.332 0c.646.049 1.288.11 1.927.184 1.1.128 1.907 1.077 1.907 2.185V19.5a2.25 2.25 0 01-2.25 2.25H6.75A2.25 2.25 0 014.5 19.5V6.257c0-1.108.806-2.057 1.907-2.185a48.208 48.208 0 011.927-.184" />
    </svg>
  ),
};

function formatMoney(amount, currency = "USD") {
  const num = Number(amount || 0);
  const code = String(currency || "USD").trim().toUpperCase();
  if (code === "EUR") return `€${num.toFixed(2)}`;
  if (code === "GBP") return `£${num.toFixed(2)}`;
  if (code === "USD") return `$${num.toFixed(2)}`;
  return `${num.toFixed(2)} ${code}`;
}

export default function AffiliatesPage() {
  const { lang, t } = useLanguage();
  const isEs = lang === "es";
  const A = t?.affiliatesPage || {};

  const [affiliateData, setAffiliateData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [copiedCode, setCopiedCode] = useState(false);

  useEffect(() => {
    fetch("/api/user/affiliate")
      .then((res) => (res.ok ? res.json() : { isAffiliate: false }))
      .then((data) => setAffiliateData(data || { isAffiliate: false }))
      .catch((err) => {
        console.error("Error loading affiliate data:", err);
        setAffiliateData({ isAffiliate: false });
      })
      .finally(() => setLoading(false));
  }, []);

  const handleCopyAffiliateCode = async () => {
    const code = affiliateData?.affiliate?.code;
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch (err) {
      console.error("Could not copy code:", err);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-3 max-w-5xl mx-auto font-sans">
        <span className="inline-block animate-spin rounded-full h-7 w-7 border-2 border-emerald-400 border-t-transparent" />
        <span className="text-xs text-slate-400 font-mono tracking-widest uppercase">
          {A.loading || (isEs ? "Cargando programa de afiliados..." : "Loading affiliate program...")}
        </span>
      </div>
    );
  }

  if (!affiliateData?.isAffiliate) {
    return (
      <div className="max-w-3xl mx-auto py-16 text-center space-y-4">
        <h1 className="text-2xl font-black text-slate-900 dark:text-white">
          {A.noAccessTitle || (isEs ? "Programa de Afiliados no activado" : "Affiliate Program not enabled")}
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {A.noAccessDesc ||
            (isEs
              ? "Tu cuenta no tiene el acceso de afiliado activado en este momento."
              : "Your account does not currently have affiliate access enabled.")}
        </p>
        <Link
          href="/dashboard"
          className="inline-block px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-extrabold uppercase tracking-wider transition-all"
        >
          {A.backToDashboard || (isEs ? "Volver al panel" : "Back to Dashboard")}
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto animate-fade-in pb-14 font-sans">
      <header className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#07162C] via-[#0B2142] to-[#07162C] border border-emerald-400/25 p-5 sm:p-6 shadow-[0_16px_40px_rgba(2,12,27,0.5)]">
        <div className="absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-emerald-400/75 to-transparent pointer-events-none" />
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 mb-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-emerald-300">
                {A.badge || (isEs ? "Panel de Afiliado" : "Affiliate Dashboard")}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl md:text-3xl font-[900] tracking-tight text-white uppercase italic">
              {A.title || (isEs ? "Programa de Afiliados" : "Affiliate Program")}
            </h1>
            <p className="text-xs text-slate-300/90 mt-1 font-medium">
              {isEs
                ? `Tu código ofrece ${affiliateData.affiliate.discountPct}% de descuento y te genera un ${affiliateData.affiliate.commissionPct}% de comisión en cada compra y renovación.`
                : `Your code gives ${affiliateData.affiliate.discountPct}% off and earns you ${affiliateData.affiliate.commissionPct}% commission on every purchase and renewal.`}
            </p>
          </div>
          <div className="flex items-center gap-2 self-start sm:self-center shrink-0">
            <span
              translate="no"
              className="notranslate px-3.5 py-2 rounded-xl bg-emerald-500/15 border border-emerald-400/40 font-mono font-black text-sm text-emerald-300 tracking-wider"
            >
              {affiliateData.affiliate.code}
            </span>
            <button
              type="button"
              onClick={handleCopyAffiliateCode}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-emerald-400 text-white hover:text-slate-950 border border-white/15 text-xs font-extrabold uppercase tracking-wider transition-all cursor-pointer"
            >
              <Icons.Copy />
              <span>
                {copiedCode
                  ? A.copied || (isEs ? "Copiado" : "Copied")
                  : A.copy || (isEs ? "Copiar" : "Copy")}
              </span>
            </button>
          </div>
        </div>
      </header>

      <div className="relative overflow-hidden bg-white dark:bg-gradient-to-b dark:from-[#0E1E36] dark:to-[#091426] border border-slate-200 dark:border-emerald-400/30 rounded-2xl p-6 sm:p-7 shadow-[0_14px_35px_rgba(2,12,27,0.4)] space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="bg-slate-50 dark:bg-[#050F1E]/80 border border-slate-200 dark:border-white/10 rounded-xl p-4 text-center">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
              {A.totalUses || (isEs ? "Usos totales" : "Total uses")}
            </span>
            <span className="text-xl font-black font-mono text-slate-900 dark:text-white tabular-nums">
              {affiliateData.totals.total_uses}
            </span>
          </div>
          <div className="bg-slate-50 dark:bg-[#050F1E]/80 border border-slate-200 dark:border-white/10 rounded-xl p-4 text-center">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
              {A.salesGenerated || (isEs ? "Ventas generadas" : "Sales generated")}
            </span>
            <span className="text-xl font-black font-mono text-slate-900 dark:text-white tabular-nums">
              {formatMoney(affiliateData.totals.total_sales)}
            </span>
          </div>
          <div className="bg-amber-500/10 border border-amber-400/30 rounded-xl p-4 text-center">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300 mb-1">
              {A.pendingCommission || (isEs ? "Comisión pendiente" : "Pending commission")}
            </span>
            <span className="text-xl font-black font-mono text-amber-700 dark:text-amber-300 tabular-nums">
              {formatMoney(affiliateData.totals.pending_commission)}
            </span>
          </div>
          <div className="bg-emerald-500/10 border border-emerald-400/30 rounded-xl p-4 text-center">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300 mb-1">
              {A.paidCommission || (isEs ? "Comisión pagada" : "Paid commission")}
            </span>
            <span className="text-xl font-black font-mono text-emerald-700 dark:text-emerald-300 tabular-nums">
              {formatMoney(affiliateData.totals.paid_commission)}
            </span>
          </div>
        </div>

        <div>
          <h4 className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
            {A.monthlyTitle || (isEs ? "Comisiones generadas por mes" : "Commissions earned by month")}
          </h4>
          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-white/10">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 dark:bg-[#050E1C] border-b border-slate-200 dark:border-white/10 text-[10px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  <th className="py-3 px-4">{A.month || (isEs ? "Mes" : "Month")}</th>
                  <th className="py-3 px-4 text-right">{A.uses || (isEs ? "Usos" : "Uses")}</th>
                  <th className="py-3 px-4 text-right">{A.sales || (isEs ? "Ventas" : "Sales")}</th>
                  <th className="py-3 px-4 text-right">{A.commission || (isEs ? "Comisión" : "Commission")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-white/10 font-mono tabular-nums">
                {affiliateData.monthly.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-6 px-4 text-center font-sans text-xs text-slate-500 dark:text-slate-400">
                      {A.noMonthly ||
                        (isEs
                          ? "Todavía no hay compras registradas con tu código."
                          : "No purchases recorded with your code yet.")}
                    </td>
                  </tr>
                ) : (
                  affiliateData.monthly.map((row) => (
                    <tr key={row.month} className="hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-colors">
                      <td className="py-3 px-4 font-bold text-slate-900 dark:text-white">{row.month}</td>
                      <td className="py-3 px-4 text-right text-slate-700 dark:text-slate-200">{row.uses}</td>
                      <td className="py-3 px-4 text-right text-slate-700 dark:text-slate-200">
                        {formatMoney(row.sales_total, row.currency)}
                      </td>
                      <td className="py-3 px-4 text-right font-black text-emerald-700 dark:text-emerald-300">
                        {formatMoney(row.commission_total, row.currency)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div>
          <h4 className="text-[10px] font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400 mb-2">
            {A.payoutsTitle || (isEs ? "Transferencias recibidas" : "Payouts received")}
          </h4>
          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-white/10">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 dark:bg-[#050E1C] border-b border-slate-200 dark:border-white/10 text-[10px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  <th className="py-3 px-4">{A.date || (isEs ? "Fecha" : "Date")}</th>
                  <th className="py-3 px-4">{A.reference || (isEs ? "Referencia" : "Reference")}</th>
                  <th className="py-3 px-4 text-right">{A.amount || (isEs ? "Importe" : "Amount")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-white/10">
                {!affiliateData.payouts || affiliateData.payouts.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="py-6 px-4 text-center text-xs text-slate-500 dark:text-slate-400">
                      {A.noPayouts ||
                        (isEs ? "Aún no se han registrado transferencias." : "No payouts recorded yet.")}
                    </td>
                  </tr>
                ) : (
                  affiliateData.payouts.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-colors">
                      <td className="py-3 px-4 font-mono text-slate-700 dark:text-slate-300">
                        {String(p.paid_at).slice(0, 10)}
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-400">{p.note || "-"}</td>
                      <td className="py-3 px-4 text-right font-mono font-black text-emerald-700 dark:text-emerald-300">
                        {formatMoney(p.amount, p.currency)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}