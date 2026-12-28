// src/app/api/cron/rsi-alerts/route.js
import { NextResponse } from "next/server";
import { Resend } from "resend";
import { query } from "@/lib/db";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const FROM_EMAIL =
  process.env.RESEND_FROM_EMAIL || "Ourios Analytics <alerts@ouriosanalytics.com>";
const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://ouriosanalytics.com"
).replace(/\/+$/, "");

function formatSharePrice(val, currencyCode = "USD") {
  const num = Number(val) || 0;
  const code = String(currencyCode || "USD").trim().toUpperCase();
  if (code === "USD") return `$${num.toFixed(2)}`;
  if (code === "EUR" || code === "EURO") return `€${num.toFixed(2)}`;
  if (code === "GBP") return `£${num.toFixed(2)}`;
  return `${code} ${num.toFixed(2)}`;
}

function buildRsiEmailHtml(companies, dateStr) {
  const oversold = companies.filter((c) => c.rsi_14 < 30);
  const overbought = companies.filter((c) => c.rsi_14 > 70);
  const neutral = companies.filter((c) => c.rsi_14 >= 30 && c.rsi_14 <= 70);

  const rowsHtml = companies
    .map((c) => {
      const rsi = Number(c.rsi_14);
      const isOversold = rsi < 30;
      const isOverbought = rsi > 70;

      const rowBg = isOversold
        ? "#ecfdf5"
        : isOverbought
        ? "#fff1f2"
        : "#ffffff";
      const badgeBg = isOversold
        ? "#d1fae5"
        : isOverbought
        ? "#ffe4e6"
        : "#f1f5f9";
      const badgeColor = isOversold
        ? "#065f46"
        : isOverbought
        ? "#9f1239"
        : "#334155";
      const badgeLabel = isOversold
        ? "SOBREVENTA"
        : isOverbought
        ? "SOBRECOMPRA"
        : "NEUTRAL";

      const tickerUpper = String(c.ticker).trim().toUpperCase();
      const priceText = formatSharePrice(c.share_price, c.currency);

      return `
        <tr style="background-color:${rowBg}; border-bottom:1px solid #e2e8f0;">
          <td style="padding:10px 12px; font-family:monospace; font-weight:800; color:#0f172a; font-size:13px;">
            <a href="${SITE_URL}/dashboard/shipping/${tickerUpper}" style="color:#0f172a; text-decoration:none;">
              ${tickerUpper}
            </a>
          </td>
          <td style="padding:10px 12px; color:#334155; font-size:13px;">
            ${c.name || tickerUpper}
          </td>
          <td style="padding:10px 12px; text-align:right; font-family:monospace; color:#334155; font-size:13px;">
            ${priceText}
          </td>
          <td style="padding:10px 12px; text-align:right; font-family:monospace; font-weight:800; color:${badgeColor}; font-size:13px;">
            ${rsi.toFixed(1)}
          </td>
          <td style="padding:10px 12px; text-align:center;">
            <span style="display:inline-block; padding:3px 8px; border-radius:999px; background-color:${badgeBg}; color:${badgeColor}; font-size:10px; font-weight:800; letter-spacing:0.04em;">
              ${badgeLabel}
            </span>
          </td>
        </tr>
      `;
    })
    .join("");

  return `
  <!DOCTYPE html>
  <html lang="es">
    <head>
      <meta charset="UTF-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1.0" />
      <title>Ourios Analytics · Resumen Diario RSI (14D)</title>
    </head>
    <body style="margin:0; padding:0; background-color:#f8fafc; font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
      <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#f8fafc; padding:24px 12px;">
        <tr>
          <td align="center">
            <table width="100%" cellpadding="0" cellspacing="0" style="max-width:680px; background-color:#ffffff; border-radius:16px; overflow:hidden; border:1px solid #e2e8f0; box-shadow:0 4px 20px rgba(15,23,42,0.06);">
              <!-- CABECERA -->
              <tr>
                <td style="background:linear-gradient(135deg,#07162C 0%,#0B2142 100%); padding:24px 28px; color:#ffffff;">
                  <div style="font-size:11px; font-weight:800; letter-spacing:0.18em; text-transform:uppercase; color:#93c5fd; margin-bottom:6px;">
                    Ourios Analytics · Technical Digest
                  </div>
                  <h1 style="margin:0; font-size:22px; font-weight:900; color:#ffffff;">
                    Resumen Diario RSI (14D)
                  </h1>
                  <div style="margin-top:6px; font-size:12px; color:#cbd5e1;">
                    Cierre de mercado · ${dateStr} · ${companies.length} navieras analizadas
                  </div>
                </td>
              </tr>

              <!-- TARJETAS DE RESUMEN -->
              <tr>
                <td style="padding:20px 28px 12px 28px;">
                  <table width="100%" cellpadding="0" cellspacing="0">
                    <tr>
                      <td width="32%" style="background-color:#ecfdf5; border:1px solid #a7f3d0; border-radius:10px; padding:12px; text-align:center;">
                        <div style="font-size:10px; font-weight:800; color:#047857; text-transform:uppercase; letter-spacing:0.06em;">Sobreventa (&lt; 30)</div>
                        <div style="font-size:22px; font-weight:900; color:#065f46; font-family:monospace; margin-top:2px;">${oversold.length}</div>
                      </td>
                      <td width="2%"></td>
                      <td width="32%" style="background-color:#f8fafc; border:1px solid #cbd5e1; border-radius:10px; padding:12px; text-align:center;">
                        <div style="font-size:10px; font-weight:800; color:#475569; text-transform:uppercase; letter-spacing:0.06em;">Neutral (30 – 70)</div>
                        <div style="font-size:22px; font-weight:900; color:#1e293b; font-family:monospace; margin-top:2px;">${neutral.length}</div>
                      </td>
                      <td width="2%"></td>
                      <td width="32%" style="background-color:#fff1f2; border:1px solid #fecdd3; border-radius:10px; padding:12px; text-align:center;">
                        <div style="font-size:10px; font-weight:800; color:#be123c; text-transform:uppercase; letter-spacing:0.06em;">Sobrecompra (&gt; 70)</div>
                        <div style="font-size:22px; font-weight:900; color:#9f1239; font-family:monospace; margin-top:2px;">${overbought.length}</div>
                      </td>
                    </tr>
                  </table>
                </td>
              </tr>

              <!-- TABLA -->
              <tr>
                <td style="padding:12px 28px 24px 28px;">
                  <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse; border:1px solid #e2e8f0; border-radius:10px; overflow:hidden;">
                    <thead>
                      <tr style="background-color:#0f172a; color:#ffffff; font-size:11px; text-transform:uppercase; letter-spacing:0.06em;">
                        <th style="padding:10px 12px; text-align:left;">Ticker</th>
                        <th style="padding:10px 12px; text-align:left;">Compañía</th>
                        <th style="padding:10px 12px; text-align:right;">Precio</th>
                        <th style="padding:10px 12px; text-align:right;">RSI (14)</th>
                        <th style="padding:10px 12px; text-align:center;">Estado</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${rowsHtml}
                    </tbody>
                  </table>
                </td>
              </tr>

              <!-- PIE -->
              <tr>
                <td style="background-color:#f8fafc; border-top:1px solid #e2e8f0; padding:16px 28px; text-align:center; font-size:11px; color:#64748b; line-height:1.5;">
                  Recibes este resumen porque tienes activadas las <strong>Alertas RSI</strong> en tu panel de Ourios Analytics.<br />
                  Puedes desactivarlas en cualquier momento desde el
                  <a href="${SITE_URL}/dashboard/shipping" style="color:#0284c7; font-weight:700; text-decoration:none;">Directorio de Navieras</a>.
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </body>
  </html>
  `;
}

export async function GET(request) {
  const startedAt = Date.now();
  try {
    const authHeader = request.headers.get("authorization");
    const { searchParams } = new URL(request.url);
    const querySecret = searchParams.get("secret");
    const testEmail = searchParams.get("testEmail")?.trim() || null;
    const cronSecret = process.env.CRON_SECRET;

    if (
      cronSecret &&
      authHeader !== `Bearer ${cronSecret}` &&
      querySecret !== cronSecret
    ) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    const resendKey = process.env.RESEND_API_KEY;
    if (!resendKey) {
      return NextResponse.json(
        { error: "Falta configurar RESEND_API_KEY en Railway" },
        { status: 500 }
      );
    }

    // 1. Obtener destinatarios
    let recipients = [];
    if (testEmail) {
      recipients = [testEmail];
    } else {
      const usersRes = await query(
        `SELECT email
         FROM users
         WHERE rsi_alerts_enabled = TRUE
           AND email IS NOT NULL
           AND TRIM(email) <> ''`
      );
      recipients = (usersRes.rows || [])
        .map((r) => String(r.email).trim().toLowerCase())
        .filter(Boolean);
    }

    if (recipients.length === 0) {
      return NextResponse.json({
        ok: true,
        sentCount: 0,
        message: "No hay usuarios con alertas RSI activadas.",
        durationMs: Date.now() - startedAt,
      });
    }

    // 2. Obtener compañías con RSI calculado (ordenadas de menor a mayor RSI)
    const compRes = await query(
      `SELECT ticker, name, currency, share_price, rsi_14
       FROM shipping_company_financials
       WHERE rsi_14 IS NOT NULL
       ORDER BY rsi_14 ASC, ticker ASC`
    );
    const companies = (compRes.rows || []).map((r) => ({
      ...r,
      rsi_14: Number(r.rsi_14),
    }));

    if (companies.length === 0) {
      return NextResponse.json({
        ok: true,
        sentCount: 0,
        message: "No hay compañías con RSI-14 calculado todavía.",
        durationMs: Date.now() - startedAt,
      });
    }

    const dateStr = new Date().toISOString().slice(0, 10);
    const oversoldCount = companies.filter((c) => c.rsi_14 < 30).length;
    const overboughtCount = companies.filter((c) => c.rsi_14 > 70).length;

    const subject = `Ourios Analytics · RSI Diario (${dateStr}) · ${oversoldCount} en sobreventa / ${overboughtCount} en sobrecompra`;
    const html = buildRsiEmailHtml(companies, dateStr);

    // 3. Enviar vía Resend (uno a uno para mantener la privacidad de cada email)
    const resend = new Resend(resendKey);
    const sent = [];
    const errors = [];

    for (const email of recipients) {
      try {
        const result = await resend.emails.send({
          from: FROM_EMAIL,
          to: email,
          subject,
          html,
        });
        if (result?.error) {
          errors.push({ email, error: result.error.message || result.error });
        } else {
          sent.push(email);
        }
      } catch (err) {
        errors.push({ email, error: err.message });
      }
    }

    return NextResponse.json({
      ok: true,
      mode: testEmail ? "test" : "broadcast",
      date: dateStr,
      companiesIncluded: companies.length,
      oversoldCount,
      overboughtCount,
      sentCount: sent.length,
      errors: errors.length > 0 ? errors : undefined,
      durationMs: Date.now() - startedAt,
    });
  } catch (error) {
    console.error("Error en GET /api/cron/rsi-alerts:", error);
    return NextResponse.json(
      { error: "Error enviando alertas RSI", details: error.message },
      { status: 500 }
    );
  }
}