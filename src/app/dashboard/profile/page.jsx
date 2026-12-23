// src/app/dashboard/profile/page.jsx
"use client";
import { useEffect, useState } from "react";
import { useLanguage } from "@/context/LanguageContext";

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
  Users: () => (
    <svg className="w-5 h-5 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z" />
    </svg>
  ),
  Copy: () => (
    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M15.666 3.888A2.25 2.25 0 0013.5 2.25h-3c-1.03 0-1.9.693-2.166 1.638m7.332 0c.055.194.084.4.084.612v0a.75.75 0 01-.75.75H9a.75.75 0 01-.75-.75v0c0-.212.03-.418.084-.612m7.332 0c.646.049 1.288.11 1.927.184 1.1.128 1.907 1.077 1.907 2.185V19.5a2.25 2.25 0 01-2.25 2.25H6.75A2.25 2.25 0 014.5 19.5V6.257c0-1.108.806-2.057 1.907-2.185a48.208 48.208 0 011.927-.184" />
    </svg>
  ),
};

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

function formatMoney(amount, currency = "USD") {
  const num = Number(amount || 0);
  const code = String(currency || "USD").trim().toUpperCase();
  if (code === "EUR") return `€${num.toFixed(2)}`;
  if (code === "GBP") return `£${num.toFixed(2)}`;
  if (code === "USD") return `$${num.toFixed(2)}`;
  return `${num.toFixed(2)} ${code}`;
}

export default function ProfilePage() {
  const { lang, t } = useLanguage();
  const P = t.profilePage;
  const isEs = lang === "es";

  const [user, setUser] = useState({ name: "", country: "", image: "" });
  const [passwords, setPasswords] = useState({ current: "", new: "", confirm: "" });
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);

  const [card, setCard] = useState(null);
  const [loadingCard, setLoadingCard] = useState(true);
  const [processingCard, setProcessingCard] = useState(false);
  const [cardBanner, setCardBanner] = useState(false);

  const [affiliateData, setAffiliateData] = useState(null);
  const [copiedCode, setCopiedCode] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("card_updated") === "true") {
        setCardBanner(true);
        window.history.replaceState({}, "", window.location.pathname);
      }
    }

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

    const loadPaymentMethod = fetch("/api/stripe/payment-method")
      .then((res) => (res.ok ? res.json() : { paymentMethod: null }))
      .then((data) => {
        setCard(data.paymentMethod || null);
      })
      .catch((err) => console.error("Error loading payment method:", err))
      .finally(() => setLoadingCard(false));

    const loadAffiliate = fetch("/api/user/affiliate")
      .then((res) => (res.ok ? res.json() : { isAffiliate: false }))
      .then((data) => {
        if (data?.isAffiliate) {
          setAffiliateData(data);
        }
      })
      .catch((err) => console.error("Error loading affiliate data:", err));

    Promise.all([loadProfile, loadPaymentMethod, loadAffiliate]).finally(() => {
      setLoading(false);
    });
  }, []);

  const handleCopyAffiliateCode = async () => {
    const code = affiliateData?.affiliate?.code;
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch (err) {
      console.error("Could not copy code:", err);
    }
  };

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
        alert(P.alertAvatarOk);
        window.location.reload();
      } else {
        const errData = await res.json().catch(() => null);
        alert(errData?.error ? `❌ ${errData.error}` : P.alertAvatarErr);
      }
    } catch (err) {
      console.error("Error during file upload:", err);
      alert(P.alertAvatarUnexpected);
    } finally {
      setUploading(false);
    }
  };

  const handleUpdateInfo = async (e) => {
    e.preventDefault();
    const res = await fetch("/api/user/update", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(user),
    });
    if (res.ok) {
      alert(P.alertProfileOk);
      window.location.reload();
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    if (passwords.new !== passwords.confirm) {
      return alert(P.alertPassMismatch);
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
      alert(P.alertPassOk);
      setPasswords({ current: "", new: "", confirm: "" });
    } else {
      const error = await res.json().catch(() => ({}));
      alert(`${P.alertPassErr} ${error.error || P.alertPassDefaultErr}`);
    }
  };

  const handleSetupOrChangeCard = async () => {
    try {
      setProcessingCard(true);
      const res = await fetch("/api/stripe/setup-card", { method: "POST" });
      const data = await res.json();
      if (res.ok && data.url) {
        window.location.href = data.url;
      } else {
        alert(`❌ ${data.error || P.alertCardGatewayErr}`);
        setProcessingCard(false);
      }
    } catch (error) {
      console.error("Setup card error:", error);
      alert(P.alertCardRedirectErr);
      setProcessingCard(false);
    }
  };

  const handleRemoveCard = async () => {
    if (!card) return;
    if (!confirm(P.confirmRemoveCard)) return;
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
        alert(P.alertCardRemoved);
      } else {
        const err = await res.json().catch(() => ({}));
        alert(`❌ ${err.error || P.alertCardRemoveErr}`);
      }
    } catch (error) {
      console.error("Remove card error:", error);
      alert(P.alertCardRemoveConnErr);
    } finally {
      setProcessingCard(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-3 max-w-5xl mx-auto font-sans">
        <span className="inline-block animate-spin rounded-full h-7 w-7 border-2 border-amber-400 border-t-transparent" />
        <span className="text-xs text-slate-400 font-mono tracking-widest uppercase">
          {P.loadingText}
        </span>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto animate-fade-in pb-14 font-sans">
      {/* CABECERA INSTITUTIONAL COMMAND CENTER */}
      <header className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#07162C] via-[#0B2142] to-[#07162C] border border-blue-400/25 p-5 sm:p-6 shadow-[0_16px_40px_rgba(2,12,27,0.5)]">
        <div className="absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-amber-400/75 to-transparent pointer-events-none" />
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
                {P.badge}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl md:text-3xl font-[900] tracking-tight text-white uppercase italic">
              {P.titleStart}{" "}
              <span className="bg-gradient-to-r from-amber-200 via-amber-400 to-amber-500 bg-clip-text text-transparent">
                {P.titleHighlight}
              </span>
            </h1>
            <p className="text-xs text-slate-300/90 mt-1 font-medium">
              {P.subtitle}
            </p>
          </div>
          <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/[0.04] border border-white/10 text-[11px] font-bold text-slate-200 self-start sm:self-center">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            <span>{P.encryptedBadge}</span>
          </div>
        </div>
      </header>

      {/* NOTIFICACIÓN DE TARJETA GUARDADA TRAS VOLVER DE STRIPE */}
      {cardBanner && (
        <div className="p-4 bg-emerald-500/15 border border-emerald-400/40 rounded-2xl flex items-center justify-between text-xs font-bold text-emerald-700 dark:text-emerald-300 shadow-sm">
          <span>{P.cardSavedBanner}</span>
          <button
            type="button"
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
              <div className="absolute -inset-1 rounded-full bg-gradient-to-tr from-blue-500 via-cyan-400 to-amber-400 opacity-70 blur-sm group-hover:opacity-100 transition-opacity" />
              <div className="relative w-24 h-24 rounded-full bg-slate-100 dark:bg-[#050E1D] border-2 border-white/20 overflow-hidden shadow-inner flex items-center justify-center">
                {user.image ? (
                  <img src={user.image} alt="Profile avatar" className="w-full h-full object-cover" />
                ) : (
                  <Icons.User />
                )}
              </div>
              <label
                title={P.uploadPhotoTitle}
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
              {uploading ? P.processingImage : P.changePhoto}
              <input
                type="file"
                hidden
                disabled={uploading}
                onChange={handleFileUpload}
                accept="image/png, image/jpeg, image/webp"
              />
            </label>
            <span className="text-[10px] text-slate-400 font-mono mt-1 uppercase tracking-wider">
              {P.autoOptimized}
            </span>
          </div>

          {/* PROFILE INFORMATION FORM */}
          <form onSubmit={handleUpdateInfo} className="space-y-4">
            <div>
              <label className="block text-[10px] font-extrabold uppercase tracking-widest text-slate-500 dark:text-slate-400 mb-1.5">
                {P.fullNameLabel}
              </label>
              <input
                type="text"
                value={user.name}
                onChange={(e) => setUser({ ...user, name: e.target.value })}
                placeholder={P.fullNamePlaceholder}
                className="w-full bg-slate-50 dark:bg-slate-800/90 border border-slate-300 dark:border-blue-400/30 text-slate-900 dark:text-white rounded-xl px-4 py-2.5 text-xs sm:text-sm font-semibold focus:outline-none focus:border-amber-400 transition-colors"
              />
            </div>
            <div>
              <label className="block text-[10px] font-extrabold uppercase tracking-widest text-slate-500 dark:text-slate-400 mb-1.5">
                {P.countryLabel}
              </label>
              <input
                type="text"
                value={user.country}
                onChange={(e) => setUser({ ...user, country: e.target.value })}
                placeholder={P.countryPlaceholder}
                className="w-full bg-slate-50 dark:bg-slate-800/90 border border-slate-300 dark:border-blue-400/30 text-slate-900 dark:text-white rounded-xl px-4 py-2.5 text-xs sm:text-sm font-semibold focus:outline-none focus:border-amber-400 transition-colors"
              />
            </div>
            <button
              type="submit"
              className="w-full mt-2 py-3 bg-gradient-to-r from-amber-300 via-amber-400 to-amber-500 hover:from-amber-200 hover:to-amber-400 text-slate-950 text-xs font-black tracking-widest uppercase rounded-xl transition-all shadow-[0_6px_20px_rgba(251,191,36,0.3)] hover:shadow-[0_8px_25px_rgba(251,191,36,0.5)] cursor-pointer"
            >
              {P.saveProfileBtn}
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
                  <Icons.CreditCard /> {P.billingTitle}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-300/90 mt-1">
                  {P.billingSubtitle}
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-blue-500/10 border border-blue-400/25 text-[10px] font-extrabold uppercase tracking-wider text-blue-600 dark:text-blue-300 shrink-0">
                Stripe Vault
              </span>
            </div>

            {loadingCard ? (
              <div className="py-6 text-xs text-slate-400 font-mono flex items-center gap-2">
                <span className="inline-block w-3.5 h-3.5 border-2 border-blue-400 border-t-transparent rounded-full animate-spin" />
                {P.checkingVault}
              </div>
            ) : card ? (
              <div className="space-y-4">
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
                    <span>{P.memberBadge}</span>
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
                    {processingCard ? P.waitBtn : P.changeCardBtn}
                  </button>
                  <button
                    type="button"
                    onClick={handleRemoveCard}
                    disabled={processingCard}
                    className="px-4 py-2 rounded-xl text-xs font-extrabold uppercase tracking-wider bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/25 hover:bg-rose-500 hover:text-white transition-all cursor-pointer disabled:opacity-50"
                  >
                    {P.removeCardBtn}
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-50 dark:bg-[#050F1E]/80 p-5 rounded-2xl border border-dashed border-slate-300 dark:border-blue-400/30">
                <div>
                  <span className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                    {P.noCardTitle}
                  </span>
                  <span className="block text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {P.noCardSubtitle}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleSetupOrChangeCard}
                  disabled={processingCard}
                  className="px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider bg-blue-600 hover:bg-blue-500 text-white transition-all shadow-md shadow-blue-600/25 cursor-pointer disabled:opacity-50 shrink-0"
                >
                  {processingCard ? P.redirectingBtn : P.addCardBtn}
                </button>
              </div>
            )}
          </div>

          {/* SECTION 3: SECURITY LAYER */}
          <div className="relative overflow-hidden bg-white dark:bg-gradient-to-b dark:from-[#0E1E36] dark:to-[#091426] border border-slate-200 dark:border-blue-400/20 rounded-2xl p-6 sm:p-7 shadow-[0_14px_35px_rgba(2,12,27,0.4)]">
            <div className="absolute inset-x-6 top-0 h-[2px] bg-gradient-to-r from-transparent via-rose-400 to-transparent opacity-80" />
            <div className="mb-5">
              <h3 className="text-xs font-black tracking-[0.18em] text-slate-900 dark:text-white uppercase flex items-center gap-2.5">
                <Icons.Shield /> {P.securityTitle}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-300/90 mt-1">
                {P.securitySubtitle}
              </p>
            </div>
            <form onSubmit={handlePasswordChange} className="space-y-4">
              <div>
                <label className="block text-[10px] font-extrabold uppercase tracking-widest text-slate-500 dark:text-slate-400 mb-1.5">
                  {P.currentPassLabel}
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
                    {P.newPassLabel}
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
                    {P.confirmPassLabel}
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
                {P.changePassBtn}
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* SECTION 4: APARTADO DE AFILIADOS (SOLO VISIBLE SI EL USUARIO ES AFILIADO) */}
      {affiliateData?.isAffiliate && (
        <div className="relative overflow-hidden bg-white dark:bg-gradient-to-b dark:from-[#0E1E36] dark:to-[#091426] border border-slate-200 dark:border-emerald-400/30 rounded-2xl p-6 sm:p-7 shadow-[0_14px_35px_rgba(2,12,27,0.4)] space-y-6">
          <div className="absolute inset-x-6 top-0 h-[2px] bg-gradient-to-r from-transparent via-emerald-400 to-transparent opacity-80" />

          {/* Cabecera y código */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-white/10 pb-5">
            <div>
              <h3 className="text-xs font-black tracking-[0.18em] text-slate-900 dark:text-white uppercase flex items-center gap-2.5">
                <Icons.Users />
                {isEs ? "Programa de Afiliados" : "Affiliate Program"}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-300/90 mt-1">
                {isEs
                  ? `Tu código ofrece ${affiliateData.affiliate.discountPct}% de descuento y te genera un ${affiliateData.affiliate.commissionPct}% de comisión en cada compra y renovación.`
                  : `Your code gives ${affiliateData.affiliate.discountPct}% off and earns you ${affiliateData.affiliate.commissionPct}% commission on every purchase and renewal.`}
              </p>
            </div>

            <div className="flex items-center gap-2 self-start sm:self-center shrink-0">
              <span
                translate="no"
                className="notranslate px-3.5 py-2 rounded-xl bg-emerald-500/10 border border-emerald-400/40 font-mono font-black text-sm text-emerald-700 dark:text-emerald-300 tracking-wider"
              >
                {affiliateData.affiliate.code}
              </span>
              <button
                type="button"
                onClick={handleCopyAffiliateCode}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-emerald-400 text-slate-700 dark:text-slate-200 hover:text-slate-950 border border-slate-200 dark:border-white/10 text-xs font-extrabold uppercase tracking-wider transition-all cursor-pointer"
              >
                <Icons.Copy />
                <span>
                  {copiedCode
                    ? isEs
                      ? "Copiado"
                      : "Copied"
                    : isEs
                    ? "Copiar"
                    : "Copy"}
                </span>
              </button>
            </div>
          </div>

          {/* 4 Tarjetas de resumen */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="bg-slate-50 dark:bg-[#050F1E]/80 border border-slate-200 dark:border-white/10 rounded-xl p-4 text-center">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                {isEs ? "Usos totales" : "Total uses"}
              </span>
              <span className="text-xl font-black font-mono text-slate-900 dark:text-white tabular-nums">
                {affiliateData.totals.total_uses}
              </span>
            </div>
            <div className="bg-slate-50 dark:bg-[#050F1E]/80 border border-slate-200 dark:border-white/10 rounded-xl p-4 text-center">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                {isEs ? "Ventas generadas" : "Sales generated"}
              </span>
              <span className="text-xl font-black font-mono text-slate-900 dark:text-white tabular-nums">
                {formatMoney(affiliateData.totals.total_sales)}
              </span>
            </div>
            <div className="bg-amber-500/10 border border-amber-400/30 rounded-xl p-4 text-center">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300 mb-1">
                {isEs ? "Comisión pendiente" : "Pending commission"}
              </span>
              <span className="text-xl font-black font-mono text-amber-700 dark:text-amber-300 tabular-nums">
                {formatMoney(affiliateData.totals.pending_commission)}
              </span>
            </div>
            <div className="bg-emerald-500/10 border border-emerald-400/30 rounded-xl p-4 text-center">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300 mb-1">
                {isEs ? "Comisión pagada" : "Paid commission"}
              </span>
              <span className="text-xl font-black font-mono text-emerald-700 dark:text-emerald-300 tabular-nums">
                {formatMoney(affiliateData.totals.paid_commission)}
              </span>
            </div>
          </div>

          {/* Desglose por meses */}
          <div>
            <h4 className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
              {isEs ? "Comisiones generadas por mes" : "Commissions earned by month"}
            </h4>
            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-white/10">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100 dark:bg-[#050E1C] border-b border-slate-200 dark:border-white/10 text-[10px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    <th className="py-3 px-4">{isEs ? "Mes" : "Month"}</th>
                    <th className="py-3 px-4 text-right">{isEs ? "Usos" : "Uses"}</th>
                    <th className="py-3 px-4 text-right">{isEs ? "Ventas" : "Sales"}</th>
                    <th className="py-3 px-4 text-right">{isEs ? "Comisión" : "Commission"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-white/10 font-mono tabular-nums">
                  {affiliateData.monthly.length === 0 ? (
                    <tr>
                      <td
                        colSpan={4}
                        className="py-6 px-4 text-center font-sans text-xs text-slate-500 dark:text-slate-400"
                      >
                        {isEs
                          ? "Todavía no hay compras registradas con tu código."
                          : "No purchases recorded with your code yet."}
                      </td>
                    </tr>
                  ) : (
                    affiliateData.monthly.map((row) => (
                      <tr
                        key={row.month}
                        className="hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-colors"
                      >
                        <td className="py-3 px-4 font-bold text-slate-900 dark:text-white">
                          {row.month}
                        </td>
                        <td className="py-3 px-4 text-right text-slate-700 dark:text-slate-200">
                          {row.uses}
                        </td>
                        <td className="py-3 px-4 text-right text-slate-700 dark:text-slate-200">
                          {formatMoney(row.sales_total, row.currency)}
                        </td>
                        <td className="py-3 px-4 text-right font-black text-emerald-700 dark:text-emerald-300">
                          {formatMoney(row.commission_total, row.currency)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Historial de transferencias recibidas */}
          <div>
            <h4 className="text-[10px] font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400 mb-2">
              {isEs ? "Transferencias recibidas" : "Payouts received"}
            </h4>
            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-white/10">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100 dark:bg-[#050E1C] border-b border-slate-200 dark:border-white/10 text-[10px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    <th className="py-3 px-4">{isEs ? "Fecha" : "Date"}</th>
                    <th className="py-3 px-4">{isEs ? "Referencia" : "Reference"}</th>
                    <th className="py-3 px-4 text-right">{isEs ? "Importe" : "Amount"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-white/10">
                  {!affiliateData.payouts || affiliateData.payouts.length === 0 ? (
                    <tr>
                      <td
                        colSpan={3}
                        className="py-6 px-4 text-center text-xs text-slate-500 dark:text-slate-400"
                      >
                        {isEs
                          ? "Aún no se han registrado transferencias."
                          : "No payouts recorded yet."}
                      </td>
                    </tr>
                  ) : (
                    affiliateData.payouts.map((p) => (
                      <tr
                        key={p.id}
                        className="hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-colors"
                      >
                        <td className="py-3 px-4 font-mono text-slate-700 dark:text-slate-300">
                          {String(p.paid_at).slice(0, 10)}
                        </td>
                        <td className="py-3 px-4 text-slate-600 dark:text-slate-400">
                          {p.note || "-"}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-black text-emerald-700 dark:text-emerald-300">
                          {formatMoney(p.amount, p.currency)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}