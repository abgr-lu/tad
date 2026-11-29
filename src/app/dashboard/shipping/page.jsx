// src/app/dashboard/shipping/page.jsx
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { query } from "@/lib/db";
import { getUserPermissions } from "@/lib/permissions";
import ShippingClientDirectory from "./ShippingClientDirectory";

// Forzamos lectura fresca de la base de datos en cada visita
export const dynamic = "force-dynamic";

export default async function ShippingDirectoryPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get("session_token")?.value;

  if (!token) {
    redirect("/login");
  }

  // Verificar permisos reales en servidor antes de entregar los datos
  const userRes = await query(
    `SELECT u.*
     FROM users u
     JOIN sessions s ON u.id = s.user_id
     WHERE s.session_token = $1
     LIMIT 1`,
    [token]
  );

  const user = userRes.rows?.[0];
  const perms = getUserPermissions(user);

  if (!perms.canAccessShipping) {
    redirect("/dashboard");
  }

  let companies = [];
  try {
    const res = await query(
      `SELECT ticker, name, COALESCE(NULLIF(TRIM(currency), ''), 'USD') AS currency, segment, share_price 
       FROM shipping_company_financials 
       ORDER BY name ASC`
    );
    companies = res.rows || [];
  } catch (error) {
    console.error("Error al leer shipping_company_financials en servidor:", error);
  }

  return <ShippingClientDirectory initialCompanies={companies} />;
}