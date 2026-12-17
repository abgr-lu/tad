// src/app/api/cron/sync-eu/route.js
import { NextResponse } from "next/server";
import { query } from "@/lib/db";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const RESEND_API_KEY = process.env.RESEND_API_KEY;
const EMAIL_FROM = process.env.EMAIL_FROM || "Ourios Analytics <info@ouriosanalytics.com>";
const CRON_SECRET = process.env.CRON_SECRET || "OuriosCron2026Seguro";

function isSpanishUser(country) {
  const c = String(country || "").trim().toLowerCase();
  return [
    "spain", "españa", "espana", "mexico", "méxico", "colombia", "argentina",
    "chile", "peru", "perú", "uruguay", "ecuador", "venezuela", "panama",
    "panamá", "costa rica", "guatemala", "bolivia", "paraguay", "dominican"
  ].some((k) => c.includes(k));
}

function classifyNewsWebMessage(title = "", category = "") {
  const text = `${title} ${category}`.toLowerCase();

  // Relevantes (KEY)
  if (
    text.includes("quarter") ||
    text.includes("q1 ") || text.includes("q2 ") || text.includes("q3 ") || text.includes("q4 ") ||
    text.includes("annual report") ||
    text.includes("financial report") ||
    text.includes("results") ||
    text.includes("dividend") ||
    text.includes("inside information") ||
    text.includes("merger") ||
    text.includes("acquisition") ||
    text.includes("sale of vessel") ||
    text.includes("newbuilding") ||
    text.includes("charter") ||
    text.includes("refinanc") ||
    text.includes("bond issue")
  ) {
    return { formType: "NEWSWEB", isImportant: true };
  }

  if (text.includes("large shareholding") || text.includes("major shareholding") || text.includes("flagging")) {
    return { formType: "MAJOR_SH", isImportant: true };
  }

  if (text.includes("mandatory notification of trade") || text.includes("primary insider")) {
    return { formType: "INSIDER", isImportant: false };
  }

  if (text.includes("share buyback") || text.includes("treasury shares")) {
    return { formType: "BUYBACK", isImportant: true };
  }

  return { formType: "NOTICE", isImportant: false };
}

function decodeHtmlEntities(str = "") {
  return String(str || "")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/<[^>]+>/g, "")
    .trim();
}

function parseNewsWebRss(xmlText = "", maxItems = 20) {
  const items = [];
  const itemRegex = /<item>([\s\S]*?)<\/item>/gi;
  let match;

  while ((match = itemRegex.exec(xmlText)) !== null && items.length < maxItems) {
    const block = match[1];
    const titleMatch = block.match(/<title>([\s\S]*?)<\/title>/i);
    const linkMatch = block.match(/<link>([\s\S]*?)<\/link>/i);
    const pubDateMatch = block.match(/<pubDate>([\s\S]*?)<\/pubDate>/i);
    const guidMatch = block.match(/<guid[^>]*>([\s\S]*?)<\/guid>/i);
    const categoryMatch = block.match(/<category[^>]*>([\s\S]*?)<\/category>/i);

    const title = decodeHtmlEntities(titleMatch?.[1] || "");
    const link = decodeHtmlEntities(linkMatch?.[1] || "");
    const guid = decodeHtmlEntities(guidMatch?.[1] || link);
    const category = decodeHtmlEntities(categoryMatch?.[1] || "");
    const rawDate = pubDateMatch?.[1] ? new Date(pubDateMatch[1]) : new Date();
    const filingDate = Number.isNaN(rawDate.getTime())
      ? new Date().toISOString().slice(0, 10)
      : rawDate.toISOString().slice(0, 10);

    // Extraer ID único de NewsWeb para evitar duplicados
    const idFromUrl = link.match(/message\/(\d+)/i)?.[1] || guid.replace(/[^a-zA-Z0-9_-]/g, "").slice(-24);
    const accessionNumber = `NW-${idFromUrl}`;

    if (title && link) {
      const { formType, isImportant } = classifyNewsWebMessage(title, category);
      items.push({
        accessionNumber,
        formType,
        filingDate,
        reportDate: null,
        title: title.slice(0, 300),
        documentUrl: link,
        isImportant,
      });
    }
  }

  return items;
}

async function sendFilingEmail({ to, isEs, companyName, ticker, filing }) {
  if (!RESEND_API_KEY) return false;

  const subject = isEs
    ? `[Ourios] Nuevo comunicado oficial: ${ticker} (${filing.formType})`
    : `[Ourios] New Oslo Børs Filing: ${ticker} (${filing.formType})`;

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #07162C; color: #f8fafc; border-radius: 16px; overflow: hidden; border: 1px solid #1e3a8a;">
      <div style="padding: 20px 24px; background: #0B2142; border-bottom: 1px solid rgba(251,191,36,0.35);">
        <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.16em; color: #93c5fd; font-weight: bold;">
          ${isEs ? "Alerta Oficial Oslo Børs / NewsWeb" : "Official Oslo Børs / NewsWeb Alert"}
        </div>
        <h2 style="margin: 6px 0 0; font-size: 20px; color: #ffffff;">
          ${companyName} <span style="color: #fbbf24;">(${ticker})</span>
        </h2>
      </div>
      <div style="padding: 24px;">
        <p style="margin: 0 0 12px; font-size: 13px; color: #cbd5e1;">
          ${isEs ? "Se ha publicado un nuevo comunicado oficial en NewsWeb (Oslo Børs):" : "A new official announcement has been published on NewsWeb (Oslo Børs):"}
        </p>
        <div style="background: #050F1E; border: 1px solid #1e3a5f; border-radius: 12px; padding: 16px; margin-bottom: 20px;">
          <div style="margin-bottom: 8px;">
            <span style="display: inline-block; background: rgba(251,191,36,0.15); color: #fbbf24; border: 1px solid rgba(251,191,36,0.4); padding: 3px 8px; border-radius: 6px; font-size: 11px; font-weight: bold;">
              ${filing.formType}
            </span>
            <span style="margin-left: 8px; font-size: 12px; color: #94a3b8;">
              ${filing.filingDate}
            </span>
          </div>
          <div style="font-size: 15px; font-weight: bold; color: #ffffff; line-height: 1.4;">
            ${filing.title}
          </div>
        </div>
        <a href="${filing.documentUrl}" target="_blank" rel="noopener noreferrer"
           style="display: inline-block; background: #fbbf24; color: #020617; text-decoration: none; font-weight: bold; font-size: 13px; padding: 11px 20px; border-radius: 10px;">
          ${isEs ? "Ver comunicado oficial ↗" : "Open Official Notice ↗"}
        </a>
        <a href="https://ouriosanalytics.com/dashboard/shipping/${encodeURIComponent(ticker)}"
           style="display: inline-block; margin-left: 10px; background: rgba(255,255,255,0.08); color: #e2e8f0; text-decoration: none; font-weight: bold; font-size: 13px; padding: 11px 18px; border-radius: 10px; border: 1px solid rgba(255,255,255,0.15);">
          ${isEs ? "Abrir modelo en Ourios" : "Open Model in Ourios"}
        </a>
      </div>
    </div>
  `;

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: EMAIL_FROM,
        to: [to],
        subject,
        html,
      }),
    });
    return res.ok;
  } catch (err) {
    console.error("Error enviando email NewsWeb:", err);
    return false;
  }
}

export async function GET(request) {
  const startedAt = Date.now();
  const authHeader = request.headers.get("authorization") || "";
  if (authHeader !== `Bearer ${CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const singleTicker = searchParams.get("ticker")
    ? String(searchParams.get("ticker")).trim().toUpperCase()
    : null;

  try {
    const compRes = await query(
      `SELECT ticker, name, newsweb_issuer_id
       FROM shipping_company_financials
       WHERE filing_source = 'NEWSWEB'
         AND newsweb_issuer_id IS NOT NULL
         AND TRIM(newsweb_issuer_id) <> ''
         ${singleTicker ? "AND UPPER(ticker) = $1" : ""}
       ORDER BY ticker ASC`,
      singleTicker ? [singleTicker] : []
    );

    const companies = compRes.rows || [];
    const summary = [];
    let totalNewFilings = 0;
    let totalEmailsSent = 0;

    for (const comp of companies) {
      const ticker = String(comp.ticker).trim().toUpperCase();
      const nwCode = String(comp.newsweb_issuer_id).trim().toUpperCase();

      // Comprobar si ya existen registros para este ticker (si es 0 => initial_seed silencioso)
      const countRes = await query(
        `SELECT COUNT(*)::int AS cnt FROM company_filings WHERE UPPER(ticker) = $1`,
        [ticker]
      );
      const isInitialSeed = (countRes.rows?.[0]?.cnt || 0) === 0;

      const rssUrl = `https://newsweb.oslobors.no/rss?issuer=${encodeURIComponent(nwCode)}`;
      let filings = [];

      try {
        const res = await fetch(rssUrl, {
          headers: { "User-Agent": "OuriosAnalytics/1.0 (info@ouriosanalytics.com)" },
          cache: "no-store",
        });

        if (!res.ok) {
          summary.push({ ticker, error: `HTTP ${res.status}` });
          continue;
        }

        const xmlText = await res.text();
        filings = parseNewsWebRss(xmlText, 20);
      } catch (fetchErr) {
        summary.push({ ticker, error: fetchErr.message });
        continue;
      }

      let inserted = 0;
      let emailsSent = 0;

      for (const f of filings) {
        const ins = await query(
          `INSERT INTO company_filings
             (ticker, accession_number, form_type, filing_date, report_date, title, document_url, is_important)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
           ON CONFLICT (accession_number) DO NOTHING
           RETURNING id`,
          [ticker, f.accessionNumber, f.formType, f.filingDate, f.reportDate, f.title, f.documentUrl, f.isImportant]
        );

        if (ins.rows?.length > 0) {
          inserted++;
          totalNewFilings++;

          if (!isInitialSeed) {
            // Buscar suscriptores activos para este ticker
            const subsRes = await query(
              `SELECT u.email, u.country, u.super, u.premium, u.subscription_ends_at,
                      u.shipping_access, u.has_shipping, u.shipping_ends_at, u.shipping_expires_at,
                      u.trial_ends_at, a.only_important
               FROM user_company_alerts a
               JOIN users u ON u.id = a.user_id
               WHERE UPPER(a.ticker) = $1`,
              [ticker]
            );

            const now = new Date();
            const isFuture = (d) => (d ? new Date(d) > now : false);

            for (const sub of subsRes.rows || []) {
              if (sub.only_important && !f.isImportant) continue;

              const hasActiveShipping =
                Boolean(sub.shipping_access || sub.has_shipping) &&
                (!sub.shipping_ends_at || isFuture(sub.shipping_ends_at)) &&
                (!sub.shipping_expires_at || isFuture(sub.shipping_expires_at));

              const canReceive =
                Boolean(sub.super) ||
                Boolean(sub.premium) ||
                isFuture(sub.subscription_ends_at) ||
                hasActiveShipping ||
                isFuture(sub.trial_ends_at);

              if (!canReceive) continue;

              const ok = await sendFilingEmail({
                to: sub.email,
                isEs: isSpanishUser(sub.country),
                companyName: comp.name,
                ticker,
                filing: f,
              });

              if (ok) {
                emailsSent++;
                totalEmailsSent++;
              }
            }
          }
        }
      }

      summary.push({
        ticker,
        mode: isInitialSeed ? "initial_seed" : "incremental",
        inserted,
        emailsSent,
      });
    }

    return NextResponse.json({
      ok: true,
      durationMs: Date.now() - startedAt,
      companiesChecked: companies.length,
      totalNewFilings,
      totalEmailsSent,
      summary,
    });
  } catch (error) {
    console.error("Error en /api/cron/sync-eu:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}