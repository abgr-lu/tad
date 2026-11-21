// src/app/api/stripe/payment-method/route.js
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import Stripe from "stripe";
import { query } from "@/lib/db";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

// Función auxiliar para obtener el usuario actual desde la cookie de sesión
async function getAuthenticatedUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get("session_token")?.value;
  if (!token) return null;

  const res = await query(
    `SELECT u.id, u.email, u.name, u.stripe_customer_id 
     FROM users u 
     JOIN sessions s ON u.id = s.user_id 
     WHERE s.session_token = $1`,
    [token]
  );
  return res.rows[0] || null;
}

// 1. OBTENER LA TARJETA GUARDADA DEL USUARIO
export async function GET() {
  try {
    const user = await getAuthenticatedUser();
    if (!user) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    if (!user.stripe_customer_id) {
      return NextResponse.json({ paymentMethod: null }, { status: 200 });
    }

    // Consultamos a Stripe las tarjetas asociadas a este cliente
    const paymentMethods = await stripe.paymentMethods.list({
      customer: user.stripe_customer_id,
      type: "card",
    });

    if (paymentMethods.data.length === 0) {
      return NextResponse.json({ paymentMethod: null }, { status: 200 });
    }

    // Tomamos la tarjeta principal guardada
    const card = paymentMethods.data[0];

    return NextResponse.json({
      paymentMethod: {
        id: card.id,
        brand: card.card.brand, // ej. 'visa', 'mastercard'
        last4: card.card.last4, // ej. '4242'
        expMonth: card.card.exp_month,
        expYear: card.card.exp_year,
      },
    });
  } catch (error) {
    console.error("Error al obtener método de pago en Stripe:", error);
    return NextResponse.json({ error: "Error al consultar la tarjeta" }, { status: 500 });
  }
}

// 2. ELIMINAR LA TARJETA GUARDADA
export async function DELETE(request) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    const { paymentMethodId } = await request.json();
    if (!paymentMethodId) {
      return NextResponse.json({ error: "Falta el ID de la tarjeta" }, { status: 400 });
    }

    // Desvinculamos (eliminamos) la tarjeta del cliente en Stripe
    await stripe.paymentMethods.detach(paymentMethodId);

    return NextResponse.json({ success: true, message: "Tarjeta eliminada correctamente" });
  } catch (error) {
    console.error("Error al eliminar tarjeta en Stripe:", error);
    return NextResponse.json({ error: "No se pudo eliminar la tarjeta" }, { status: 500 });
  }
}