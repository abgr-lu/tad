// src/app/api/checkout/route.js
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import Stripe from "stripe";
import { query as db } from "@/lib/db";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

export async function POST(req) {
  try {
    const { priceId, email: bodyEmail, mode = "subscription" } = await req.json();
    if (!priceId) {
      return NextResponse.json({ error: "Se requiere el ID del precio" }, { status: 400 });
    }

    // 1. Obtener usuario desde la cookie de sesión (o por el email recibido)
    let user = null;
    const cookieStore = await cookies();
    const token = cookieStore.get("session_token")?.value;

    if (token) {
      const sessionRes = await db(
        `SELECT u.id, u.email FROM users u JOIN sessions s ON u.id = s.user_id WHERE s.session_token = $1 LIMIT 1`,
        [token]
      );
      user = sessionRes.rows[0] || null;
    }

    if (!user && bodyEmail) {
      const userCheck = await db(
        "SELECT id, email FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1",
        [bodyEmail]
      );
      user = userCheck.rows[0] || null;
    }

    const customerEmail = user?.email || bodyEmail;
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
    const successUrl = user
      ? `${baseUrl}/dashboard?checkout=success&session_id={CHECKOUT_SESSION_ID}`
      : `${baseUrl}/setup-account?session_id={CHECKOUT_SESSION_ID}`;
    const cancelUrl = user ? `${baseUrl}/dashboard` : `${baseUrl}/`;

    // 2. Crear sesión recurrente en Stripe permitiendo códigos promocionales
    const session = await stripe.checkout.sessions.create({
      locale: "en",
      mode,
      allow_promotion_codes: true,
      payment_method_types: ["card"],
      ...(customerEmail ? { customer_email: customerEmail } : {}),
      client_reference_id: user?.id ? String(user.id) : undefined,
      line_items: [{ price: priceId, quantity: 1 }],
      metadata: {
        userId: user?.id ? String(user.id) : "",
        userEmail: customerEmail || "",
        priceId,
      },
      ...(mode === "subscription"
        ? {
            subscription_data: {
              metadata: {
                userId: user?.id ? String(user.id) : "",
                userEmail: customerEmail || "",
                priceId,
              },
            },
          }
        : {}),
      success_url: successUrl,
      cancel_url: cancelUrl,
    });

    return NextResponse.json({ url: session.url }, { status: 200 });
  } catch (error) {
    console.error("Error al crear la sesión de Stripe:", error);
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}