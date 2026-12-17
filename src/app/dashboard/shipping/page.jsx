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
  let initialAlerts = {};

  try {
    const [compRes, alertsRes] = await Promise.all([
      query(
        `SELECT ticker, name,
                COALESCE(NULLIF(TRIM(currency), ''), 'USD') AS currency,
                segment, share_price,
                (
                  (sec_cik IS NOT NULL AND TRIM(sec_cik) <> '')
                  OR (newsweb_issuer_id IS NOT NULL AND TRIM(newsweb_issuer_id) <> '')
                  OR UPPER(TRIM(COALESCE(filing_source, ''))) IN ('NEWSWEB', 'BORSA_IT')
                  OR UPPER(TRIM(ticker)) = 'DIS.MI'
                ) AS has_sec_alerts
         FROM shipping_company_financials
         ORDER BY name ASC`
      ),
      query(
        `SELECT UPPER(TRIM(ticker)) AS ticker, only_important
         FROM user_company_alerts
         WHERE user_id = $1`,
        [user.id]
      ),
    ]);

    companies = compRes.rows || [];

    for (const row of alertsRes.rows || []) {
      initialAlerts[row.ticker] = {
        subscribed: true,
        onlyImportant: Boolean(row.only_important),
      };
    }
  } catch (error) {
    console.error("Error al leer shipping_company_financials en servidor:", error);
  }

  return (
    <ShippingClientDirectory
      initialCompanies={companies}
      initialAlerts={initialAlerts}
    />
  );
}