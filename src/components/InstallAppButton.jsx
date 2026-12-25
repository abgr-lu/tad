// src/components/InstallAppButton.jsx
"use client";

import { useEffect, useState } from "react";

export default function InstallAppButton({ variant = "sidebar", className = "" }) {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [showIOSModal, setShowIOSModal] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    // Detectar si ya está abierta como PWA instalada
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      window.navigator.standalone === true;

    if (standalone) {
      setIsInstalled(true);
      return;
    }

    // Detectar iOS (Safari no dispara beforeinstallprompt)
    const ua = window.navigator.userAgent.toLowerCase();
    const iosDevice = /iphone|ipad|ipod/.test(ua);
    setIsIOS(iosDevice);

    // Capturar el prompt nativo de Chrome / Android / Edge
    const handleBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === "accepted") {
        setDeferredPrompt(null);
      }
      return;
    }
    // Si es iOS o el navegador no lanzó el evento automático, mostramos instrucciones rápidas
    setShowIOSModal(true);
  };

  const buttonClasses =
    variant === "landing"
      ? `inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full font-bold text-xs uppercase tracking-wider border border-blue-400/40 bg-blue-500/10 hover:bg-blue-500/20 hover:border-amber-400/50 text-slate-100 backdrop-blur-sm transition-all cursor-pointer ${className}`
      : `flex items-center justify-center gap-2 w-full text-[10px] font-extrabold tracking-[0.16em] uppercase py-2.5 px-4 rounded-xl border transition-all bg-gradient-to-r from-blue-600/15 to-indigo-600/15 dark:from-blue-500/20 dark:to-indigo-500/20 text-blue-700 dark:text-amber-300 border-blue-400/40 dark:border-amber-400/35 hover:border-amber-400 hover:bg-blue-500/20 cursor-pointer ${className}`;

  return (
    <>
      <button type="button" onClick={handleClick} className={buttonClasses}>
        <svg
          className="w-4 h-4 shrink-0"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M10.5 1.5H8.25A2.25 2.25 0 006 3.75v16.5a2.25 2.25 0 002.25 2.25h7.5A2.25 2.25 0 0018 20.25V3.75a2.25 2.25 0 00-2.25-2.25H13.5m-3 0V3h3V1.5m-3 0h3m-3 18.75h3"
          />
        </svg>
        <span>{variant === "landing" ? "Get Mobile App" : "Install App"}</span>
      </button>

      {showIOSModal && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4"
          onClick={() => setShowIOSModal(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-[#07162C] border border-blue-400/30 p-6 text-slate-100 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-black tracking-tight text-white">
                Install Ourios Analytics
              </h3>
              <button
                type="button"
                onClick={() => setShowIOSModal(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
                aria-label="Close"
              >
                ✕
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-3 text-sm text-slate-300 leading-relaxed">
                <li>
                  <span className="font-bold text-amber-400">1.</span> Tap the{" "}
                  <strong className="text-white">Share</strong> icon at the bottom of Safari.
                </li>
                <li>
                  <span className="font-bold text-amber-400">2.</span> Scroll down and select{" "}
                  <strong className="text-white">Add to Home Screen</strong>.
                </li>
              </ol>
            ) : (
              <ol className="space-y-3 text-sm text-slate-300 leading-relaxed">
                <li>
                  <span className="font-bold text-amber-400">1.</span> Tap the browser menu{" "}
                  <strong className="text-white">(⋮)</strong> in the top right corner.
                </li>
                <li>
                  <span className="font-bold text-amber-400">2.</span> Select{" "}
                  <strong className="text-white">Install app</strong> or{" "}
                  <strong className="text-white">Add to Home screen</strong>.
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowIOSModal(false)}
              className="mt-6 w-full py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs uppercase tracking-wider cursor-pointer transition-colors"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}