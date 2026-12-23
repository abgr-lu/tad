// src/app/api/stripe/webhook/route.js
import { NextResponse } from "next/server";
import Stripe from "stripe";
import { query } from "@/lib/db";

export const dynamic = "force-dynamic";

/**
 * Mapea los Price IDs de Stripe al módulo exacto ('shipping', 'excel' o 'mining')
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

/**
 * Busca el afiliado activo en PostgreSQL por promotion_code de Stripe o por código en texto
 */
async function resolveAffiliate(stripe, { promotionCodeId, affiliateCode, affiliateId }) {
  if (affiliateId) {
    const res = await query(
      "SELECT * FROM affiliates WHERE id = $1 AND is_active = true LIMIT 1",
      [Number(affiliateId)]
    );
    if (res.rows[0]) return res.rows[0];
  }

  if (affiliateCode) {
    const res = await query(
      "SELECT * FROM affiliates WHERE UPPER(code) = UPPER($1) AND is_active = true LIMIT 1",
      [String(affiliateCode).trim()]
    );
    if (res.rows[0]) return res.rows[0];
  }

  if (promotionCodeId) {
    const byStripeId = await query(
      "SELECT * FROM affiliates WHERE stripe_promotion_code_id = $1 AND is_active = true LIMIT 1",
      [promotionCodeId]
    );
    if (byStripeId.rows[0]) return byStripeId.rows[0];

    try {
      const promo = await stripe.promotionCodes.retrieve(promotionCodeId);
      if (promo?.code) {
        const byCode = await query(
          "SELECT * FROM affiliates WHERE UPPER(code) = UPPER($1) AND is_active = true LIMIT 1",
          [promo.code.trim()]
        );
        if (byCode.rows[0]) {
          // Guardamos el ID de Stripe para futuras búsquedas instantáneas
          await query(
            "UPDATE affiliates SET stripe_promotion_code_id = $1 WHERE id = $2",
            [promotionCodeId, byCode.rows[0].id]
          );
          return byCode.rows[0];
        }
      }
    } catch (err) {
      console.warn("No se pudo recuperar promotionCode de Stripe:", err.message);
    }
  }

  return null;
}

/**
 * Registra la comisión en affiliate_commissions (idempotente por stripe_invoice_id)
 */
async function recordAffiliateCommission(stripe, invoice, subscription, targetModule) {
  try {
    const invoiceId = invoice?.id;
    const amountPaidCents = Number(invoice?.amount_paid || 0);
    if (!invoiceId || amountPaidCents <= 0) return;

    const promoFromInvoice =
      typeof invoice?.discount?.promotion_code === "string"
        ? invoice.discount.promotion_code
        : invoice?.discount?.promotion_code?.id || null;

    const promoFromSub =
      typeof subscription?.discount?.promotion_code === "string"
        ? subscription.discount.promotion_code
        : subscription?.discount?.promotion_code?.id || null;

    const affiliate = await resolveAffiliate(stripe, {
      promotionCodeId: promoFromInvoice || promoFromSub,
      affiliateCode: subscription?.metadata?.affiliate_code || null,
      affiliateId: subscription?.metadata?.affiliate_id || null,
    });

    if (!affiliate) return;

    const amountPaid = Number((amountPaidCents / 100).toFixed(2));
    const commissionPct = Number(affiliate.commission_pct || 0);
    const commissionAmount = Number(((amountPaid * commissionPct) / 100).toFixed(2));
    const currency = String(invoice.currency || "usd").toUpperCase();

    const rawEmail = invoice.customer_email || subscription?.metadata?.userEmail || null;
    let referredUserId = subscription?.metadata?.userId
      ? Number(subscription.metadata.userId)
      : null;

    if (!referredUserId && rawEmail) {
      const userRes = await query(
        "SELECT id FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1",
        [rawEmail]
      );
      referredUserId = userRes.rows[0]?.id || null;
    }

    await query(
      `INSERT INTO affiliate_commissions (
        affiliate_id,
        referred_user_id,
        referred_email,
        module,
        stripe_invoice_id,
        stripe_subscription_id,
        amount_paid,
        commission_pct,
        commission_amount,
        currency,
        status
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'pending')
      ON CONFLICT (stripe_invoice_id) DO NOTHING`,
      [
        affiliate.id,
        referredUserId,
        rawEmail,
        targetModule || null,
        invoiceId,
        subscription?.id || invoice.subscription || null,
        amountPaid,
        commissionPct,
        commissionAmount,
        currency,
      ]
    );

    // Nos aseguramos de que el afiliado quede grabado en la suscripción para futuras renovaciones
    if (
      subscription?.id &&
      (subscription.metadata?.affiliate_id !== String(affiliate.id) ||
        subscription.metadata?.affiliate_code !== affiliate.code)
    ) {
      await stripe.subscriptions.update(subscription.id, {
        metadata: {
          ...(subscription.metadata || {}),
          affiliate_id: String(affiliate.id),
          affiliate_code: affiliate.code,
        },
      });
    }

    console.log(
      `🤝 Comisión registrada: ${affiliate.code} | ${commissionAmount} ${currency} (${commissionPct}% de ${amountPaid}) | Invoice: ${invoiceId}`
    );
  } catch (err) {
    console.error("Error registrando comisión de afiliado:", err);
  }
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
          dataObject.metadata?.priceId || subscription.items?.data[0]?.price?.id;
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

        // Guardamos el afiliado en la metadata de la suscripción para que todas las renovaciones hereden la comisión
        if (subscription?.discount?.promotion_code) {
          const promoId =
            typeof subscription.discount.promotion_code === "string"
              ? subscription.discount.promotion_code
              : subscription.discount.promotion_code.id;
          const aff = await resolveAffiliate(stripe, { promotionCodeId: promoId });
          if (aff) {
            await stripe.subscriptions.update(subscriptionId, {
              metadata: {
                ...(subscription.metadata || {}),
                affiliate_id: String(aff.id),
                affiliate_code: aff.code,
              },
            });
          }
        }
      } catch (dbErr) {
        console.error("Error actualizando usuario en Checkout Webhook:", dbErr);
      }
      break;
    }

    // 2. PRIMER COBRO Y RENOVACIÓN AUTOMÁTICA RECURRENTE
    case "invoice.payment_succeeded": {
      if (dataObject.subscription) {
        try {
          const subscription = await stripe.subscriptions.retrieve(dataObject.subscription);
          const endsAt = new Date(subscription.current_period_end * 1000).toISOString();
          const paidPriceId =
            subscription.items?.data[0]?.price?.id || subscription.metadata?.priceId;
          const targetModule = getModuleFromPriceId(paidPriceId);
          const rawEmail = dataObject.customer_email || subscription.metadata?.userEmail;

          console.log(
            `🔄 Pago/Renovación procesada: ${dataObject.subscription} | Módulo: ${targetModule}`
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

          // Registrar comisión de afiliado (idempotente)
          await recordAffiliateCommission(stripe, dataObject, subscription, targetModule);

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