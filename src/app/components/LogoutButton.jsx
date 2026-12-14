// src/app/components/LogoutButton.jsx
"use client";
import { useLanguage } from "@/context/LanguageContext";

export default function LogoutButton() {
  const { t } = useLanguage();
  const L = t.dashboardLayout;

  const handleLogout = async () => {
    if (confirm(L.confirmLogout)) {
      await fetch("/api/auth/signout", { method: "POST" });
      window.location.href = "/signin";
    }
  };

  return (
    <button
      type="button"
      onClick={handleLogout}
      className="w-full py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold uppercase tracking-wider transition-colors cursor-pointer shadow-sm"
    >
      {L.signOut}
    </button>
  );
}