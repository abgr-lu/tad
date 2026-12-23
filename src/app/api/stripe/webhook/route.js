// src/app/api/stripe/webhook/route.js
import { NextResponse } from "next/server";
import Stripe from "stripe";
import { query } from "@/lib/db";

export const dynamic = "force-dynamic";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

// Helper: obtiene el ID de promotion_code tanto si viene en .discount como en .discounts[]
function extractPromoCodeId(obj) {
  if (!obj) return null;

  const fromSingle = obj?.discount?.promotion_code;
  if (typeof fromSingle === "string" && fromSingle) return fromSingle;
  if (fromSingle?.id) return fromSingle.id;

  const firstDiscount = Array.isArray(obj?.discounts) ? obj.discounts[0] : null;
  if (firstDiscount && typeof firstDiscount === "object") {
    const fromArray = firstDiscount.promotion_code;
    if (typeof fromArray === "string" && fromArray) return fromArray;
    if (fromArray?.id) return fromArray.id;
  }

  return null;
}

// Helper: resuelve el afiliado en PostgreSQL por ID, promotion_code_id de Stripe o código de texto
async function resolveAffiliate(stripeClient, { affiliateId, promotionCodeId, code }) {
  if (affiliateId) {
    const res = await query(
      `SELECT id, code, commission_pct, is_active
       FROM affiliates
       WHERE id = $1
       LIMIT 1`,
      [Number(affiliateId)]
    );
    if (res.rows?.[0]) return res.rows[0];
  }

  if (promotionCodeId) {
    // 1. Buscar primero si ya tenemos guardado stripe_promotion_code_id
    const byPromoId = await query(
      `SELECT id, code, commission_pct, is_active
       FROM affiliates
       WHERE stripe_promotion_code_id = $1
       LIMIT 1`,
      [String(promotionCodeId)]
    );
    if (byPromoId.rows?.[0]) return byPromoId.rows[0];

    // 2. Si no, pedir el código legible a Stripe (ej. "LMARTIN90")
    try {
      const promo = await stripeClient.promotionCodes.retrieve(String(promotionCodeId));
      const promoCodeText = String(promo?.code || "").trim().toUpperCase();
      if (promoCodeText) {
        const byCode = await query(
          `SELECT id, code, commission_pct, is_active
           FROM affiliates
           WHERE UPPER(code) = $1
           LIMIT 1`,
          [promoCodeText]
        );
        if (byCode.rows?.[0]) {
          // Guardamos el stripe_promotion_code_id para agilizar futuras renovaciones
          await query(
            `UPDATE affiliates
             SET stripe_promotion_code_id = $1
             WHERE id = $2 AND (stripe_promotion_code_id IS NULL OR stripe_promotion_code_id = '')`,
            [String(promotionCodeId), byCode.rows[0].id]
          );
          return byCode.rows[0];
        }
      }
    } catch (err) {
      console.error("Error consultando promotionCode en Stripe:", err?.message || err);
    }
  }

  if (code) {
    const cleanCode = String(code).trim().toUpperCase();
    const res = await query(
      `SELECT id, code, commission_pct, is_active
       FROM affiliates
       WHERE UPPER(code) = $1
       LIMIT 1`,
      [cleanCode]
    );
    if (res.rows?.[0]) return res.rows[0];
  }

  return null;
}

// Helper: registra la comisión en affiliate_commissions sobre amount_paid real (neto de descuento)
async function recordAffiliateCommission(stripeClient, invoice) {
  try {
    const invoiceId = invoice?.id;
    const amountPaidCents = Number(invoice?.amount_paid || 0);
    if (!invoiceId || amountPaidCents <= 0) {
      console.log("ℹ️ Comisión omitida: factura sin ID o amount_paid <= 0", {
        invoiceId,
        amountPaidCents,
      });
      return;
    }

    // Recuperamos la factura completa con los descuentos expandidos
    // porque en el webhook `discounts` llega solo como ['di_...'] (strings)
    let fullInvoice = invoice;
    try {
      fullInvoice = await stripeClient.invoices.retrieve(invoiceId, {
        expand: ["discount.promotion_code", "discounts.promotion_code"],
      });
    } catch (err) {
      console.error("No se pudo recuperar la factura expandida:", err?.message || err);
    }

    const subscriptionId =
      typeof fullInvoice?.subscription === "string"
        ? fullInvoice.subscription
        : fullInvoice?.subscription?.id || null;

    let subscription = null;
    if (subscriptionId) {
      try {
        subscription = await stripeClient.subscriptions.retrieve(subscriptionId, {
          expand: ["discount.promotion_code", "discounts.promotion_code"],
        });
      } catch (err) {
        console.error("No se pudo recuperar la suscripción en webhook:", err?.message || err);
      }
    }

    const promoFromInvoice = extractPromoCodeId(fullInvoice);
    const promoFromSub = extractPromoCodeId(subscription);

    const affiliate = await resolveAffiliate(stripeClient, {
      affiliateId: subscription?.metadata?.affiliate_id || fullInvoice?.metadata?.affiliate_id || null,
      promotionCodeId: promoFromInvoice || promoFromSub || null,
      code: subscription?.metadata?.affiliate_code || fullInvoice?.metadata?.affiliate_code || null,
    });

    if (!affiliate) {
      console.log("ℹ️ Factura sin afiliado asociado:", {
        invoiceId,
        promoFromInvoice,
        promoFromSub,
        subMeta: subscription?.metadata || null,
      });
      return;
    }

    const amountPaid = Number((amountPaidCents / 100).toFixed(2));
    const commissionPct = Number(affiliate.commission_pct || 0);
    const commissionAmount = Number(((amountPaid * commissionPct) / 100).toFixed(2));
    const currency = String(fullInvoice?.currency || "USD").trim().toUpperCase();
    const customerEmail = fullInvoice?.customer_email || null;

    const insertRes = await query(
      `INSERT INTO affiliate_commissions (
         affiliate_id,
         stripe_invoice_id,
         stripe_subscription_id,
         customer_email,
         amount_paid,
         commission_pct,
         commission_amount,
         currency,
         status
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'pending')
       ON CONFLICT (stripe_invoice_id) DO NOTHING
       RETURNING id`,
      [
        affiliate.id,
        invoiceId,
        subscriptionId,
        customerEmail,
        amountPaid,
        commissionPct,
        commissionAmount,
        currency,
      ]
    );

    if (insertRes.rows?.length > 0) {
      console.log(
        `✅ Comisión registrada: ${affiliate.code} | Invoice: ${invoiceId} | Pagado: ${amountPaid} ${currency} | Comisión (${commissionPct}%): ${commissionAmount} ${currency}`
      );
    } else {
      console.log(`ℹ️ Comisión ya registrada previamente para invoice ${invoiceId}`);
    }
  } catch (err) {
    console.error("❌ Error registrando comisión de afiliado:", err);
  }
}

export async function POST(req) {
  const body = await req.text();
  const sig = req.headers.get("stripe-signature");

  let event;
  try {
    event = stripe.webhooks.constructEvent(
      body,
      sig,
      process.env.STRIPE_WEBHOOK_SECRET
    );
  } catch (err) {
    console.error("❌ Firma de webhook inválida:", err.message);
    return NextResponse.json({ error: `Webhook Error: ${err.message}` }, { status: 400 });
  }

  try {
    const dataObject = event.data.object;

    switch (event.type) {
      case "checkout.session.completed": {
        const session = dataObject;
        const email = session.customer_details?.email || session.customer_email || null;
        const userId = session.metadata?.userId ? Number(session.metadata.userId) : null;
        const moduleName = session.metadata?.module || "shipping";
        const subscriptionId =
          typeof session.subscription === "string"
            ? session.subscription
            : session.subscription?.id || null;

        let priceId = null;
        let currentPeriodEnd = null;
        let subscription = null;

        if (subscriptionId) {
          subscription = await stripe.subscriptions.retrieve(subscriptionId, {
            expand: ["discount.promotion_code", "discounts.promotion_code"],
          });
          priceId = subscription?.items?.data?.[0]?.price?.id || null;
          if (subscription?.current_period_end) {
            currentPeriodEnd = new Date(subscription.current_period_end * 1000);
          }
        }

        console.log(
          `💰 Checkout completado: ${email || userId} | Módulo: ${moduleName} | PriceID: ${priceId}`
        );

        // Guardar afiliado en la metadata de la suscripción para que las renovaciones hereden la comisión
        if (subscriptionId && subscription) {
          const promoId = extractPromoCodeId(subscription);
          if (promoId) {
            const aff = await resolveAffiliate(stripe, { promotionCodeId: promoId });
            if (aff) {
              await stripe.subscriptions.update(subscriptionId, {
                metadata: {
                  ...(subscription.metadata || {}),
                  affiliate_id: String(aff.id),
                  affiliate_code: aff.code,
                },
              });
              console.log(`🏷️ Afiliado ${aff.code} vinculado a suscripción ${subscriptionId}`);
            }
          }
        }

        // Activar acceso al módulo correspondiente en users
        if (moduleName === "excel") {
          if (userId) {
            await query(
              `UPDATE users
               SET excel_access = true,
                   excel_expires_at = COALESCE($1, NOW() + INTERVAL '31 days'),
                   stripe_customer_id = COALESCE($2, stripe_customer_id)
               WHERE id = $3`,
              [currentPeriodEnd, session.customer || null, userId]
            );
          } else if (email) {
            await query(
              `UPDATE users
               SET excel_access = true,
                   excel_expires_at = COALESCE($1, NOW() + INTERVAL '31 days'),
                   stripe_customer_id = COALESCE($2, stripe_customer_id)
               WHERE LOWER(email) = LOWER($3)`,
              [currentPeriodEnd, session.customer || null, email]
            );
          }
          console.log(
            `✅ Excel Platform activado hasta ${currentPeriodEnd ? currentPeriodEnd.toISOString() : "31d"}.`
          );
        } else if (moduleName === "mining") {
          if (userId) {
            await query(
              `UPDATE users
               SET mining_access = true,
                   mining_expires_at = COALESCE($1, NOW() + INTERVAL '31 days'),
                   stripe_customer_id = COALESCE($2, stripe_customer_id)
               WHERE id = $3`,
              [currentPeriodEnd, session.customer || null, userId]
            );
          } else if (email) {
            await query(
              `UPDATE users
               SET mining_access = true,
                   mining_expires_at = COALESCE($1, NOW() + INTERVAL '31 days'),
                   stripe_customer_id = COALESCE($2, stripe_customer_id)
               WHERE LOWER(email) = LOWER($3)`,
              [currentPeriodEnd, session.customer || null, email]
            );
          }
          console.log(
            `✅ Mining Module activado hasta ${currentPeriodEnd ? currentPeriodEnd.toISOString() : "31d"}.`
          );
        } else {
          if (userId) {
            await query(
              `UPDATE users
               SET shipping_access = true,
                   shipping_expires_at = COALESCE($1, NOW() + INTERVAL '31 days'),
                   stripe_customer_id = COALESCE($2, stripe_customer_id)
               WHERE id = $3`,
              [currentPeriodEnd, session.customer || null, userId]
            );
          } else if (email) {
            await query(
              `UPDATE users
               SET shipping_access = true,
                   shipping_expires_at = COALESCE($1, NOW() + INTERVAL '31 days'),
                   stripe_customer_id = COALESCE($2, stripe_customer_id)
               WHERE LOWER(email) = LOWER($3)`,
              [currentPeriodEnd, session.customer || null, email]
            );
          }
          console.log(
            `✅ Shipping Module activado hasta ${currentPeriodEnd ? currentPeriodEnd.toISOString() : "31d"}.`
          );
        }
        break;
      }

      case "invoice.payment_succeeded": {
        console.log("invoice.payment_succeeded recibido:", {
          invoiceId: dataObject.id,
          amount_paid: dataObject.amount_paid,
          discount: dataObject.discount || null,
          discounts: dataObject.discounts || null,
          subscription: dataObject.subscription || null,
          customer_email: dataObject.customer_email || null,
        });

        await recordAffiliateCommission(stripe, dataObject);
        break;
      }

      default:
        break;
    }

    return NextResponse.json({ received: true });
  } catch (err) {
    console.error("❌ Error procesando evento de Stripe:", err);
    return NextResponse.json({ error: "Webhook handler failed" }, { status: 500 });
  }
}