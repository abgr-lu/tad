// src/app/dashboard/profile/page.jsx
"use client";
import { useEffect, useState } from "react";

// Iconos SVG profesionales
const Icons = {
  User: () => (
    <svg className="w-10 h-10 text-blue-300/70" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
    </svg>
  ),
  Camera: () => (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M6.827 6.175A2.31 2.31 0 015.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 00-1.134-.175 2.31 2.31 0 01-1.64-1.055l-.822-1.316a2.192 2.192 0 00-1.736-1.039 48.774 48.774 0 00-5.232 0 2.192 2.192 0 00-1.736 1.039l-.821 1.316z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 12.75a4.5 4.5 0 11-9 0 4.5 4.5 0 019 0zM18.75 10.5h.008v.008h-.008V10.5z" />
    </svg>
  ),
  CreditCard: () => (
    <svg className="w-5 h-5 text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 8.25h19.5M2.25 9h19.5m-16.5 5.25h6m-6 2.25h3m-3.75 3h15a2.25 2.25 0 002.25-2.25V6.75A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25v10.5A2.25 2.25 0 004.5 19.5z" />
    </svg>
  ),
  Shield: () => (
    <svg className="w-5 h-5 text-rose-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
    </svg>
  ),
  Chip: () => (
    <svg className="w-8 h-6 text-amber-300/80" fill="none" viewBox="0 0 32 24" stroke="currentColor" strokeWidth={1.4}>
      <rect x="1" y="1" width="30" height="22" rx="4" />
      <path d="M1 9h9m12 0h9M1 15h9m12 0h9M10 1v22M22 1v22" />
    </svg>
  ),
};

/**
 * Función auxiliar para redimensionar la imagen a un avatar ligero (256x256 max)
 * evitando sobrecargar la base de datos con archivos pesados.
 */
function resizeImage(file, maxWidth = 256, maxHeight = 256) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target.result;
      img.onload = () => {
        const canvas = document.createElement("canvas");
        let width = img.width;
        let height = img.height;
        if (width > height) {
          if (width > maxWidth) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          }
        } else {
          if (height > maxHeight) {
            width = Math.round((width * maxHeight) / height);
            height = maxHeight;
          }
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob(
          (blob) => {
            resolve(new File([blob], file.name, { type: "image/jpeg" }));
          },
          "image/jpeg",
          0.85
        );
      };
    };
  });
}

export default function ProfilePage() {
  const [user, setUser] = useState({ name: "", country: "", image: "" });
  const [passwords, setPasswords] = useState({ current: "", new: "", confirm: "" });
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);

  // Estados para el método de pago de Stripe
  const [card, setCard] = useState(null);
  const [loadingCard, setLoadingCard] = useState(true);
  const [processingCard, setProcessingCard] = useState(false);
  const [cardBanner, setCardBanner] = useState(false);

  // Cargar datos del perfil y tarjeta guardada
  useEffect(() => {
    // 1. Comprobar si volvemos de Stripe tras guardar/actualizar tarjeta
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("card_updated") === "true") {
        setCardBanner(true);
        window.history.replaceState({}, "", window.location.pathname);
      }
    }

    // 2. Cargar perfil del usuario
    const loadProfile = fetch("/api/user")
      .then((res) => res.json())
      .then((data) => {
        const userData = Array.isArray(data) ? data[0] : data;
        setUser({
          name: userData?.name || "",
          country: userData?.country || "",
          image: userData?.image || "",
        });
      })
      .catch((err) => console.error("Error loading user profile:", err));

    // 3. Cargar tarjeta guardada en Stripe
    const loadPaymentMethod = fetch("/api/stripe/payment-method")
      .then((res) => (res.ok ? res.json() : { paymentMethod: null }))
      .then((data) => {
        setCard(data.paymentMethod || null);
      })
      .catch((err) => console.error("Error loading payment method:", err))
      .finally(() => setLoadingCard(false));

    Promise.all([loadProfile, loadPaymentMethod]).finally(() => {
      setLoading(false);
    });
  }, []);

  // Subida y optimización del avatar
  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      setUploading(true);
      const optimizedFile = await resizeImage(file);
      const formData = new FormData();
      formData.append("file", optimizedFile);
      const res = await fetch("/api/user/upload", {
        method: "POST",
        body: formData,
      });
      if (res.ok) {
        const { imageUrl } = await res.json();
        setUser((prev) => ({ ...prev, image: imageUrl }));
        alert("✅ Profile image updated successfully.");
        window.location.reload();
      } else {
        const errData = await res.json().catch(() => null);
        alert(`❌ Upload Error: ${errData?.error || "Unable to update avatar"}`);
      }
    } catch (err) {
      console.error("Error during file upload:", err);
      alert("❌ An unexpected error occurred while processing the image.");
    } finally {
      setUploading(false);
    }
  };

  // Actualizar nombre y país
  const handleUpdateInfo = async (e) => {
    e.preventDefault();
    const res = await fetch("/api/user/update", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(user),
    });
    if (res.ok) {
      alert("✅ Profile records updated successfully.");
      window.location.reload();
    }
  };

  // Cambiar contraseña
  const handlePasswordChange = async (e) => {
    e.preventDefault();
    if (passwords.new !== passwords.confirm) {
      return alert("❌ Validation Error: New password entries do not match.");
    }
    const res = await fetch("/api/user/password", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        currentPassword: passwords.current,
        newPassword: passwords.new,
      }),
    });
    if (res.ok) {
      alert("✅ Security credentials mutated successfully.");
      setPasswords({ current: "", new: "", confirm: "" });
    } else {
      const error = await res.json().catch(() => ({}));
      alert(`❌ Security Rejection: ${error.error || "Failed to change password"}`);
    }
  };

  // Añadir o sustituir tarjeta en Stripe
  const handleSetupOrChangeCard = async () => {
    try {
      setProcessingCard(true);
      const res = await fetch("/api/stripe/setup-card", { method: "POST" });
      const data = await res.json();
      if (res.ok && data.url) {
        window.location.href = data.url;
      } else {
        alert(`❌ Error: ${data.error || "Unable to connect to payment gateway."}`);
        setProcessingCard(false);
      }
    } catch (error) {
      console.error("Setup card error:", error);
      alert("❌ Connection error while redirecting to Stripe.");
      setProcessingCard(false);
    }
  };

  // Eliminar tarjeta guardada en Stripe
  const handleRemoveCard = async () => {
    if (!card) return;
    if (!confirm("Are you sure you want to remove your saved payment card?")) return;
    try {
      setProcessingCard(true);
      const res = await fetch("/api/stripe/payment-method", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentMethodId: card.id }),
      });
      if (res.ok) {
        setCard(null);
        setCardBanner(false);
        alert("✅ Payment method removed successfully.");
      } else {
        const err = await res.json().catch(() => ({}));
        alert(`❌ Error: ${err.error || "Failed to remove card."}`);
      }
    } catch (error) {
      console.error("Remove card error:", error);
      alert("❌ Connection error while removing card.");
    } finally {
      setProcessingCard(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-3 max-w-5xl mx-auto font-sans">
        <span className="inline-block animate-spin rounded-full h-7 w-7 border-2 border-amber-400 border-t-transparent" />
        <span className="text-xs text-slate-400 font-mono tracking-widest uppercase">
          Querying secure account profile...
        </span>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto animate-fade-in pb-14 font-sans">
      {/* CABECERA INSTITUTIONAL COMMAND CENTER */}
      <header className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#07162C] via-[#0B2142] to-[#07162C] border border-blue-400/25 p-5 sm:p-6 shadow-[0_16px_40px_rgba(2,12,27,0.5)]">
        {/* Línea superior luminosa */}
        <div className="absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-amber-400/75 to-transparent pointer-events-none" />

        {/* Cuadrícula técnica sutil */}
        <div
          className="absolute inset-0 opacity-[0.05] pointer-events-none"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(148, 163, 184, 0.5) 1px, transparent 1px), linear-gradient(to bottom, rgba(148, 163, 184, 0.5) 1px, transparent 1px)",
            backgroundSize: "32px 32px",
          }}
        />

        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 mb-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-blue-300">
                Investor Identity &amp; Vault
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl md:text-3xl font-[900] tracking-tight text-white uppercase italic">
              Account{" "}
              <span className="bg-gradient-to-r from-amber-200 via-amber-400 to-amber-500 bg-clip-text text-transparent">
                Settings
              </span>
            </h1>
            <p className="text-xs text-slate-300/90 mt-1 font-medium">
              Manage your investor profile, Stripe billing vault, and security credentials.
            </p>
          </div>

          <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/[0.04] border border-white/10 text-[11px] font-bold text-slate-200 self-start sm:self-center">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            <span>256-Bit Encrypted Session</span>
          </div>
        </div>
      </header>

      {/* NOTIFICACIÓN DE TARJETA GUARDADA TRAS VOLVER DE STRIPE */}
      {cardBanner && (
        <div className="p-4 bg-emerald-500/15 border border-emerald-400/40 rounded-2xl flex items-center justify-between text-xs font-bold text-emerald-700 dark:text-emerald-300 shadow-sm">
          <span>✅ Your payment card has been saved securely for future purchases.</span>
          <button
            onClick={() => setCardBanner(false)}
            className="text-emerald-700 dark:text-emerald-300 hover:opacity-75 font-black ml-4 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* GRID PRINCIPAL DE 2 COLUMNAS EN ESCRITORIO */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* COLUMNA IZQUIERDA (5 cols): IDENTITY CREDENTIALS & AVATAR */}
        <div className="lg:col-span-5 relative overflow-hidden bg-white dark:bg-gradient-to-b dark:from-[#0E1E36] dark:to-[#091426] border border-slate-200 dark:border-blue-400/20 rounded-2xl p-6 sm:p-7 shadow-[0_14px_35px_rgba(2,12,27,0.4)]">
          <div className="absolute inset-x-6 top-0 h-[2px] bg-gradient-to-r from-transparent via-amber-400 to-transparent opacity-80" />

          {/* AVATAR UPLOAD SECTION */}
          <div className="flex flex-col items-center text-center pb-6 border-b border-slate-200 dark:border-white/10 mb-6">
            <div className="relative group">
              {/* Halo luminoso alrededor del avatar */}
              <div className="absolute -inset-1 rounded-full bg-gradient-to-tr from-blue-500 via-cyan-400 to-amber-400 opacity-70 blur-sm group-hover:opacity-100 transition-opacity" />
              <div className="relative w-24 h-24 rounded-full bg-slate-100 dark:bg-[#050E1D] border-2 border-white/20 overflow-hidden shadow-inner flex items-center justify-center">
                {user.image ? (
                  <img src={user.image} alt="Profile avatar" className="w-full h-full object-cover" />
                ) : (
                  <Icons.User />
                )}
              </div>

              {/* Botón flotante de cámara */}
              <label
                title="Upload New Photo"
                className="absolute bottom-0 right-0 p-2 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-lg border-2 border-[#091426] cursor-pointer transition-transform hover:scale-105"
              >
                <Icons.Camera />
                <input
                  type="file"
                  hidden
                  disabled={uploading}
                  onChange={handleFileUpload}
                  accept="image/png, image/jpeg, image/webp"
                />
              </label>
            </div>

            {user.name && (
              <h2 className="mt-3.5 text-base font-black text-slate-900 dark:text-white tracking-tight">
                {user.name}
              </h2>
            )}
            {user.country && (
              <span className="text-[11px] font-bold uppercase tracking-widest text-amber-600 dark:text-amber-400 mt-0.5">
                {user.country}
              </span>
            )}

            <label className="mt-3 text-[11px] font-extrabold tracking-wider uppercase text-blue-600 dark:text-blue-300 hover:text-amber-400 cursor-pointer transition-colors">
              {uploading ? "Processing Image..." : "Change Profile Photo"}
              <input
                type="file"
                hidden
                disabled={uploading}
                onChange={handleFileUpload}
                accept="image/png, image/jpeg, image/webp"
              />
            </label>
            <span className="text-[10px] text-slate-400 font-mono mt-1 uppercase tracking-wider">
              Auto-optimized 256×256 JPEG
            </span>
          </div>

          {/* PROFILE INFORMATION FORM */}
          <form onSubmit={handleUpdateInfo} className="space-y-4">
            <div>
              <label className="block text-[10px] font-extrabold uppercase tracking-widest text-slate-500 dark:text-slate-400 mb-1.5">
                Full Name
              </label>
              <input
                type="text"
                value={user.name}
                onChange={(e) => setUser({ ...user, name: e.target.value })}
                placeholder="Your full name"
                className="w-full bg-slate-50 dark:bg-slate-800/90 border border-slate-300 dark:border-blue-400/30 text-slate-900 dark:text-white rounded-xl px-4 py-2.5 text-xs sm:text-sm font-semibold focus:outline-none focus:border-amber-400 transition-colors"
              />
            </div>

            <div>
              <label className="block text-[10px] font-extrabold uppercase tracking-widest text-slate-500 dark:text-slate-400 mb-1.5">
                Country Base
              </label>
              <input
                type="text"
                value={user.country}
                onChange={(e) => setUser({ ...user, country: e.target.value })}
                placeholder="e.g. Spain, United States, Norway"
                className="w-full bg-slate-50 dark:bg-slate-800/90 border border-slate-300 dark:border-blue-400/30 text-slate-900 dark:text-white rounded-xl px-4 py-2.5 text-xs sm:text-sm font-semibold focus:outline-none focus:border-amber-400 transition-colors"
              />
            </div>

            <button
              type="submit"
              className="w-full mt-2 py-3 bg-gradient-to-r from-amber-300 via-amber-400 to-amber-500 hover:from-amber-200 hover:to-amber-400 text-slate-950 text-xs font-black tracking-widest uppercase rounded-xl transition-all shadow-[0_6px_20px_rgba(251,191,36,0.3)] hover:shadow-[0_8px_25px_rgba(251,191,36,0.5)] cursor-pointer"
            >
              Save Profile Ledger
            </button>
          </form>
        </div>

        {/* COLUMNA DERECHA (7 cols): STRIPE BILLING + SECURITY LAYER */}
        <div className="lg:col-span-7 space-y-6">
          {/* SECTION 2: PAYMENT METHOD & BILLING (STRIPE) */}
          <div className="relative overflow-hidden bg-white dark:bg-gradient-to-b dark:from-[#0E1E36] dark:to-[#091426] border border-slate-200 dark:border-blue-400/20 rounded-2xl p-6 sm:p-7 shadow-[0_14px_35px_rgba(2,12,27,0.4)]">
            <div className="absolute inset-x-6 top-0 h-[2px] bg-gradient-to-r from-transparent via-blue-400 to-transparent opacity-80" />

            <div className="mb-5 flex items-start justify-between gap-3">
              <div>
                <h3 className="text-xs font-black tracking-[0.18em] text-slate-900 dark:text-white uppercase flex items-center gap-2.5">
                  <Icons.CreditCard /> Payment Method &amp; Billing
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-300/90 mt-1">
                  Your card is securely vaulted via Stripe for one-click module upgrades and renewals.
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-blue-500/10 border border-blue-400/25 text-[10px] font-extrabold uppercase tracking-wider text-blue-600 dark:text-blue-300 shrink-0">
                Stripe Vault
              </span>
            </div>

            {loadingCard ? (
              <div className="py-6 text-xs text-slate-400 font-mono flex items-center gap-2">
                <span className="inline-block w-3.5 h-3.5 border-2 border-blue-400 border-t-transparent rounded-full animate-spin" />
                Checking vaulted payment methods...
              </div>
            ) : card ? (
              <div className="space-y-4">
                {/* REPRESENTACIÓN VISUAL ESTILO TARJETA FINTECH */}
                <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#061326] via-[#0E274D] to-[#040C1A] border border-amber-400/35 p-5 shadow-lg">
                  <div className="absolute -right-10 -bottom-10 w-40 h-40 rounded-full bg-amber-400/10 blur-2xl pointer-events-none" />
                  <div className="flex items-center justify-between mb-5">
                    <Icons.Chip />
                    <span className="px-3 py-1 rounded-lg bg-amber-400/15 border border-amber-400/35 text-xs font-black uppercase text-amber-300 tracking-widest">
                      {card.brand}
                    </span>
                  </div>

                  <p className="text-base sm:text-lg font-black text-white font-mono tracking-[0.18em]">
                    •••• •••• •••• {card.last4}
                  </p>

                  <div className="mt-4 flex items-center justify-between text-[11px] text-slate-300 font-mono">
                    <span>OURIOS ANALYTICS MEMBER</span>
                    <span>
                      EXP{" "}
                      <strong className="text-white">
                        {String(card.expMonth).padStart(2, "0")}/{card.expYear}
                      </strong>
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={handleSetupOrChangeCard}
                    disabled={processingCard}
                    className="px-4 py-2 rounded-xl text-xs font-extrabold uppercase tracking-wider bg-slate-100 dark:bg-slate-800 hover:bg-amber-400 text-slate-800 dark:text-slate-200 hover:text-slate-950 border border-slate-200 dark:border-white/10 transition-all cursor-pointer disabled:opacity-50"
                  >
                    {processingCard ? "Wait..." : "Change Card"}
                  </button>
                  <button
                    type="button"
                    onClick={handleRemoveCard}
                    disabled={processingCard}
                    className="px-4 py-2 rounded-xl text-xs font-extrabold uppercase tracking-wider bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/25 hover:bg-rose-500 hover:text-white transition-all cursor-pointer disabled:opacity-50"
                  >
                    Remove Card
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-50 dark:bg-[#050F1E]/80 p-5 rounded-2xl border border-dashed border-slate-300 dark:border-blue-400/30">
                <div>
                  <span className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                    No payment card saved on file
                  </span>
                  <span className="block text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Add a card now to enable instant access to premium shipping &amp; Excel modules.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleSetupOrChangeCard}
                  disabled={processingCard}
                  className="px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider bg-blue-600 hover:bg-blue-500 text-white transition-all shadow-md shadow-blue-600/25 cursor-pointer disabled:opacity-50 shrink-0"
                >
                  {processingCard ? "Redirecting..." : "+ Add Card"}
                </button>
              </div>
            )}
          </div>

          {/* SECTION 3: SECURITY LAYER */}
          <div className="relative overflow-hidden bg-white dark:bg-gradient-to-b dark:from-[#0E1E36] dark:to-[#091426] border border-slate-200 dark:border-blue-400/20 rounded-2xl p-6 sm:p-7 shadow-[0_14px_35px_rgba(2,12,27,0.4)]">
            <div className="absolute inset-x-6 top-0 h-[2px] bg-gradient-to-r from-transparent via-rose-400 to-transparent opacity-80" />

            <div className="mb-5">
              <h3 className="text-xs font-black tracking-[0.18em] text-slate-900 dark:text-white uppercase flex items-center gap-2.5">
                <Icons.Shield /> Security Layer (Credentials)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-300/90 mt-1">
                Update your account password regularly to keep your institutional data protected.
              </p>
            </div>

            <form onSubmit={handlePasswordChange} className="space-y-4">
              <div>
                <label className="block text-[10px] font-extrabold uppercase tracking-widest text-slate-500 dark:text-slate-400 mb-1.5">
                  Current Active Password
                </label>
                <input
                  type="password"
                  required
                  value={passwords.current}
                  onChange={(e) => setPasswords({ ...passwords, current: e.target.value })}
                  placeholder="••••••••••••"
                  className="w-full bg-slate-50 dark:bg-slate-800/90 border border-slate-300 dark:border-blue-400/30 text-slate-900 dark:text-white rounded-xl px-4 py-2.5 text-xs sm:text-sm font-semibold focus:outline-none focus:border-rose-400 transition-colors"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-extrabold uppercase tracking-widest text-slate-500 dark:text-slate-400 mb-1.5">
                    New Password
                  </label>
                  <input
                    type="password"
                    required
                    value={passwords.new}
                    onChange={(e) => setPasswords({ ...passwords, new: e.target.value })}
                    placeholder="••••••••••••"
                    className="w-full bg-slate-50 dark:bg-slate-800/90 border border-slate-300 dark:border-blue-400/30 text-slate-900 dark:text-white rounded-xl px-4 py-2.5 text-xs sm:text-sm font-semibold focus:outline-none focus:border-rose-400 transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-extrabold uppercase tracking-widest text-slate-500 dark:text-slate-400 mb-1.5">
                    Confirm New Password
                  </label>
                  <input
                    type="password"
                    required
                    value={passwords.confirm}
                    onChange={(e) => setPasswords({ ...passwords, confirm: e.target.value })}
                    placeholder="••••••••••••"
                    className="w-full bg-slate-50 dark:bg-slate-800/90 border border-slate-300 dark:border-blue-400/30 text-slate-900 dark:text-white rounded-xl px-4 py-2.5 text-xs sm:text-sm font-semibold focus:outline-none focus:border-rose-400 transition-colors"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full mt-2 py-3 bg-rose-600 hover:bg-rose-500 text-white text-xs font-black tracking-widest uppercase rounded-xl transition-all shadow-md shadow-rose-600/20 cursor-pointer"
              >
                Change Password
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}