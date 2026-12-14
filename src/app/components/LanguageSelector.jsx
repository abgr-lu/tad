// src/app/components/LanguageSelector.jsx
"use client";
import React from "react";
import { useLanguage } from "@/context/LanguageContext";

const FLAGS = [
  {
    code: "en",
    label: "EN",
    title: "English",
    svg: (
      <svg viewBox="0 0 60 30" className="w-4 h-3 rounded-[2px] object-cover shrink-0">
        <clipPath id="uk-clip">
          <path d="M0,0 v30 h60 v-30 z" />
        </clipPath>
        <g clipPath="url(#uk-clip)">
          <path d="M0,0 v30 h60 v-30 z" fill="#012169" />
          <path d="M0,0 L60,30 M60,0 L0,30" stroke="#fff" strokeWidth="6" />
          <path d="M0,0 L60,30 M60,0 L0,30" stroke="#C8102E" strokeWidth="4" />
          <path d="M30,0 v30 M0,15 h60" stroke="#fff" strokeWidth="10" />
          <path d="M30,0 v30 M0,15 h60" stroke="#C8102E" strokeWidth="6" />
        </g>
      </svg>
    ),
  },
  {
    code: "es",
    label: "ES",
    title: "Español",
    svg: (
      <svg viewBox="0 0 60 40" className="w-4 h-3 rounded-[2px] object-cover shrink-0">
        <rect width="60" height="40" fill="#AA151B" />
        <rect y="10" width="60" height="20" fill="#F1BF00" />
      </svg>
    ),
  },
  {
    code: "fr",
    label: "FR",
    title: "Français",
    svg: (
      <svg viewBox="0 0 60 40" className="w-4 h-3 rounded-[2px] object-cover shrink-0">
        <rect width="20" height="40" fill="#002395" />
        <rect x="20" width="20" height="40" fill="#FFFFFF" />
        <rect x="40" width="20" height="40" fill="#ED2939" />
      </svg>
    ),
  },
];

export default function LanguageSelector({ variant = "dark" }) {
  const { lang, changeLanguage } = useLanguage();

  const containerClass =
    variant === "light"
      ? "bg-slate-100 dark:bg-white/[0.04] border-slate-200 dark:border-blue-400/20"
      : "bg-white/[0.04] border-white/15 backdrop-blur-sm";

  return (
    <div
      className={`inline-flex items-center gap-1 p-1 rounded-full border ${containerClass}`}
      role="group"
      aria-label="Language selector"
    >
      {FLAGS.map((item) => {
        const isActive = lang === item.code;
        return (
          <button
            key={item.code}
            type="button"
            title={item.title}
            onClick={() => changeLanguage(item.code)}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-extrabold tracking-wider transition-all cursor-pointer ${
              isActive
                ? "bg-amber-400 text-slate-950 shadow-sm"
                : variant === "light"
                ? "text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/10"
                : "text-slate-300 hover:text-white hover:bg-white/10"
            }`}
          >
            {item.svg}
            <span className="hidden sm:inline">{item.label}</span>
          </button>
        );
      })}
    </div>
  );
}