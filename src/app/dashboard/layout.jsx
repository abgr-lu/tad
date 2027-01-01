// src/app/dashboard/layout.jsx
"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import LogoutButton from "@/app/components/LogoutButton";
import LanguageSelector from "@/app/components/LanguageSelector";
import InstallAppButton from "@/components/InstallAppButton";
import { useLanguage } from "@/context/LanguageContext";
import { usePathname, useRouter } from "next/navigation";

const Icons = {
  Overview: () => (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.6}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6A2.25 2.25 0 016 3.75h2.25A2.25 2.25 0 0110.5 6v2.25a2.25 2.25 0 01-2.25 2.25H6a2.25 2.25 0 01-2.25-2.25V6zM3.75 15.75A2.25 2.25 0 016 13.5h2.25a2.25 2.25 0 012.25 2.25V18a2.25 2.25 0 01-2.25 2.25H6A2.25 2.25 0 013.75 18v-2.25zM13.5 6a2.25 2.25 0 012.25-2.25H18A2.25 2.25 0 0120.25 6v2.25A2.25 2.25 0 0118 10.5h-2.25a2.25 2.25 0 01-2.25-2.25V6zM13.5 15.75a2.25 2.25 0 012.25-2.25H18a2.25 2.25 0 012.25 2.25V18A2.25 2.25 0 0118 20.25h-2.25A2.25 2.25 0 0113.5 18v-2.25z" />
    </svg>
  ),
  Ship: () => (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.6}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 15l2.5 3.5h13L21 15H3z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M6 15V9.5A1.5 1.5 0 017.5 8h4A1.5 1.5 0 0113 9.5V15" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M13 11.5h3.5a1.5 1.5 0 011.5 1.5v2" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M9.5 8V5.5h2V8" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M2.5 20.5c1.5 0 2.5-.75 3.5-.75s2 .75 3.5.75 2.5-.75 3.5-.75 2 .75 3.5.75 2.5-.75 3.5-.75 2 .75 3.5.75" />
    </svg>
  ),
  Pickaxe: () => (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.6}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M21 7.5l-9-5.25L3 7.5m18 0l-9 5.25m9-5.25v9l-9 5.25M3 7.5l9 5.25M3 7.5v9l9 5.25m0-9v9" />
    </svg>
  ),
  Excel: () => (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.6}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
    </svg>
  ),
  Profile: () => (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.6}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
    </svg>
  ),
  Affiliates: () => (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.6}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z" />
    </svg>
  ),
  Support: () => (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.6}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12a7.5 7.5 0 0115 0v4.5a2.25 2.25 0 01-2.25 2.25h-1.5a.75.75 0 01-.75-.75v-4.5a.75.75 0 01.75-.75h2.25M4.5 12v4.5a2.25 2.25 0 002.25 2.25h1.5a.75.75 0 00.75-.75v-4.5a.75.75 0 00-.75-.75H6m11.25 6.75v.75a2.25 2.25 0 01-2.25 2.25h-3" />
    </svg>
  ),
  Sun: () => (
    <svg className="w-4 h-4 text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v2.25m6.364.386l-1.591 1.591M21 12h-2.25m-.386 6.364l-1.591-1.591M12 18.75V21m-4.773-4.227l-1.591 1.591M5.25 12H3m4.227-4.773L5.636 5.636M15.75 12a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0z" />
    </svg>
  ),
  Moon: () => (
    <svg className="w-4 h-4 text-blue-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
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
    <svg className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
    </svg>
  ),
};

function ThemeToggle({ isDark, toggleTheme, lightLabel, darkLabel }) {
  return (
    <button
      type="button"
      onClick={toggleTheme}
      className="flex items-center justify-center gap-2 w-full text-[10px] font-extrabold tracking-[0.18em] uppercase py-2.5 px-4 rounded-xl border transition-all bg-slate-100 dark:bg-white/[0.04] text-slate-700 dark:text-slate-300 border-slate-300 dark:border-blue-400/20 hover:border-amber-400/40 hover:bg-slate-200/70 dark:hover:bg-white/[0.08] cursor-pointer"
    >
      <span className={isDark ? "inline-flex items-center gap-2" : "hidden"}>
        <Icons.Sun />
        <span>{lightLabel}</span>
      </span>
      <span className={!isDark ? "inline-flex items-center gap-2" : "hidden"}>
        <Icons.Moon />
        <span>{darkLabel}</span>
      </span>
    </button>
  );
}

export default function DashboardLayout({ children }) {
  const router = useRouter();
  const pathname = usePathname();
  const { t } = useLanguage();
  const L = t.dashboardLayout;

  const [user, setUser] = useState(null);
  const [permissions, setPermissions] = useState(null);
  const [isDark, setIsDark] = useState(true);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    setIsMobileMenuOpen(false);
    // Fuerza que cada nueva página dentro del dashboard arranque desde arriba del todo
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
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
      alert(link.comingSoonMessage || L.comingSoonAlert);
      return;
    }
    if (!link.hasAccess) {
      e.preventDefault();
      alert(L.restrictedAlert);
      if (pathname !== "/dashboard") {
        router.push("/dashboard");
      }
    }
  };

  const sidebarLinks = [
    { name: L.overview, href: "/dashboard", icon: <Icons.Overview />, hasAccess: true },
    {
      name: "Shipping Module",
      href: "/dashboard/shipping",
      icon: <Icons.Ship />,
      hasAccess: permissions?.hasShipping,
    },
    {
      name: "Excel Platform",
      href: "/dashboard/companies",
      icon: <Icons.Excel />,
      hasAccess: permissions?.hasExcel,
    },
    {
      name: "Mining Module",
      href: "/dashboard/mining",
      icon: <Icons.Pickaxe />,
      hasAccess: permissions?.hasMining,
      comingSoon: !permissions?.hasMining,
      comingSoonMessage: L.comingSoonAlert,
    },
    ...(user?.isAffiliate
      ? [
          {
            name: L.affiliates || "Affiliates",
            href: "/dashboard/affiliates",
            icon: <Icons.Affiliates />,
            hasAccess: true,
          },
        ]
      : []),
    { name: L.myProfile, href: "/dashboard/profile", icon: <Icons.Profile />, hasAccess: true },
    { name: L.support, href: "/dashboard/support", icon: <Icons.Support />, hasAccess: true },
  ];

  return (
    <div className="flex min-h-screen bg-[#F8FAFC] dark:bg-[#050D1A] font-sans text-slate-900 dark:text-slate-100 antialiased transition-colors duration-200 selection:bg-amber-400/30">
      {/* OVERLAY FONDO OSCURO PARA MÓVIL CUANDO EL MENÚ ESTÁ ABIERTO */}
      {isMobileMenuOpen && (
        <div
          className="fixed inset-0 bg-slate-950/65 backdrop-blur-sm z-40 md:hidden"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      {/* BARRA LATERAL INSTITUTIONAL COMMAND SIDEBAR */}
      <nav
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-white dark:bg-gradient-to-b dark:from-[#07162C] dark:via-[#0A1C36] dark:to-[#050F1E] border-r border-slate-200 dark:border-blue-400/20 shadow-[8px_0_30px_rgba(2,12,27,0.35)] p-5 flex flex-col justify-between transition-transform duration-300 ease-in-out ${
          isMobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        } md:translate-x-0`}
      >
        <div className="absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-amber-400/70 to-transparent pointer-events-none" />

        <div className="flex flex-col flex-1 overflow-hidden">
          <div className="border-b border-slate-200 dark:border-white/10 pb-5 mb-5 flex justify-between items-center">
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
              className="md:hidden text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white ml-2 cursor-pointer"
              onClick={() => setIsMobileMenuOpen(false)}
            >
              <Icons.Close />
            </button>
          </div>

          <span className="px-3 mb-2 text-[9px] font-black uppercase tracking-[0.22em] text-slate-500 dark:text-blue-300/60">
            {L.navHeader}
          </span>

          <ul className="space-y-1.5 flex-1 overflow-y-auto pr-1">
            {sidebarLinks.map((link) => {
              const isActive =
                !link.comingSoon &&
                (pathname === link.href ||
                  (pathname.startsWith(link.href) && link.href !== "/dashboard"));
              return (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    onClick={(e) => handleLinkClick(e, link)}
                    className={`relative flex items-center justify-between px-3.5 py-2.5 rounded-xl transition-all duration-200 font-bold text-sm group cursor-pointer ${
                      isActive
                        ? "bg-gradient-to-r from-blue-600 via-blue-600 to-indigo-600 text-white shadow-[0_6px_18px_rgba(37,99,235,0.35)] border border-blue-400/30"
                        : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.05] hover:text-blue-600 dark:hover:text-amber-300"
                    }`}
                  >
                    {isActive && (
                      <span className="absolute left-0 inset-y-2 w-1 rounded-r-full bg-amber-300" />
                    )}
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`shrink-0 ${
                          isActive
                            ? "text-amber-300"
                            : "text-slate-500 dark:text-slate-400 group-hover:text-blue-600 dark:group-hover:text-amber-300 transition-colors"
                        }`}
                      >
                        {link.icon}
                      </span>
                      <span className="tracking-tight truncate">{link.name}</span>
                    </div>
                    {link.comingSoon ? (
                      <span className="text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded-md bg-amber-400/15 text-amber-700 dark:text-amber-300 border border-amber-400/30 shrink-0">
                        {L.soonBadge}
                      </span>
                    ) : (
                      link.hasAccess === false && <Icons.Lock />
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>

        {/* BLOQUE INFERIOR: APP, IDIOMA, TEMA, PERFIL Y SIGN OUT */}
        <div className="border-t border-slate-200 dark:border-white/10 pt-4 mt-4 flex flex-col items-center gap-3">
          <InstallAppButton variant="sidebar" />

          <div className="w-full flex justify-center">
            <LanguageSelector variant="light" dropUp />
          </div>

          <ThemeToggle
            isDark={isDark}
            toggleTheme={toggleTheme}
            lightLabel={L.lightMode}
            darkLabel={L.darkMode}
          />

          <div className="flex items-center gap-3 w-full bg-slate-50 dark:bg-white/[0.04] p-2.5 rounded-xl border border-slate-200 dark:border-blue-400/20 shadow-inner">
            <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-blue-600 to-indigo-700 text-white border border-amber-400/30 flex items-center justify-center text-sm font-black overflow-hidden shrink-0 shadow-sm">
              {user?.image ? (
                <img src={user.image} alt="avatar" className="w-full h-full object-cover" />
              ) : (
                user?.name?.charAt(0).toUpperCase() || "U"
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-extrabold text-slate-900 dark:text-white tracking-tight truncate">
                {user?.name || L.loadingUser}
              </div>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                <span className="text-[9px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {L.activeSession}
                </span>
              </div>
            </div>
          </div>

          <div className="w-full">
            <LogoutButton />
          </div>
        </div>
      </nav>

      {/* CONTENIDO PRINCIPAL */}
      <main className="flex-1 min-w-0 transition-all duration-200 md:ml-64 min-h-screen relative bg-[#F8FAFC] dark:bg-[#050D1A]">
        {/* BARRA SUPERIOR MÓVIL CON LOGOTIPO Y BANDERITAS */}
        <div className="md:hidden flex items-center justify-between gap-2 p-3.5 sm:p-4 bg-white dark:bg-[#07162C] border-b border-slate-200 dark:border-blue-400/20 shadow-sm sticky top-0 z-30">
          <Link href="/dashboard" className="flex items-center shrink-0">
            <Image
              src="/logo.png"
              alt="Ourios Analytics Logo"
              width={160}
              height={48}
              priority
              style={{ width: "auto" }}
              className="h-7 sm:h-8 object-contain invert hue-rotate-180 dark:invert-0 dark:hue-rotate-0"
            />
          </Link>
          <div className="flex items-center gap-2">
            <LanguageSelector variant="light" />
            <button
              type="button"
              className="text-slate-600 hover:text-slate-900 dark:text-slate-200 dark:hover:text-amber-400 p-2 rounded-lg bg-slate-100 dark:bg-white/[0.05] cursor-pointer transition-colors"
              onClick={() => setIsMobileMenuOpen(true)}
            >
              <Icons.Menu />
            </button>
          </div>
        </div>

        <div className="p-4 sm:p-8 lg:p-10 max-w-7xl mx-auto">
          {children}
        </div>
      </main>
    </div>
  );
}