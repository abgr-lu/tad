// src/app/dashboard/page.jsx
import { cookies } from "next/headers";
import Link from "next/link";
import Image from "next/image";
import { query } from "@/lib/db";
import PricingRow from "./components/PricingRow";
import TrialCountdownBanner from "./components/TrialCountdownBanner";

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

export default async function DashboardHubPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get("session_token")?.value;

  const userRes = await query(
    `SELECT u.* FROM users u JOIN sessions s ON u.id = s.user_id WHERE s.session_token = $1 LIMIT 1`,
    [token]
  );
  const user = userRes.rows[0] || {};
  const userEmail = user.email || "";

  const now = new Date();
  const isFutureDate = (dateVal) => (dateVal ? new Date(dateVal) > now : false);

  const isSuper = Boolean(user.super);
  const isTrialActive = isFutureDate(user.trial_ends_at);
  const hasPaidShipping =
    isSuper ||
    (Boolean(user.shipping_access) && isFutureDate(user.shipping_expires_at));
  const isTrialOnlyShipping = !hasPaidShipping && isTrialActive;
  const hasShipping = hasPaidShipping || isTrialActive;
  const hasExcel =
    isSuper ||
    (Boolean(user.excel_access) && isFutureDate(user.excel_expires_at));

  const activeModulesCount = (hasShipping ? 1 : 0) + (hasExcel ? 1 : 0);

  return (
    <div className="w-full max-w-7xl mx-auto space-y-6 animate-fade-in pb-12 font-sans">
      {/* BANNER CON RELOJ DE CUENTA ATRÁS EN TIEMPO REAL */}
      {isTrialActive && user.trial_ends_at && (
        <TrialCountdownBanner trialEndsAt={new Date(user.trial_ends_at).toISOString()} />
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
              <span translate="no" className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-blue-300">
                Ourios Analytics · Platform Hub
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl md:text-3xl font-[900] tracking-tight text-white uppercase italic">
              Analytics{" "}
              <span className="bg-gradient-to-r from-amber-200 via-amber-400 to-amber-500 bg-clip-text text-transparent">
                Modules
              </span>
            </h1>
            <p className="text-xs text-slate-300/90 mt-1 font-medium" />
          </div>

          <div className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-white/[0.04] border border-white/10 text-[11px] font-bold text-slate-200 self-start sm:self-center shrink-0">
            <span
              className={`w-2 h-2 rounded-full ${
                activeModulesCount > 0 ? "bg-emerald-400" : "bg-amber-400"
              }`}
            />
            <span>
              {activeModulesCount > 0
                ? `${activeModulesCount} Module${activeModulesCount > 1 ? "s" : ""} Unlocked`
                : "Select a Plan to Unlock"}
            </span>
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
              <span translate="no" className="mb-1 text-[8px] font-extrabold uppercase tracking-widest px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-300 border border-sky-400/30">
                Interactive SaaS
              </span>
              <h3 translate="no" className="text-white text-lg sm:text-xl font-[900] leading-tight uppercase tracking-tight">
                Shipping
                <br />
                Companies
                <br />
                <span className="text-sky-300">Module</span>
              </h3>
            </div>
          </div>

          <div className="px-6 py-4 text-[13px] text-center text-slate-600 dark:text-slate-300 font-medium border-b border-slate-100 dark:border-white/10 leading-relaxed 2xl:min-h-[116px] flex items-center justify-center">
            Track and analyze key shipping companies with comprehensive financial, market data and interactive simulator, in real time.
          </div>

          <div className="flex-1 flex flex-col justify-center bg-[#F8FAFC] dark:bg-[#060F1E]/85">
            {hasPaidShipping ? (
              <ActiveModuleAccess
                href="/dashboard/shipping"
                buttonText="Enter Shipping Module"
                badgeText="Subscription Active"
              />
            ) : isTrialOnlyShipping ? (
              <div className="flex flex-col">
                <div className="p-5 pb-4 flex flex-col items-center text-center gap-3 border-b border-slate-200/80 dark:border-white/10">
                  <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-emerald-600 dark:text-emerald-300 text-[10px] font-black uppercase tracking-wider text-center">
                    <Icons.CheckCircle />
                    <span>
                      Free Trial Unlocked · <span translate="no">$0</span> Due Now
                    </span>
                  </div>
                  <Link
                    href="/dashboard/shipping"
                    className="group w-full py-3 px-5 rounded-xl bg-gradient-to-r from-emerald-500 via-emerald-400 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-slate-950 font-black text-xs uppercase tracking-widest shadow-[0_6px_20px_rgba(16,185,129,0.3)] hover:shadow-[0_10px_28px_rgba(16,185,129,0.45)] transition-all duration-200 flex items-center justify-center gap-2 text-center"
                  >
                    <span translate="no">Enter Shipping Module</span>
                    <Icons.ArrowRight />
                  </Link>
                  <p className="text-[11px] text-slate-500 dark:text-slate-300 leading-snug">
                    Full access active during your free trial.{" "}
                    <strong className="text-amber-600 dark:text-amber-300 font-bold">
                      No payment required
                    </strong>{" "}
                    Subscribe whenever you like—before or after the trial:
                  </p>
                </div>

                {/* translate="no" evita que Chrome convierta "$600" en "600 dólares" y desplace el layout */}
                <div translate="no" className="overflow-hidden">
                  <PricingRow
                    label="1 Year"
                    sublabel="(annual subscription)"
                    badge="Save 20%"
                    originalPrice="$600"
                    price="$480"
                    period="/ year"
                    priceId={process.env.NEXT_PUBLIC_STRIPE_PRICE_ID_SHIPPING_YEARLY}
                    userEmail={userEmail}
                  />
                  <PricingRow
                    label="6 Months"
                    sublabel="(semi-annual subscription)"
                    badge="Save 10%"
                    originalPrice="$300"
                    price="$270"
                    period="/ 6 months"
                    priceId={process.env.NEXT_PUBLIC_STRIPE_PRICE_ID_SHIPPING_SIX_MONTHS}
                    userEmail={userEmail}
                  />
                  <PricingRow
                    label="Monthly"
                    price="$50"
                    period="/ month"
                    priceId={process.env.NEXT_PUBLIC_STRIPE_PRICE_ID_SHIPPING_MONTHLY}
                    userEmail={userEmail}
                    isLast
                  />
                </div>
              </div>
            ) : (
              <div translate="no" className="overflow-hidden">
                <PricingRow
                  label="1 Year"
                  sublabel="(annual subscription)"
                  badge="Save 20%"
                  originalPrice="$600"
                  price="$480"
                  period="/ year"
                  priceId={process.env.NEXT_PUBLIC_STRIPE_PRICE_ID_SHIPPING_YEARLY}
                  userEmail={userEmail}
                />
                <PricingRow
                  label="6 Months"
                  sublabel="(semi-annual subscription)"
                  badge="Save 10%"
                  originalPrice="$300"
                  price="$270"
                  period="/ 6 months"
                  priceId={process.env.NEXT_PUBLIC_STRIPE_PRICE_ID_SHIPPING_SIX_MONTHS}
                  userEmail={userEmail}
                />
                <PricingRow
                  label="Monthly"
                  price="$50"
                  period="/ month"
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
            {/* Degradado reforzado para que el título blanco nunca se pierda sobre la imagen */}
            <div className="absolute inset-0 bg-gradient-to-r from-[#0a2540]/30 via-[#0a2540]/90 to-[#0a2540]" />
            <div className="relative z-10">
              <h3 translate="no" className="text-white text-xl font-bold leading-[1.15] text-right drop-shadow-[0_2px_6px_rgba(0,0,0,0.65)]">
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
            Download professional Excel financial models for 23 publicly traded shipping companies in the tanker and dry bulk sectors, along with a Master file that provides a summarized overview of all the information at a glance. With daily updates included!
          </div>

          <div className="flex-1 flex flex-col justify-center bg-[#F8FAFC] dark:bg-[#060F1E]/85">
            {hasExcel ? (
              <ActiveModuleAccess
                href="/dashboard/companies"
                buttonText="Open Excel Platform"
                badgeText="Subscription Active"
              />
            ) : (
              <div translate="no" className="overflow-hidden">
                <PricingRow
                  label="1 Year"
                  sublabel="(annual subscription)"
                  badge="Save 20%"
                  originalPrice="$1,200"
                  price="$960"
                  period="/ year"
                  priceId={process.env.NEXT_PUBLIC_STRIPE_PRICE_ID_EXCEL_YEARLY}
                  userEmail={userEmail}
                />
                <PricingRow
                  label="6 Months"
                  sublabel="(semi-annual subscription)"
                  price="$600"
                  period="/ 6 months"
                  priceId={process.env.NEXT_PUBLIC_STRIPE_PRICE_ID_EXCEL_SIX_MONTHS}
                  userEmail={userEmail}
                  isLast
                />
              </div>
            )}
          </div>
        </div>

        {/* POSICIÓN 3ª (DERECHA): MINING COMPANIES MODULE (EN DESARROLLO) */}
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
              <span className="mb-1 text-[8px] font-extrabold uppercase tracking-widest px-2 py-0.5 rounded-full bg-emerald-400/15 text-emerald-300 border border-emerald-400/30">
                Upcoming Vertical
              </span>
              <h3 translate="no" className="text-white text-lg sm:text-xl font-[900] leading-tight uppercase tracking-tight">
                Mining
                <br />
                Companies
                <br />
                <span className="text-emerald-300">Module</span>
              </h3>
            </div>
          </div>

          <div className="px-6 py-4 text-[13px] text-center text-slate-600 dark:text-slate-300 font-medium border-b border-slate-100 dark:border-white/10 leading-relaxed 2xl:min-h-[116px] flex items-center justify-center">
            Explore and evaluate top mining companies with detailed financials and valuation metrics.
          </div>

          <div className="flex-1 flex flex-col justify-center bg-[#F8FAFC] dark:bg-[#060F1E]/85">
            <ComingSoonModule />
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
        <span translate="no">{buttonText}</span>
        <Icons.ArrowRight />
      </Link>
    </div>
  );
}

function ComingSoonModule() {
  return (
    <div className="px-6 py-7 flex flex-col items-center justify-center text-center gap-3.5 my-auto">
      <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-amber-400/15 border border-amber-400/35 text-amber-600 dark:text-amber-300 text-[11px] font-black uppercase tracking-wider text-center leading-tight shadow-sm">
        <Icons.Sparkles />
        <span>In Development • Launching Very Soon</span>
      </div>
      <p className="text-[13px] text-slate-600 dark:text-slate-300 font-medium leading-relaxed max-w-sm">
        Get ready for institutional-grade valuation models covering{" "}
        <strong className="text-slate-900 dark:text-white font-bold">
          listed gold, silver &amp; base metal miners
        </strong>
        —complete with AISC breakdowns, reserve metrics, and live interactive commodity price simulators.
      </p>
    </div>
  );
}