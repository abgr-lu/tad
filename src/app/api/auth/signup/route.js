// src/app/api/auth/signup/route.js
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import { Resend } from "resend";
import { query } from "@/lib/db";

const resend = new Resend(process.env.RESEND_API_KEY);

// Lista de dominios de correo temporal / desechable más habituales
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

/**
 * Normaliza el correo para evitar alias tipo usuario+test@gmail.com o u.s.u.a.r.i.o@gmail.com
 */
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

/**
 * Obtiene la IP real del cliente detrás de proxies/CDNs (Railway, Cloudflare, etc.)
 */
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

export async function POST(request) {
  try {
    const { name, email, password } = await request.json();

    // 1. Validaciones básicas
    if (!name || !email || !password) {
      return NextResponse.json(
        { error: "All fields are required." },
        { status: 400 }
      );
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const cleanName = String(name).trim();
    const domain = cleanEmail.split("@")[1] || "";

    // 2. Bloqueo de correos temporales / desechables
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

    // 3. Comprobar si el correo exacto o su versión canónica (alias + / puntos) ya existe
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

    // Comprobación adicional de alias de Gmail en BD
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

    // 4. Verificar si esta dirección IP ya ha disfrutado de un Free Trial anteriormente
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

    // 5. Hashear la contraseña
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // 6. Insertar nuevo usuario: concede 24h de Free Trial solo si la IP no lo ha usado antes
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

    // 7. Generar sesión automática para ingresar directo al Dashboard
    const sessionToken = crypto.randomBytes(32).toString("hex");
    await query(
      `INSERT INTO sessions (user_id, session_token) VALUES ($1, $2)`,
      [newUser.id, sessionToken]
    );

    // 8. Establecer cookie de sesión (7 días)
    const cookieStore = await cookies();
    cookieStore.set("session_token", sessionToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    // 9. Notificar nuevo registro por email mediante Resend (indicando si obtuvo Trial o IP repetida)
    try {
      const trialInfo = eligibleForTrial && newUser.trial_ends_at
        ? `${new Date(newUser.trial_ends_at).toLocaleString("es-ES", { timeZone: "Europe/Madrid" })} (hora Madrid)`
        : "NO CONCEDIDO (IP ya utilizada previamente)";

      await resend.emails.send({
        from: "Ourios Terminal <onboarding@resend.dev>",
        to: ["abgrodriguezlpl@gmail.com"],
        subject: `[Ourios Signup] Nuevo usuario: ${newUser.name}`,
        html: `
          <div style="font-family: Arial, sans-serif; padding: 20px; background-color: #f8fafc; color: #0f172a;">
            <h2 style="color: #2563eb; text-transform: uppercase; font-size: 18px; margin-bottom: 16px;">
              Nuevo Registro en Ourios Analytics
            </h2>
            <p style="margin: 6px 0;"><strong>ID Usuario:</strong> #${newUser.id}</p>
            <p style="margin: 6px 0;"><strong>Nombre:</strong> ${newUser.name}</p>
            <p style="margin: 6px 0;"><strong>Email:</strong> ${newUser.email}</p>
            <p style="margin: 6px 0;"><strong>IP Registro:</strong> ${clientIp}</p>
            <p style="margin: 6px 0;"><strong>Fin Free Trial (24h):</strong> ${trialInfo}</p>
            <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
            <p style="font-size: 12px; color: #64748b;">
              Notificación automática generada tras completar el alta en ouriosanalytics.com.
            </p>
          </div>
        `,
      });
    } catch (emailError) {
      console.error("Aviso: usuario creado pero falló el email de notificación en Resend:", emailError);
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