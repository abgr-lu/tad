// src/app/api/shipping/[ticker]/filings/route.js
import { NextResponse } from "next/server";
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

    // 1. Comprobar si la empresa tiene cobertura de alertas (SEC o NewsWeb)
    const compRes = await query(
      `SELECT ticker, sec_cik, newsweb_issuer_id, filing_source
       FROM shipping_company_financials
       WHERE UPPER(ticker) = UPPER($1)
       LIMIT 1`,
      [cleanTicker]
    );

    const company = compRes.rows?.[0] || null;
    const hasSecCoverage = Boolean(
      (company?.sec_cik && String(company.sec_cik).trim() !== "") ||
      (company?.newsweb_issuer_id && String(company.newsweb_issuer_id).trim() !== "")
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

    return NextResponse.json({
      ok: true,
      ticker: cleanTicker,
      filingSource: company?.filing_source || (company?.newsweb_issuer_id ? "NEWSWEB" : "SEC"),
      hasSecCoverage,
      filings: filingsRes.rows || [],
    });
  } catch (error) {
    console.error("Error en GET /api/shipping/[ticker]/filings:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Internal server error" },
      { status: 500 }
    );
  }
}