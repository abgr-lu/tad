// src/app/dashboard/affiliates/page.jsx
"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useLanguage } from "@/context/LanguageContext";

const SITE_URL = "https://ouriosanalytics.com";

const Icons = {
  Copy: () => (
    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M15.666 3.888A2.25 2.25 0 0013.5 2.25h-3c-1.03 0-1.9.693-2.166 1.638m7.332 0c.055.194.084.4.084.612v0a.75.75 0 01-.75.75H9a.75.75 0 01-.75-.75v0c0-.212.03-.418.084-.612m7.332 0c.646.049 1.288.11 1.927.184 1.1.128 1.907 1.077 1.907 2.185V19.5a2.25 2.25 0 01-2.25 2.25H6.75A2.25 2.25 0 014.5 19.5V6.257c0-1.108.806-2.057 1.907-2.185a48.208 48.208 0 011.927-.184" />
    </svg>
  ),
  Link: () => (
    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M13.19 8.688a4.5 4.5 0 011.242 7.244l-4.5 4.5a4.5 4.5 0 01-6.364-6.364l1.757-1.757m13.35-.622l1.757-1.757a4.5 4.5 0 00-6.364-6.364l-4.5 4.5a4.5 4.5 0 001.242 7.244" />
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
  const [copiedLink, setCopiedLink] = useState(false);
  const [activeTab, setActiveTab] = useState("overview"); // "overview" | "referrals" | "history" | "payouts"
  const [searchTerm, setSearchTerm] = useState("");
  const [historyFilter, setHistoryFilter] = useState("all"); // "all" | "first" | "renewal"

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

  const referralUrl = affiliateData?.affiliate?.code
    ? `${SITE_URL}/signup?ref=${encodeURIComponent(affiliateData.affiliate.code)}`
    : "";

  const handleCopyCode = async () => {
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

  const handleCopyLink = async () => {
    if (!referralUrl) return;
    try {
      await navigator.clipboard.writeText(referralUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch (err) {
      console.error("Could not copy link:", err);
    }
  };

  const chartMonths = useMemo(() => {
    const list = affiliateData?.monthly || [];
    return [...list].reverse().slice(-12);
  }, [affiliateData]);

  const maxSalesInChart = useMemo(() => {
    return Math.max(1, ...chartMonths.map((m) => Number(m.sales_total || 0)));
  }, [chartMonths]);

  const filteredReferrals = useMemo(() => {
    const list = affiliateData?.referrals || [];
    const q = searchTerm.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (r) =>
        String(r.email_masked || "").toLowerCase().includes(q) ||
        String(r.ref_id || "").toLowerCase().includes(q) ||
        String(r.country || "").toLowerCase().includes(q)
    );
  }, [affiliateData, searchTerm]);

  const filteredHistory = useMemo(() => {
    const list = affiliateData?.history || [];
    const q = searchTerm.trim().toLowerCase();
    return list.filter((h) => {
      if (historyFilter !== "all" && h.type !== historyFilter) return false;
      if (!q) return true;
      return (
        String(h.email_masked || "").toLowerCase().includes(q) ||
        String(h.ref_id || "").toLowerCase().includes(q) ||
        String(h.country || "").toLowerCase().includes(q)
      );
    });
  }, [affiliateData, searchTerm, historyFilter]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-3 max-w-6xl mx-auto font-sans">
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

  const totals = affiliateData.totals || {};
  const totalComm = Number(totals.total_commission || 0);
  const paidComm = Number(totals.paid_commission || 0);
  const pendingComm = Number(totals.pending_commission || 0);
  const paidPct = totalComm > 0 ? Math.min(100, (paidComm / totalComm) * 100) : 0;

  return (
    <div className="space-y-6 max-w-6xl mx-auto animate-fade-in pb-14 font-sans">
      {/* CABECERA COMMAND CENTER */}
      <header className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#07162C] via-[#0B2142] to-[#07162C] border border-emerald-400/25 p-5 sm:p-6 shadow-[0_16px_40px_rgba(2,12,27,0.5)]">
        <div className="absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-emerald-400/75 to-transparent pointer-events-none" />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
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
              {A.subtitle
                ? A.subtitle
                    .replace("{discount}", affiliateData.affiliate.discountPct)
                    .replace("{commission}", affiliateData.affiliate.commissionPct)
                : isEs
                ? `Tu código ofrece ${affiliateData.affiliate.discountPct}% de descuento y te genera un ${affiliateData.affiliate.commissionPct}% de comisión en cada compra y renovación.`
                : `Your code gives ${affiliateData.affiliate.discountPct}% off and earns you ${affiliateData.affiliate.commissionPct}% commission on every purchase and renewal.`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <span
              translate="no"
              className="notranslate px-3.5 py-2 rounded-xl bg-emerald-500/15 border border-emerald-400/40 font-mono font-black text-sm text-emerald-300 tracking-wider"
            >
              {affiliateData.affiliate.code}
            </span>
            <button
              type="button"
              onClick={handleCopyCode}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-emerald-400 text-white hover:text-slate-950 border border-white/15 text-xs font-extrabold uppercase tracking-wider transition-all cursor-pointer"
            >
              <Icons.Copy />
              <span>{copiedCode ? A.copied || (isEs ? "Copiado" : "Copied") : A.copy || (isEs ? "Copiar" : "Copy")}</span>
            </button>
            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-500/20 hover:bg-blue-400 text-blue-200 hover:text-slate-950 border border-blue-400/40 text-xs font-extrabold uppercase tracking-wider transition-all cursor-pointer"
            >
              <Icons.Link />
              <span>
                {copiedLink
                  ? isEs
                    ? "Enlace copiado"
                    : "Link copied"
                  : isEs
                  ? "Copiar enlace"
                  : "Copy link"}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* KPIs PRINCIPALES */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white dark:bg-[#0B192E] border border-slate-200 dark:border-white/10 rounded-2xl p-4 sm:p-5 shadow-sm">
          <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
            {A.totalUses || (isEs ? "Usos totales" : "Total uses")}
          </span>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-2xl font-black font-mono text-slate-900 dark:text-white tabular-nums">
              {totals.total_uses || 0}
            </span>
            <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-300">
              {totals.active_users || 0} {isEs ? "activos" : "active"}
            </span>
          </div>
        </div>

        <div className="bg-white dark:bg-[#0B192E] border border-slate-200 dark:border-white/10 rounded-2xl p-4 sm:p-5 shadow-sm">
          <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
            {A.salesGenerated || (isEs ? "Ventas generadas" : "Sales generated")}
          </span>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-2xl font-black font-mono text-slate-900 dark:text-white tabular-nums">
              {formatMoney(totals.total_sales)}
            </span>
            {totals.mom_change_pct !== null && totals.mom_change_pct !== undefined && (
              <span
                className={`text-[10px] font-black font-mono px-1.5 py-0.5 rounded-md ${
                  totals.mom_change_pct >= 0
                    ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300"
                    : "bg-rose-500/15 text-rose-600 dark:text-rose-300"
                }`}
              >
                {totals.mom_change_pct >= 0 ? "+" : ""}
                {totals.mom_change_pct.toFixed(0)}%
              </span>
            )}
          </div>
          <span className="block text-[10px] text-slate-500 dark:text-slate-400 mt-1 font-mono">
            {isEs ? "Ticket medio:" : "Avg ticket:"} {formatMoney(totals.avg_ticket)}
          </span>
        </div>

        <div className="bg-amber-500/10 border border-amber-400/35 rounded-2xl p-4 sm:p-5 shadow-sm">
          <span className="block text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300 mb-1">
            {A.pendingCommission || (isEs ? "Comisión pendiente" : "Pending commission")}
          </span>
          <span className="text-2xl font-black font-mono text-amber-700 dark:text-amber-300 tabular-nums">
            {formatMoney(pendingComm)}
          </span>
        </div>

        <div className="bg-emerald-500/10 border border-emerald-400/35 rounded-2xl p-4 sm:p-5 shadow-sm">
          <span className="block text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300 mb-1">
            {A.paidCommission || (isEs ? "Comisión pagada" : "Paid commission")}
          </span>
          <span className="text-2xl font-black font-mono text-emerald-700 dark:text-emerald-300 tabular-nums">
            {formatMoney(paidComm)}
          </span>
        </div>
      </div>

      {/* BARRA DE PROGRESO: PAGADO VS PENDIENTE */}
      <div className="bg-white dark:bg-[#0B192E] border border-slate-200 dark:border-white/10 rounded-2xl p-4 sm:p-5">
        <div className="flex items-center justify-between text-xs font-bold mb-2">
          <span className="text-slate-700 dark:text-slate-200 uppercase tracking-wider text-[10px]">
            {isEs ? "Progreso de liquidación de comisiones" : "Commission payout progress"}
          </span>
          <span className="font-mono text-emerald-600 dark:text-emerald-300">
            {paidPct.toFixed(0)}% {isEs ? "pagado" : "paid"} ({formatMoney(paidComm)} / {formatMoney(totalComm)})
          </span>
        </div>
        <div className="w-full h-3 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden flex">
          <div
            className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-500"
            style={{ width: `${paidPct}%` }}
          />
          <div
            className="h-full bg-amber-400/70 transition-all duration-500"
            style={{ width: `${totalComm > 0 ? 100 - paidPct : 0}%` }}
          />
        </div>
      </div>

      {/* PESTAÑAS */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-white/10 pb-2">
        {[
          { key: "overview", label: isEs ? "Resumen y Gráfica" : "Overview & Chart" },
          {
            key: "referrals",
            label: `${isEs ? "Usuarios activos" : "Active users"} (${(affiliateData.referrals || []).length})`,
          },
          {
            key: "history",
            label: `${isEs ? "Histórico de pagos" : "Payment history"} (${(affiliateData.history || []).length})`,
          },
          {
            key: "payouts",
            label: `${A.payoutsTitle || (isEs ? "Transferencias recibidas" : "Payouts received")} (${(affiliateData.payouts || []).length})`,
          },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold uppercase tracking-wider transition-all cursor-pointer ${
              activeTab === tab.key
                ? "bg-emerald-500 text-slate-950 shadow-sm"
                : "bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/10"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* PESTAÑA 1: RESUMEN Y GRÁFICA */}
      {activeTab === "overview" && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-[#0B192E] border border-slate-200 dark:border-white/10 rounded-2xl p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-white">
                {isEs ? "Evolución mensual: Ventas vs. Comisión" : "Monthly trend: Sales vs. Commission"}
              </h3>
              <div className="flex items-center gap-4 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-blue-500" />
                  {A.sales || (isEs ? "Ventas" : "Sales")}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-emerald-400" />
                  {A.commission || (isEs ? "Comisión" : "Commission")}
                </span>
              </div>
            </div>

            {chartMonths.length === 0 ? (
              <p className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                {A.noMonthly ||
                  (isEs
                    ? "Todavía no hay compras registradas con tu código."
                    : "No purchases recorded with your code yet.")}
              </p>
            ) : (
              <div className="flex items-end gap-3 h-48 pt-6 px-2 overflow-x-auto border-b border-slate-200 dark:border-white/10">
                {chartMonths.map((m) => {
                  const salesH = Math.max(4, (Number(m.sales_total || 0) / maxSalesInChart) * 100);
                  const commH = Math.max(4, (Number(m.commission_total || 0) / maxSalesInChart) * 100);
                  return (
                    <div key={m.month} className="flex-1 min-w-[54px] flex flex-col items-center gap-2 h-full justify-end group">
                      <div className="w-full flex items-end justify-center gap-1.5 h-[82%]">
                        <div
                          title={`${m.month} · ${formatMoney(m.sales_total, m.currency)}`}
                          className="w-4 sm:w-5 rounded-t-md bg-blue-500/85 group-hover:bg-blue-400 transition-all"
                          style={{ height: `${salesH}%` }}
                        />
                        <div
                          title={`${m.month} · ${formatMoney(m.commission_total, m.currency)}`}
                          className="w-4 sm:w-5 rounded-t-md bg-emerald-400 group-hover:bg-emerald-300 transition-all"
                          style={{ height: `${commH}%` }}
                        />
                      </div>
                      <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap pb-1">
                        {String(m.month).slice(2)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="bg-white dark:bg-[#0B192E] border border-slate-200 dark:border-white/10 rounded-2xl p-5 sm:p-6">
            <h4 className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">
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
        </div>
      )}

      {/* PESTAÑA 2: USUARIOS ACTIVOS */}
      {activeTab === "referrals" && (
        <div className="bg-white dark:bg-[#0B192E] border border-slate-200 dark:border-white/10 rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-white">
                {isEs ? "Usuarios activos con tu código" : "Active users with your code"}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {isEs
                  ? "Solo se muestran los referidos con suscripción activa actualmente. Los correos están enmascarados (RGPD)."
                  : "Only referrals with an active subscription are shown here. Emails are masked (GDPR)."}
              </p>
            </div>
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={isEs ? "Buscar ref, email o país..." : "Search ref, email or country..."}
              className="w-full sm:w-64 bg-slate-50 dark:bg-[#050E1C] border border-slate-300 dark:border-white/15 rounded-xl px-3.5 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-emerald-400"
            />
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-white/10">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 dark:bg-[#050E1C] border-b border-slate-200 dark:border-white/10 text-[10px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  <th className="py-3 px-4">Ref</th>
                  <th className="py-3 px-4">Email</th>
                  <th className="py-3 px-4">{isEs ? "País" : "Country"}</th>
                  <th className="py-3 px-4">{isEs ? "Primera compra" : "First purchase"}</th>
                  <th className="py-3 px-4 text-right">{isEs ? "Pagos" : "Payments"}</th>
                  <th className="py-3 px-4 text-right">{A.sales || (isEs ? "Ventas" : "Sales")}</th>
                  <th className="py-3 px-4 text-right">{A.commission || (isEs ? "Comisión" : "Commission")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-white/10">
                {filteredReferrals.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 px-4 text-center text-xs text-slate-500 dark:text-slate-400">
                      {isEs
                        ? "No hay usuarios activos que coincidan."
                        : "No matching active users found."}
                    </td>
                  </tr>
                ) : (
                  filteredReferrals.map((r) => (
                    <tr key={r.ref_id} className="hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-colors">
                      <td className="py-3 px-4 font-mono font-bold text-slate-600 dark:text-slate-300">
                        {r.ref_id}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-900 dark:text-white">
                        <span className="inline-flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
                          <span>{r.email_masked}</span>
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-400">
                        {r.country || "—"}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-400">
                        {r.first_purchase_at ? String(r.first_purchase_at).slice(0, 10) : "—"}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-slate-700 dark:text-slate-200">
                        {r.payments_count}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-slate-700 dark:text-slate-200">
                        {formatMoney(r.sales_total, r.currency)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-black text-emerald-700 dark:text-emerald-300">
                        {formatMoney(r.commission_total, r.currency)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* PESTAÑA 3: HISTÓRICO DE PAGOS (UN MOVIMIENTO POR LÍNEA) */}
      {activeTab === "history" && (
        <div className="bg-white dark:bg-[#0B192E] border border-slate-200 dark:border-white/10 rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-white">
                {isEs ? "Histórico completo de movimientos" : "Full payment history"}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {isEs
                  ? "Cada línea corresponde a un cobro individual realizado con tu código, tanto primeras compras como renovaciones."
                  : "Each row represents an individual charge made with your code, including first purchases and renewals."}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {[
                { key: "all", label: isEs ? "Todos" : "All" },
                { key: "first", label: isEs ? "Primeras compras" : "First purchases" },
                { key: "renewal", label: isEs ? "Renovaciones" : "Renewals" },
              ].map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setHistoryFilter(f.key)}
                  className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider cursor-pointer transition-all ${
                    historyFilter === f.key
                      ? "bg-slate-900 dark:bg-white text-white dark:text-slate-950"
                      : "bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300"
                  }`}
                >
                  {f.label}
                </button>
              ))}
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={isEs ? "Buscar ref o email..." : "Search ref or email..."}
                className="w-full sm:w-48 bg-slate-50 dark:bg-[#050E1C] border border-slate-300 dark:border-white/15 rounded-xl px-3 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-emerald-400"
              />
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-white/10">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 dark:bg-[#050E1C] border-b border-slate-200 dark:border-white/10 text-[10px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  <th className="py-3 px-4">{A.date || (isEs ? "Fecha" : "Date")}</th>
                  <th className="py-3 px-4">Ref</th>
                  <th className="py-3 px-4">Email</th>
                  <th className="py-3 px-4">{isEs ? "Tipo" : "Type"}</th>
                  <th className="py-3 px-4 text-right">{isEs ? "Importe" : "Amount"}</th>
                  <th className="py-3 px-4 text-right">{A.commission || (isEs ? "Comisión" : "Commission")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-white/10">
                {filteredHistory.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 px-4 text-center text-xs text-slate-500 dark:text-slate-400">
                      {isEs
                        ? "No hay movimientos que coincidan con el filtro."
                        : "No payments match the selected filter."}
                    </td>
                  </tr>
                ) : (
                  filteredHistory.map((h) => (
                    <tr key={h.id} className="hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-colors">
                      <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-300">
                        {h.created_at ? String(h.created_at).slice(0, 10) : "—"}
                      </td>
                      <td className="py-3 px-4 font-mono font-bold text-slate-600 dark:text-slate-300">
                        {h.ref_id}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-900 dark:text-white">
                        {h.email_masked}
                      </td>
                      <td className="py-3 px-4">
                        {h.type === "renewal" ? (
                          <span className="inline-block text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-600 dark:text-blue-300">
                            {isEs ? "Renovación" : "Renewal"} #{h.payment_number}
                          </span>
                        ) : (
                          <span className="inline-block text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                            {isEs ? "Primera compra" : "First purchase"}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-slate-700 dark:text-slate-200">
                        {formatMoney(h.amount_paid, h.currency)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-black text-emerald-700 dark:text-emerald-300">
                        {formatMoney(h.commission_amount, h.currency)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* PESTAÑA 4: TRANSFERENCIAS RECIBIDAS */}
      {activeTab === "payouts" && (
        <div className="bg-white dark:bg-[#0B192E] border border-slate-200 dark:border-white/10 rounded-2xl p-5 sm:p-6 space-y-4">
          <h4 className="text-[10px] font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
            {A.payoutsTitle || (isEs ? "Transferencias recibidas" : "Payouts received")}
          </h4>
          <div className="rounded-xl bg-amber-500/10 border border-amber-400/30 px-4 py-3 text-xs text-amber-800 dark:text-amber-200">
            {isEs
              ? "Nota: Los pagos (payouts) se realizarán cuando el saldo pendiente de comisiones supere los $100."
              : "Note: Payouts are issued once your pending commission balance exceeds $100."}
          </div>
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
      )}
    </div>
  );
}