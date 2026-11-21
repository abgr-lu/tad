// src/app/(auth)/signup/page.jsx
"use client";
import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";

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

export default function SignUpPage() {
  const router = useRouter();

  // Estados locales para el formulario
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    confirmEmail: "",
    password: "",
    confirmPassword: "",
  });

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [loading, setLoading] = useState(false);

  // Manejo de cambios en los inputs
  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
    if (errorMsg) setErrorMsg("");
  };

  // Comprobaciones visuales en tiempo real cuando ya se escribió en los campos de confirmación
  const emailMismatch =
    formData.confirmEmail.length > 0 &&
    formData.email.trim().toLowerCase() !== formData.confirmEmail.trim().toLowerCase();

  const passwordMismatch =
    formData.confirmPassword.length > 0 && formData.password !== formData.confirmPassword;

  // Envío del formulario de registro
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;
    setErrorMsg("");

    const cleanEmail = formData.email.trim().toLowerCase();
    const cleanConfirmEmail = formData.confirmEmail.trim().toLowerCase();

    if (cleanEmail !== cleanConfirmEmail) {
      setErrorMsg("Email addresses do not match. Please verify both fields.");
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      setErrorMsg("Passwords do not match. Please verify both fields.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: formData.name.trim(),
          email: cleanEmail,
          password: formData.password,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to create account. Please try again.");
      }

      // Redirigir directamente al panel con el Free Trial activo
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      console.error("Registration error:", err);
      setErrorMsg(err.message || "An unexpected error occurred.");
      setLoading(false);
    }
  };

  return (
    <div className="dark min-h-screen flex flex-col justify-center items-center bg-[#021024] font-sans selection:bg-blue-500/35 px-4 py-12 relative overflow-hidden">
      {/* FONDO AMBIENTAL CON ILUMINACIÓN AZUL SUTIL */}
      <div
        className="absolute inset-0 z-0 bg-cover bg-center mix-blend-overlay opacity-40 pointer-events-none"
        style={{ backgroundImage: `url('/bg_02.jpeg')` }}
      />
      <div className="absolute inset-0 z-0 bg-gradient-to-b from-[#02142B] via-[#041D3F]/90 to-[#021024] pointer-events-none" />

      {/* TARJETA CENTRAL DE REGISTRO */}
      <div className="relative z-10 w-full max-w-md bg-[#0B1E38]/90 backdrop-blur-xl border border-blue-500/20 rounded-3xl p-8 sm:p-10 shadow-2xl">
        {/* LOGOTIPO CORPORATIVO OFICIAL */}
        <div className="flex justify-center mb-6">
          <Link href="/" className="inline-block transition-transform duration-200 hover:scale-[1.02]">
            <Image
              src="/logo.png"
              alt="Ourios Analytics Logo"
              width={220}
              height={65}
              priority
              className="h-10 sm:h-12 w-auto object-contain"
            />
          </Link>
        </div>

        {/* TÍTULO Y DESCRIPCIÓN DEL ACCESO */}
        <div className="text-center mb-8">
          <h1 className="text-2xl font-[900] text-white tracking-tight uppercase italic">
            Start Your <span className="text-amber-400">Free Trial</span>
          </h1>
          <p className="text-xs text-slate-300 mt-2 font-medium">
            24-hour full access to shipping module with interactive simulator
          </p>
        </div>

        {/* ALERTA DE ERROR SI EL REGISTRO O LA VALIDACIÓN FALLA */}
        {errorMsg && (
          <div className="mb-6 p-3.5 bg-rose-500/10 border border-rose-500/30 rounded-xl text-xs font-semibold text-rose-400 text-center animate-fade-in">
            {errorMsg}
          </div>
        )}

        {/* FORMULARIO */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* FULL NAME */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-300 mb-1.5 ml-1">
              Full Name
            </label>
            <input
              type="text"
              name="name"
              required
              disabled={loading}
              value={formData.name}
              onChange={handleChange}
              placeholder="e.g. John Doe"
              className="w-full bg-[#04142B] border border-blue-500/20 focus:border-amber-400 rounded-xl px-4 py-3 text-sm text-white placeholder-slate-500 outline-none transition-colors disabled:opacity-50"
            />
          </div>

          {/* EMAIL */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-300 mb-1.5 ml-1">
              Work or Personal Email
            </label>
            <input
              type="email"
              name="email"
              required
              disabled={loading}
              value={formData.email}
              onChange={handleChange}
              placeholder="investor@example.com"
              className="w-full bg-[#04142B] border border-blue-500/20 focus:border-amber-400 rounded-xl px-4 py-3 text-sm text-white placeholder-slate-500 outline-none transition-colors disabled:opacity-50"
            />
          </div>

          {/* CONFIRM EMAIL */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-300 mb-1.5 ml-1">
              Confirm Email
            </label>
            <input
              type="email"
              name="confirmEmail"
              required
              disabled={loading}
              value={formData.confirmEmail}
              onChange={handleChange}
              placeholder="Repeat your email address"
              className={`w-full bg-[#04142B] border rounded-xl px-4 py-3 text-sm text-white placeholder-slate-500 outline-none transition-colors disabled:opacity-50 ${
                emailMismatch
                  ? "border-rose-500/60 focus:border-rose-400"
                  : "border-blue-500/20 focus:border-amber-400"
              }`}
            />
            {emailMismatch && (
              <p className="text-[11px] text-rose-400 font-medium mt-1 ml-1">
                Emails do not match
              </p>
            )}
          </div>

          {/* PASSWORD CON OJO */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-300 mb-1.5 ml-1">
              Password
            </label>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                name="password"
                required
                disabled={loading}
                value={formData.password}
                onChange={handleChange}
                placeholder="••••••••"
                className="w-full bg-[#04142B] border border-blue-500/20 focus:border-amber-400 rounded-xl pl-4 pr-11 py-3 text-sm text-white placeholder-slate-500 outline-none transition-colors disabled:opacity-50"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                disabled={loading}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute inset-y-0 right-0 px-3.5 flex items-center text-slate-400 hover:text-amber-400 transition-colors cursor-pointer"
              >
                <EyeIcon open={showPassword} />
              </button>
            </div>
          </div>

          {/* CONFIRM PASSWORD CON OJO */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-300 mb-1.5 ml-1">
              Confirm Password
            </label>
            <div className="relative">
              <input
                type={showConfirmPassword ? "text" : "password"}
                name="confirmPassword"
                required
                disabled={loading}
                value={formData.confirmPassword}
                onChange={handleChange}
                placeholder="••••••••"
                className={`w-full bg-[#04142B] border rounded-xl pl-4 pr-11 py-3 text-sm text-white placeholder-slate-500 outline-none transition-colors disabled:opacity-50 ${
                  passwordMismatch
                    ? "border-rose-500/60 focus:border-rose-400"
                    : "border-blue-500/20 focus:border-amber-400"
                }`}
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((prev) => !prev)}
                disabled={loading}
                aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
                className="absolute inset-y-0 right-0 px-3.5 flex items-center text-slate-400 hover:text-amber-400 transition-colors cursor-pointer"
              >
                <EyeIcon open={showConfirmPassword} />
              </button>
            </div>
            {passwordMismatch && (
              <p className="text-[11px] text-rose-400 font-medium mt-1 ml-1">
                Passwords do not match
              </p>
            )}
          </div>

          {/* BOTÓN DE ACCIÓN PRINCIPAL */}
          <button
            type="submit"
            disabled={loading}
            className="w-full mt-2 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-[900] text-xs uppercase tracking-widest py-3.5 rounded-xl shadow-lg shadow-amber-500/20 transition-all duration-200 transform hover:scale-[1.01] disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <span className="inline-block animate-spin rounded-full h-4 w-4 border-2 border-slate-950 border-t-transparent" />
                <span>Creating Account...</span>
              </>
            ) : (
              <span>Activate Free Trial &rarr;</span>
            )}
          </button>
        </form>

        {/* PIE DE TARJETA: ENLACE A SIGN IN */}
        <div className="mt-8 pt-6 border-t border-slate-800 text-center">
          <p className="text-xs text-slate-400 font-medium">
            Already have an active account?{" "}
            <Link
              href="/signin"
              className="text-amber-400 hover:text-amber-300 font-bold transition-colors ml-1"
            >
              Sign In
            </Link>
          </p>
        </div>
      </div>

      {/* PIE DE PÁGINA MÍNIMO DE SEGURIDAD */}
      <div className="relative z-10 mt-8 text-center">
        <p className="text-[11px] text-slate-500 font-medium">
          Protected by enterprise-grade encryption. No credit card required.
        </p>
      </div>
    </div>
  );
}