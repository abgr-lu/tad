// src/app/api/admin/broadcast-email/route.js
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { Resend } from "resend";
import { query } from "@/lib/db";
import { getUserPermissions } from "@/lib/permissions";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const FROM_EMAIL =
  process.env.RESEND_FROM_EMAIL || "Ourios Analytics <alerts@ouriosanalytics.com>";
const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://ouriosanalytics.com"
).replace(/\/+$/, "");

function escapeHtml(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildBroadcastHtml({ title, subtitle, message, ctaText, ctaUrl }) {
  // Convierte los saltos de línea en párrafos / <br /> limpios
  const formattedBody = escapeHtml(message || "")
    .split(/\n\s*\n/)
    .map(
      (paragraph) =>
        `<p style="margin:0 0 14px 0; color:#334155; font-size:14px; line-height:1.65;">${paragraph.replace(
          /\n/g,
          "<br />"
        )}</p>`
    )
    .join("");

  const hasCta = Boolean(ctaText && ctaText.trim() && ctaUrl && ctaUrl.trim());
  const safeCtaUrl = hasCta ? ctaUrl.trim() : "";
  const safeCtaText = hasCta ? escapeHtml(ctaText.trim()) : "";

  const ctaBlock = hasCta
    ? `
      <div style="margin-top:22px; text-align:center;">
        <a href="${safeCtaUrl}" style="display:inline-block; background-color:#fbbf24; color:#0f172a; font-weight:800; font-size:13px; text-transform:uppercase; letter-spacing:0.06em; text-decoration:none; padding:12px 26px; border-radius:10px;">
          ${safeCtaText}
        </a>
      </div>
    `
    : "";

  return `
  <!DOCTYPE html>
  <html lang="en">
    <head>
      <meta charset="UTF-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1.0" />
      <title>${escapeHtml(title || "Ourios Analytics")}</title>
    </head>
    <body style="margin:0; padding:0; background-color:#f8fafc; font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
      <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#f8fafc; padding:24px 12px;">
        <tr>
          <td align="center">
            <table width="100%" cellpadding="0" cellspacing="0" style="max-width:680px; background-color:#ffffff; border-radius:16px; overflow:hidden; border:1px solid #e2e8f0; box-shadow:0 4px 20px rgba(15,23,42,0.06);">
              <!-- HEADER -->
              <tr>
                <td style="background:linear-gradient(135deg,#07162C 0%,#0B2142 100%); padding:24px 28px; color:#ffffff;">
                  <div style="font-size:11px; font-weight:800; letter-spacing:0.18em; text-transform:uppercase; color:#93c5fd; margin-bottom:6px;">
                    Ourios Analytics · Announcement
                  </div>
                  <h1 style="margin:0; font-size:22px; font-weight:900; color:#ffffff;">
                    ${escapeHtml(title || "Platform Update")}
                  </h1>
                  ${
                    subtitle
                      ? `<div style="margin-top:6px; font-size:12px; color:#cbd5e1;">${escapeHtml(
                          subtitle
                        )}</div>`
                      : ""
                  }
                </td>
              </tr>

              <!-- BODY -->
              <tr>
                <td style="padding:26px 28px;">
                  ${formattedBody}
                  ${ctaBlock}
                </td>
              </tr>

              <!-- FOOTER -->
              <tr>
                <td style="background-color:#f8fafc; border-top:1px solid #e2e8f0; padding:16px 28px; text-align:center; font-size:11px; color:#64748b; line-height:1.5;">
                  You are receiving this announcement as a registered user of <strong>Ourios Analytics</strong>.<br />
                  Visit your dashboard at
                  <a href="${SITE_URL}/dashboard" style="color:#0284c7; font-weight:700; text-decoration:none;">ouriosanalytics.com</a>.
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

async function getAdminUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get("session_token")?.value;
  if (!token) return null;

  const res = await query(
    `SELECT u.*
     FROM users u
     JOIN sessions s ON u.id = s.user_id
     WHERE s.session_token = $1
     LIMIT 1`,
    [token]
  );
  const user = res.rows?.[0];
  if (!user) return null;

  const perms = getUserPermissions(user);
  // Ajusta si en tu permissions.js el campo de admin se llama distinto (ej. perms.isAdmin)
  const isAdmin =
    Boolean(perms?.isAdmin) ||
    String(user.role || "").toLowerCase() === "admin" ||
    Boolean(user.is_admin);

  return isAdmin ? user : null;
}

export async function POST(request) {
  const startedAt = Date.now();
  try {
    const adminUser = await getAdminUser();
    if (!adminUser) {
      return NextResponse.json({ error: "No autorizado (solo Admin)" }, { status: 403 });
    }

    const resendKey = process.env.RESEND_API_KEY;
    if (!resendKey) {
      return NextResponse.json(
        { error: "Falta configurar RESEND_API_KEY en Railway" },
        { status: 500 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const subject = String(body.subject || "").trim();
    const title = String(body.title || subject || "").trim();
    const subtitle = String(body.subtitle || "").trim();
    const message = String(body.message || "").trim();
    const ctaText = String(body.ctaText || "").trim();
    const ctaUrl = String(body.ctaUrl || "").trim();
    const mode = body.mode === "broadcast" ? "broadcast" : "test"; // "test" | "broadcast"

    if (!subject || !message) {
      return NextResponse.json(
        { error: "El asunto y el mensaje son obligatorios." },
        { status: 400 }
      );
    }

    let recipients = [];
    if (mode === "test") {
      const targetEmail = String(body.testEmail || adminUser.email || "")
        .trim()
        .toLowerCase();
      if (!targetEmail) {
        return NextResponse.json(
          { error: "Indica un email para la prueba." },
          { status: 400 }
        );
      }
      recipients = [targetEmail];
    } else {
      // TODOS los usuarios registrados con email válido, sin filtrar por módulo
      const usersRes = await query(
        `SELECT DISTINCT LOWER(TRIM(email)) AS email
         FROM users
         WHERE email IS NOT NULL
           AND TRIM(email) <> ''`
      );
      recipients = (usersRes.rows || [])
        .map((r) => r.email)
        .filter(Boolean);
    }

    if (recipients.length === 0) {
      return NextResponse.json({
        ok: true,
        mode,
        sentCount: 0,
        message: "No se encontraron destinatarios.",
      });
    }

    const html = buildBroadcastHtml({ title, subtitle, message, ctaText, ctaUrl });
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
      mode,
      totalRecipients: recipients.length,
      sentCount: sent.length,
      errors: errors.length > 0 ? errors : undefined,
      durationMs: Date.now() - startedAt,
    });
  } catch (error) {
    console.error("Error en POST /api/admin/broadcast-email:", error);
    return NextResponse.json(
      { error: "Error enviando el correo", details: error.message },
      { status: 500 }
    );
  }
}