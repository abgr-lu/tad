// src/app/components/LanguageSelector.jsx
"use client";
import React, { useState, useRef, useEffect } from "react";
import { useLanguage } from "@/context/LanguageContext";

const FLAGS = [
  {
    code: "en",
    label: "EN",
    name: "English",
    svg: (
      <svg viewBox="0 0 60 30" className="w-4 h-3 rounded-[2px] shrink-0 shadow-xs">
        <rect width="60" height="30" fill="#012169" />
        <path d="M0,0 L60,30 M60,0 L0,30" stroke="#fff" strokeWidth="6" />
        <path d="M0,0 L60,30 M60,0 L0,30" stroke="#C8102E" strokeWidth="3.5" />
        <path d="M30,0 v30 M0,15 h60" stroke="#fff" strokeWidth="10" />
        <path d="M30,0 v30 M0,15 h60" stroke="#C8102E" strokeWidth="6" />
      </svg>
    ),
  },
  {
    code: "es",
    label: "ES",
    name: "Español",
    svg: (
      <svg viewBox="0 0 60 40" className="w-4 h-3 rounded-[2px] shrink-0 shadow-xs">
        <rect width="60" height="40" fill="#AA151B" />
        <rect y="10" width="60" height="20" fill="#F1BF00" />
      </svg>
    ),
  },
  {
    code: "el",
    label: "EL",
    name: "Ελληνικά",
    svg: (
      <svg viewBox="0 0 27 18" className="w-4 h-3 rounded-[2px] shrink-0 shadow-xs">
        <rect width="27" height="18" fill="#0D5EAF" />
        <path d="M0,3 h27 M0,7 h27 M0,11 h27 M0,15 h27" stroke="#fff" strokeWidth="2" />
        <rect width="10" height="10" fill="#0D5EAF" />
        <path d="M5,0 v10 M0,5 h10" stroke="#fff" strokeWidth="2" />
      </svg>
    ),
  },
  {
    code: "no",
    label: "NO",
    name: "Norsk",
    svg: (
      <svg viewBox="0 0 22 16" className="w-4 h-3 rounded-[2px] shrink-0 shadow-xs">
        <rect width="22" height="16" fill="#BA0C2F" />
        <path d="M8,0 v16 M0,8 h22" stroke="#fff" strokeWidth="4" />
        <path d="M8,0 v16 M0,8 h22" stroke="#00205B" strokeWidth="2" />
      </svg>
    ),
  },
  {
    code: "sv",
    label: "SV",
    name: "Svenska",
    svg: (
      <svg viewBox="0 0 16 10" className="w-4 h-3 rounded-[2px] shrink-0 shadow-xs">
        <rect width="16" height="10" fill="#006AA7" />
        <path d="M6,0 v10 M0,5 h16" stroke="#FECC02" strokeWidth="2" />
      </svg>
    ),
  },
  {
    code: "da",
    label: "DA",
    name: "Dansk",
    svg: (
      <svg viewBox="0 0 37 28" className="w-4 h-3 rounded-[2px] shrink-0 shadow-xs">
        <rect width="37" height="28" fill="#C8102E" />
        <path d="M14,0 v28 M0,14 h37" stroke="#fff" strokeWidth="4" />
      </svg>
    ),
  },
  {
    code: "nl",
    label: "NL",
    name: "Nederlands",
    svg: (
      <svg viewBox="0 0 60 40" className="w-4 h-3 rounded-[2px] shrink-0 shadow-xs">
        <rect width="60" height="13.33" fill="#AE1C28" />
        <rect y="13.33" width="60" height="13.33" fill="#FFFFFF" />
        <rect y="26.66" width="60" height="13.34" fill="#21468B" />
      </svg>
    ),
  },
  {
    code: "fr",
    label: "FR",
    name: "Français",
    svg: (
      <svg viewBox="0 0 60 40" className="w-4 h-3 rounded-[2px] shrink-0 shadow-xs">
        <rect width="20" height="40" fill="#002395" />
        <rect x="20" width="20" height="40" fill="#FFFFFF" />
        <rect x="40" width="20" height="40" fill="#ED2939" />
      </svg>
    ),
  },
  {
    code: "pt",
    label: "PT",
    name: "Português",
    svg: (
      <svg viewBox="0 0 60 40" className="w-4 h-3 rounded-[2px] shrink-0 shadow-xs">
        <rect width="24" height="40" fill="#006600" />
        <rect x="24" width="36" height="40" fill="#FF0000" />
        <circle cx="24" cy="20" r="6" fill="#FFCC00" />
      </svg>
    ),
  },
  {
    code: "it",
    label: "IT",
    name: "Italiano",
    svg: (
      <svg viewBox="0 0 60 40" className="w-4 h-3 rounded-[2px] shrink-0 shadow-xs">
        <rect width="20" height="40" fill="#009246" />
        <rect x="20" width="20" height="40" fill="#FFFFFF" />
        <rect x="40" width="20" height="40" fill="#CE2B37" />
      </svg>
    ),
  },
];

export default function LanguageSelector({ variant = "dark", dropUp = false }) {
  const { lang, changeLanguage } = useLanguage();
  const [open, setOpen] = useState(false);
  const dropdownRef = useRef(null);

  const currentFlag = FLAGS.find((f) => f.code === lang) || FLAGS[0];

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const buttonClass =
    variant === "light"
      ? "bg-slate-100 dark:bg-white/[0.06] border-slate-300 dark:border-blue-400/25 text-slate-800 dark:text-slate-100 hover:border-amber-400/60"
      : "bg-white/[0.06] border-white/15 text-slate-100 hover:border-amber-400/60 backdrop-blur-md";

  const menuPositionClass = dropUp
    ? "bottom-full mb-2 left-1/2 -translate-x-1/2 w-48"
    : "top-full mt-2 right-0 w-44";

  return (
    <div
      ref={dropdownRef}
      translate="no"
      className="notranslate relative inline-block text-left z-50"
    >
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label="Select language"
        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border text-[11px] font-extrabold tracking-wider transition-all cursor-pointer ${buttonClass}`}
      >
        {currentFlag.svg}
        <span>{currentFlag.label}</span>
        <svg
          className={`w-3 h-3 opacity-75 transition-transform duration-150 ${
            open ? "rotate-180" : ""
          }`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2.5}
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
        </svg>
      </button>

      {open && (
        <div
          className={`absolute ${menuPositionClass} rounded-2xl bg-[#09182E] border border-blue-400/30 shadow-[0_18px_40px_rgba(2,12,27,0.75)] py-1.5 z-50 max-h-80 overflow-y-auto`}
        >
          {FLAGS.map((item) => {
            const isActive = lang === item.code;
            return (
              <button
                key={item.code}
                type="button"
                onClick={() => {
                  changeLanguage(item.code);
                  setOpen(false);
                }}
                className={`w-full flex items-center justify-between px-3.5 py-2 text-xs font-bold transition-colors cursor-pointer ${
                  isActive
                    ? "bg-amber-400 text-slate-950 font-extrabold"
                    : "text-slate-200 hover:bg-white/[0.08] hover:text-white"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  {item.svg}
                  <span>{item.name}</span>
                </span>
                <span
                  className={`text-[10px] font-mono ${
                    isActive ? "text-slate-900 font-black" : "text-slate-400"
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}