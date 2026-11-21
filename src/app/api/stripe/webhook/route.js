// src/app/api/stripe/webhook/route.js
import { NextResponse } from "next/server";
import Stripe from "stripe";
import { query } from "@/lib/db";

export const dynamic = "force-dynamic";

/**
 * Mapea los 5 Price IDs de Stripe al módulo exacto ('shipping' o 'excel')
 */
function getModuleFromPriceId(priceId) {
  if (!priceId) return null;

  const shippingPriceIds = new Set([
    process.env.NEXT_PUBLIC_STRIPE_PRICE_ID_SHIPPING_MONTHLY,
    process.env.NEXT_PUBLIC_STRIPE_PRICE_ID_SHIPPING_SIX_MONTHS,
    process.env.NEXT_PUBLIC_STRIPE_PRICE_ID_SHIPPING_YEARLY,
  ]);

  const excelPriceIds = new Set([
    process.env.NEXT_PUBLIC_STRIPE_PRICE_ID_EXCEL_SIX_MONTHS,
    process.env.NEXT_PUBLIC_STRIPE_PRICE_ID_EXCEL_YEARLY,
  ]);

  if (shippingPriceIds.has(priceId)) return "shipping";
  if (excelPriceIds.has(priceId)) return "excel";

  return null;
}

export async function POST(req) {
  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
    apiVersion: "2023-10-16",
  });

  const payload = await req.text();
  const signature = req.headers.get("stripe-signature");

  if (!signature) {
    console.error("❌ Falta la cabecera stripe-signature en la petición.");
    return NextResponse.json({ error: "Missing stripe-signature header" }, { status: 400 });
  }

  let event;
  try {
    event = stripe.webhooks.constructEvent(
      payload,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET
    );
  } catch (err) {
    console.error(`❌ Error de firma en Webhook: ${err.message}`);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  const dataObject = event.data.object;

  switch (event.type) {
    // 1. PRIMER PAGO COMPLETADO DESDE STRIPE CHECKOUT
    case "checkout.session.completed": {
      try {
        if (!dataObject.subscription) break;

        const subscription = await stripe.subscriptions.retrieve(dataObject.subscription);
        const rawEmail =
          dataObject.metadata?.userEmail ||
          dataObject.customer_details?.email ||
          subscription.metadata?.userEmail;
        const userId =
          dataObject.metadata?.userId ||
          dataObject.client_reference_id ||
          subscription.metadata?.userId;
        const paidPriceId =
          dataObject.metadata?.priceId ||
          subscription.items?.data[0]?.price?.id;

        const customerId = dataObject.customer;
        const subscriptionId = dataObject.subscription;
        const endsAt = new Date(subscription.current_period_end * 1000).toISOString();
        const targetModule = getModuleFromPriceId(paidPriceId);

        console.log(
          `💰 Checkout completado: ${rawEmail} | Módulo: ${targetModule} | PriceID: ${paidPriceId}`
        );

        if (targetModule === "shipping") {
          if (userId) {
            await query(
              `UPDATE users
               SET stripe_customer_id = $1,
                   stripe_subscription_id = $2,
                   shipping_access = true,
                   shipping_expires_at = $3
               WHERE id = $4`,
              [customerId, subscriptionId, endsAt, userId]
            );
          } else if (rawEmail) {
            await query(
              `UPDATE users
               SET stripe_customer_id = $1,
                   stripe_subscription_id = $2,
                   shipping_access = true,
                   shipping_expires_at = $3
               WHERE LOWER(email) = LOWER($4)`,
              [customerId, subscriptionId, endsAt, rawEmail]
            );
          }
          console.log(`✅ Shipping Module activado hasta ${endsAt}.`);
        } else if (targetModule === "excel") {
          if (userId) {
            await query(
              `UPDATE users
               SET stripe_customer_id = $1,
                   stripe_subscription_id = $2,
                   excel_access = true,
                   excel_expires_at = $3
               WHERE id = $4`,
              [customerId, subscriptionId, endsAt, userId]
            );
          } else if (rawEmail) {
            await query(
              `UPDATE users
               SET stripe_customer_id = $1,
                   stripe_subscription_id = $2,
                   excel_access = true,
                   excel_expires_at = $3
               WHERE LOWER(email) = LOWER($4)`,
              [customerId, subscriptionId, endsAt, rawEmail]
            );
          }
          console.log(`✅ Excel Platform activado hasta ${endsAt}.`);
        } else {
          console.warn("⚠️ PriceID no reconocido en checkout.session.completed:", paidPriceId);
        }
      } catch (dbErr) {
        console.error("Error actualizando usuario en Checkout Webhook:", dbErr);
      }
      break;
    }

    // 2. RENOVACIÓN AUTOMÁTICA RECURRENTE (MENSUAL, SEMESTRAL O ANUAL)
    case "invoice.payment_succeeded": {
      if (dataObject.subscription) {
        try {
          const subscription = await stripe.subscriptions.retrieve(dataObject.subscription);
          const endsAt = new Date(subscription.current_period_end * 1000).toISOString();
          const paidPriceId = subscription.items?.data[0]?.price?.id || subscription.metadata?.priceId;
          const targetModule = getModuleFromPriceId(paidPriceId);
          const rawEmail = dataObject.customer_email || subscription.metadata?.userEmail;

          console.log(
            `🔄 Renovación automática procesada: ${dataObject.subscription} | Módulo: ${targetModule}`
          );

          if (targetModule === "shipping") {
            await query(
              `UPDATE users
               SET shipping_access = true,
                   shipping_expires_at = $1
               WHERE stripe_subscription_id = $2 OR LOWER(email) = LOWER($3)`,
              [endsAt, dataObject.subscription, rawEmail || ""]
            );
          } else if (targetModule === "excel") {
            await query(
              `UPDATE users
               SET excel_access = true,
                   excel_expires_at = $1
               WHERE stripe_subscription_id = $2 OR LOWER(email) = LOWER($3)`,
              [endsAt, dataObject.subscription, rawEmail || ""]
            );
          }
          console.log(`✅ Fecha prorrogada hasta: ${endsAt}`);
        } catch (dbErr) {
          console.error("Error al renovar suscripción en Webhook:", dbErr);
        }
      }
      break;
    }

    // 3. CANCELACIÓN DEFINITIVA DE LA SUSCRIPCIÓN AL VENCER SU PERIODO
    case "customer.subscription.deleted": {
      try {
        const deletedPriceId =
          dataObject.items?.data[0]?.price?.id || dataObject.metadata?.priceId;
        const targetModule = getModuleFromPriceId(deletedPriceId);

        console.log(
          `🚫 Suscripción cancelada/expirada: ${dataObject.id} | Módulo: ${targetModule}`
        );

        if (targetModule === "shipping") {
          await query(
            `UPDATE users
             SET shipping_access = false,
                 shipping_expires_at = NOW()
             WHERE stripe_subscription_id = $1`,
            [dataObject.id]
          );
        } else if (targetModule === "excel") {
          await query(
            `UPDATE users
             SET excel_access = false,
                 excel_expires_at = NOW()
             WHERE stripe_subscription_id = $1`,
            [dataObject.id]
          );
        }
      } catch (dbErr) {
        console.error("Error al cancelar suscripción en Webhook:", dbErr);
      }
      break;
    }

    default:
      console.log(`ℹ️ Evento de Stripe no controlado: ${event.type}`);
  }

  return NextResponse.json({ received: true }, { status: 200 });
}