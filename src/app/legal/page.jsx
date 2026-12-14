// src/app/legal/page.jsx
"use client";
import Link from "next/link";
import LanguageSelector from "@/app/components/LanguageSelector";
import { useLanguage } from "@/context/LanguageContext";

export default function LegalPage() {
  const { t } = useLanguage();
  const L = t.legal;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#090D16] text-slate-800 dark:text-slate-200 antialiased font-sans">
      {/* NAVEGACIÓN SUPERIOR / RETORNO */}
      <nav className="border-b border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-[#0F172A]/80 backdrop-blur sticky top-0 z-40">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <Link
            href="/"
            className="text-base sm:text-lg font-black tracking-tighter text-slate-900 dark:text-white uppercase italic hover:text-blue-600 transition-colors shrink-0"
          >
            Ourios Analytics
          </Link>

          <div className="flex items-center gap-3 sm:gap-4">
            <LanguageSelector variant="light" />
            <Link
              href="/"
              className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap"
            >
              {L.backHome}
            </Link>
          </div>
        </div>
      </nav>

      {/* CONTENEDOR PRINCIPAL */}
      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-10 md:py-16">
        {/* CABECERA DE LA SECCIÓN */}
        <header className="mb-12 border-b border-slate-200 dark:border-slate-800 pb-8">
          <span className="text-[11px] font-mono tracking-widest uppercase text-blue-600 dark:text-blue-400 font-bold block mb-2">
            {L.badge}
          </span>
          <h1 className="text-3xl md:text-5xl font-[900] tracking-tight text-slate-900 dark:text-white uppercase italic">
            {L.title}
          </h1>
          <p className="mt-3 text-sm md:text-base text-slate-600 dark:text-slate-400 max-w-3xl">
            {L.intro}
          </p>
          <p className="mt-2 text-xs font-mono text-slate-400">
            {L.lastUpdated}
          </p>
        </header>

        {/* MENÚ DE ACCESO RÁPIDO (TOC) */}
        <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl p-4 mb-12 flex flex-wrap gap-3 sm:gap-4 text-xs font-bold uppercase tracking-wider shadow-sm">
          <a href="#legal-notice" className="text-blue-600 dark:text-blue-400 hover:underline">
            {L.toc1}
          </a>
          <span className="text-slate-300 dark:text-slate-700 hidden sm:inline">•</span>
          <a href="#terms-of-use" className="text-blue-600 dark:text-blue-400 hover:underline">
            {L.toc2}
          </a>
          <span className="text-slate-300 dark:text-slate-700 hidden sm:inline">•</span>
          <a href="#privacy-policy" className="text-blue-600 dark:text-blue-400 hover:underline">
            {L.toc3}
          </a>
        </div>

        <div className="space-y-16">
          {/* SECCIÓN 1: LEGAL NOTICE & FINANCIAL DISCLAIMER */}
          <section id="legal-notice" className="scroll-mt-24">
            <div className="flex items-center gap-3 mb-6">
              <span className="h-2 w-2 rounded-full bg-blue-600 shrink-0" />
              <h2 className="text-xl md:text-2xl font-black uppercase tracking-tight text-slate-900 dark:text-white">
                {L.sec1Title}
              </h2>
            </div>

            <div className="bg-amber-500/10 border-l-4 border-amber-500 p-5 rounded-r-xl mb-6">
              <h3 className="text-xs font-black uppercase tracking-widest text-amber-700 dark:text-amber-400 mb-2">
                {L.sec1BoxTitle}
              </h3>
              <p className="text-xs md:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                {L.sec1BoxBody}
              </p>
            </div>

            <div className="space-y-4 text-xs md:text-sm text-slate-600 dark:text-slate-400 leading-relaxed text-justify">
              <p>
                <strong>{L.sec1P1Lead}</strong> {L.sec1P1Body}
              </p>
              <p>
                <strong>{L.sec1P2Lead}</strong> {L.sec1P2Body}
              </p>
              <p>
                <strong>{L.sec1P3Lead}</strong> {L.sec1P3Body}
              </p>
              <p>
                <strong>{L.sec1P4Lead}</strong> {L.sec1P4Before}
                <strong>Ourios Analytics</strong>
                {L.sec1P4Middle}
                <a
                  href="mailto:info@ouriosanalytics.com"
                  className="text-blue-600 dark:text-blue-400 underline font-semibold"
                >
                  info@ouriosanalytics.com
                </a>
                .
              </p>
            </div>
          </section>

          <hr className="border-slate-200 dark:border-slate-800" />

          {/* SECCIÓN 2: TERMS OF USE */}
          <section id="terms-of-use" className="scroll-mt-24">
            <div className="flex items-center gap-3 mb-6">
              <span className="h-2 w-2 rounded-full bg-blue-600 shrink-0" />
              <h2 className="text-xl md:text-2xl font-black uppercase tracking-tight text-slate-900 dark:text-white">
                {L.sec2Title}
              </h2>
            </div>

            <div className="space-y-4 text-xs md:text-sm text-slate-600 dark:text-slate-400 leading-relaxed text-justify">
              <p>
                <strong>{L.sec2P1Lead}</strong> {L.sec2P1Body}
              </p>
              <p>
                <strong>{L.sec2P2Lead}</strong> {L.sec2P2Body}
              </p>
              <p>
                <strong>{L.sec2P3Lead}</strong> {L.sec2P3Body}
              </p>
              <p>
                <strong>{L.sec2P4Lead}</strong> {L.sec2P4Body}
              </p>
              <p>
                <strong>{L.sec2P5Lead}</strong> {L.sec2P5Body}
              </p>
            </div>
          </section>

          <hr className="border-slate-200 dark:border-slate-800" />

          {/* SECCIÓN 3: PRIVACY POLICY */}
          <section id="privacy-policy" className="scroll-mt-24">
            <div className="flex items-center gap-3 mb-6">
              <span className="h-2 w-2 rounded-full bg-blue-600 shrink-0" />
              <h2 className="text-xl md:text-2xl font-black uppercase tracking-tight text-slate-900 dark:text-white">
                {L.sec3Title}
              </h2>
            </div>

            <div className="space-y-4 text-xs md:text-sm text-slate-600 dark:text-slate-400 leading-relaxed text-justify">
              <p>
                <strong>{L.sec3P1Lead}</strong> {L.sec3P1Body}
              </p>
              <p>
                <strong>{L.sec3P2Lead}</strong>
              </p>
              <ul className="list-disc pl-6 space-y-2">
                <li>
                  <strong>{L.sec3Li1Lead}</strong> {L.sec3Li1Body}
                </li>
                <li>
                  <strong>{L.sec3Li2Lead}</strong> {L.sec3Li2Body}
                </li>
                <li>
                  <strong>{L.sec3Li3Lead}</strong> {L.sec3Li3Body}
                </li>
              </ul>
              <p>
                <strong>{L.sec3P3Lead}</strong> {L.sec3P3Body}
              </p>
              <ul className="list-disc pl-6 space-y-2">
                <li>{L.sec3Use1}</li>
                <li>{L.sec3Use2}</li>
                <li>{L.sec3Use3}</li>
              </ul>
              <p>
                <strong>{L.sec3P4Lead}</strong> {L.sec3P4Body}
              </p>
              <p>
                <strong>{L.sec3P5Lead}</strong> {L.sec3P5Body}
              </p>
              <p>
                <strong>{L.sec3P6Lead}</strong> {L.sec3P6Body}
                <a
                  href="mailto:info@ouriosanalytics.com"
                  className="text-blue-600 dark:text-blue-400 underline font-semibold"
                >
                  info@ouriosanalytics.com
                </a>
                .
              </p>
            </div>
          </section>
        </div>

        {/* CIERRE DE PÁGINA */}
        <footer className="mt-16 pt-8 border-t border-slate-200 dark:border-slate-800 text-center text-xs text-slate-500 dark:text-slate-500">
          <p>© {new Date().getFullYear()} Ourios Analytics. {L.footerRights}</p>
          <p className="mt-1">
            {L.footerInquiries}{" "}
            <a
              href="mailto:info@ouriosanalytics.com"
              className="text-blue-600 dark:text-blue-400 underline"
            >
              info@ouriosanalytics.com
            </a>
          </p>
        </footer>
      </main>
    </div>
  );
}