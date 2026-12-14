// src/app/dashboard/components/TrialCountdownBanner.jsx
"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useLanguage } from "@/context/LanguageContext";

function calculateTimeLeft(endDateStr) {
  if (!endDateStr) return null;
  const diffMs = new Date(endDateStr).getTime() - Date.now();
  if (diffMs <= 0) {
    return { totalMs: 0, hours: "00", minutes: "00", seconds: "00" };
  }
  const totalSeconds = Math.floor(diffMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return {
    totalMs: diffMs,
    hours: String(hours).padStart(2, "0"),
    minutes: String(minutes).padStart(2, "0"),
    seconds: String(seconds).padStart(2, "0"),
  };
}

export default function TrialCountdownBanner({ trialEndsAt }) {
  const router = useRouter();
  const { t } = useLanguage();
  const H = t.dashboardHub;
  const [timeLeft, setTimeLeft] = useState(() => calculateTimeLeft(trialEndsAt));

  useEffect(() => {
    setTimeLeft(calculateTimeLeft(trialEndsAt));
    const timer = setInterval(() => {
      const updated = calculateTimeLeft(trialEndsAt);
      setTimeLeft(updated);
      if (updated && updated.totalMs <= 0) {
        clearInterval(timer);
        router.refresh();
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [trialEndsAt, router]);

  if (!timeLeft || timeLeft.totalMs <= 0) return null;

  return (
    <div className="mb-8 bg-gradient-to-r from-blue-600 via-blue-600 to-indigo-600 text-white px-6 py-4 rounded-2xl shadow-lg shadow-blue-600/20 border border-blue-400/25 flex flex-col sm:flex-row items-center justify-between gap-4">
      <div className="text-center sm:text-left">
        <h2 className="text-base sm:text-lg font-black uppercase tracking-wider flex items-center justify-center sm:justify-start gap-2">
          <span>{H.trialBannerTitle}</span>
        </h2>
        <p className="text-xs sm:text-sm font-medium text-blue-100 mt-1">
          {H.trialBannerSubtitle}
        </p>
      </div>

      <div className="flex items-center gap-2.5 bg-slate-950/35 backdrop-blur-md border border-white/15 px-4 py-2.5 rounded-xl shrink-0">
        <svg
          className="w-4 h-4 text-amber-300 animate-pulse shrink-0"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2.2}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z"
          />
        </svg>
        <div className="flex flex-col">
          <span className="text-[9px] font-bold uppercase tracking-widest text-blue-200 leading-none mb-1">
            {H.timeRemaining}
          </span>
          <span className="font-mono tabular-nums text-lg sm:text-xl font-black tracking-wider text-amber-300 leading-none">
            {timeLeft.hours}:{timeLeft.minutes}:{timeLeft.seconds}
          </span>
        </div>
      </div>
    </div>
  );
}