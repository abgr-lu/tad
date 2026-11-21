// src/app/dashboard/profile/page.jsx
"use client";

import { useEffect, useState } from "react";

// Iconos SVG profesionales
const Icons = {
  User: () => (
    <svg className="w-8 h-8 text-slate-400 dark:text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
    </svg>
  ),
  CreditCard: () => (
    <svg className="w-5 h-5 text-blue-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 8.25h19.5M2.25 9h19.5m-16.5 5.25h6m-6 2.25h3m-3.75 3h15a2.25 2.25 0 002.25-2.25V6.75A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25v10.5A2.25 2.25 0 004.5 19.5z" />
    </svg>
  ),
  Shield: () => (
    <svg className="w-5 h-5 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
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
        // Limpiar el parámetro de la URL sin recargar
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
      <div className="flex flex-col items-center justify-center py-20 gap-2 max-w-xl mx-auto font-sans">
        <span className="inline-block animate-spin rounded-full h-5 w-5 border-2 border-slate-400 dark:border-slate-600 border-t-transparent" />
        <span className="text-xs text-slate-400 dark:text-slate-500 font-mono tracking-wider uppercase">
          Querying secure account profiles...
        </span>
      </div>
    );
  }

  return (
    <div className="space-y-8 max-w-xl mx-auto animate-fade-in pb-12">
      {/* HEADER SECTION */}
      <header className="border-b border-slate-200 dark:border-slate-800 pb-5">
        <h1 className="text-2xl font-[900] tracking-tighter text-slate-900 dark:text-white uppercase italic">
          Account Settings
        </h1>
      </header>

      {/* NOTIFICACIÓN DE TARJETA GUARDADA TRAS VOLVER DE STRIPE */}
      {cardBanner && (
        <div className="p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-xl flex items-center justify-between text-xs font-bold text-emerald-600 dark:text-emerald-400">
          <span>✅ Your payment card has been saved securely for future purchases.</span>
          <button
            onClick={() => setCardBanner(false)}
            className="text-emerald-600 dark:text-emerald-400 hover:opacity-75 font-black ml-4 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* SECTION 1: IDENTITY CREDENTIALS & AVATAR MATRIX */}
      <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl p-8 shadow-sm">
        {/* AVATAR UPLOAD SECTION */}
        <div className="flex flex-col items-center text-center pb-6 border-b border-slate-100 dark:border-slate-800 mb-6">
          <div className="w-24 h-24 rounded-full bg-slate-100 dark:bg-slate-900 border-2 border-blue-500/30 overflow-hidden shadow-inner flex items-center justify-center relative">
            {user.image ? (
              <img src={user.image} alt="Profile avatar" className="w-full h-full object-cover" />
            ) : (
              <Icons.User />
            )}
          </div>

          <label className="mt-4 text-xs font-black tracking-wider uppercase text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 cursor-pointer transition-colors">
            {uploading ? "Processing Image..." : "Upload New Photo"}
            <input
              type="file"
              hidden
              disabled={uploading}
              onChange={handleFileUpload}
              accept="image/png, image/jpeg, image/webp"
            />
          </label>
          <span className="text-[10px] text-slate-400 dark:text-slate-500 font-mono mt-1 uppercase tracking-wider">
            Optimized automatically for high performance
          </span>
        </div>

        {/* PROFILE INFORMATION FORM */}
        <form onSubmit={handleUpdateInfo} className="space-y-4">
          <div>
            <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1.5">
              Full Name
            </label>
            <input
              type="text"
              value={user.name}
              onChange={(e) => setUser({ ...user, name: e.target.value })}
              className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-xl px-4 py-3 text-xs font-bold tracking-tight focus:outline-none focus:border-blue-500 transition-colors"
            />
          </div>

          <div>
            <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1.5">
              Country Base
            </label>
            <input
              type="text"
              value={user.country}
              onChange={(e) => setUser({ ...user, country: e.target.value })}
              className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-xl px-4 py-3 text-xs font-bold tracking-tight focus:outline-none focus:border-blue-500 transition-colors"
            />
          </div>

          <button
            type="submit"
            className="w-full mt-2 py-3.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-black tracking-widest uppercase rounded-xl transition-all shadow-sm cursor-pointer"
          >
            Save Profile Ledger
          </button>
        </form>
      </div>

      {/* SECTION 2: PAYMENT METHOD & BILLING (STRIPE) */}
      <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 border-t-4 border-t-blue-500 rounded-xl p-8 shadow-sm">
        <div className="mb-6">
          <h3 className="text-xs font-black tracking-[0.2em] text-slate-900 dark:text-white uppercase flex items-center gap-2.5">
            <Icons.CreditCard /> Payment Method & Billing
          </h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
            Your card is securely vaulted via Stripe for one-click module upgrades and renewals.
          </p>
        </div>

        {loadingCard ? (
          <div className="py-4 text-xs text-slate-400 font-mono">
            Checking vaulted payment methods...
          </div>
        ) : card ? (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-50 dark:bg-slate-900/70 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-3.5">
              <div className="px-3 py-1.5 bg-blue-500/10 border border-blue-500/20 rounded-lg text-xs font-black uppercase text-blue-600 dark:text-blue-400 tracking-wider">
                {card.brand}
              </div>
              <div>
                <p className="text-sm font-black text-slate-900 dark:text-white font-mono tracking-tight">
                  •••• •••• •••• {card.last4}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                  Expires {String(card.expMonth).padStart(2, "0")}/{card.expYear}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleSetupOrChangeCard}
                disabled={processingCard}
                className="px-4 py-2 rounded-lg text-xs font-black uppercase tracking-wider bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-300 dark:hover:bg-slate-700 transition-colors cursor-pointer disabled:opacity-50"
              >
                {processingCard ? "Wait..." : "Change"}
              </button>
              <button
                type="button"
                onClick={handleRemoveCard}
                disabled={processingCard}
                className="px-4 py-2 rounded-lg text-xs font-black uppercase tracking-wider bg-red-500/10 text-red-600 dark:text-red-400 border border-red-500/20 hover:bg-red-500/20 transition-colors cursor-pointer disabled:opacity-50"
              >
                Remove
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-50 dark:bg-slate-900/40 p-4 rounded-xl border border-dashed border-slate-300 dark:border-slate-700">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              No payment card saved on file.
            </span>
            <button
              type="button"
              onClick={handleSetupOrChangeCard}
              disabled={processingCard}
              className="px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider bg-blue-600 hover:bg-blue-700 text-white transition-all shadow-sm cursor-pointer disabled:opacity-50"
            >
              {processingCard ? "Redirecting..." : "+ Add Card"}
            </button>
          </div>
        )}
      </div>

      {/* SECTION 3: SECURITY LAYER */}
      <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 border-t-4 border-t-red-500 rounded-xl p-8 shadow-sm">
        <h3 className="text-xs font-black tracking-[0.2em] text-slate-900 dark:text-white uppercase mb-6 flex items-center gap-2.5">
          <Icons.Shield /> Security Layer (Credentials)
        </h3>

        <form onSubmit={handlePasswordChange} className="space-y-4">
          <div>
            <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1.5">
              Current Active Password
            </label>
            <input
              type="password"
              required
              value={passwords.current}
              onChange={(e) => setPasswords({ ...passwords, current: e.target.value })}
              className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-xl px-4 py-3 text-xs font-bold tracking-tight focus:outline-none focus:border-red-500 transition-colors"
            />
          </div>

          <div>
            <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1.5">
              New Password
            </label>
            <input
              type="password"
              required
              value={passwords.new}
              onChange={(e) => setPasswords({ ...passwords, new: e.target.value })}
              className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-xl px-4 py-3 text-xs font-bold tracking-tight focus:outline-none focus:border-red-500 transition-colors"
            />
          </div>

          <div>
            <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1.5">
              Confirm New Password
            </label>
            <input
              type="password"
              required
              value={passwords.confirm}
              onChange={(e) => setPasswords({ ...passwords, confirm: e.target.value })}
              className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-xl px-4 py-3 text-xs font-bold tracking-tight focus:outline-none focus:border-red-500 transition-colors"
            />
          </div>

          <button
            type="submit"
            className="w-full mt-2 py-3.5 bg-red-600 hover:bg-red-700 text-white text-xs font-black tracking-widest uppercase rounded-xl transition-all shadow-sm cursor-pointer"
          >
            Change Password
          </button>
        </form>
      </div>
    </div>
  );
}