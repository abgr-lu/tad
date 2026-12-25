// src/app/page.jsx
"use client";
import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import Footer from "./components/footer";
import LanguageSelector from "./components/LanguageSelector";
import InstallAppButton from "@/components/InstallAppButton";
import { useLanguage } from "@/context/LanguageContext";

const Icons = {
  Chart: () => (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z" />
    </svg>
  ),
  Lightning: () => (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 13.5l10.5-11.25L12 10.5h8.25L9.75 21.75 12 13.5H3.75z" />
    </svg>
  ),
  Shield: () => (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
    </svg>
  ),
  Headset: () => (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 20.25c4.97 0 9-3.694 9-8.25s-4.03-8.25-9-8.25S3 7.43 3 12c0 2.104.859 4.023 2.273 5.48.432.447.74 1.04.586 1.641a4.483 4.483 0 01-.923 1.785A5.969 5.969 0 006 21c1.282 0 2.47-.402 3.445-1.087.81.22 1.668.337 2.555.337z" />
    </svg>
  ),
  Check: () => (
    <svg className="w-3.5 h-3.5 text-emerald-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
    </svg>
  ),
};

const TICKER_CSS = `
  @keyframes ouriosTickerScroll {
    0% {
      transform: translate3d(0, 0, 0);
    }
    100% {
      transform: translate3d(-50%, 0, 0);
    }
  }
  .ourios-ticker-track {
    animation: ouriosTickerScroll 38s linear infinite;
    will-change: transform;
  }
  .ourios-ticker-track:hover {
    animation-play-state: paused;
  }
`;

export default function LandingPage() {
  const { t } = useLanguage();
  const L = t.landing;
  const [mousePos, setMousePos] = useState({ x: 50, y: 30 });
  const [tceRate, setTceRate] = useState(48500);

  // Cálculo dinámico realista al mover el deslizador de rates (25k - 80k)
  const ratio = (tceRate - 25000) / (80000 - 25000); // 0 a 1
  const pNav = (0.98 - ratio * 0.36).toFixed(2);
  const evEbitda = (6.1 - ratio * 4.0).toFixed(1);
  const fcfYield = (6.0 + ratio * 23.5).toFixed(1);
  const divYield = (4.8 + ratio * 20.5).toFixed(1);
  const pNavColor =
    tceRate < 36000
      ? "text-rose-400"
      : tceRate < 58000
      ? "text-amber-400"
      : "text-emerald-400";

  // Asegura que en la marquesina siempre salga 40+ en vez de 50+
  const safeUniverseValue = (L.tickerUniverseValue || "40+ Listed Shipping Companies").replace(
    /50/g,
    "40"
  );

  const tickerItems = [
    {
      label: L.tickerUniverseLabel,
      value: safeUniverseValue,
      badge: L.tickerUniverseBadge,
    },
    {
      label: L.tickerSegmentsLabel,
      value: "TANKERS · DRY BULK · LNG · LPG · CONTAINERS · OFFSHORE · CAR CARRIERS",
      badge: L.tickerSegmentsBadge,
    },
    {
      label: L.tickerEngineLabel,
      value: "P/NAV · ADJ. EV/EBITDA · FCF YIELD · DIVIDEND PROJECTION",
      badge: L.tickerEngineBadge,
    },
    {
      label: L.tickerSimLabel,
      value: "CUSTOM TCE STRESS TESTING · NAV SENSITIVITIES · ALERTS",
      badge: L.tickerSimBadge,
    },
  ];

  const handleMouseMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setMousePos({ x, y });
  };

  return (
    <div className="dark min-h-screen flex flex-col bg-[#020C1B]">
      <style dangerouslySetInnerHTML={{ __html: TICKER_CSS }} />
      <main
        onMouseMove={handleMouseMove}
        className="relative flex-1 w-full bg-[#020E21] font-sans selection:bg-amber-400/30 selection:text-amber-200 overflow-hidden flex flex-col"
      >
        {/* 1. CAPAS DE FONDO CINEMATOGRÁFICO */}
        <div
          className="absolute inset-0 z-0 bg-cover bg-center bg-no-repeat opacity-65 scale-105 transition-transform duration-1000 pointer-events-none"
          style={{ backgroundImage: `url('/background-ourios.jfif')` }}
        />
        <div className="absolute inset-0 z-0 bg-gradient-to-b from-[#010B19]/85 via-[#031630]/75 to-[#010914]/95 pointer-events-none" />
        <div
          className="absolute inset-0 z-0 opacity-[0.07] pointer-events-none"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(148, 163, 184, 0.5) 1px, transparent 1px), linear-gradient(to bottom, rgba(148, 163, 184, 0.5) 1px, transparent 1px)",
            backgroundSize: "48px 48px",
          }}
        />
        <div
          className="absolute inset-0 z-0 pointer-events-none transition-opacity duration-300"
          style={{
            background: `radial-gradient(650px circle at ${mousePos.x}% ${mousePos.y}%, rgba(56, 189, 248, 0.12), rgba(251, 191, 36, 0.04) 40%, transparent 75%)`,
          }}
        />
        <div className="absolute -top-32 -left-32 w-96 h-96 bg-blue-500/20 rounded-full blur-[120px] pointer-events-none" />
        <div className="absolute top-1/3 -right-32 w-96 h-96 bg-amber-500/10 rounded-full blur-[130px] pointer-events-none" />

        {/* 2. CINTA SUPERIOR DE MERCADO EN MOVIMIENTO CONTINUO */}
        <div className="relative z-50 w-full bg-[#010916]/95 border-b border-blue-400/20 backdrop-blur-md overflow-hidden py-2.5 select-none">
          <div className="pointer-events-none absolute inset-y-0 left-0 w-12 bg-gradient-to-r from-[#010916] to-transparent z-10" />
          <div className="pointer-events-none absolute inset-y-0 right-0 w-12 bg-gradient-to-l from-[#010916] to-transparent z-10" />
          <div className="ourios-ticker-track flex w-max items-center">
            {[...tickerItems, ...tickerItems, ...tickerItems, ...tickerItems].map(
              (item, idx) => (
                <div
                  key={idx}
                  className="inline-flex items-center gap-2.5 text-[11px] tracking-wider whitespace-nowrap px-5"
                >
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-amber-400/10 border border-amber-400/35 text-amber-300 font-bold text-[9px]">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                    {item.badge}
                  </span>
                  <span className="text-slate-400 font-bold">{item.label}:</span>
                  <span className="text-slate-100 font-semibold">{item.value}</span>
                  <span className="text-blue-400/40 pl-5">&bull;</span>
                </div>
              )
            )}
          </div>
        </div>

        {/* 3. NAVEGACIÓN SUPERIOR CON SELECTOR DE IDIOMA */}
        <nav className="relative z-50 w-full max-w-6xl mx-auto flex flex-col sm:flex-row justify-between items-center px-4 sm:px-6 md:px-10 py-5 sm:py-6 gap-4">
          <div className="flex items-center justify-between w-full sm:w-auto">
            <Image
              src="/logo.png"
              alt="Ourios Analytics Logo"
              width={210}
              height={64}
              priority
              style={{ width: "auto" }}
              className="h-9 sm:h-11 md:h-12 object-contain drop-shadow-[0_4px_16px_rgba(0,0,0,0.5)] transition-transform duration-300 hover:scale-[1.03]"
            />
            <div className="sm:hidden">
              <LanguageSelector variant="dark" />
            </div>
          </div>

          <div className="flex items-center justify-center sm:justify-end gap-2.5 sm:gap-4 w-full sm:w-auto">
            <div className="hidden sm:block">
              <LanguageSelector variant="dark" />
            </div>
            <Link
              href="/signin"
              className="text-slate-200 hover:text-amber-300 font-bold text-[11px] sm:text-xs tracking-wider sm:tracking-widest uppercase transition-all px-3.5 sm:px-4 py-2.5 rounded-full border border-white/10 hover:border-amber-400/40 bg-white/[0.03] backdrop-blur-sm whitespace-nowrap"
            >
              {L.signIn}
            </Link>
            <Link
              href="/signup"
              className="group relative inline-flex items-center justify-center gap-1.5 sm:gap-2 bg-gradient-to-r from-amber-300 via-amber-400 to-amber-500 text-slate-950 px-4 sm:px-6 py-2.5 rounded-full font-black text-[11px] sm:text-xs tracking-wider hover:from-amber-200 hover:to-amber-400 transition-all shadow-[0_0_25px_rgba(251,191,36,0.35)] hover:shadow-[0_0_35px_rgba(251,191,36,0.6)] uppercase cursor-pointer whitespace-nowrap"
            >
              <span>{L.freeTrial}</span>
              <span className="transition-transform duration-200 group-hover:translate-x-0.5">
                &rarr;
              </span>
            </Link>
          </div>
        </nav>

        {/* 4. CONTENIDO HERO + CTA PRINCIPAL + SIMULADOR CON DESLIZADOR DE RATES */}
        <div className="relative z-10 flex-1 flex flex-col items-center px-4 sm:px-6 md:px-10 pt-3 sm:pt-4 pb-16 w-full max-w-6xl mx-auto">
          <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center mb-14">
            {/* COLUMNA IZQUIERDA: TITULAR, PROPUESTA DE VALOR Y CTAs */}
            <div className="lg:col-span-7 flex flex-col items-center text-center lg:items-start lg:text-left">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-500/10 border border-blue-400/30 backdrop-blur-md mb-5">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping shrink-0" />
                <span className="text-[10px] sm:text-[11px] font-bold tracking-widest uppercase text-blue-200">
                  {L.badgeIntel}
                </span>
              </div>

              <h1 className="text-3xl sm:text-5xl lg:text-[54px] font-[900] text-white leading-[1.08] tracking-tight drop-shadow-[0_4px_24px_rgba(0,0,0,0.6)]">
                {L.heroTitle1}{" "}
                <span className="block mt-1 pb-2 leading-[1.15] bg-gradient-to-r from-amber-200 via-amber-400 to-amber-500 bg-clip-text text-transparent">
                  {L.heroTitle2}
                </span>
              </h1>

              <p className="mt-4 text-sm sm:text-base md:text-lg text-slate-200/95 font-medium max-w-xl leading-relaxed drop-shadow-sm">
                {L.heroSubtitle}
              </p>

              {/* BOTONES DE ACCIÓN EN EL HERO */}
              <div className="mt-6 flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto">
                <Link
                  href="/signup"
                  className="group relative overflow-hidden w-full sm:w-auto inline-flex items-center justify-center gap-2.5 bg-gradient-to-b from-[#FFD24C] via-[#FFAE00] to-[#E08E00] text-[#021B3D] px-7 py-3.5 rounded-full font-[900] text-sm tracking-tight shadow-[0_8px_28px_rgba(255,174,0,0.45)] border border-amber-100/70 hover:scale-[1.03] transition-all cursor-pointer whitespace-nowrap"
                >
                  <span className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-1000 bg-gradient-to-r from-transparent via-white/45 to-transparent pointer-events-none" />
                  <span>{L.freeTrial}</span>
                  <span className="transition-transform duration-200 group-hover:translate-x-1">
                    &rarr;
                  </span>
                </Link>

                <InstallAppButton variant="landing" className="w-full sm:w-auto py-3.5 px-6" />
              </div>

              {/* MICROTEXTO DE CONFIANZA JUNTO AL CTA */}
              <div className="mt-3.5 flex flex-wrap items-center justify-center lg:justify-start gap-x-4 gap-y-1.5 text-[11px] font-semibold text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <Icons.Check />
                  24h Free Trial
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Icons.Check />
                  No credit card required
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Icons.Check />
                  Cancel anytime
                </span>
              </div>

              {/* MINI MÉTRICAS DE CREDIBILIDAD */}
              <div className="mt-7 w-full flex flex-wrap items-center justify-center lg:justify-start gap-4 sm:gap-5 pt-5 border-t border-white/10">
                <div className="text-center lg:text-left">
                  <div className="text-xl sm:text-2xl font-black text-white tracking-tight">
                    40<span className="text-amber-400">+</span>
                  </div>
                  <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
                    {L.statStocks}
                  </div>
                </div>
                <div className="h-8 w-px bg-white/10" />
                <div className="text-center lg:text-left">
                  <div className="text-xl sm:text-2xl font-black text-white tracking-tight">
                    7<span className="text-blue-400"> {L.statSectorsTitle}</span>
                  </div>
                  <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
                    Tankers · Bulk · Gas · Offshore
                  </div>
                </div>
                <div className="h-8 w-px bg-white/10 hidden sm:block" />
                <div className="hidden sm:block text-center lg:text-left">
                  <div className="text-xl sm:text-2xl font-black text-emerald-400 tracking-tight">
                    Interactive TCE
                  </div>
                  <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
                    {L.statSimSubtitle}
                  </div>
                </div>
              </div>
            </div>

            {/* COLUMNA DERECHA: SIMULADOR INTERACTIVO CON DESLIZADOR DE RATES */}
            <div className="lg:col-span-5 w-full max-w-md mx-auto lg:max-w-none">
              <div className="relative rounded-2xl bg-gradient-to-b from-[#0C2342]/90 to-[#061529]/95 border border-blue-400/30 p-4 sm:p-5 shadow-[0_20px_50px_rgba(0,0,0,0.65)] backdrop-blur-xl">
                <div className="absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-amber-400/70 to-transparent" />

                {/* Cabecera */}
                <div className="flex items-center justify-between gap-2 pb-3.5 mb-4 border-b border-white/10">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-500/80 shrink-0" />
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80 shrink-0" />
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/80 shrink-0" />
                    <span className="ml-1.5 text-[10px] sm:text-[11px] font-bold tracking-wider uppercase text-slate-300 truncate">
                      {L.terminalTitle}
                    </span>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 shrink-0 whitespace-nowrap">
                    LIVE PREVIEW
                  </span>
                </div>

                {/* Deslizador interactivo de TCE Rates */}
                <div className="mb-4 p-3.5 rounded-xl bg-slate-950/60 border border-amber-400/30">
                  <div className="flex items-center justify-between text-[11px] font-bold mb-2">
                    <span className="text-slate-300">{L.terminalSensitivity}</span>
                    <span className="text-amber-400 text-sm font-black whitespace-nowrap">
                      ${tceRate.toLocaleString("en-US")} {L.terminalPerDay}
                    </span>
                  </div>

                  <input
                    type="range"
                    min={25000}
                    max={80000}
                    step={500}
                    value={tceRate}
                    onChange={(e) => setTceRate(Number(e.target.value))}
                    aria-label="Simulate TCE Dayrate"
                    className="w-full h-2 rounded-lg appearance-none cursor-pointer bg-slate-800 accent-amber-400"
                  />

                  <div className="mt-2 flex items-center justify-center gap-1.5 text-[10px] font-bold tracking-wide text-amber-300/95">
                    <span className="animate-pulse">&larr;</span>
                    <span>Drag the rate slider to see multiples move</span>
                    <span className="animate-pulse">&rarr;</span>
                  </div>
                </div>

                {/* Resultados dinámicos según el deslizador */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-white/[0.03] border border-white/5 transition-all">
                    <span className="text-sm font-extrabold text-white">P / NAV Multiple</span>
                    <span className={`text-sm font-black transition-colors ${pNavColor}`}>
                      {pNav}x
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-white/[0.03] border border-white/5 transition-all">
                    <span className="text-sm font-extrabold text-white">Adjusted EV / EBITDA</span>
                    <span className="text-sm font-black text-blue-300">
                      {evEbitda}x
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-white/[0.03] border border-white/5 transition-all">
                    <span className="text-sm font-extrabold text-white">FCF Yield</span>
                    <span className="text-sm font-black text-cyan-300">
                      {fcfYield}%
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-white/[0.03] border border-white/5 transition-all">
                    <span className="text-sm font-extrabold text-white">Projected Dividend Yield</span>
                    <span className="text-sm font-black text-emerald-400">
                      {divYield}%
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 5. GRID DE MÓDULOS PRINCIPALES */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-7 w-full">
            {/* TARJETA 1: SHIPPING MODULE */}
            <div className="group relative bg-[#081A33]/85 backdrop-blur-xl rounded-2xl shadow-[0_15px_40px_rgba(0,0,0,0.45)] border border-blue-400/20 overflow-hidden flex flex-col transition-all duration-300 hover:border-amber-400/50 hover:-translate-y-1.5 hover:shadow-[0_22px_50px_rgba(2,132,199,0.22)]">
              <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-blue-400 to-transparent opacity-70 group-hover:via-amber-400 transition-all" />
              <div className="relative h-48 bg-[#061C38] flex overflow-hidden">
                <div className="relative w-1/2 h-full overflow-hidden">
                  <Image
                    src="/Shipping_module.jfif"
                    alt="Shipping Companies Module"
                    fill
                    sizes="(max-width: 768px) 50vw, 280px"
                    priority
                    className="object-cover transition-transform duration-700 ease-out group-hover:scale-110 pointer-events-none"
                    style={{ objectPosition: "80% center" }}
                  />
                  <div className="absolute inset-0 bg-gradient-to-r from-transparent via-transparent to-[#061C38]" />
                </div>
                <div className="w-1/2 h-full bg-[#061C38] flex flex-col items-center justify-center px-3 sm:px-4 relative">
                  <span className="mb-2 text-[9px] font-extrabold tracking-widest uppercase px-2.5 py-0.5 rounded-full bg-blue-500/15 text-blue-300 border border-blue-400/30">
                    {L.cardShippingBadge}
                  </span>
                  <h3 className="text-white text-lg sm:text-2xl font-[900] leading-tight uppercase tracking-tight text-center">
                    Shipping
                    <br />
                    <span className="text-white">Companies</span>
                    <br />
                    <span className="bg-gradient-to-r from-blue-300 to-cyan-300 bg-clip-text text-transparent">
                      Module
                    </span>
                  </h3>
                </div>
              </div>
              <div className="p-6 text-center bg-gradient-to-b from-slate-900/70 to-slate-950/90 flex-1 flex flex-col items-center justify-center border-t border-blue-400/15">
                <p className="text-slate-200 font-medium text-xs sm:text-sm leading-relaxed">
                  {L.cardShippingDesc}
                </p>
              </div>
            </div>

            {/* TARJETA 2: EXCEL PLATFORM */}
            <div className="group relative bg-[#081A33]/85 backdrop-blur-xl rounded-2xl shadow-[0_15px_40px_rgba(0,0,0,0.45)] border border-blue-400/20 overflow-hidden flex flex-col transition-all duration-300 hover:border-amber-400/50 hover:-translate-y-1.5 hover:shadow-[0_22px_50px_rgba(251,191,36,0.16)]">
              <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-amber-400 to-transparent opacity-70 group-hover:via-blue-400 transition-all" />
              <div className="relative h-48 bg-[#061C38] flex overflow-hidden">
                <div className="relative w-1/2 h-full overflow-hidden">
                  <Image
                    src="/excel_platform.jfif"
                    alt="Excel Financial Modeling Platform"
                    fill
                    sizes="(max-width: 768px) 50vw, 280px"
                    priority
                    className="object-cover object-[22%_center] contrast-[1.06] brightness-[1.02] transition-transform duration-700 ease-out group-hover:scale-110 pointer-events-none"
                  />
                  <div className="absolute inset-0 bg-gradient-to-r from-transparent via-transparent to-[#061C38]" />
                </div>
                <div className="w-1/2 h-full bg-[#061C38] flex flex-col items-center justify-center px-3 sm:px-4 relative">
                  <span className="mb-2 text-[9px] font-extrabold tracking-widest uppercase px-2.5 py-0.5 rounded-full bg-amber-400/15 text-amber-300 border border-amber-400/30">
                    {L.cardExcelBadge}
                  </span>
                  <h3 className="text-white text-lg sm:text-2xl font-[900] leading-tight uppercase tracking-tight text-center">
                    Excel
                    <br />
                    <span className="text-white">Financial</span>
                    <br />
                    <span className="bg-gradient-to-r from-amber-300 to-amber-500 bg-clip-text text-transparent">
                      Platform
                    </span>
                  </h3>
                </div>
              </div>
              <div className="p-6 text-center bg-gradient-to-b from-slate-900/70 to-slate-950/90 flex-1 flex flex-col items-center justify-center border-t border-blue-400/15">
                <p className="text-slate-200 font-medium text-xs sm:text-sm leading-relaxed">
                  {L.cardExcelDesc}
                </p>
              </div>
            </div>
          </div>

          {/* 5.5 FRANJA DE VALOR PARA CONVERSIÓN */}
          <div className="w-full mt-11 grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-xl bg-[#081A33]/75 border border-blue-400/15 p-5 backdrop-blur-md">
              <div className="text-xs font-black uppercase tracking-wider text-amber-400 mb-1.5">
                01 · Save Hours of Modeling
              </div>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                Skip reconciling quarterly reports, debt schedules, and fleet updates by hand. Everything is structured in institutional-grade Excel models.
              </p>
            </div>
            <div className="rounded-xl bg-[#081A33]/75 border border-blue-400/15 p-5 backdrop-blur-md">
              <div className="text-xs font-black uppercase tracking-wider text-blue-300 mb-1.5">
                02 · Stress-Test Any Scenario
              </div>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                Plug in your own TCE dayrates and instantly see NAV sensitivities, FCF yield, net debt, and dividend capacity shift across 40+ listed companies.
              </p>
            </div>
            <div className="rounded-xl bg-[#081A33]/75 border border-blue-400/15 p-5 backdrop-blur-md">
              <div className="text-xs font-black uppercase tracking-wider text-emerald-400 mb-1.5">
                03 · Alerts, Web &amp; Mobile Ready
              </div>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                Set custom alerts and monitor valuations from desktop or our mobile app so you never miss a filing or price move.
              </p>
            </div>
          </div>

          {/* 6. BANNER CTA PREMIUM CON EFECTO SHIMMER */}
          <Link
            href="/signup"
            className="group w-full mt-10 relative block rounded-2xl overflow-hidden shadow-[0_20px_50px_rgba(0,0,0,0.6)] border border-amber-400/60 bg-gradient-to-r from-[#021226] via-[#042A58] to-[#02142B] transition-all duration-300 hover:border-amber-300 hover:shadow-[0_20px_60px_rgba(251,191,36,0.22)]"
          >
            <div className="relative w-full h-[105px] sm:h-[125px] md:h-[140px] flex items-center justify-center px-6 overflow-hidden">
              <div className="absolute -left-12 -top-12 sm:-left-16 sm:-top-16 w-52 sm:w-72 h-52 sm:h-72 rounded-full bg-gradient-to-br from-cyan-400/45 via-blue-500/20 to-transparent blur-xl pointer-events-none group-hover:scale-110 transition-transform duration-700" />
              <div className="absolute left-0 inset-y-0 w-1/3 bg-[radial-gradient(ellipse_at_left,_var(--tw-gradient-stops))] from-sky-400/30 via-transparent to-transparent pointer-events-none" />
              <div className="absolute right-0 inset-y-0 w-1/4 bg-[radial-gradient(ellipse_at_right,_var(--tw-gradient-stops))] from-amber-400/15 via-transparent to-transparent pointer-events-none" />
              <div className="relative z-10 overflow-hidden inline-flex items-center justify-center gap-3 bg-gradient-to-b from-[#FFD24C] via-[#FFAE00] to-[#E08E00] text-[#021B3D] px-7 sm:px-12 py-3.5 sm:py-4 rounded-full shadow-[0_8px_28px_rgba(255,174,0,0.45)] border border-amber-100/70 transform transition-all duration-300 ease-out group-hover:scale-105 group-hover:shadow-[0_12px_36px_rgba(255,174,0,0.7)]">
                <span className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-1000 bg-gradient-to-r from-transparent via-white/45 to-transparent pointer-events-none" />
                <span className="font-[900] text-sm sm:text-lg md:text-xl tracking-tight select-none">
                  {L.ctaBanner}
                </span>
                <span className="text-base sm:text-xl md:text-2xl font-black leading-none select-none transition-transform duration-300 group-hover:translate-x-1">
                  &rarr;
                </span>
              </div>
            </div>
          </Link>
        </div>

        {/* 7. BARRA INFERIOR DE CARACTERÍSTICAS */}
        <div className="relative z-10 bg-[#010A17]/90 backdrop-blur-xl border-t border-blue-400/15 py-6 px-4 sm:px-6 md:px-12">
          <div className="max-w-6xl mx-auto flex flex-col lg:flex-row items-center justify-between gap-6">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-5 sm:gap-6 w-full lg:w-auto flex-1 justify-items-center lg:justify-items-start">
              <div className="flex items-center gap-3 text-slate-200 group">
                <span className="p-2 rounded-lg bg-blue-500/10 border border-blue-400/20 text-blue-400 group-hover:text-amber-300 group-hover:border-amber-400/40 transition-colors shrink-0">
                  <Icons.Chart />
                </span>
                <span className="text-xs font-semibold leading-tight">
                  {L.feat1Line1}
                  <br />
                  {L.feat1Line2}
                </span>
              </div>
              <div className="flex items-center gap-3 text-slate-200 group">
                <span className="p-2 rounded-lg bg-blue-500/10 border border-blue-400/20 text-blue-400 group-hover:text-amber-300 group-hover:border-amber-400/40 transition-colors shrink-0">
                  <Icons.Lightning />
                </span>
                <span className="text-xs font-semibold leading-tight">
                  {L.feat2Line1}
                  <br />
                  {L.feat2Line2}
                </span>
              </div>
              <div className="flex items-center gap-3 text-slate-200 group">
                <span className="p-2 rounded-lg bg-blue-500/10 border border-blue-400/20 text-blue-400 group-hover:text-amber-300 group-hover:border-amber-400/40 transition-colors shrink-0">
                  <Icons.Shield />
                </span>
                <span className="text-xs font-semibold leading-tight">
                  {L.feat3Line1}
                  <br />
                  {L.feat3Line2}
                </span>
              </div>
              <div className="flex items-center gap-3 text-slate-200 group">
                <span className="p-2 rounded-lg bg-blue-500/10 border border-blue-400/20 text-blue-400 group-hover:text-amber-300 group-hover:border-amber-400/40 transition-colors shrink-0">
                  <Icons.Headset />
                </span>
                <span className="text-xs font-semibold leading-tight">
                  {L.feat4Line1}
                </span>
              </div>
            </div>
            <div className="hidden lg:block border-l border-slate-800 pl-8 shrink-0">
              <Image
                src="/logo.png"
                alt="Ourios Analytics Logo"
                width={120}
                height={40}
                style={{ width: "auto" }}
                className="opacity-85 h-8 object-contain hover:opacity-100 transition-opacity"
              />
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}