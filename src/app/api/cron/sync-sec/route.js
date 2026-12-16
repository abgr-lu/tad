// src/app/api/cron/sync-sec/route.js
import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { Resend } from "resend";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const resend = new Resend(process.env.RESEND_API_KEY);

// Formularios considerados relevantes (incluyendo SC 13D/G)
const IMPORTANT_FORMS = new Set([
  "6-K",
  "20-F",
  "8-K",
  "10-Q",
  "10-K",
  "SC 13D",
  "SC 13D/A",
  "SC 13G",
  "SC 13G/A",
]);

const SPANISH_COUNTRIES = new Set([
  "spain",
  "españa",
  "espana",
  "mexico",
  "méxico",
  "argentina",
  "chile",
  "colombia",
  "peru",
  "perú",
  "uruguay",
  "paraguay",
  "bolivia",
  "ecuador",
  "venezuela",
  "costa rica",
  "panama",
  "panamá",
  "guatemala",
  "honduras",
  "el salvador",
  "nicaragua",
  "dominican republic",
  "república dominicana",
  "puerto rico",
]);

function isSpanishUser(country) {
  if (!country) return false;
  return SPANISH_COUNTRIES.has(String(country).trim().toLowerCase());
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function escapeHtml(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function normalizeCik(cik) {
  const digits = String(cik || "").replace(/\D/g, "");
  return digits ? digits.padStart(10, "0") : null;
}

function buildSecDocumentUrl(cik10, accessionNumber, primaryDocument) {
  const cikNumeric = String(parseInt(cik10, 10));
  const accessionNoDashes = String(accessionNumber).replace(/-/g, "");
  if (primaryDocument) {
    return `https://www.sec.gov/Archives/edgar/data/${cikNumeric}/${accessionNoDashes}/${primaryDocument}`;
  }
  return `https://www.sec.gov/Archives/edgar/data/${cikNumeric}/${accessionNoDashes}/${accessionNumber}-index.htm`;
}

async function fetchSecSubmissions(cik10, timeoutMs = 12000) {
  const url = `https://data.sec.gov/submissions/CIK${cik10}.json`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(url, {
      cache: "no-store",
      signal: controller.signal,
      headers: {
        // Requisito obligatorio de SEC EDGAR: Nombre de app + email de contacto
        "User-Agent": "OuriosAnalytics info@ouriosanalytics.com",
        Accept: "application/json",
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

function buildAlertEmail({ userName, companyName, ticker, filing, appUrl, isEs }) {
  const firstName = String(userName || "").trim().split(/\s+/)[0] || (isEs ? "Inversor" : "Investor");
  const companyUrl = `${appUrl}/dashboard/shipping/${encodeURIComponent(ticker)}`;
  const badgeText = filing.is_important
    ? isEs
      ? "INFORME RELEVANTE"
      : "KEY FILING"
    : isEs
    ? "NUEVO INFORME SEC"
    : "NEW SEC FILING";

  const subject = isEs
    ? `[Ourios Alert] ${ticker} — Nuevo ${filing.form_type} (${filing.filing_date})`
    : `[Ourios Alert] ${ticker} — New ${filing.form_type} Filing (${filing.filing_date})`;

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
</head>
<body style="margin:0; padding:0; background-color:#f1f5f9; font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; color:#0f172a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:28px 16px; background-color:#f1f5f9;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px; background-color:#ffffff; border-radius:16px; overflow:hidden; border:1px solid #e2e8f0;">
          <tr>
            <td style="background-color:#07162C; padding:22px 28px; border-bottom:3px solid #fbbf24;">
              <div style="font-size:17px; font-weight:900; letter-spacing:0.08em; color:#ffffff; text-transform:uppercase;">
                OURIOS <span style="color:#fbbf24;">ANALYTICS</span>
              </div>
              <div style="font-size:11px; font-weight:700; letter-spacing:0.14em; color:#93c5fd; text-transform:uppercase; margin-top:4px;">
                ${isEs ? "Alerta Oficial SEC EDGAR" : "Official SEC EDGAR Filing Alert"}
              </div>
            </td>
          </tr>

          <tr>
            <td style="padding:28px;">
              <p style="margin:0 0 14px 0; font-size:15px; color:#334155;">
                ${isEs ? `Hola ${escapeHtml(firstName)},` : `Hi ${escapeHtml(firstName)},`}
              </p>

              <p style="margin:0 0 18px 0; font-size:15px; line-height:1.55; color:#1e293b;">
                ${
                  isEs
                    ? `Se ha publicado un nuevo informe oficial en la SEC para <strong>${escapeHtml(companyName)} (${escapeHtml(ticker)})</strong>:`
                    : `A new official SEC filing has been published for <strong>${escapeHtml(companyName)} (${escapeHtml(ticker)})</strong>:`
                }
              </p>

              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f8fafc; border:1px solid #e2e8f0; border-left:4px solid #2563eb; border-radius:10px; margin-bottom:22px;">
                <tr>
                  <td style="padding:16px 18px;">
                    <div style="margin-bottom:8px;">
                      <span style="display:inline-block; padding:3px 8px; font-size:10px; font-weight:800; letter-spacing:0.08em; border-radius:6px; background-color:#dbeafe; color:#1d4ed8; text-transform:uppercase;">
                        ${badgeText}
                      </span>
                      <span style="display:inline-block; margin-left:6px; padding:3px 8px; font-size:11px; font-weight:800; border-radius:6px; background-color:#07162C; color:#fbbf24;">
                        Form ${escapeHtml(filing.form_type)}
                      </span>
                    </div>
                    <div style="font-size:15px; font-weight:700; color:#0f172a; margin-bottom:6px;">
                      ${escapeHtml(filing.title)}
                    </div>
                    <div style="font-size:12px; color:#64748b;">
                      ${isEs ? "Fecha de presentación:" : "Filing Date:"} <strong>${escapeHtml(filing.filing_date)}</strong>
                      ${
                        filing.report_date
                          ? ` · ${isEs ? "Periodo:" : "Period:"} <strong>${escapeHtml(filing.report_date)}</strong>`
                          : ""
                      }
                    </div>
                  </td>
                </tr>
              </table>

              <table role="presentation" cellspacing="0" cellpadding="0" style="margin-bottom:20px;">
                <tr>
                  <td style="padding-right:10px;">
                    <a href="${filing.document_url}" target="_blank" style="display:inline-block; padding:12px 20px; background-color:#2563eb; color:#ffffff; text-decoration:none; border-radius:9px; font-size:13px; font-weight:700;">
                      ${isEs ? "Abrir Documento SEC ↗" : "Open SEC Document ↗"}
                    </a>
                  </td>
                  <td>
                    <a href="${companyUrl}" target="_blank" style="display:inline-block; padding:12px 20px; background-color:#f1f5f9; color:#0f172a; border:1px solid #cbd5e1; text-decoration:none; border-radius:9px; font-size:13px; font-weight:700;">
                      ${isEs ? `Ver Modelo ${escapeHtml(ticker)}` : `Open ${escapeHtml(ticker)} Model`}
                    </a>
                  </td>
                </tr>
              </table>

              <p style="margin:0; font-size:11px; color:#64748b; border-top:1px solid #e2e8f0; padding-top:14px;">
                ${
                  isEs
                    ? `Recibes este aviso porque tienes activadas las alertas para ${escapeHtml(ticker)} en Ourios Analytics. Puedes gestionar tus alertas desde la ficha de la compañía.`
                    : `You are receiving this alert because you subscribed to notifications for ${escapeHtml(ticker)} on Ourios Analytics. You can manage your alerts anytime on the company page.`
                }
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = isEs
    ? `Hola ${firstName},\n\nNuevo informe SEC para ${companyName} (${ticker}):\nForm ${filing.form_type} - ${filing.title} (${filing.filing_date})\nDocumento SEC: ${filing.document_url}\nVer modelo en Ourios: ${companyUrl}`
    : `Hi ${firstName},\n\nNew SEC filing for ${companyName} (${ticker}):\nForm ${filing.form_type} - ${filing.title} (${filing.filing_date})\nSEC Document: ${filing.document_url}\nView model on Ourios: ${companyUrl}`;

  return { subject, html, text };
}

export async function GET(request) {
  const startedAt = Date.now();

  try {
    const authHeader = request.headers.get("authorization");
    const { searchParams } = new URL(request.url);
    const querySecret = searchParams.get("secret");
    const onlyTicker = searchParams.get("ticker")?.trim().toUpperCase() || null;
    const cronSecret = process.env.CRON_SECRET;

    if (
      cronSecret &&
      authHeader !== `Bearer ${cronSecret}` &&
      querySecret !== cronSecret
    ) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    // 1. Cargar compañías con sec_cik configurado
    const companiesRes = onlyTicker
      ? await query(
          `SELECT ticker, name, sec_cik
           FROM shipping_company_financials
           WHERE UPPER(ticker) = $1 AND sec_cik IS NOT NULL AND TRIM(sec_cik) <> ''`,
          [onlyTicker]
        )
      : await query(
          `SELECT ticker, name, sec_cik
           FROM shipping_company_financials
           WHERE sec_cik IS NOT NULL AND TRIM(sec_cik) <> ''
           ORDER BY ticker ASC`
        );

    const companies = companiesRes.rows || [];
    if (companies.length === 0) {
      return NextResponse.json({
        ok: true,
        message: "No hay compañías con sec_cik configurado",
        processed: 0,
      });
    }

    // 2. Comprobar qué tickers ya tienen histórico sembrado en company_filings
    const seededRes = await query(
      `SELECT DISTINCT UPPER(ticker) AS ticker FROM company_filings`
    );
    const seededTickers = new Set(seededRes.rows.map((r) => r.ticker));

    const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "https://ouriosanalytics.com").replace(/\/$/, "");
    const summary = [];
    const errors = [];
    let totalNewFilings = 0;
    let totalEmailsSent = 0;

    for (const comp of companies) {
      const ticker = String(comp.ticker).trim().toUpperCase();
      const cik10 = normalizeCik(comp.sec_cik);
      if (!cik10) continue;

      try {
        const secRes = await fetchSecSubmissions(cik10);
        if (!secRes.ok) {
          errors.push({ ticker, cik: cik10, status: secRes.status });
          await sleep(140);
          continue;
        }

        const secJson = await secRes.json();
        const recent = secJson?.filings?.recent;
        if (!recent || !Array.isArray(recent.accessionNumber)) {
          await sleep(140);
          continue;
        }

        const isInitialSeed = !seededTickers.has(ticker);
        const maxItems = Math.min(recent.accessionNumber.length, isInitialSeed ? 20 : 12);
        const newlyInserted = [];

        for (let i = 0; i < maxItems; i++) {
          const accessionNumber = String(recent.accessionNumber[i] || "").trim();
          const formType = String(recent.form[i] || "").trim().toUpperCase();
          const filingDate = String(recent.filingDate[i] || "").trim();
          const reportDate = String(recent.reportDate?.[i] || "").trim() || null;
          const primaryDocument = String(recent.primaryDocument?.[i] || "").trim();
          const primaryDocDescription = String(recent.primaryDocDescription?.[i] || "").trim();

          if (!accessionNumber || !formType || !filingDate) continue;

          const isImportant = IMPORTANT_FORMS.has(formType);
          const title = primaryDocDescription || `Form ${formType}`;
          const documentUrl = buildSecDocumentUrl(cik10, accessionNumber, primaryDocument);

          const insertRes = await query(
            `INSERT INTO company_filings (
              ticker, accession_number, form_type, filing_date, report_date,
              title, document_url, is_important
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
            ON CONFLICT (accession_number) DO NOTHING
            RETURNING id, ticker, form_type, filing_date::text AS filing_date, report_date::text AS report_date, title, document_url, is_important`,
            [
              ticker,
              accessionNumber,
              formType,
              filingDate,
              reportDate,
              title,
              documentUrl,
              isImportant,
            ]
          );

          if (insertRes.rows.length > 0) {
            newlyInserted.push(insertRes.rows[0]);
          }
        }

        totalNewFilings += newlyInserted.length;

        // 3. Si NO es la carga inicial y hay informes nuevos, notificar a suscriptores activos
        let emailsSentForTicker = 0;
        if (!isInitialSeed && newlyInserted.length > 0) {
          const subsRes = await query(
            `SELECT u.id, u.email, u.name, u.country, a.only_important
             FROM user_company_alerts a
             JOIN users u ON u.id = a.user_id
             WHERE UPPER(a.ticker) = $1
               AND (
                 u.super = true
                 OR u.premium = true
                 OR (u.subscription_ends_at IS NOT NULL AND u.subscription_ends_at > NOW())
                 OR (
                   (u.shipping_access = true OR u.has_shipping = true)
                   AND (u.shipping_ends_at IS NULL OR u.shipping_ends_at > NOW())
                   AND (u.shipping_expires_at IS NULL OR u.shipping_expires_at > NOW())
                 )
                 OR (u.trial_ends_at IS NOT NULL AND u.trial_ends_at > NOW())
               )`,
            [ticker]
          );

          const subscribers = subsRes.rows || [];
          if (subscribers.length > 0) {
            for (const filing of newlyInserted) {
              for (const sub of subscribers) {
                if (sub.only_important && !filing.is_important) {
                  continue;
                }

                const emailPayload = buildAlertEmail({
                  userName: sub.name,
                  companyName: comp.name || ticker,
                  ticker,
                  filing,
                  appUrl,
                  isEs: isSpanishUser(sub.country),
                });

                const sendResult = await resend.emails.send({
                  from: "Ourios Analytics <noreply@ouriosanalytics.com>",
                  to: [sub.email],
                  subject: emailPayload.subject,
                  html: emailPayload.html,
                  text: emailPayload.text,
                });

                if (!sendResult?.error) {
                  emailsSentForTicker += 1;
                  totalEmailsSent += 1;
                } else {
                  console.error(`Error Resend alerta ${ticker} -> ${sub.email}:`, sendResult.error);
                }
              }
            }
          }
        }

        if (newlyInserted.length > 0 || isInitialSeed) {
          summary.push({
            ticker,
            mode: isInitialSeed ? "initial_seed" : "incremental",
            inserted: newlyInserted.length,
            emailsSent: emailsSentForTicker,
          });
        }

        // Respetar el límite de 10 req/s de SEC EDGAR
        await sleep(140);
      } catch (compErr) {
        errors.push({ ticker, cik: cik10, error: compErr.message });
        await sleep(140);
      }
    }

    return NextResponse.json({
      ok: true,
      durationMs: Date.now() - startedAt,
      companiesChecked: companies.length,
      totalNewFilings,
      totalEmailsSent,
      summary,
      errors: errors.length > 0 ? errors : undefined,
    });
  } catch (error) {
    console.error("Error crítico en GET /api/cron/sync-sec:", error);
    return NextResponse.json(
      { error: "Error sincronizando SEC EDGAR", details: error.message },
      { status: 500 }
    );
  }
}