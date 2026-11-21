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
    <svg className="w-4 h-4 text-emerald-500 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  ),
  Sparkles: () => (
    <svg className="w-4 h-4 text-amber-500 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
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

  const hasShipping =
    isSuper ||
    isTrialActive ||
    (Boolean(user.shipping_access) && isFutureDate(user.shipping_expires_at));

  const hasExcel =
    isSuper ||
    (Boolean(user.excel_access) && isFutureDate(user.excel_expires_at));

  return (
    <div className="w-full animate-fade-in">
      {/* BANNER CON RELOJ DE CUENTA ATRÁS EN TIEMPO REAL */}
      {isTrialActive && user.trial_ends_at && (
        <TrialCountdownBanner trialEndsAt={new Date(user.trial_ends_at).toISOString()} />
      )}

      {/* GRID ADAPTATIVO */}
      <div className="grid grid-cols-1 2xl:grid-cols-3 gap-6 max-w-xl 2xl:max-w-none mx-auto">
        
        {/* POSICIÓN 1ª (IZQUIERDA): SHIPPING COMPANIES MODULE */}
        <div className="bg-white dark:bg-[#0F172A] rounded-2xl shadow-md border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col">
          <div className="relative h-[140px] bg-[#0a2540] flex items-center justify-end px-6 overflow-hidden">
            <div className="absolute inset-y-0 left-0 w-3/5">
              <Image
                src="/Shipping_module.jfif"
                alt="Shipping Companies Module"
                fill
                quality={100}
                priority
                sizes="(max-width: 1536px) 400px, 350px"
                className="object-cover object-[80%_center]"
              />
            </div>
            <div className="absolute inset-0 bg-gradient-to-r from-transparent from-60% via-[#0a2540]/85 to-[#0a2540]" />
            <div className="relative z-10">
              <h3 className="text-white text-xl font-bold leading-tight text-right drop-shadow-sm">
                Shipping<br />Companies<br />Module
              </h3>
            </div>
          </div>
          <div className="px-6 py-5 text-[13px] text-center text-slate-600 dark:text-slate-300 font-semibold border-b border-slate-100 dark:border-slate-800 leading-relaxed">
            Track and analyze key shipping companies with comprehensive financial, market data and interactive simulator.
          </div>
          <div className="flex-1 flex flex-col justify-center bg-[#F8FAFC] dark:bg-[#0B1120]">
            {hasShipping ? (
              <ActiveModuleAccess
                href="/dashboard/shipping"
                buttonText="Enter Shipping Module"
                badgeText={isTrialActive && !user.shipping_access ? "Free Trial Unlocked" : "Subscription Active"}
              />
            ) : (
              <>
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
              </>
            )}
          </div>
        </div>

        {/* POSICIÓN 2ª (CENTRO): EXCEL FINANCIAL MODELING PLATFORM */}
        <div className="bg-white dark:bg-[#0F172A] rounded-2xl shadow-md border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col">
          <div className="relative h-[140px] bg-[#0a2540] flex items-center justify-end px-6 overflow-hidden">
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
            <div className="absolute inset-0 bg-gradient-to-r from-transparent from-60% via-[#0a2540]/85 to-[#0a2540]" />
            <div className="relative z-10">
              <h3 className="text-white text-xl font-bold leading-[1.15] text-right drop-shadow-sm">
                Excel<br />Financial<br />Modeling<br />Platform
              </h3>
            </div>
          </div>
          <div className="px-6 py-5 text-[13px] text-center text-slate-600 dark:text-slate-300 font-semibold border-b border-slate-100 dark:border-slate-800 leading-relaxed">
            Download professional Excel financial models for listed shipping companies.
          </div>
          <div className="flex-1 flex flex-col justify-center bg-[#F8FAFC] dark:bg-[#0B1120]">
            {hasExcel ? (
              <ActiveModuleAccess
                href="/dashboard/companies"
                buttonText="Open Excel Platform"
                badgeText="Subscription Active"
              />
            ) : (
              <>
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
              </>
            )}
          </div>
        </div>

        {/* POSICIÓN 3ª (DERECHA): MINING COMPANIES MODULE (EN DESARROLLO) */}
        <div className="bg-white dark:bg-[#0F172A] rounded-2xl shadow-md border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col">
          <div className="relative h-[140px] bg-[#0a2540] flex items-center justify-end px-6 overflow-hidden">
            <div className="absolute inset-y-0 left-0 w-3/5">
              <Image
                src="/Mining_Module.jfif"
                alt="Mining Companies Module"
                fill
                quality={100}
                priority
                sizes="(max-width: 1536px) 400px, 350px"
                className="object-cover object-center"
              />
            </div>
            <div className="absolute inset-0 bg-gradient-to-r from-transparent from-60% via-[#0a2540]/85 to-[#0a2540]" />
            <div className="relative z-10">
              <h3 className="text-white text-xl font-bold leading-tight text-right drop-shadow-sm">
                Mining<br />Companies<br />Module
              </h3>
            </div>
          </div>
          <div className="px-6 py-5 text-[13px] text-center text-slate-600 dark:text-slate-300 font-semibold border-b border-slate-100 dark:border-slate-800 leading-relaxed">
            Explore and evaluate top mining companies with detailed financials and valuation metrics.
          </div>
          <div className="flex-1 flex flex-col justify-center bg-[#F8FAFC] dark:bg-[#0B1120]">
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
      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-emerald-600 dark:text-emerald-400 text-[11px] font-black uppercase tracking-wider whitespace-nowrap">
        <Icons.CheckCircle />
        <span>{badgeText}</span>
      </div>
      <Link
        href={href}
        className="group w-full py-3.5 px-5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-white font-black text-xs uppercase tracking-wider shadow-md shadow-emerald-500/20 hover:shadow-lg hover:shadow-emerald-500/30 transition-all duration-200 flex items-center justify-center gap-2 whitespace-nowrap"
      >
        <span>{buttonText}</span>
        <Icons.ArrowRight />
      </Link>
    </div>
  );
}

// Bloque equilibrado en desarrollo para Mining Module
function ComingSoonModule() {
  return (
    <div className="px-7 py-8 flex flex-col items-center justify-center text-center gap-4 my-auto">
      <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-600 dark:text-amber-400 text-[11px] font-black uppercase tracking-wider whitespace-nowrap">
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