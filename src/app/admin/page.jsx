// src/app/admin/page.jsx
import Link from 'next/link';
import PriceSyncStatus from '../components/admin/PriceSyncStatus';
import AdminBroadcastEmail from "@/components/AdminBroadcastEmail";

export default function AdminPage() {
  // 1. MÓDULOS DE GESTIÓN Y CARGA DE DATOS (BACKOFFICE)
  const managementLinks = [
    { href: "/admin/users", label: "Gestionar Usuarios", desc: "Control de cuentas y privilegios corporativos" },
    {
      href: "/admin/affiliates",
      label: "Gestionar Afiliados",
      desc: "Alta de creadores, códigos promocionales, descuentos, comisiones y pagos mensuales",
      isNew: true
    },
    { href: "/admin/companies", label: "Gestionar Companies", desc: "Directorio de compañías marítimas e informes" },
    { href: "/admin/vvalues", label: "Gestionar V-Values", desc: "Matrices algorítmicas de valoración de activos" },
    {
      href: "/admin/shipping-models",
      label: "Gestionar Shipping (En Pantalla)",
      desc: "Carga de datos financieros, dividendos, flota trimestral y TCE",
      isNew: true
    },
    {
      href: "/admin/mining",
      label: "Gestionar Mineras (En Pantalla)",
      desc: "Carga de mineras, proyectos, recursos R&R y proyecciones AuEq",
      isNew: true
    },
    {
      href: "/admin/downloads",
      label: "Log de Descargas Excel",
      desc: "Registro de usuarios (email), modelos descargados y fecha/hora exacta",
      isNew: true
    },
  ];

  // 2. ACCESOS PRIVADOS A LAS PANTALLAS DEL DASHBOARD (OCULTAS PARA USUARIOS NORMALES)
  const previewLinks = [
    {
      href: "/dashboard/shipping/INSW",
      label: "Vista Usuario: Shipping Interactiva",
      desc: "Simulador en pantalla de TCE por tipo de barco, NAV, Dividend Yield y múltiplos NTM (Ej: INSW).",
      badge: "🔒 Oculto a usuarios"
    },
    {
      href: "/dashboard/mining/CERT",
      label: "Vista Usuario: Mineras Interactiva",
      desc: "Simulador en pantalla de precios de Oro/Plata, R&R equivalentes, AISC y FCF a 10 años (Ej: CERT).",
      badge: "🔒 Oculto a usuarios"
    }
  ];

  return (
    <div className="space-y-10 animate-fade-in">
      {/* CABECERA */}
      <header className="border-b border-slate-800 pb-5">
        <h1 className="text-2xl sm:text-3xl font-[900] tracking-tighter text-white uppercase italic">
          Panel de Control de Super Admin
        </h1>
        <p className="mt-2 text-xs font-bold text-slate-400 tracking-wide">
          Selecciona una sección en el menú lateral o accede rápidamente a través de las tarjetas operativas para gestionar los datos de Ourios.
        </p>
      </header>

      {/* BLOQUE 1: GRID DE GESTIÓN Y SUBIDA DE ARCHIVOS */}
      <section className="space-y-4">
        <h2 className="text-xs font-black uppercase tracking-[0.2em] text-slate-400">
          Administración, Logs y Carga de Tablas (Base de Datos)
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {managementLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="bg-[#0F172A] border border-slate-800 hover:border-blue-500/40 p-6 rounded-xl transition-all group shadow-sm flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-black text-white uppercase tracking-wider group-hover:text-blue-400 transition-colors">
                    {link.label}
                  </h3>
                  {link.isNew && (
                    <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded bg-blue-500/20 text-blue-400 border border-blue-500/30 shrink-0">
                      Nuevo
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-400 font-medium mt-2 leading-relaxed">
                  {link.desc}
                </p>
              </div>
              <div className="mt-6 flex items-center gap-1 text-xs font-bold text-blue-500 uppercase tracking-widest">
                <span>Acceder al módulo</span>
                <span className="group-hover:translate-x-1 transition-transform">→</span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* BLOQUE 2: ACCESO EXCLUSIVO SUPER ADMIN PARA VER LAS PANTALLAS EN PRUEBAS */}
      <section className="space-y-4 pt-4 border-t border-slate-800/80">
        <div>
          <h2 className="text-xs font-black uppercase tracking-[0.2em] text-amber-400">
            Acceso Privado a Vistas del Dashboard (En Pruebas)
          </h2>
          <p className="text-[11px] text-slate-400 mt-1">
            Estos botones solo son visibles aquí en tu panel de Super Admin para que puedas entrar y probar las pantallas antes de publicarlas a los clientes.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {previewLinks.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="bg-[#0F172A] border border-amber-500/30 hover:border-amber-400 p-6 rounded-xl transition-all group shadow-sm flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-black text-white uppercase tracking-wider group-hover:text-amber-400 transition-colors">
                    {item.label}
                  </h3>
                  <span className="text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20 shrink-0">
                    {item.badge}
                  </span>
                </div>
                <p className="text-xs text-slate-400 font-medium mt-2 leading-relaxed">
                  {item.desc}
                </p>
              </div>
              <div className="mt-6 flex items-center gap-1 text-xs font-bold text-amber-400 uppercase tracking-widest">
                <span>Abrir simulador en vivo</span>
                <span className="group-hover:translate-x-1 transition-transform">→</span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* BLOQUE 3: ESTADO EN VIVO DE ACTUALIZACIÓN DE PRECIOS */}
      <section className="space-y-4 pt-4 border-t border-slate-800/80">
        <h2 className="text-xs font-black uppercase tracking-[0.2em] text-emerald-400">
          Estado de Cotizaciones Automáticas
        </h2>
        <PriceSyncStatus />
      </section>

      {/* BLOQUE 4: COMUNICADO POR EMAIL A TODOS LOS USUARIOS */}
      <section className="space-y-4 pt-4 border-t border-slate-800/80">
        <h2 className="text-xs font-black uppercase tracking-[0.2em] text-blue-400">
          Comunicados y Emails Globales
        </h2>
        <AdminBroadcastEmail />
      </section>
    </div>
  );
}