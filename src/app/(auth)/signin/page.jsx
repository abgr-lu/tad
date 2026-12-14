// src/app/(auth)/signin/page.jsx
"use client";
import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import LanguageSelector from "@/app/components/LanguageSelector";
import { useLanguage } from "@/context/LanguageContext";

function EyeIcon({ open }) {
  if (open) {
    return (
      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z"
        />
        <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
      </svg>
    );
  }
  return (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M3.98 8.223A10.477 10.477 0 001.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.45 10.45 0 0112 4.5c4.756 0 8.773 3.162 10.065 7.498a10.523 10.523 0 01-4.293 5.774M6.228 6.228L3 3m3.228 3.228l3.65 3.65m7.894 7.894L21 21m-3.228-3.228l-3.65-3.65m0 0a3 3 0 10-4.243-4.243m4.242 4.242L9.88 9.88"
      />
    </svg>
  );
}

function SignInForm() {
  const { t } = useLanguage();
  const S = t.signin;

  const [form, setForm] = useState({ email: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [infoMessage, setInfoMessage] = useState("");
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    const errorParam = searchParams.get("error");
    if (errorParam === "subscription_expired") {
      setInfoMessage(S.expiredMsg);
    } else if (errorParam === "auth_required") {
      setInfoMessage(S.authRequiredMsg);
    } else {
      setInfoMessage("");
    }
  }, [searchParams, S.expiredMsg, S.authRequiredMsg]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const res = await fetch("/api/auth/signin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });

    if (res.ok) {
      const data = await res.json();
      window.location.href = data.redirectTo;
    } else {
      const errorData = await res.json();
      setError(errorData.error || S.defaultError);
    }
  };

  return (
    <div className="relative z-10 w-full max-w-md mx-4 bg-white/5 backdrop-blur-2xl border border-white/10 rounded-[32px] sm:rounded-[40px] p-7 sm:p-10 shadow-2xl shadow-black/50 animate-fade-in">
      {/* SELECTOR DE IDIOMA EN LA PARTE SUPERIOR */}
      <div className="flex justify-end mb-4">
        <LanguageSelector variant="dark" />
      </div>

      {/* ENCABEZADO CORPORATIVO OURIOS */}
      <div className="text-center mb-8">
        <div className="mb-2">
          <div className="flex items-center justify-center">
            <Link
              href="/"
              className="inline-block transition-transform duration-200 hover:scale-[1.02] cursor-pointer"
              title={S.logoTitle}
            >
              <Image
                src="/logo.png"
                alt="Ourios Analytics Logo"
                width={200}
                height={60}
                priority
                className="h-9 sm:h-10 md:h-12 w-auto object-contain mx-auto"
              />
            </Link>
          </div>
        </div>
      </div>

      {infoMessage && (
        <div className="mb-6 p-4 bg-blue-500/10 border border-blue-500/20 rounded-xl text-xs font-semibold text-blue-300 italic leading-relaxed">
          {infoMessage}
        </div>
      )}

      {error && (
        <div className="mb-6 p-4 bg-red-500/10 border border-red-500/20 rounded-xl text-xs font-bold text-red-400 font-mono">
          ❌ {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1.5">
            {S.emailLabel}
          </label>
          <input
            type="email"
            required
            placeholder={S.emailPlaceholder}
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="w-full bg-slate-950/60 border border-white/10 text-white placeholder-slate-500 rounded-xl px-4 py-3 text-sm font-normal focus:outline-none focus:border-blue-500 transition-colors"
          />
        </div>

        <div>
          <div className="flex justify-between items-center gap-2 mb-1.5">
            <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400">
              {S.passwordLabel}
            </label>
            <Link
              href="/forgot-password"
              className="text-[10px] font-bold text-blue-400 hover:text-blue-300 transition-colors text-right"
            >
              {S.forgotPassword}
            </Link>
          </div>

          <div className="relative">
            <input
              type={showPassword ? "text" : "password"}
              required
              placeholder="••••••••••••"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              className="w-full bg-slate-950/60 border border-white/10 text-white placeholder-slate-500 rounded-xl pl-4 pr-11 py-3 text-sm font-normal focus:outline-none focus:border-blue-500 transition-colors"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? S.hidePassword : S.showPassword}
              className="absolute inset-y-0 right-0 px-3.5 flex items-center text-slate-400 hover:text-blue-400 transition-colors cursor-pointer"
            >
              <EyeIcon open={showPassword} />
            </button>
          </div>
        </div>

        <button
          type="submit"
          className="w-full mt-6 py-4 bg-blue-600 hover:bg-blue-500 text-white text-xs font-black tracking-widest uppercase rounded-xl transition-all shadow-xl shadow-blue-600/10 active:scale-[0.98] cursor-pointer"
        >
          {S.submitBtn}
        </button>
      </form>

      <div className="mt-8 text-center">
        <button
          type="button"
          onClick={() => router.push("/")}
          className="text-[10px] font-black tracking-wider text-slate-500 hover:text-white uppercase transition-colors cursor-pointer"
        >
          {S.returnLanding}
        </button>
      </div>
    </div>
  );
}

function SignInFallback() {
  const { t } = useLanguage();
  return (
    <div className="relative z-10 w-full max-w-md mx-4 bg-white/5 backdrop-blur-2xl border border-white/10 rounded-[40px] p-10 flex justify-center items-center h-[400px]">
      <span className="text-blue-400 text-sm font-bold animate-pulse uppercase tracking-widest">
        {t.signin.loadingText}
      </span>
    </div>
  );
}

export default function SignIn() {
  return (
    <main className="relative min-h-screen w-full bg-slate-950 font-sans flex items-center justify-center selection:bg-blue-500/30">
      <div
        className="absolute inset-0 z-0 bg-cover bg-center"
        style={{ backgroundImage: `url('/bg_02.jpeg')` }}
      >
        <div className="absolute inset-0 bg-black/60 backdrop-blur-md" />
      </div>
      <Suspense fallback={<SignInFallback />}>
        <SignInForm />
      </Suspense>
    </main>
  );
}