// src/app/api/cron/sync-eu/route.js
import { NextResponse } from "next/server";
import { query } from "@/lib/db";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const LOOKBACK_DAYS = 180;

function getCutoffDateStr(days = LOOKBACK_DAYS) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
}

/**
 * 1. Extractor de Oslo Børs / NewsWeb
 */
async function fetchNewsWebFilings(ticker, issuerId) {
  const cleanIssuerId = String(issuerId || "").trim();
  if (!cleanIssuerId) return [];

  const fromDate = getCutoffDateStr(LOOKBACK_DAYS);
  const toDate = new Date().toISOString().slice(0, 10);
  const apiUrl = `https://api3.oslo.oslobors.no/v1/newsreader/list?category=&issuer=${encodeURIComponent(
    cleanIssuerId
  )}&fromDate=${fromDate}&toDate=${toDate}&market=&messageTitle=`;

  const res = await fetch(apiUrl, {
    headers: {
      Accept: "application/json",
      "User-Agent": "OuriosAnalytics/1.0 (info@ouriosanalytics.com)",
    },
    cache: "no-store",
  });

  if (!res.ok) {
    throw new Error(`NewsWeb HTTP ${res.status} for ${ticker} (${cleanIssuerId})`);
  }

  const data = await res.json();
  const messages = Array.isArray(data?.data?.messages)
    ? data.data.messages
    : Array.isArray(data?.messages)
    ? data.messages
    : Array.isArray(data)
    ? data
    : [];

  return messages
    .map((m) => {
      const msgId = m.messageId || m.id;
      if (!msgId) return null;

      const rawDate = m.publishedTime || m.publishDate || m.date || "";
      const parsedDate = rawDate ? new Date(rawDate) : null;
      if (!parsedDate || Number.isNaN(parsedDate.getTime())) return null;

      const filingDate = parsedDate.toISOString().slice(0, 10);
      const title = String(m.title || "").replace(/\s+/g, " ").trim();
      if (!title) return null;

      const categoryName = String(
        m.category?.name || m.categoryName || m.category || ""
      ).toLowerCase();

      let formType = "NEWSWEB";
      if (categoryName.includes("buyback") || /buyback|own shares/i.test(title)) {
        formType = "BUYBACK";
      } else if (
        categoryName.includes("major") ||
        categoryName.includes("flagging") ||
        /large shareholding|flagging/i.test(title)
      ) {
        formType = "MAJOR_SH";
      } else if (
        categoryName.includes("mandatory") ||
        categoryName.includes("insider") ||
        /primary insider|pdmr/i.test(title)
      ) {
        formType = "INSIDER";
      }

      const isImportant =
        formType === "BUYBACK" ||
        formType === "MAJOR_SH" ||
        /quarter|result|dividend|annual|half[- ]year|report|inside information|fleet|acquisition|charter|agreement/i.test(
          `${categoryName} ${title}`
        );

      return {
        ticker,
        accession_number: `NW-${msgId}`,
        form_type: formType,
        filing_date: filingDate,
        report_date: filingDate,
        title,
        document_url: `https://newsweb.oslobors.no/message/${msgId}`,
        is_important: isImportant,
      };
    })
    .filter(Boolean);
}

/**
 * 2. Extractor de d'Amico International Shipping (DIS.MI) - Borsa Italiana / IR News
 */
async function fetchDamicoFilings() {
  const url =
    "https://investorrelations.damicointernationalshipping.com/en/ir-news";
  const res = await fetch(url, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
      Accept:
        "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    },
    cache: "no-store",
  });

  if (!res.ok) {
    throw new Error(`d'Amico IR HTTP ${res.status}`);
  }

  const html = await res.text();
  const blocks = html.split('<div class="blog-list-item">').slice(1);
  const cutoffStr = getCutoffDateStr(LOOKBACK_DAYS);
  const items = [];

  for (const block of blocks) {
    const hrefMatch = block.match(/<a\s+href="([^"]+)"/i);
    if (!hrefMatch) continue;
    const rawHref = hrefMatch[1].trim();
    const documentUrl = rawHref.startsWith("http")
      ? rawHref
      : `https://investorrelations.damicointernationalshipping.com${rawHref}`;

    const catMatch = block.match(/<span>\s*([^<]+?)\s*<\/span>/i);
    const category = catMatch ? catMatch[1].trim() : "Press release";

    const titleMatch = block.match(/<h2[^>]*>\s*([\s\S]*?)\s*<\/h2>/i);
    const title = titleMatch
      ? titleMatch[1]
          .replace(/<[^>]+>/g, "")
          .replace(/&#x27;/g, "'")
          .replace(/&amp;/g, "&")
          .replace(/&quot;/g, '"')
          .replace(/\s+/g, " ")
          .trim()
      : "";

    const dateMatch = block.match(
      /<div\s+class="txt"[^>]*>\s*<p>\s*([^<]+?)\s*<\/p>/i
    );
    const rawDateStr = dateMatch ? dateMatch[1].trim() : "";
    const parsedDate = rawDateStr ? new Date(rawDateStr) : null;
    if (!parsedDate || Number.isNaN(parsedDate.getTime())) continue;

    const filingDate = parsedDate.toISOString().slice(0, 10);
    if (filingDate < cutoffStr) continue;

    const idTailMatch = rawHref.match(/(\d{10,})$/);
    const accessionNumber = `DISMI-${
      idTailMatch
        ? idTailMatch[1]
        : rawHref.replace(/[^a-zA-Z0-9]/g, "").slice(-24)
    }`;

    const isImportant =
      /financial press release|results|dividend|half year|annual|buyback|quarterly/i.test(
        `${category} ${title}`
      );

    const formType = /financial press release/i.test(category)
      ? "RESULTS"
      : "PRESS";

    if (!title) continue;

    items.push({
      ticker: "DIS.MI",
      accession_number: accessionNumber,
      form_type: formType,
      filing_date: filingDate,
      report_date: filingDate,
      title,
      document_url: documentUrl,
      is_important: isImportant,
    });
  }

  return items;
}

/**
 * 3. Enviar alertas por email con Resend si hay comunicados nuevos
 */
async function sendAlertEmails(newFilings) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey || newFilings.length === 0) return 0;

  const fromEmail =
    process.env.RESEND_FROM_EMAIL ||
    "Ourios Analytics <alerts@ouriosanalytics.com>";

  let sentCount = 0;

  for (const filing of newFilings) {
    const subsRes = await query(
      `SELECT u.email, a.only_important
       FROM user_company_alerts a
       JOIN users u ON u.id = a.user_id
       WHERE UPPER(TRIM(a.ticker)) = UPPER($1)
         AND u.email IS NOT NULL
         AND TRIM(u.email) <> ''`,
      [filing.ticker]
    );

    const recipients = (subsRes.rows || []).filter((r) => {
      if (r.only_important && !filing.is_important) return false;
      return true;
    });

    for (const r of recipients) {
      try {
        const subject = `[${filing.ticker}] ${filing.form_type}: ${filing.title}`;
        const html = `
          <div style="font-family: system-ui, -apple-system, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; background: #07162C; color: #f8fafc; border-radius: 12px;">
            <p style="font-size: 11px; letter-spacing: 0.16em; text-transform: uppercase; color: #93c5fd; margin: 0 0 8px;">Ourios Analytics · Official Filing Alert</p>
            <h2 style="margin: 0 0 12px; color: #ffffff; font-size: 18px;">${filing.ticker} — ${filing.form_type}</h2>
            <p style="font-size: 15px; color: #e2e8f0; margin: 0 0 8px;"><strong>${filing.title}</strong></p>
            <p style="font-size: 12px; color: #94a3b8; margin: 0 0 20px;">Date: ${filing.filing_date}</p>
            <a href="${filing.document_url}" target="_blank" rel="noopener noreferrer" style="display: inline-block; padding: 10px 18px; background: #fbbf24; color: #0f172a; font-weight: 800; text-decoration: none; border-radius: 8px; font-size: 13px;">
              Open Official Document &nearr;
            </a>
          </div>
        `;

        const mailRes = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from: fromEmail,
            to: [r.email],
            subject,
            html,
          }),
        });

        if (mailRes.ok) sentCount += 1;
      } catch (mailErr) {
        console.error(
          `Error enviando alerta Resend a ${r.email} para ${filing.ticker}:`,
          mailErr
        );
      }
    }
  }

  return sentCount;
}

export async function GET(request) {
  try {
    // Seguridad opcional por CRON_SECRET si lo tienes configurado en Railway
    const cronSecret = process.env.CRON_SECRET;
    if (cronSecret) {
      const authHeader = request.headers.get("authorization") || "";
      const { searchParams } = new URL(request.url);
      const querySecret = searchParams.get("secret") || "";
      if (authHeader !== `Bearer ${cronSecret}` && querySecret !== cronSecret) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
    }

    // Obtener todas las navieras europeas configuradas en BD
    const compRes = await query(
      `SELECT UPPER(TRIM(ticker)) AS ticker, newsweb_issuer_id, filing_source
       FROM shipping_company_financials
       WHERE (newsweb_issuer_id IS NOT NULL AND TRIM(newsweb_issuer_id) <> '')
          OR filing_source IN ('NEWSWEB', 'BORSA_IT')
          OR UPPER(TRIM(ticker)) = 'DIS.MI'
       ORDER BY ticker ASC`
    );

    const companies = compRes.rows || [];
    const results = [];
    const allNewFilings = [];

    for (const comp of companies) {
      try {
        let fetched = [];

        if (comp.ticker === "DIS.MI" || comp.filing_source === "BORSA_IT") {
          fetched = await fetchDamicoFilings();
        } else if (comp.newsweb_issuer_id) {
          fetched = await fetchNewsWebFilings(
            comp.ticker,
            comp.newsweb_issuer_id
          );
        }

        let insertedCount = 0;

        for (const item of fetched) {
          const insRes = await query(
            `INSERT INTO company_filings (
               ticker,
               accession_number,
               form_type,
               filing_date,
               report_date,
               title,
               document_url,
               is_important
             )
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
             ON CONFLICT (accession_number) DO NOTHING
             RETURNING id`,
            [
              item.ticker,
              item.accession_number,
              item.form_type,
              item.filing_date,
              item.report_date,
              item.title,
              item.document_url,
              item.is_important,
            ]
          );

          if (insRes.rows?.length > 0) {
            insertedCount += 1;
            allNewFilings.push(item);
          }
        }

        results.push({
          ticker: comp.ticker,
          source:
            comp.ticker === "DIS.MI" || comp.filing_source === "BORSA_IT"
              ? "BORSA_IT"
              : "NEWSWEB",
          fetched: fetched.length,
          inserted: insertedCount,
        });
      } catch (compErr) {
        console.error(`Error sincronizando ${comp.ticker}:`, compErr);
        results.push({
          ticker: comp.ticker,
          error: compErr.message || "Error",
        });
      }
    }

    const emailsSent = await sendAlertEmails(allNewFilings);

    return NextResponse.json({
      ok: true,
      totalCompanies: companies.length,
      totalNewFilings: allNewFilings.length,
      emailsSent,
      results,
    });
  } catch (error) {
    console.error("Error en GET /api/cron/sync-eu:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Internal server error" },
      { status: 500 }
    );
  }
}