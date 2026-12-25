// src/app/dashboard/ClientSidebar.jsx
"use client";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import LogoutButton from "@/app/components/LogoutButton";
import InstallAppButton from "@/components/InstallAppButton";

const Icons = {
  Home: () => (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 12l8.954-8.955c.44-.439 1.152-.439 1.591 0L21.75 12M4.5 9.75v10.125c0 .621.504 1.125 1.125 1.125H9.75v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21h4.125c.621 0 1.125-.504 1.125-1.125V9.75M8.25 21h8.25" />
    </svg>
  ),
  Ship: () => (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 3v11.25A2.25 2.25 0 006 16.5h2.25M3.75 3h-1.5m1.5 0h16.5m0 0h1.5m-1.5 0v11.25A2.25 2.25 0 0118 16.5h-2.25m-7.5 0h7.5m-7.5 0l-1 3m8.5-3l1 3m0 0l.5 1.5m-.5-1.5h-9.5m0 0l-.5 1.5m.75-9l3-3 2.148 2.148A12.061 12.061 0 0116.5 7.605" />
    </svg>
  ),
  Mining: () => (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M21 7.5l-9-5.25L3 7.5m18 0l-9 5.25m9-5.25v9l-9 5.25M3 7.5l9 5.25M3 7.5v9l9 5.25m0-9v9" />
    </svg>
  ),
  Excel: () => (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
    </svg>
  ),
  Lock: () => (
    <svg className="w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
    </svg>
  )
};

export default function ClientSidebar({ permissions, user }) {
  const router = useRouter();
  const pathname = usePathname();

  const handleRestrictedClick = (e, hasAccess, moduleName) => {
    if (!hasAccess) {
      e.preventDefault();
      alert(`Access Expired or Not Subscribed.\n\nPlease subscribe to the ${moduleName} to access this section.`);
      if (pathname !== "/dashboard") {
        router.push("/dashboard");
      }
    }
  };

  const navItems = [
    { href: "/dashboard", label: "Hub & Subscriptions", icon: <Icons.Home />, hasAccess: true, moduleName: "Hub" },
    { href: "/dashboard/shipping", label: "Shipping Interactive", icon: <Icons.Ship />, hasAccess: permissions.canAccessShipping, moduleName: "Shipping Module" },
    { href: "/dashboard/mining", label: "Mining Interactive", icon: <Icons.Mining />, hasAccess: permissions.canAccessMining, moduleName: "Mining Module" },
    { href: "/dashboard/companies", label: "Excel Models", icon: <Icons.Excel />, hasAccess: permissions.canDownloadExcel, moduleName: "Excel Models Platform" },
  ];

  return (
    <nav className="w-64 bg-[#0A1F35] border-r border-[#143A5E] p-6 flex flex-col justify-between shrink-0">
      <div>
        <div className="border-b border-[#143A5E] pb-6 mb-6">
          <Link href="/dashboard" className="flex items-center gap-3">
            <h2 className="text-xl font-[900] tracking-tighter uppercase italic text-white">
              Ourios <span className="text-blue-500 font-medium not-italic text-sm tracking-widest ml-1 bg-blue-500/10 px-2 py-0.5 rounded border border-blue-500/20">PRO</span>
            </h2>
          </Link>
          <div className="mt-2 text-xs font-semibold text-slate-400">
            {user.email}
          </div>
        </div>

        <ul className="space-y-1.5">
          {navItems.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                onClick={(e) => handleRestrictedClick(e, item.hasAccess, item.moduleName)}
                className={`flex items-center justify-between px-4 py-3 rounded-xl transition-all font-bold text-sm border border-transparent
                  ${pathname === item.href || pathname.startsWith(item.href + '/')
                    ? "bg-blue-600 text-white"
                    : "text-slate-300 hover:bg-[#143A5E] hover:text-white"
                  }
                `}
              >
                <div className="flex items-center gap-3">
                  <span className={pathname === item.href ? "text-white" : "text-blue-400"}>
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                </div>
                {!item.hasAccess && <Icons.Lock />}
              </Link>
            </li>
          ))}
        </ul>
      </div>

      <div className="border-t border-[#143A5E] pt-5 mt-6 flex flex-col gap-3">
        <InstallAppButton variant="sidebar" />
        <LogoutButton />
      </div>
    </nav>
  );
}