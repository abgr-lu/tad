// src/app/dashboard/shipping/page.jsx
import { query } from "@/lib/db";
import ShippingClientDirectory from "./ShippingClientDirectory";

// Forzamos lectura fresca de la base de datos en cada visita
export const dynamic = "force-dynamic";

export default async function ShippingDirectoryPage() {
  let companies = [];

  try {
    // Lectura directa desde PostgreSQL incluyendo currency en lugar de exchange
    const res = await query(
      `SELECT ticker, name, COALESCE(NULLIF(TRIM(currency), ''), 'USD') AS currency, segment, share_price 
       FROM shipping_company_financials 
       ORDER BY name ASC`
    );
    companies = res.rows || [];
  } catch (error) {
    console.error("Error al leer shipping_company_financials en servidor:", error);
  }

  // Le entregamos los datos reales leídos de PostgreSQL al componente de visualización
  return <ShippingClientDirectory initialCompanies={companies} />;
}