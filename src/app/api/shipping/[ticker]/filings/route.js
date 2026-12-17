// src/app/api/shipping/[ticker]/filings/route.js
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { query } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(request, { params }) {
  try {
    const resolvedParams = await params;
    const rawTicker = resolvedParams?.ticker || "";
    const cleanTicker = decodeURIComponent(String(rawTicker)).trim().toUpperCase();

    if (!cleanTicker) {
      return NextResponse.json({ error: "Missing ticker" }, { status: 400 });
    }

    // 1. Comprobar si la empresa tiene cobertura de alertas (SEC, NewsWeb o Borsa Italiana)
    const compRes = await query(
      `SELECT ticker, sec_cik, newsweb_issuer_id, filing_source
       FROM shipping_company_financials
       WHERE UPPER(ticker) = UPPER($1)
       LIMIT 1`,
      [cleanTicker]
    );

    const company = compRes.rows?.[0] || null;
    const filingSource =
      company?.filing_source ||
      (company?.newsweb_issuer_id ? "NEWSWEB" : "SEC");

    const hasSecCoverage = Boolean(
      (company?.sec_cik && String(company.sec_cik).trim() !== "") ||
      (company?.newsweb_issuer_id && String(company.newsweb_issuer_id).trim() !== "") ||
      filingSource === "BORSA_IT"
    );

    // 2. Obtener los últimos 20 comunicados oficiales con fechas limpias (YYYY-MM-DD)
    const filingsRes = await query(
      `SELECT
         id,
         ticker,
         accession_number,
         form_type,
         TO_CHAR(filing_date, 'YYYY-MM-DD') AS filing_date,
         TO_CHAR(report_date, 'YYYY-MM-DD') AS report_date,
         title,
         document_url,
         is_important
       FROM company_filings
       WHERE UPPER(ticker) = UPPER($1)
       ORDER BY company_filings.filing_date DESC, id DESC
       LIMIT 20`,
      [cleanTicker]
    );

    // 3. Comprobar sesión del usuario y si tiene activada la alerta para este ticker
    let alert = {
      authenticated: false,
      subscribed: false,
      onlyImportant: true,
    };

    try {
      const cookieStore = await cookies();
      const token = cookieStore.get("session_token")?.value;

      if (token) {
        const sessionRes = await query(
          `SELECT u.id
           FROM users u
           JOIN sessions s ON u.id = s.user_id
           WHERE s.session_token = $1
           LIMIT 1`,
          [token]
        );
        const user = sessionRes.rows?.[0];

        if (user) {
          alert.authenticated = true;

          const alertRes = await query(
            `SELECT only_important
             FROM user_company_alerts
             WHERE user_id = $1 AND UPPER(TRIM(ticker)) = UPPER($2)
             LIMIT 1`,
            [user.id, cleanTicker]
          );

          if (alertRes.rows?.length > 0) {
            alert.subscribed = true;
            alert.onlyImportant = Boolean(alertRes.rows[0].only_important);
          }
        }
      }
    } catch (authErr) {
      console.error("Error comprobando alerta de usuario:", authErr);
    }

    return NextResponse.json({
      ok: true,
      ticker: cleanTicker,
      filingSource,
      hasSecCoverage,
      filings: filingsRes.rows || [],
      alert,
    });
  } catch (error) {
    console.error("Error en GET /api/shipping/[ticker]/filings:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Internal server error" },
      { status: 500 }
    );
  }
}