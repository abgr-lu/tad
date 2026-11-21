// src/app/api/stripe/setup-card/route.js
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import Stripe from "stripe";
import { query } from "@/lib/db";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

export async function POST() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get("session_token")?.value;

    if (!token) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    const userRes = await query(
      `SELECT u.id, u.email, u.name, u.stripe_customer_id 
       FROM users u 
       JOIN sessions s ON u.id = s.user_id 
       WHERE s.session_token = $1`,
      [token]
    );

    const user = userRes.rows[0];
    if (!user) {
      return NextResponse.json({ error: "Usuario no encontrado" }, { status: 404 });
    }

    let customerId = user.stripe_customer_id;

    // Si el usuario aún no tiene ficha de cliente en Stripe, la creamos ahora
    if (!customerId) {
      const customer = await stripe.customers.create({
        email: user.email,
        name: user.name || undefined,
        metadata: { userId: String(user.id) },
      });
      customerId = customer.id;

      await query("UPDATE users SET stripe_customer_id = $1 WHERE id = $2", [
        customerId,
        user.id,
      ]);
    }

    // Si ya tenía una tarjeta antigua, la desvinculamos antes o dejamos que Stripe la sustituya
    const existingCards = await stripe.paymentMethods.list({
      customer: customerId,
      type: "card",
    });
    for (const oldCard of existingCards.data) {
      await stripe.paymentMethods.detach(oldCard.id);
    }

    // Creamos la sesión de Stripe en modo 'setup' (para guardar tarjeta sin cobrar)
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
    const session = await stripe.checkout.sessions.create({
      customer: customerId,
      payment_method_types: ["card"],
      mode: "setup",
      success_url: `${appUrl}/dashboard/profile?card_updated=true`,
      cancel_url: `${appUrl}/dashboard/profile`,
    });

    return NextResponse.json({ url: session.url });
  } catch (error) {
    console.error("Error en /api/stripe/setup-card:", error);
    return NextResponse.json({ error: "Error al iniciar actualización de tarjeta" }, { status: 500 });
  }
}