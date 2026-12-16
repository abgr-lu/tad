// src/app/api/auth/forgot-password/route.js
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { query as db } from "@/lib/db";
import crypto from "crypto";
import { Resend } from "resend";

const resend = new Resend(process.env.RESEND_API_KEY);
const SUPPORTED_LANGS = ["en", "es", "el", "no", "sv", "da", "nl", "fr", "pt", "it"];

function buildPasswordRecoveryEmail({ lang = "en", resetLink }) {
  const copy = {
    en: {
      subject: "Password Recovery - Ourios Analytics",
      heading: "Password Reset Request",
      intro:
        "You requested to reset your password for your <strong>Ourios Analytics</strong> account. Click the button below to securely set a new one:",
      cta: "Reset Password",
      footer:
        "If you didn't request this, you can safely ignore this email. This link will expire in 1 hour for security reasons.",
      text: `You requested to reset your password for your Ourios Analytics account. Use the following link to set a new one (valid for 1 hour): ${resetLink}`,
    },
    es: {
      subject: "Recuperación de Contraseña - Ourios Analytics",
      heading: "Solicitud de Restablecimiento de Contraseña",
      intro:
        "Has solicitado restablecer la contraseña de tu cuenta de <strong>Ourios Analytics</strong>. Haz clic en el botón inferior para establecer una nueva de forma segura:",
      cta: "Restablecer Contraseña",
      footer:
        "Si no solicitaste este cambio, puedes ignorar este correo de forma segura. Por motivos de seguridad, este enlace caducará en 1 hora.",
      text: `Has solicitado restablecer la contraseña de tu cuenta de Ourios Analytics. Usa este enlace para crear una nueva (válido durante 1 hora): ${resetLink}`,
    },
    el: {
      subject: "Ανάκτηση Κωδικού - Ourios Analytics",
      heading: "Αίτημα Επαναφοράς Κωδικού Πρόσβασης",
      intro:
        "Ζητήσατε επαναφορά του κωδικού πρόσβασης για τον λογαριασμό σας στο <strong>Ourios Analytics</strong>. Κάντε κλικ στο παρακάτω κουμπί για να ορίσετε έναν νέο με ασφάλεια:",
      cta: "Επαναφορά Κωδικού",
      footer:
        "Εάν δεν ζητήσατε αυτήν την αλλαγή, μπορείτε να αγνοήσετε αυτό το email. Ο σύνδεσμος θα λήξει σε 1 ώρα για λόγους ασφαλείας.",
      text: `Ζητήσατε επαναφορά του κωδικού πρόσβασης για τον λογαριασμό σας στο Ourios Analytics. Χρησιμοποιήστε αυτόν τον σύνδεσμο (ισχύει για 1 ώρα): ${resetLink}`,
    },
    no: {
      subject: "Gjenoppretting av Passord - Ourios Analytics",
      heading: "Forespørsel om Tilbakestilling av Passord",
      intro:
        "Du har bedt om å tilbakestille passordet for din <strong>Ourios Analytics</strong>-konto. Klikk på knappen nedenfor for å opprette et nytt passord:",
      cta: "Tilbakestill Passord",
      footer:
        "Hvis du ikke ba om dette, kan du trygt ignorere denne e-posten. Lenken utløper om 1 time av sikkerhetsmessige årsaker.",
      text: `Du har bedt om å tilbakestille passordet for din Ourios Analytics-konto. Bruk denne lenken (gyldig i 1 time): ${resetLink}`,
    },
    sv: {
      subject: "Återställning av Lösenord - Ourios Analytics",
      heading: "Begäran om Återställning av Lösenord",
      intro:
        "Du har begärt att återställa lösenordet för ditt <strong>Ourios Analytics</strong>-konto. Klicka på knappen nedan för att ange ett nytt lösenord:",
      cta: "Återställ Lösenord",
      footer:
        "Om du inte har begärt detta kan du ignorera detta e-postmeddelande. Länken upphör att gälla om 1 timme av säkerhetsskäl.",
      text: `Du har begärt att återställa lösenordet för ditt Ourios Analytics-konto. Använd denna länk (giltig i 1 timme): ${resetLink}`,
    },
    da: {
      subject: "Gendannelse af Adgangskode - Ourios Analytics",
      heading: "Anmodning om Nulstilling af Adgangskode",
      intro:
        "Du har anmodet om at nulstille adgangskoden til din <strong>Ourios Analytics</strong>-konto. Klik på knappen nedenfor for at oprette en ny:",
      cta: "Nulstil Adgangskode",
      footer:
        "Hvis du ikke har anmodet om dette, kan du trygt ignorere denne e-mail. Dette link udløber om 1 time af sikkerhedsmæssige årsager.",
      text: `Du har anmodet om at nulstille adgangskoden til din Ourios Analytics-konto. Brug dette link (gyldigt i 1 time): ${resetLink}`,
    },
    nl: {
      subject: "Wachtwoord Herstellen - Ourios Analytics",
      heading: "Verzoek om Wachtwoord te Resetten",
      intro:
        "U heeft verzocht om het wachtwoord van uw <strong>Ourios Analytics</strong>-account opnieuw in te stellen. Klik op de onderstaande knop om veilig een nieuw wachtwoord in te stellen:",
      cta: "Wachtwoord Resetten",
      footer:
        "Als u dit niet heeft aangevraagd, kunt u deze e-mail veilig negeren. Deze link verloopt om veiligheidsredenen over 1 uur.",
      text: `U heeft verzocht om het wachtwoord van uw Ourios Analytics-account opnieuw in te stellen. Gebruik deze link (1 uur geldig): ${resetLink}`,
    },
    fr: {
      subject: "Récupération de Mot de Passe - Ourios Analytics",
      heading: "Demande de Réinitialisation du Mot de Passe",
      intro:
        "Vous avez demandé la réinitialisation du mot de passe de votre compte <strong>Ourios Analytics</strong>. Cliquez sur le bouton ci-dessous pour en définir un nouveau en toute sécurité :",
      cta: "Réinitialiser le Mot de Passe",
      footer:
        "Si vous n'êtes pas à l'origine de cette demande, vous pouvez ignorer cet e-mail. Ce lien expirera dans 1 heure pour des raisons de sécurité.",
      text: `Vous avez demandé la réinitialisation du mot de passe de votre compte Ourios Analytics. Utilisez ce lien pour en définir un nouveau (valable 1 heure) : ${resetLink}`,
    },
    pt: {
      subject: "Recuperação de Palavra-passe - Ourios Analytics",
      heading: "Pedido de Redefinição de Palavra-passe",
      intro:
        "Solicitou a redefinição da palavra-passe da sua conta <strong>Ourios Analytics</strong>. Clique no botão abaixo para definir uma nova em segurança:",
      cta: "Redefinir Palavra-passe",
      footer:
        "Se não solicitou esta alteração, pode ignorar este email com segurança. Esta ligação expirará dentro de 1 hora por motivos de segurança.",
      text: `Solicitou a redefinição da palavra-passe da sua conta Ourios Analytics. Utilize esta ligação (válida durante 1 hora): ${resetLink}`,
    },
    it: {
      subject: "Recupero Password - Ourios Analytics",
      heading: "Richiesta di Reimpostazione Password",
      intro:
        "Hai richiesto di reimpostare la password del tuo account <strong>Ourios Analytics</strong>. Clicca sul pulsante qui sotto per impostarne una nuova in sicurezza:",
      cta: "Reimposta Password",
      footer:
        "Se non hai richiesto questa modifica, puoi ignorare questa email. Questo link scadrà tra 1 ora per motivi di sicurezza.",
      text: `Hai richiesto di reimpostare la password del tuo account Ourios Analytics. Usa questo link (valido per 1 ora): ${resetLink}`,
    },
  };

  const c = copy[lang] || copy.en;

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 28px; border: 1px solid #e2e8f0; border-radius: 14px; background-color: #ffffff;">
      <div style="font-size: 16px; font-weight: 900; letter-spacing: 0.08em; color: #07162C; text-transform: uppercase; margin-bottom: 18px;">
        OURIOS <span style="color: #2563eb;">ANALYTICS</span>
      </div>
      <h2 style="color: #0f172a; font-size: 20px; margin: 0 0 12px 0;">${c.heading}</h2>
      <p style="color: #475569; line-height: 1.6; font-size: 14px;">${c.intro}</p>
      
      <a href="${resetLink}" style="display: inline-block; padding: 13px 26px; background-color: #2563eb; color: #ffffff; text-decoration: none; border-radius: 10px; font-weight: bold; font-size: 14px; margin: 20px 0;">
        ${c.cta}
      </a>
      
      <p style="color: #64748b; font-size: 12px; line-height: 1.5; margin-top: 20px; border-top: 1px solid #e2e8f0; padding-top: 12px;">
        ${c.footer}
      </p>
    </div>
  `;

  return { subject: c.subject, html, text: c.text };
}

export async function POST(req) {
  try {
    const body = await req.json();
    const email = body?.email;
    const cookieStore = await cookies();
    const cookieLang = cookieStore.get("ourios_lang")?.value;
    const lang = SUPPORTED_LANGS.includes(body?.lang)
      ? body.lang
      : SUPPORTED_LANGS.includes(cookieLang)
      ? cookieLang
      : "en";

    const userResult = await db("SELECT * FROM users WHERE email = $1", [email]);

    if (userResult.rows.length === 0) {
      return NextResponse.json({ message: "Email procesado" }, { status: 200 });
    }

    const token = crypto.randomBytes(32).toString("hex");

    await db(
      "INSERT INTO password_resets (email, token, expires_at) VALUES ($1, $2, NOW() + INTERVAL '1 hour')",
      [email, token]
    );

    const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "https://ouriosanalytics.com").replace(/\/$/, "");
    const resetLink = `${appUrl}/reset-password?token=${token}`;
    const emailContent = buildPasswordRecoveryEmail({ lang, resetLink });

    const { data, error } = await resend.emails.send({
      from: "Ourios Analytics <noreply@ouriosanalytics.com>",
      to: [email],
      subject: emailContent.subject,
      html: emailContent.html,
      text: emailContent.text,
    });

    if (error) {
      console.error("Error de Resend:", error);
      return NextResponse.json({ error: "Fallo al enviar el correo" }, { status: 400 });
    }

    return NextResponse.json({ message: "Email enviado con éxito", data }, { status: 200 });
  } catch (error) {
    console.error("Error en forgot-password API:", error);
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}