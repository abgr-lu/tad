// src/app/api/auth/signup/route.js
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import { Resend } from "resend";
import { query } from "@/lib/db";

const resend = new Resend(process.env.RESEND_API_KEY);

const DISPOSABLE_DOMAINS = new Set([
  "10minutemail.com", "10minutemail.net", "guerrillamail.com", "guerrillamail.org",
  "guerrillamail.net", "guerrillamail.biz", "guerrillamail.de", "sharklasers.com",
  "mailinator.com", "mailinator.net", "mailinator2.com", "yopmail.com", "yopmail.fr",
  "yopmail.net", "tempmail.com", "temp-mail.org", "temp-mail.io", "tempmailo.com",
  "throwawaymail.com", "trashmail.com", "trashmail.net", "trashmail.me", "dispostable.com",
  "getnada.com", "nada.email", "maildrop.cc", "mintemail.com", "mytemp.email",
  "mohmal.com", "emailondeck.com", "fakeinbox.com", "mailnesia.com", "spambog.com",
  "discard.email", "discardmail.com", "tempr.email", "dropmail.me", "burnermail.io",
  "incognitomail.org", "anonbox.net", "harakirimail.com", "mailcatch.com", "meltmail.com",
  "spamgourmet.com", "crazymailing.com", "tmail.ws", "tmails.net", "moakt.com",
]);

function getCanonicalEmail(email) {
  const [localPart, domain] = email.split("@");
  if (!localPart || !domain) return email;

  if (domain === "gmail.com" || domain === "googlemail.com") {
    const withoutPlus = localPart.split("+")[0];
    const withoutDots = withoutPlus.replace(/\./g, "");
    return `${withoutDots}@gmail.com`;
  }

  return `${localPart.split("+")[0]}@${domain}`;
}

function getClientIp(request) {
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) {
    return forwardedFor.split(",")[0].trim();
  }
  const realIp = request.headers.get("x-real-ip");
  if (realIp) {
    return realIp.trim();
  }
  return "unknown";
}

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
  return parts[0] || "Investor";
}

function buildWelcomeEmail({ firstName, dashboardUrl, lang = "en" }) {
  const safeFirstName = escapeHtml(firstName);

  const copy = {
    en: {
      subject: "Welcome to Ourios Analytics!",
      subtitle: "Institutional Maritime Intelligence",
      greeting: `Dear ${safeFirstName},`,
      rawGreeting: `Dear ${firstName},`,
      welcome: "Welcome to Ourios Analytics!",
      p1: "Thank you for joining us. We're delighted to have you on board.",
      p2: "Our mission is to provide shipping investors with the data, insights and analytical tools they need to make better-informed investment decisions.",
      accessIntro: "With Ourios Analytics, you will have access to:",
      mod1Desc:
        "In-depth financial data, valuation metrics and performance analysis of listed shipping companies.",
      mod2Desc:
        "Detailed financial models designed to help you evaluate companies, assess investment opportunities and track market developments.",
      p3: "We are continuously working to expand and improve our platform, bringing you valuable insights and tools to stay ahead in an ever-changing shipping market.",
      p4: "If you have any questions, suggestions or feedback, please don't hesitate to get in touch. We'd love to hear from you.",
      p5: "Thank you for trusting Ourios Analytics. We look forward to being part of your investment journey!",
      cta: "Enter Ourios Terminal →",
      regards: "Best regards,",
      team: "The Ourios Analytics Team",
      tagline: "Data. Insights. Smarter Decisions.",
    },
    es: {
      subject: "¡Bienvenido a Ourios Analytics!",
      subtitle: "Inteligencia Marítima Institucional",
      greeting: `Estimado/a ${safeFirstName},`,
      rawGreeting: `Estimado/a ${firstName},`,
      welcome: "¡Bienvenido a Ourios Analytics!",
      p1: "Muchas gracias por unirte a nosotros. Estamos encantados de tenerte a bordo.",
      p2: "Nuestra misión es proporcionar a los inversores del sector marítimo los datos, el análisis y las herramientas necesarias para tomar decisiones de inversión mejor fundamentadas.",
      accessIntro: "Con Ourios Analytics tendrás acceso a:",
      mod1Desc:
        "Datos financieros detallados, métricas de valoración y análisis de rendimiento de compañías navieras cotizadas.",
      mod2Desc:
        "Modelos financieros detallados diseñados para ayudarte a evaluar compañías, analizar oportunidades de inversión y seguir la evolución del mercado.",
      p3: "Trabajamos continuamente para ampliar y mejorar nuestra plataforma, ofreciéndote análisis y herramientas de alto valor para mantenerte por delante en un mercado marítimo en constante cambio.",
      p4: "Si tienes cualquier pregunta, sugerencia o comentario, no dudes en ponerte en contacto con nosotros. Estaremos encantados de escucharte.",
      p5: "Gracias por confiar en Ourios Analytics. ¡Esperamos acompañarte en tu camino como inversor!",
      cta: "Entrar a Ourios Terminal →",
      regards: "Un cordial saludo,",
      team: "El equipo de Ourios Analytics",
      tagline: "Datos. Análisis. Decisiones más Inteligentes.",
    },
    fr: {
      subject: "Bienvenue sur Ourios Analytics !",
      subtitle: "Intelligence Maritime Institutionnelle",
      greeting: `Cher/Chère ${safeFirstName},`,
      rawGreeting: `Cher/Chère ${firstName},`,
      welcome: "Bienvenue sur Ourios Analytics !",
      p1: "Merci de nous avoir rejoints. Nous sommes ravis de vous compter parmi nous.",
      p2: "Notre mission est de fournir aux investisseurs du secteur maritime les données, les analyses et les outils nécessaires pour prendre des décisions d'investissement plus éclairées.",
      accessIntro: "Avec Ourios Analytics, vous aurez accès à :",
      mod1Desc:
        "Données financières approfondies, multiples de valorisation et analyse des performances des sociétés maritimes cotées.",
      mod2Desc:
        "Modèles financiers détaillés conçus pour vous aider à évaluer les sociétés, analyser les opportunités d'investissement et suivre l'évolution du marché.",
      p3: "Nous travaillons en permanence à l'enrichissement de notre plateforme afin de vous offrir des analyses et des outils précieux pour garder une longueur d'avance sur un marché maritime en constante évolution.",
      p4: "Si vous avez des questions, suggestions ou retours, n'hésitez pas à nous contacter. Nous serions ravis d'échanger avec vous.",
      p5: "Merci de faire confiance à Ourios Analytics. Nous sommes impatients de vous accompagner dans votre parcours d'investissement !",
      cta: "Accéder au Terminal Ourios →",
      regards: "Cordialement,",
      team: "L'équipe Ourios Analytics",
      tagline: "Données. Analyses. Décisions Plus Éclairées.",
    },
  };

  const c = copy[lang] || copy.en;

  const text = `${c.rawGreeting}

${c.welcome}

${c.p1}

${c.p2}

${c.accessIntro}
- Shipping Companies Module: ${c.mod1Desc}
- Excel Financial Modeling Platform: ${c.mod2Desc}

${c.p3}

${c.p4}

${c.p5}

${c.regards}
${c.team}
${c.tagline}

${dashboardUrl}`;

  const html = `
<!DOCTYPE html>
<html lang="${lang}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(c.subject)}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f1f5f9; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #0f172a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #f1f5f9; padding: 32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width: 600px; background-color: #ffffff; border-radius: 16px; overflow: hidden; border: 1px solid #e2e8f0; box-shadow: 0 10px 30px rgba(2, 12, 27, 0.08);">
          
          <!-- CABECERA INSTITUCIONAL -->
          <tr>
            <td style="background: linear-gradient(135deg, #07162C 0%, #0B2142 100%); background-color: #07162C; padding: 28px 32px; border-bottom: 3px solid #fbbf24;">
              <div style="font-size: 20px; font-weight: 900; letter-spacing: 0.08em; color: #ffffff; text-transform: uppercase;">
                OURIOS <span style="color: #fbbf24;">ANALYTICS</span>
              </div>
              <div style="font-size: 11px; font-weight: 700; letter-spacing: 0.16em; color: #93c5fd; text-transform: uppercase; margin-top: 4px;">
                ${c.subtitle}
              </div>
            </td>
          </tr>

          <!-- CUERPO DEL MENSAJE -->
          <tr>
            <td style="padding: 32px; font-size: 15px; line-height: 1.65; color: #1e293b;">
              <p style="margin: 0 0 18px 0; font-size: 16px; font-weight: 700; color: #0f172a;">
                ${c.greeting}
              </p>

              <p style="margin: 0 0 16px 0; font-size: 17px; font-weight: 800; color: #07162C;">
                ${c.welcome}
              </p>

              <p style="margin: 0 0 16px 0;">
                ${c.p1}
              </p>

              <p style="margin: 0 0 20px 0;">
                ${c.p2}
              </p>

              <p style="margin: 0 0 12px 0; font-weight: 700; color: #0f172a;">
                ${c.accessIntro}
              </p>

              <!-- BLOQUE DE MÓDULOS (Nombres propios intactos) -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin: 0 0 22px 0;">
                <tr>
                  <td style="padding: 14px 16px; background-color: #f8fafc; border-left: 3px solid #2563eb; border-radius: 0 10px 10px 0;">
                    <p style="margin: 0 0 10px 0; font-size: 14px; line-height: 1.55; color: #1e293b;">
                      <strong style="color: #07162C;">Shipping Companies Module:</strong> ${c.mod1Desc}
                    </p>
                    <p style="margin: 0; font-size: 14px; line-height: 1.55; color: #1e293b;">
                      <strong style="color: #07162C;">Excel Financial Modeling Platform:</strong> ${c.mod2Desc}
                    </p>
                  </td>
                </tr>
              </table>

              <p style="margin: 0 0 16px 0;">
                ${c.p3}
              </p>

              <p style="margin: 0 0 16px 0;">
                ${c.p4}
              </p>

              <p style="margin: 0 0 26px 0;">
                ${c.p5}
              </p>

              <!-- BOTÓN DE ACCESO DIRECTO -->
              <table role="presentation" cellspacing="0" cellpadding="0" style="margin: 0 0 28px 0;">
                <tr>
                  <td align="center" style="border-radius: 10px; background-color: #fbbf24;">
                    <a href="${dashboardUrl}" target="_blank" style="display: inline-block; padding: 13px 26px; font-size: 13px; font-weight: 800; color: #07162C; text-decoration: none; text-transform: uppercase; letter-spacing: 0.08em;">
                      ${c.cta}
                    </a>
                  </td>
                </tr>
              </table>

              <!-- FIRMA -->
              <div style="border-top: 1px solid #e2e8f0; padding-top: 20px;">
                <p style="margin: 0 0 4px 0; font-size: 14px; color: #334155;">
                  ${c.regards}
                </p>
                <p style="margin: 0 0 4px 0; font-size: 15px; font-weight: 800; color: #07162C;">
                  ${c.team}
                </p>
                <p style="margin: 0; font-size: 12px; font-weight: 700; letter-spacing: 0.06em; color: #2563eb; text-transform: uppercase;">
                  ${c.tagline}
                </p>
              </div>
            </td>
          </tr>

          <!-- PIE -->
          <tr>
            <td style="background-color: #f8fafc; padding: 16px 32px; border-top: 1px solid #e2e8f0; text-align: center; font-size: 11px; color: #64748b;">
              &copy; ${new Date().getFullYear()} Ourios Analytics · <a href="https://ouriosanalytics.com" style="color: #2563eb; text-decoration: none;">ouriosanalytics.com</a>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `;

  return { subject: c.subject, html, text };
}

export async function POST(request) {
  try {
    const body = await request.json();
    const { name, email, password } = body;

    const cookieStore = await cookies();
    const cookieLang = cookieStore.get("ourios_lang")?.value;
    const lang = ["en", "es", "fr"].includes(body?.lang)
      ? body.lang
      : ["en", "es", "fr"].includes(cookieLang)
      ? cookieLang
      : "en";

    if (!name || !email || !password) {
      return NextResponse.json(
        { error: "All fields are required." },
        { status: 400 }
      );
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const cleanName = String(name).trim();
    const domain = cleanEmail.split("@")[1] || "";

    if (!domain || DISPOSABLE_DOMAINS.has(domain)) {
      return NextResponse.json(
        { error: "Temporary or disposable email addresses are not allowed. Please use a permanent work or personal email." },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: "Password must be at least 6 characters long." },
        { status: 400 }
      );
    }

    const canonicalEmail = getCanonicalEmail(cleanEmail);
    const existingRes = await query(
      "SELECT id, email FROM users WHERE LOWER(email) = $1 LIMIT 1",
      [cleanEmail]
    );

    if (existingRes.rows.length > 0) {
      return NextResponse.json(
        { error: "An account is already registered with this email address." },
        { status: 409 }
      );
    }

    if (canonicalEmail.endsWith("@gmail.com")) {
      const gmailUsers = await query(
        "SELECT email FROM users WHERE LOWER(email) LIKE '%@gmail.com' OR LOWER(email) LIKE '%@googlemail.com'"
      );
      const isAliasDuplicate = gmailUsers.rows.some(
        (row) => getCanonicalEmail(row.email.toLowerCase()) === canonicalEmail
      );
      if (isAliasDuplicate) {
        return NextResponse.json(
          { error: "An account associated with this Gmail mailbox already exists." },
          { status: 409 }
        );
      }
    }

    const clientIp = getClientIp(request);
    let eligibleForTrial = true;

    if (clientIp && clientIp !== "unknown" && clientIp !== "::1" && clientIp !== "127.0.0.1") {
      const ipCheckRes = await query(
        `SELECT id FROM users WHERE signup_ip = $1 AND has_used_trial = true LIMIT 1`,
        [clientIp]
      );
      if (ipCheckRes.rows.length > 0) {
        eligibleForTrial = false;
      }
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const insertUserSql = eligibleForTrial
      ? `
        INSERT INTO users (
          name,
          email,
          password,
          signup_ip,
          trial_starts_at,
          trial_ends_at,
          has_used_trial,
          shipping_access,
          mining_access,
          excel_access,
          premium,
          super,
          created_at
        ) VALUES (
          $1, $2, $3, $4,
          NOW(),
          NOW() + INTERVAL '24 hours',
          true,
          true,
          false,
          false,
          false,
          false,
          NOW()
        )
        RETURNING id, name, email, trial_ends_at;
      `
      : `
        INSERT INTO users (
          name,
          email,
          password,
          signup_ip,
          trial_starts_at,
          trial_ends_at,
          has_used_trial,
          shipping_access,
          mining_access,
          excel_access,
          premium,
          super,
          created_at
        ) VALUES (
          $1, $2, $3, $4,
          NULL,
          NULL,
          true,
          false,
          false,
          false,
          false,
          false,
          NOW()
        )
        RETURNING id, name, email, trial_ends_at;
      `;

    const newUserRes = await query(insertUserSql, [
      cleanName,
      cleanEmail,
      hashedPassword,
      clientIp,
    ]);
    const newUser = newUserRes.rows[0];

    const sessionToken = crypto.randomBytes(32).toString("hex");
    await query(
      `INSERT INTO sessions (user_id, session_token) VALUES ($1, $2)`,
      [newUser.id, sessionToken]
    );

    cookieStore.set("session_token", sessionToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    try {
      const trialInfo = eligibleForTrial && newUser.trial_ends_at
        ? `${new Date(newUser.trial_ends_at).toLocaleString("es-ES", { timeZone: "Europe/Madrid" })} (hora Madrid)`
        : "NO CONCEDIDO (IP ya utilizada previamente)";

      const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "https://ouriosanalytics.com").replace(/\/$/, "");
      const firstName = getFirstName(newUser.name);
      const welcomeContent = buildWelcomeEmail({
        firstName,
        dashboardUrl: `${appUrl}/dashboard`,
        lang,
      });

      const [welcomeRes, adminRes] = await Promise.allSettled([
        resend.emails.send({
          from: "Ourios Analytics <noreply@ouriosanalytics.com>",
          to: [newUser.email],
          subject: welcomeContent.subject,
          html: welcomeContent.html,
          text: welcomeContent.text,
        }),
        resend.emails.send({
          from: "Ourios Analytics <noreply@ouriosanalytics.com>",
          to: ["abgrodriguezlpl@gmail.com"],
          subject: `[Ourios Signup] Nuevo usuario: ${newUser.name} (${lang.toUpperCase()})`,
          html: `
            <div style="font-family: Arial, sans-serif; padding: 20px; background-color: #f8fafc; color: #0f172a;">
              <h2 style="color: #2563eb; text-transform: uppercase; font-size: 18px; margin-bottom: 16px;">
                Nuevo Registro en Ourios Analytics
              </h2>
              <p style="margin: 6px 0;"><strong>ID Usuario:</strong> #${newUser.id}</p>
              <p style="margin: 6px 0;"><strong>Nombre:</strong> ${escapeHtml(newUser.name)}</p>
              <p style="margin: 6px 0;"><strong>Email:</strong> ${escapeHtml(newUser.email)}</p>
              <p style="margin: 6px 0;"><strong>Idioma elegido:</strong> ${lang.toUpperCase()}</p>
              <p style="margin: 6px 0;"><strong>IP Registro:</strong> ${escapeHtml(clientIp)}</p>
              <p style="margin: 6px 0;"><strong>Fin Free Trial (24h):</strong> ${trialInfo}</p>
              <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
              <p style="font-size: 12px; color: #64748b;">
                Notificación automática generada tras completar el alta en ouriosanalytics.com.
              </p>
            </div>
          `,
        }),
      ]);

      if (welcomeRes.status === "rejected" || welcomeRes.value?.error) {
        console.error(
          "Aviso: falló el email de bienvenida en Resend:",
          welcomeRes.status === "rejected" ? welcomeRes.reason : welcomeRes.value.error
        );
      }
      if (adminRes.status === "rejected" || adminRes.value?.error) {
        console.error(
          "Aviso: falló el email de notificación interna en Resend:",
          adminRes.status === "rejected" ? adminRes.reason : adminRes.value.error
        );
      }
    } catch (emailError) {
      console.error("Aviso: usuario creado pero falló el envío de emails en Resend:", emailError);
    }

    return NextResponse.json({
      success: true,
      eligibleForTrial,
      message: eligibleForTrial
        ? "Account created successfully with 24-hour free trial."
        : "Account created. Free trial was already used from this network.",
      user: {
        id: newUser.id,
        name: newUser.name,
        email: newUser.email,
        trialEndsAt: newUser.trial_ends_at,
      },
    });
  } catch (error) {
    console.error("Error en /api/auth/signup:", error);
    return NextResponse.json(
      { error: "Internal server error during registration.", details: error.message },
      { status: 500 }
    );
  }
}