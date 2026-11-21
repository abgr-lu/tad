// src/app/dashboard/layout.jsx
"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import LogoutButton from "@/app/components/LogoutButton";
import { usePathname, useRouter } from "next/navigation";

const Icons = {
  Overview: () => (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6A2.25 2.25 0 016 3.75h2.25A2.25 2.25 0 0110.5 6v2.25a2.25 2.25 0 01-2.25 2.25H6a2.25 2.25 0 01-2.25-2.25V6zM3.75 15.75A2.25 2.25 0 016 13.5h2.25a2.25 2.25 0 012.25 2.25V18a2.25 2.25 0 01-2.25 2.25H6A2.25 2.25 0 013.75 18v-2.25zM13.5 6a2.25 2.25 0 012.25-2.25H18A2.25 2.25 0 0120.25 6v2.25A2.25 2.25 0 0118 10.5h-2.25a2.25 2.25 0 01-2.25-2.25V6zM13.5 15.75a2.25 2.25 0 012.25-2.25H18a2.25 2.25 0 012.25 2.25V18A2.25 2.25 0 0118 20.25h-2.25A2.25 2.25 0 0113.5 18v-2.25z" />
    </svg>
  ),
  Ship: () => (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 15l2.5 3.5h13L21 15H3z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M6 15V9.5A1.5 1.5 0 017.5 8h4A1.5 1.5 0 0113 9.5V15" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M13 11.5h3.5a1.5 1.5 0 011.5 1.5v2" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M9.5 8V5.5h2V8" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M2.5 20.5c1.5 0 2.5-.75 3.5-.75s2 .75 3.5.75 2.5-.75 3.5-.75 2 .75 3.5.75 2.5-.75 3.5-.75 2 .75 3.5.75" />
    </svg>
  ),
  Pickaxe: () => (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M21 7.5l-9-5.25L3 7.5m18 0l-9 5.25m9-5.25v9l-9 5.25M3 7.5l9 5.25M3 7.5v9l9 5.25m0-9v9" />
    </svg>
  ),
  Excel: () => (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
    </svg>
  ),
  VValues: () => (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z" />
    </svg>
  ),
  Profile: () => (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
    </svg>
  ),
  Support: () => (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 20.25c4.97 0 9-3.694 9-8.25s-4.03-8.25-9-8.25S3 7.43 3 12c0 2.104.859 4.023 2.273 5.48.432.447.74 1.04.586 1.641a4.483 4.483 0 01-.923 1.785A5.969 5.969 0 006 21c1.282 0 2.47-.402 3.445-1.087.81.22 1.668.337 2.555.337z" />
    </svg>
  ),
  Sun: () => (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v2.25m6.364.386l-1.591 1.591M21 12h-2.25m-.386 6.364l-1.591-1.591M12 18.75V21m-4.773-4.227l-1.591 1.591M5.25 12H3m4.227-4.773L5.636 5.636M15.75 12a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0z" />
    </svg>
  ),
  Moon: () => (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M21.752 15.002A9.718 9.718 0 0118 15.75c-5.385 0-9.75-4.365-9.75-9.75 0-1.33.266-2.597.748-3.752A9.753 9.753 0 003 11.25C3 16.635 7.365 21 12.75 21a9.753 9.753 0 009.002-5.998z" />
    </svg>
  ),
  Menu: () => (
    <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
    </svg>
  ),
  Close: () => (
    <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
    </svg>
  ),
  Lock: () => (
    <svg className="w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
    </svg>
  ),
};

function ThemeToggle({ isDark, toggleTheme }) {
  return (
    <button
      type="button"
      onClick={toggleTheme}
      className="flex items-center justify-center gap-2 w-full text-[10px] font-bold tracking-widest uppercase py-3 px-4 rounded-lg border transition-all bg-slate-100 dark:bg-slate-900/50 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-800/50 hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
    >
      {isDark ? (
        <>
          <Icons.Sun /> Light Mode
        </>
      ) : (
        <>
          <Icons.Moon /> Dark Mode
        </>
      )}
    </button>
  );
}

export default function DashboardLayout({ children }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState(null);
  const [permissions, setPermissions] = useState(null);
  const [isDark, setIsDark] = useState(true);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    fetch("/api/user")
      .then((res) => res.json())
      .then((userData) => {
        if (userData && !userData.error) {
          setUser(userData);
          setPermissions({
            hasShipping: Boolean(userData.hasShipping || userData.super),
            hasMining: Boolean(userData.hasMining || userData.super),
            hasExcel: Boolean(userData.hasExcel || userData.super),
          });
        }
      })
      .catch((err) => console.error("Error al cargar usuario:", err));

    const isDarkTheme =
      document.documentElement.classList.contains("dark") ||
      (!("theme" in localStorage) && window.matchMedia("(prefers-color-scheme: dark)").matches);
    setIsDark(isDarkTheme);
    if (isDarkTheme) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  }, []);

  const toggleTheme = () => {
    window.requestAnimationFrame(() => {
      const root = document.documentElement;
      if (root.classList.contains("dark")) {
        root.classList.remove("dark");
        root.style.colorScheme = "light";
        localStorage.setItem("theme", "light");
        setIsDark(false);
      } else {
        root.classList.add("dark");
        root.style.colorScheme = "dark";
        localStorage.setItem("theme", "dark");
        setIsDark(true);
      }
    });
  };

  const handleLinkClick = (e, link) => {
    if (link.comingSoon) {
      e.preventDefault();
      alert("Module in development.\n\nThe Mining Companies Module will be available very soon.");
      return;
    }

    if (!link.hasAccess) {
      e.preventDefault();
      alert("Access Restricted.\n\nPlease select a subscription plan from the Hub to unlock this module.");
      if (pathname !== "/dashboard") {
        router.push("/dashboard");
      }
    }
  };

  const sidebarLinks = [
    { name: "Overview", href: "/dashboard", icon: <Icons.Overview />, hasAccess: true },
    { name: "Shipping Module", href: "/dashboard/shipping", icon: <Icons.Ship />, hasAccess: permissions?.hasShipping },
    { name: "Excel Platform", href: "/dashboard/companies", icon: <Icons.Excel />, hasAccess: permissions?.hasExcel },
    { name: "Mining Module", href: "/dashboard/mining", icon: <Icons.Pickaxe />, comingSoon: true },
    { name: "Vessel Values", href: "/dashboard/vvalues", icon: <Icons.VValues />, hasAccess: true },
    { name: "My Profile", href: "/dashboard/profile", icon: <Icons.Profile />, hasAccess: true },
    { name: "Support", href: "/dashboard/support", icon: <Icons.Support />, hasAccess: true },
  ];

  return (
    <div className="flex min-h-screen bg-[#F8FAFC] dark:bg-[#0B1120] font-sans text-slate-900 dark:text-slate-100 antialiased transition-colors duration-200 selection:bg-blue-500/30">
      {/* OVERLAY FONDO OSCURO PARA MÓVIL CUANDO EL MENÚ ESTÁ ABIERTO */}
      {isMobileMenuOpen && (
        <div
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-40 md:hidden"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      {/* BARRA LATERAL (Responsiva) */}
      <nav
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-white dark:bg-[#0F172A] border-r border-slate-200 dark:border-slate-800/60 p-6 flex flex-col justify-between transition-transform duration-300 ease-in-out ${
          isMobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        } md:translate-x-0`}
      >
        <div className="flex flex-col flex-1 overflow-hidden">
          {/* Logo integrado limpiamente con el fondo */}
          <div className="border-b border-slate-200 dark:border-slate-800/60 pb-5 mb-6 flex justify-between items-center">
            <Link href="/dashboard" className="flex items-center">
              <Image
                src="/logo.png"
                alt="Ourios Analytics Logo"
                width={200}
                height={60}
                priority
                style={{ width: "auto" }}
                className="h-9 sm:h-10 object-contain transition-all duration-200 hover:scale-[1.02] invert hue-rotate-180 dark:invert-0 dark:hue-rotate-0"
              />
            </Link>
            <button
              type="button"
              className="md:hidden text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white ml-2"
              onClick={() => setIsMobileMenuOpen(false)}
            >
              <Icons.Close />
            </button>
          </div>

          {/* Lista de enlaces */}
          <ul className="space-y-1.5 flex-1 overflow-y-auto pr-1">
            {sidebarLinks.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  onClick={(e) => handleLinkClick(e, link)}
                  className={`flex items-center justify-between px-4 py-2.5 rounded-lg transition-all font-semibold text-sm group ${
                    pathname === link.href ||
                    (pathname.startsWith(link.href) && link.href !== "/dashboard")
                      ? "bg-blue-600 text-white shadow-md shadow-blue-500/20"
                      : "text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50 hover:text-blue-600 dark:hover:text-blue-400"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={
                        pathname === link.href ||
                        (pathname.startsWith(link.href) && link.href !== "/dashboard")
                          ? "text-white"
                          : "text-slate-400 dark:text-slate-500 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors"
                      }
                    >
                      {link.icon}
                    </span>
                    <span className="tracking-tight">{link.name}</span>
                  </div>
                  {link.comingSoon ? (
                    <span className="text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/25">
                      Soon
                    </span>
                  ) : (
                    link.hasAccess === false && <Icons.Lock />
                  )}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        {/* BLOQUE INFERIOR: TEMA, PERFIL Y BOTÓN DE SIGN OUT */}
        <div className="border-t border-slate-200 dark:border-slate-800/60 pt-6 mt-6 flex flex-col items-center gap-4">
          <ThemeToggle isDark={isDark} toggleTheme={toggleTheme} />
          {/* Tarjeta de usuario */}
          <div className="flex items-center gap-3 w-full bg-slate-50 dark:bg-slate-900/50 p-3 rounded-lg border border-slate-200 dark:border-slate-800/60">
            <div className="w-9 h-9 rounded bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center text-sm font-bold overflow-hidden shrink-0">
              {user?.image ? (
                <img src={user.image} alt="avatar" className="w-full h-full object-cover" />
              ) : (
                user?.name?.charAt(0).toUpperCase() || "U"
              )}
            </div>
            <div className="text-xs font-bold text-slate-800 dark:text-slate-200 tracking-tight truncate flex-1">
              {user?.name || "Loading..."}
            </div>
          </div>
          {/* BOTÓN SIGN OUT */}
          <div className="w-full pt-1">
            <LogoutButton />
          </div>
        </div>
      </nav>

      {/* CONTENIDO PRINCIPAL */}
      <main className="flex-1 transition-all duration-200 md:ml-64 min-h-screen relative bg-[#F8FAFC] dark:bg-[#0B1120]">
        {/* BARRA SUPERIOR MÓVIL CON LOGOTIPO ADAPTATIVO */}
        <div className="md:hidden flex items-center justify-between p-4 bg-white dark:bg-[#0F172A] border-b border-slate-200 dark:border-slate-800 shadow-sm sticky top-0 z-30">
          <Link href="/dashboard" className="flex items-center">
            <Image
              src="/logo.png"
              alt="Ourios Analytics Logo"
              width={160}
              height={48}
              priority
              style={{ width: "auto" }}
              className="h-8 object-contain invert hue-rotate-180 dark:invert-0 dark:hue-rotate-0"
            />
          </Link>
          <button
            type="button"
            className="text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white p-2 cursor-pointer"
            onClick={() => setIsMobileMenuOpen(true)}
          >
            <Icons.Menu />
          </button>
        </div>
        <div className="p-4 sm:p-10 max-w-7xl mx-auto">
          {children}
        </div>
      </main>
    </div>
  );
}