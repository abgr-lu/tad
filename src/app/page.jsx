// src/app/page.jsx
"use client";
import Link from "next/link";
import Image from "next/image";
import Footer from "./components/footer";

const Icons = {
  Chart: () => (
    <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z" />
    </svg>
  ),
  Lightning: () => (
    <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 13.5l10.5-11.25L12 10.5h8.25L9.75 21.75 12 13.5H3.75z" />
    </svg>
  ),
  Shield: () => (
    <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
    </svg>
  ),
  Headset: () => (
    <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 20.25c4.97 0 9-3.694 9-8.25s-4.03-8.25-9-8.25S3 7.43 3 12c0 2.104.859 4.023 2.273 5.48.432.447.74 1.04.586 1.641a4.483 4.483 0 01-.923 1.785A5.969 5.969 0 006 21c1.282 0 2.47-.402 3.445-1.087.81.22 1.668.337 2.555.337z" />
    </svg>
  ),
};

export default function LandingPage() {
  return (
    <div className="dark min-h-screen flex flex-col">
      <main className="relative flex-1 w-full bg-[#03152E] font-sans selection:bg-blue-500/35 overflow-hidden flex flex-col">
        {/* FONDO PRINCIPAL CON LA IMAGEN ANTERIOR DE OURIOS */}
        <div
          className="absolute inset-0 z-0 bg-cover bg-center bg-no-repeat opacity-75 pointer-events-none"
          style={{ backgroundImage: `url('/background-ourios.jfif')` }}
        />
        <div className="absolute inset-0 z-0 bg-gradient-to-b from-[#02142B]/80 via-[#041D3F]/65 to-[#021024]/90 pointer-events-none" />

        {/* NAVEGACIÓN SUPERIOR */}
        <nav className="relative z-50 flex flex-col sm:flex-row justify-between items-center px-6 md:px-12 py-6 gap-4">
          <div className="flex items-center">
            <Image
              src="/logo.png"
              alt="Ourios Analytics Logo"
              width={200}
              height={60}
              priority
              style={{ width: "auto" }}
              className="h-9 sm:h-10 md:h-12 object-contain transition-transform duration-200 hover:scale-[1.02]"
            />
          </div>
          <div className="flex items-center gap-4">
            <Link
              href="/signin"
              className="text-white hover:text-amber-400 font-bold text-xs tracking-widest uppercase transition-colors px-4 py-2"
            >
              Sign In
            </Link>
            <Link
              href="/signup"
              className="inline-flex items-center justify-center bg-gradient-to-r from-amber-400 to-amber-500 text-slate-950 px-6 py-2.5 rounded-full font-black text-xs tracking-wider hover:from-amber-300 hover:to-amber-400 transition-all shadow-lg shadow-amber-500/25 uppercase cursor-pointer"
            >
              Free Trial
            </Link>
          </div>
        </nav>

        {/* CONTENIDO HERO (Ancho equilibrado max-w-5xl para tarjetas más compactas) */}
        <div className="relative z-10 flex-1 flex flex-col items-center px-4 pt-6 pb-16 w-full max-w-5xl mx-auto">
          <div className="w-full text-left mb-12">
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-[900] text-white leading-tight tracking-tight drop-shadow-sm">
              Shipping Analytics <br />
              <span className="text-amber-400">for Investors</span>
            </h1>
            <p className="mt-3 text-sm sm:text-base md:text-lg text-slate-200 font-medium max-w-xl drop-shadow-sm">
              Market data, financial models, professional insights and interactive simulator, all-in-one integrated platform.
            </p>
          </div>

          {/* GRID DE MÓDULOS */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full">
            {/* TARJETA 1: SHIPPING MODULE */}
            <div className="bg-[#0B1E38]/90 backdrop-blur-md rounded-2xl shadow-xl border border-blue-500/20 overflow-hidden flex flex-col transition-all duration-300 hover:border-blue-400/50 hover:-translate-y-1">
              <div className="relative h-44 bg-[#072142] flex overflow-hidden">
                <div className="relative w-1/2 h-full overflow-hidden">
                  <Image
                    src="/Shipping_module.jfif"
                    alt="Shipping Companies Module"
                    fill
                    sizes="(max-width: 768px) 50vw, 280px"
                    priority
                    className="object-cover transition-transform duration-500 hover:scale-105 pointer-events-none"
                    style={{
                      objectPosition: "80% center",
                    }}
                  />
                </div>
                <div className="w-1/2 h-full bg-[#072142] flex items-center justify-center px-4">
                  <h3 className="text-white text-xl sm:text-2xl font-[900] leading-tight uppercase tracking-tight text-center">
                    Shipping
                    <br />
                    <span className="text-white">Companies</span>
                    <br />
                    <span className="text-blue-400">Module</span>
                  </h3>
                </div>
              </div>
              <div className="p-6 text-center bg-slate-900/60 flex-1 flex items-center justify-center border-t border-blue-500/10">
                <p className="text-slate-200 font-medium text-xs sm:text-sm leading-relaxed">
                  Track and analyze key shipping companies with comprehensive financial, market data and interactive simulator.
                </p>
              </div>
            </div>

            {/* TARJETA 2: EXCEL PLATFORM */}
            <div className="bg-[#0B1E38]/90 backdrop-blur-md rounded-2xl shadow-xl border border-blue-500/20 overflow-hidden flex flex-col transition-all duration-300 hover:border-blue-400/50 hover:-translate-y-1">
              <div className="relative h-44 bg-[#072142] flex overflow-hidden">
                <div className="relative w-1/2 h-full overflow-hidden">
                  <Image
                    src="/excel_platform.jfif"
                    alt="Excel Financial Modeling Platform"
                    fill
                    sizes="(max-width: 768px) 50vw, 280px"
                    priority
                    className="object-cover object-[22%_center] contrast-[1.06] brightness-[1.02] transition-transform duration-500 hover:scale-105 pointer-events-none"
                  />
                </div>
                <div className="w-1/2 h-full bg-[#072142] flex items-center justify-center px-4">
                  <h3 className="text-white text-xl sm:text-2xl font-[900] leading-tight uppercase tracking-tight text-center">
                    Excel
                    <br />
                    <span className="text-white">Financial</span>
                    <br />
                    <span className="text-blue-400">Platform</span>
                  </h3>
                </div>
              </div>
              <div className="p-6 text-center bg-slate-900/60 flex-1 flex items-center justify-center border-t border-blue-500/10">
                <p className="text-slate-200 font-medium text-xs sm:text-sm leading-relaxed">
                  Download professional Excel financial models for listed shipping companies.
                </p>
              </div>
            </div>
          </div>

          {/* BANNER FIJO CON BOTÓN AMARILLO INTERACTIVO INDEPENDIENTE */}
          <Link
            href="/signup"
            className="group w-full mt-10 relative block rounded-2xl overflow-hidden shadow-2xl border-2 border-[#D4AF37]/70 bg-gradient-to-r from-[#01142B] via-[#032B5E] to-[#011833] transition-all duration-300 hover:shadow-blue-500/20"
          >
            <div className="relative w-full h-[95px] sm:h-[120px] md:h-[135px] flex items-center justify-center px-4 overflow-hidden">
              {/* Efecto planeta tierra en el extremo izquierdo */}
              <div className="absolute -left-12 -top-12 sm:-left-16 sm:-top-16 w-48 sm:w-64 h-48 sm:h-64 rounded-full bg-gradient-to-br from-cyan-400/40 via-blue-500/20 to-transparent blur-xl pointer-events-none" />
              <div className="absolute left-0 inset-y-0 w-1/3 bg-[radial-gradient(ellipse_at_left,_var(--tw-gradient-stops))] from-sky-400/25 via-transparent to-transparent pointer-events-none" />

              {/* Botón amarillo que se expande en hover */}
              <div className="relative z-10 inline-flex items-center justify-center gap-3 bg-gradient-to-b from-[#FFC83B] via-[#FFAE00] to-[#E69500] text-[#021F45] px-8 sm:px-12 py-3.5 sm:py-4 rounded-full shadow-[0_6px_20px_rgba(255,174,0,0.35)] border border-amber-200/50 transform transition-transform duration-300 ease-out group-hover:scale-105 group-hover:shadow-[0_8px_25px_rgba(255,174,0,0.5)]">
                <span className="font-[900] text-sm sm:text-lg md:text-xl tracking-tight select-none">
                  Try our Free Trial
                </span>
                <span className="text-base sm:text-xl md:text-2xl font-black leading-none select-none">
                  &rarr;
                </span>
              </div>

              {/* Brillo ambiental */}
              <div className="absolute inset-0 bg-white/0 group-hover:bg-white/[0.03] transition-colors duration-300 pointer-events-none" />
            </div>
          </Link>
        </div>

        {/* BARRA INFERIOR DE CARACTERÍSTICAS */}
        <div className="relative z-10 bg-slate-950/80 backdrop-blur-md border-t border-slate-800 py-6 px-6 md:px-12">
          <div className="max-w-7xl mx-auto flex flex-col lg:flex-row items-center justify-between gap-6">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6 w-full lg:w-auto flex-1 justify-items-center lg:justify-items-start">
              <div className="flex items-center gap-3 text-slate-200">
                <span className="text-blue-400"><Icons.Chart /></span>
                <span className="text-xs font-semibold leading-tight">
                  Real Market Data<br />& Analysis
                </span>
              </div>
              <div className="flex items-center gap-3 text-slate-200">
                <span className="text-blue-400"><Icons.Lightning /></span>
                <span className="text-xs font-semibold leading-tight">
                  Easy to Use<br />Dashboard
                </span>
              </div>
              <div className="flex items-center gap-3 text-slate-200">
                <span className="text-blue-400"><Icons.Shield /></span>
                <span className="text-xs font-semibold leading-tight">
                  Secure & Reliable<br />Platform
                </span>
              </div>
              <div className="flex items-center gap-3 text-slate-200">
                <span className="text-blue-400"><Icons.Headset /></span>
                <span className="text-xs font-semibold leading-tight">Dedicated Support</span>
              </div>
            </div>
            <div className="hidden lg:block border-l border-slate-800 pl-8 shrink-0">
              <Image
                src="/logo.png"
                alt="Ourios Analytics Logo"
                width={120}
                height={40}
                style={{ width: "auto" }}
                className="opacity-80 h-8 object-contain"
              />
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}