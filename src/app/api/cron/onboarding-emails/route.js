// src/app/api/cron/onboarding-emails/route.js
import { NextResponse } from "next/server";
import { Resend } from "resend";
import { query } from "@/lib/db";
import { createUnsubscribeToken } from "@/lib/unsubscribeToken";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const resend = new Resend(process.env.RESEND_API_KEY);

function escapeHtml(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getFirstName(fullName = "") {
  const parts = String(fullName || "").trim().split(/\s+/);
  return parts[0] || "there";
}

function buildOnboardingEmail({ firstName, subject, description, youtubeUrl, unsubscribeUrl }) {
  const safeName = escapeHtml(firstName);
  const safeSubject = escapeHtml(subject);
  const safeDesc = escapeHtml(description);
  const isPlaylist = String(youtubeUrl).includes("playlist");
  const ctaLabel = isPlaylist ? "Watch Playlist on YouTube →" : "Watch Video on YouTube →";

  const text = `Hi ${firstName}!

${subject}

${description}

${ctaLabel}
${youtubeUrl}

Best regards,
The Ourios Analytics Team
Data. Insights. Smarter Decisions.

---
Don't want to receive these video tips? Unsubscribe here: ${unsubscribeUrl}`;

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeSubject}</title>
</head>
<body style="margin:0;padding:0;background-color:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f1f5f9;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background-color:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;box-shadow:0 10px 30px rgba(2,12,27,0.08);">

          <!-- CABECERA -->
          <tr>
            <td style="background:linear-gradient(135deg,#07162C 0%,#0B2142 100%);background-color:#07162C;padding:24px 32px;border-bottom:3px solid #fbbf24;">
              <div style="font-size:19px;font-weight:900;letter-spacing:0.08em;color:#ffffff;text-transform:uppercase;">
                OURIOS <span style="color:#fbbf24;">ANALYTICS</span>
              </div>
              <div style="font-size:10px;font-weight:700;letter-spacing:0.16em;color:#93c5fd;text-transform:uppercase;margin-top:4px;">
                Institutional Shipping Intelligence
              </div>
            </td>
          </tr>

          <!-- CUERPO -->
          <tr>
            <td style="padding:32px;font-size:15px;line-height:1.65;color:#1e293b;">
              <p style="margin:0 0 16px 0;font-size:16px;font-weight:700;color:#0f172a;">
                Hi ${safeName}!
              </p>

              <p style="margin:0 0 14px 0;font-size:18px;font-weight:800;color:#07162C;">
                ${safeSubject}
              </p>

              <p style="margin:0 0 26px 0;color:#334155;">
                ${safeDesc}
              </p>

              <!-- BOTÓN YOUTUBE -->
              <table role="presentation" cellspacing="0" cellpadding="0" style="margin:0 0 28px 0;">
                <tr>
                  <td align="center" style="border-radius:10px;background-color:#fbbf24;">
                    <a href="${escapeHtml(youtubeUrl)}" target="_blank" style="display:inline-block;padding:13px 26px;font-size:13px;font-weight:800;color:#07162C;text-decoration:none;text-transform:uppercase;letter-spacing:0.07em;">
                      ${ctaLabel}
                    </a>
                  </td>
                </tr>
              </table>

              <!-- FIRMA -->
              <div style="border-top:1px solid #e2e8f0;padding-top:18px;">
                <p style="margin:0 0 4px 0;font-size:14px;color:#334155;">Best regards,</p>
                <p style="margin:0 0 4px 0;font-size:15px;font-weight:800;color:#07162C;">The Ourios Analytics Team</p>
                <p style="margin:0;font-size:12px;font-weight:700;letter-spacing:0.06em;color:#2563eb;text-transform:uppercase;">
                  Data. Insights. Smarter Decisions.
                </p>
              </div>
            </td>
          </tr>

          <!-- PIE + UNSUBSCRIBE -->
          <tr>
            <td style="background-color:#f8fafc;padding:16px 32px;border-top:1px solid #e2e8f0;text-align:center;font-size:11px;color:#64748b;">
              &copy; ${new Date().getFullYear()} Ourios Analytics · <a href="https://ouriosanalytics.com" style="color:#2563eb;text-decoration:none;">ouriosanalytics.com</a>
              <br />
              <span style="display:inline-block;margin-top:6px;">
                Don't want to receive these video tips?
                <a href="${escapeHtml(unsubscribeUrl)}" style="color:#64748b;text-decoration:underline;">Unsubscribe</a>
              </span>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return { html, text };
}

export async function GET(request) {
  const startedAt = Date.now();
  try {
    const authHeader = request.headers.get("authorization");
    const { searchParams } = new URL(request.url);
    const querySecret = searchParams.get("secret");
    const testEmail = searchParams.get("testEmail")?.trim().toLowerCase() || null;
    const cronSecret = process.env.CRON_SECRET;

    if (
      cronSecret &&
      authHeader !== `Bearer ${cronSecret}` &&
      querySecret !== cronSecret
    ) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    if (!process.env.RESEND_API_KEY) {
      return NextResponse.json(
        { error: "Falta configurar RESEND_API_KEY" },
        { status: 500 }
      );
    }

    const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "https://ouriosanalytics.com").replace(/\/$/, "");

    // 1. Buscar usuarios elegibles + su historial de envíos + el siguiente vídeo pendiente
    const usersParams = [];
    let filterSql = "";
    if (testEmail) {
      usersParams.push(testEmail);
      filterSql = `AND LOWER(u.email) = $1`;
    }

    const eligibleRes = await query(
      `
      SELECT
        u.id::text AS user_id,
        u.name,
        u.email,
        COALESCE(stats.sent_count, 0)::int AS sent_count,
        stats.last_sent_at,
        next_email.id AS email_id,
        next_email.sort_order,
        next_email.subject,
        next_email.description,
        next_email.youtube_url
      FROM users u
      LEFT JOIN (
        SELECT
          user_id,
          COUNT(*)::int AS sent_count,
          MAX(sent_at) AS last_sent_at
        FROM onboarding_email_logs
        GROUP BY user_id
      ) stats ON stats.user_id = u.id::text
      CROSS JOIN LATERAL (
        SELECT oe.id, oe.sort_order, oe.subject, oe.description, oe.youtube_url
        FROM onboarding_emails oe
        WHERE oe.is_active = TRUE
          AND NOT EXISTS (
            SELECT 1
            FROM onboarding_email_logs l
            WHERE l.user_id = u.id::text
              AND l.email_id = oe.id
          )
        ORDER BY oe.sort_order ASC
        LIMIT 1
      ) next_email
      WHERE COALESCE(u.marketing_opt_out, FALSE) = FALSE
        ${filterSql}
        AND (
          stats.last_sent_at IS NULL
          OR (COALESCE(stats.sent_count, 0) < 4 AND stats.last_sent_at <= NOW() - INTERVAL '20 hours')
          OR (COALESCE(stats.sent_count, 0) >= 4 AND stats.last_sent_at <= NOW() - INTERVAL '44 hours')
        )
      ORDER BY u.id ASC
      LIMIT 100
      `,
      usersParams
    );

    const rows = eligibleRes.rows || [];
    const sent = [];
    const failed = [];

    for (const row of rows) {
      try {
        const token = createUnsubscribeToken(row.user_id);
        const unsubscribeUrl = `${appUrl}/api/unsubscribe?token=${encodeURIComponent(token)}`;
        const firstName = getFirstName(row.name);

        const { html, text } = buildOnboardingEmail({
          firstName,
          subject: row.subject,
          description: row.description,
          youtubeUrl: row.youtube_url,
          unsubscribeUrl,
        });

        const sendRes = await resend.emails.send({
          from: "Ourios Analytics <noreply@ouriosanalytics.com>",
          to: [row.email],
          subject: row.subject,
          html,
          text,
          headers: {
            "List-Unsubscribe": `<${unsubscribeUrl}>`,
            "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
          },
        });

        if (sendRes?.error) {
          throw new Error(sendRes.error.message || JSON.stringify(sendRes.error));
        }

        await query(
          `INSERT INTO onboarding_email_logs (user_id, email_id, sent_at)
           VALUES ($1, $2, NOW())
           ON CONFLICT (user_id, email_id) DO NOTHING`,
          [row.user_id, row.email_id]
        );

        sent.push({
          userId: row.user_id,
          email: row.email,
          sortOrder: row.sort_order,
          subject: row.subject,
        });
      } catch (err) {
        console.error(`Error enviando onboarding email a ${row.email}:`, err);
        failed.push({
          userId: row.user_id,
          email: row.email,
          error: err.message,
        });
      }
    }

    return NextResponse.json({
      ok: true,
      durationMs: Date.now() - startedAt,
      testMode: Boolean(testEmail),
      eligibleCount: rows.length,
      sentCount: sent.length,
      failedCount: failed.length,
      sent,
      failed: failed.length > 0 ? failed : undefined,
    });
  } catch (error) {
    console.error("Error crítico en GET /api/cron/onboarding-emails:", error);
    return NextResponse.json(
      { error: "Error en onboarding emails cron", details: error.message },
      { status: 500 }
    );
  }
}