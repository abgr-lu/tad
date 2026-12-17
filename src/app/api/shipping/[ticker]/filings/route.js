// src/app/api/shipping/[ticker]/filings/route.js
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { query } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(request, { params }) {
  try {
    const resolvedParams = await params;
    const ticker = String(resolvedParams?.ticker || "").trim().toUpperCase();

    if (!ticker) {
      return NextResponse.json({ error: "Ticker requerido" }, { status: 400 });
    }

    const { searchParams } = new URL(request.url);
    const limitParam = parseInt(searchParams.get("limit") || "15", 10);
    const limit = Number.isFinite(limitParam) ? Math.min(Math.max(limitParam, 1), 50) : 15;

    // 1. Obtener informes SEC de la compañía + comprobar si tiene sec_cik configurado
    const [filingsRes, compRes] = await Promise.all([
      query(
        `SELECT id, ticker, accession_number, form_type,
                filing_date::text AS filing_date,
                report_date::text AS report_date,
                title, document_url, is_important
         FROM company_filings
         WHERE UPPER(ticker) = $1
         ORDER BY filing_date DESC, id DESC
         LIMIT $2`,
        [ticker, limit]
      ),
      query(
        `SELECT sec_cik FROM shipping_company_financials WHERE UPPER(ticker) = $1 LIMIT 1`,
        [ticker]
      ),
    ]);

    const hasSecCoverage = Boolean(
  compRes.rows?.[0]?.sec_cik || compRes.rows?.[0]?.newsweb_issuer_id
);

    // 2. Comprobar estado de alerta si el usuario tiene sesión activa
    let alertState = {
      authenticated: false,
      subscribed: false,
      onlyImportant: true,
    };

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
        alertState.authenticated = true;
        const alertRes = await query(
          `SELECT only_important
           FROM user_company_alerts
           WHERE user_id = $1 AND UPPER(ticker) = $2
           LIMIT 1`,
          [user.id, ticker]
        );

        if (alertRes.rows?.length > 0) {
          alertState.subscribed = true;
          alertState.onlyImportant = Boolean(alertRes.rows[0].only_important);
        }
      }
    }

    return NextResponse.json({
      ticker,
      hasSecCoverage,
      filings: filingsRes.rows || [],
      alert: alertState,
    });
  } catch (error) {
    console.error("Error en GET /api/shipping/[ticker]/filings:", error);
    return NextResponse.json(
      { error: "Error cargando informes oficiales", details: error.message },
      { status: 500 }
    );
  }
}