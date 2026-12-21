// src/app/dashboard/DashboardHubClient.jsx
"use client";
import Link from "next/link";
import Image from "next/image";
import PricingRow from "./components/PricingRow";
import TrialCountdownBanner from "./components/TrialCountdownBanner";
import { useLanguage } from "@/context/LanguageContext";

const Icons = {
  ArrowRight: () => (
    <svg className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
    </svg>
  ),
  CheckCircle: () => (
    <svg className="w-4 h-4 text-emerald-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  ),
  Sparkles: () => (
    <svg className="w-4 h-4 text-amber-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 00-2.456 2.456z" />
    </svg>
  ),
};

export default function DashboardHubClient({
  userEmail,
  isTrialActive,
  trialEndsAtIso,
  hasPaidShipping,
  isTrialOnlyShipping,
  hasExcel,
  hasMining,
  activeModulesCount,
}) {
  const { t } = useLanguage();
  const H = t.dashboardHub;

  const unlockedLabel =
    activeModulesCount === 1
      ? H.unlockedSingle
      : activeModulesCount > 1
      ? H.unlockedMultiple.replace("{count}", String(activeModulesCount))
      : H.selectPlan;

  return (
    <div className="w-full max-w-7xl mx-auto space-y-6 animate-fade-in pb-12 font-sans">
      {/* BANNER CON RELOJ DE CUENTA ATRÁS EN TIEMPO REAL */}
      {isTrialActive && trialEndsAtIso && (
        <TrialCountdownBanner trialEndsAt={trialEndsAtIso} />
      )}

      {/* CABECERA COMPACTA INSTITUTIONAL COMMAND CENTER */}
      <header className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#07162C] via-[#0B2142] to-[#07162C] border border-blue-400/25 p-5 sm:p-6 shadow-[0_16px_40px_rgba(2,12,27,0.5)]">
        <div className="absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-amber-400/75 to-transparent pointer-events-none" />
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
                Ourios Analytics · Platform Hub
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl md:text-3xl font-[900] tracking-tight text-white uppercase italic">
              {H.titleStart}{" "}
              <span className="bg-gradient-to-r from-amber-200 via-amber-400 to-amber-500 bg-clip-text text-transparent">
                {H.titleHighlight}
              </span>
            </h1>
          </div>
          <div className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-white/[0.04] border border-white/10 text-[11px] font-bold text-slate-200 self-start sm:self-center shrink-0">
            <span
              className={`w-2 h-2 rounded-full ${
                activeModulesCount > 0 ? "bg-emerald-400" : "bg-amber-400"
              }`}
            />
            <span>{unlockedLabel}</span>
          </div>
        </div>
      </header>

      {/* GRID ADAPTATIVO */}
      <div
        className={`grid grid-cols-1 2xl:grid-cols-3 gap-6 max-w-xl 2xl:max-w-none mx-auto ${
          isTrialOnlyShipping ? "items-start" : "items-stretch"
        }`}
      >
        {/* POSICIÓN 1ª (IZQUIERDA): SHIPPING COMPANIES MODULE */}
        <div
          className={`group relative bg-white dark:bg-gradient-to-b dark:from-[#0E1E36] dark:to-[#091426] rounded-2xl shadow-[0_14px_35px_rgba(2,12,27,0.4)] border border-slate-200 dark:border-blue-400/25 hover:border-sky-400/60 overflow-hidden flex flex-col transition-all duration-300 hover:-translate-y-1 ${
            isTrialOnlyShipping ? "" : "h-full"
          }`}
        >
          <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-sky-400 to-transparent opacity-80 z-20" />
          <div className="relative h-[145px] shrink-0 bg-[#072142] flex overflow-hidden">
            <div className="relative w-1/2 h-full overflow-hidden">
              <Image
                src="/Shipping_module.jfif"
                alt="Shipping Companies Module"
                fill
                quality={100}
                priority
                sizes="(max-width: 1536px) 500px, 400px"
                className="object-cover object-[80%_center] transition-transform duration-500 group-hover:scale-105"
              />
            </div>
            <div className="w-1/2 h-full bg-[#072142] flex flex-col items-center justify-center px-3 text-center">
              <span className="mb-1 text-[8px] font-extrabold uppercase tracking-widest px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-300 border border-sky-400/30">
                Interactive SaaS
              </span>
              <h3 className="text-white text-lg sm:text-xl font-[900] leading-tight uppercase tracking-tight">
                Shipping
                <br />
                Companies
                <br />
                <span className="text-sky-300">Module</span>
              </h3>
            </div>
          </div>
          <div className="px-6 py-4 text-[13px] text-center text-slate-600 dark:text-slate-300 font-medium border-b border-slate-100 dark:border-white/10 leading-relaxed 2xl:min-h-[116px] flex items-center justify-center">
            {H.shippingDesc}
          </div>
          <div className="flex-1 flex flex-col justify-center bg-[#F8FAFC] dark:bg-[#060F1E]/85">
            {hasPaidShipping ? (
              <ActiveModuleAccess
                href="/dashboard/shipping"
                buttonText={H.enterShippingBtn}
                badgeText={H.subscriptionActive}
              />
            ) : isTrialOnlyShipping ? (
              <div className="flex flex-col">
                <div className="p-5 pb-4 flex flex-col items-center text-center gap-3 border-b border-slate-200/80 dark:border-white/10">
                  <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-emerald-600 dark:text-emerald-300 text-[10px] font-black uppercase tracking-wider text-center">
                    <Icons.CheckCircle />
                    <span>{H.freeTrialBadge}</span>
                  </div>
                  <Link
                    href="/dashboard/shipping"
                    className="group w-full py-3 px-5 rounded-xl bg-gradient-to-r from-emerald-500 via-emerald-400 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-slate-950 font-black text-xs uppercase tracking-widest shadow-[0_6px_20px_rgba(16,185,129,0.3)] hover:shadow-[0_10px_28px_rgba(16,185,129,0.45)] transition-all duration-200 flex items-center justify-center gap-2 text-center"
                  >
                    <span>{H.enterShippingBtn}</span>
                    <Icons.ArrowRight />
                  </Link>
                  <p className="text-[11px] text-slate-500 dark:text-slate-300 leading-snug">
                    {H.trialNoteBefore}
                    <strong className="text-amber-600 dark:text-amber-300 font-bold">
                      {H.trialNoteBold}
                    </strong>
                    {H.trialNoteAfter}
                  </p>
                </div>
                <div className="overflow-hidden">
                  <PricingRow
                    label={H.plan1Year}
                    sublabel={H.plan1YearSub}
                    badge={H.save20}
                    originalPrice="$600"
                    price="$480"
                    period={H.periodYear}
                    priceId={process.env.NEXT_PUBLIC_STRIPE_PRICE_ID_SHIPPING_YEARLY}
                    userEmail={userEmail}
                  />
                  <PricingRow
                    label={H.plan6Months}
                    sublabel={H.plan6MonthsSub}
                    badge={H.save10}
                    originalPrice="$300"
                    price="$270"
                    period={H.period6Months}
                    priceId={process.env.NEXT_PUBLIC_STRIPE_PRICE_ID_SHIPPING_SIX_MONTHS}
                    userEmail={userEmail}
                  />
                  <PricingRow
                    label={H.planMonthly}
                    price="$50"
                    period={H.periodMonth}
                    priceId={process.env.NEXT_PUBLIC_STRIPE_PRICE_ID_SHIPPING_MONTHLY}
                    userEmail={userEmail}
                    isLast
                  />
                </div>
              </div>
            ) : (
              <div className="overflow-hidden">
                <PricingRow
                  label={H.plan1Year}
                  sublabel={H.plan1YearSub}
                  badge={H.save20}
                  originalPrice="$600"
                  price="$480"
                  period={H.periodYear}
                  priceId={process.env.NEXT_PUBLIC_STRIPE_PRICE_ID_SHIPPING_YEARLY}
                  userEmail={userEmail}
                />
                <PricingRow
                  label={H.plan6Months}
                  sublabel={H.plan6MonthsSub}
                  badge={H.save10}
                  originalPrice="$300"
                  price="$270"
                  period={H.period6Months}
                  priceId={process.env.NEXT_PUBLIC_STRIPE_PRICE_ID_SHIPPING_SIX_MONTHS}
                  userEmail={userEmail}
                />
                <PricingRow
                  label={H.planMonthly}
                  price="$50"
                  period={H.periodMonth}
                  priceId={process.env.NEXT_PUBLIC_STRIPE_PRICE_ID_SHIPPING_MONTHLY}
                  userEmail={userEmail}
                  isLast
                />
              </div>
            )}
          </div>
        </div>

        {/* POSICIÓN 2ª (CENTRO): EXCEL FINANCIAL MODELING PLATFORM */}
        <div
          className={`group relative bg-white dark:bg-gradient-to-b dark:from-[#0E1E36] dark:to-[#091426] rounded-2xl shadow-[0_14px_35px_rgba(2,12,27,0.4)] border border-slate-200 dark:border-blue-400/25 hover:border-amber-400/60 overflow-hidden flex flex-col transition-all duration-300 hover:-translate-y-1 ${
            isTrialOnlyShipping ? "2xl:min-h-[455px]" : "h-full"
          }`}
        >
          <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-amber-400 to-transparent opacity-80 z-20" />
          <div className="relative h-[145px] shrink-0 bg-[#0a2540] flex items-center justify-end px-5 overflow-hidden">
            <div className="absolute inset-y-0 left-0 w-3/5">
              <Image
                src="/excel_platform.jfif"
                alt="Excel Financial Modeling Platform"
                fill
                quality={100}
                priority
                sizes="(max-width: 1536px) 400px, 350px"
                className="object-cover object-[22%_center]"
              />
            </div>
            <div className="absolute inset-0 bg-gradient-to-r from-[#0a2540]/30 via-[#0a2540]/90 to-[#0a2540]" />
            <div className="relative z-10">
              <h3 className="text-white text-xl font-bold leading-[1.15] text-right drop-shadow-[0_2px_6px_rgba(0,0,0,0.65)]">
                Excel
                <br />
                Financial
                <br />
                Modeling
                <br />
                Platform
              </h3>
            </div>
          </div>
          <div className="px-6 py-4 text-[13px] text-center text-slate-600 dark:text-slate-300 font-medium border-b border-slate-100 dark:border-white/10 leading-relaxed 2xl:min-h-[116px] flex items-center justify-center">
            {H.excelDesc}
          </div>
          <div className="flex-1 flex flex-col justify-center bg-[#F8FAFC] dark:bg-[#060F1E]/85">
            {hasExcel ? (
              <ActiveModuleAccess
                href="/dashboard/companies"
                buttonText={H.openExcelBtn}
                badgeText={H.subscriptionActive}
              />
            ) : (
              <div className="overflow-hidden">
                <PricingRow
                  label={H.plan1Year}
                  sublabel={H.plan1YearSub}
                  badge={H.save20}
                  originalPrice="$1,200"
                  price="$960"
                  period={H.periodYear}
                  priceId={process.env.NEXT_PUBLIC_STRIPE_PRICE_ID_EXCEL_YEARLY}
                  userEmail={userEmail}
                />
                <PricingRow
                  label={H.plan6Months}
                  sublabel={H.plan6MonthsSub}
                  price="$600"
                  period={H.period6Months}
                  priceId={process.env.NEXT_PUBLIC_STRIPE_PRICE_ID_EXCEL_SIX_MONTHS}
                  userEmail={userEmail}
                  isLast
                />
              </div>
            )}
          </div>
        </div>

        {/* POSICIÓN 3ª (DERECHA): MINING COMPANIES MODULE */}
        <div
          className={`group relative bg-white dark:bg-gradient-to-b dark:from-[#0E1E36] dark:to-[#091426] rounded-2xl shadow-[0_14px_35px_rgba(2,12,27,0.4)] border border-slate-200 dark:border-blue-400/25 hover:border-emerald-400/50 overflow-hidden flex flex-col transition-all duration-300 hover:-translate-y-1 ${
            isTrialOnlyShipping ? "2xl:min-h-[455px]" : "h-full"
          }`}
        >
          <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-emerald-400 to-transparent opacity-80 z-20" />
          <div className="relative h-[145px] shrink-0 bg-[#072142] flex overflow-hidden">
            <div className="relative w-1/2 h-full overflow-hidden">
              <Image
                src="/Mining_Module.jfif"
                alt="Mining Companies Module"
                fill
                quality={100}
                priority
                sizes="(max-width: 1536px) 500px, 400px"
                className="object-cover object-center transition-transform duration-500 group-hover:scale-105"
              />
            </div>
            <div className="w-1/2 h-full bg-[#072142] flex flex-col items-center justify-center px-3 text-center">
              <h3 className="text-white text-lg sm:text-xl font-[900] leading-tight uppercase tracking-tight">
                Mining
                <br />
                Companies
                <br />
                <span className="text-emerald-300">Module</span>
              </h3>
            </div>
          </div>
          <div className="px-6 py-4 text-[13px] text-center text-slate-600 dark:text-slate-300 font-medium border-b border-slate-100 dark:border-white/10 leading-relaxed 2xl:min-h-[116px] flex items-center justify-center">
            {H.miningDesc}
          </div>
          <div className="flex-1 flex flex-col justify-center bg-[#F8FAFC] dark:bg-[#060F1E]/85">
            {hasMining ? (
              <ActiveModuleAccess
                href="/dashboard/mining"
                buttonText={H.enterMiningBtn || "Enter Mining Module"}
                badgeText={H.subscriptionActive}
              />
            ) : (
              <ComingSoonModule H={H} />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function ActiveModuleAccess({ href, buttonText, badgeText }) {
  return (
    <div className="p-6 flex flex-col items-center justify-center text-center gap-4 my-auto">
      <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-emerald-600 dark:text-emerald-300 text-[11px] font-black uppercase tracking-wider text-center shadow-sm">
        <Icons.CheckCircle />
        <span>{badgeText}</span>
      </div>
      <Link
        href={href}
        className="group w-full py-3.5 px-5 rounded-xl bg-gradient-to-r from-emerald-500 via-emerald-400 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-slate-950 font-black text-xs uppercase tracking-widest shadow-[0_6px_20px_rgba(16,185,129,0.3)] hover:shadow-[0_10px_28px_rgba(16,185,129,0.45)] transition-all duration-200 flex items-center justify-center gap-2 text-center"
      >
        <span>{buttonText}</span>
        <Icons.ArrowRight />
      </Link>
    </div>
  );
}

function ComingSoonModule({ H }) {
  return (
    <div className="px-6 py-7 flex flex-col items-center justify-center text-center gap-3.5 my-auto">
      <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-amber-400/15 border border-amber-400/35 text-amber-600 dark:text-amber-300 text-[11px] font-black uppercase tracking-wider text-center leading-tight shadow-sm">
        <Icons.Sparkles />
        <span>{H.comingSoonBadge}</span>
      </div>
      <p className="text-[13px] text-slate-600 dark:text-slate-300 font-medium leading-relaxed max-w-sm">
        {H.comingSoonTextStart}
        <strong className="text-slate-900 dark:text-white font-bold">
          {H.comingSoonTextBold}
        </strong>
        {H.comingSoonTextEnd}
      </p>
    </div>
  );
}