import { NextResponse } from "next/server";
import type Stripe from "stripe";

import { analyticsEvents, trackServerEvent } from "@/lib/analytics/server";
import { getRequiredEnv } from "@/lib/env";
import { getStripe } from "@/lib/billing/stripe";
import { isActiveProStatus } from "@/lib/billing/plans";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/service";

export const runtime = "nodejs";

function timestampFromSeconds(value: number | null | undefined) {
  return typeof value === "number" ? new Date(value * 1000).toISOString() : null;
}

async function upsertProSubscription(subscription: Stripe.Subscription) {
  const supabase = createSupabaseServiceRoleClient();
  const customerId = typeof subscription.customer === "string" ? subscription.customer : subscription.customer.id;
  const metadataUserId = subscription.metadata?.user_id;
  const { data: existing } = await supabase.from("user_billing").select("user_id, plan, subscription_status").eq("stripe_customer_id", customerId).maybeSingle();
  const userId = (existing?.user_id as string | undefined) ?? metadataUserId;

  if (!userId) {
    return;
  }

  const status = subscription.status;
  const plan = isActiveProStatus(status) ? "pro" : "free";
  const wasActivePro = existing?.plan === "pro" && isActiveProStatus(existing.subscription_status as string | null | undefined);

  await supabase.from("user_billing").upsert(
    {
      user_id: userId,
      stripe_customer_id: customerId,
      stripe_subscription_id: subscription.id,
      plan,
      subscription_status: status,
      current_period_end: timestampFromSeconds(subscription.items.data[0]?.current_period_end),
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" },
  );

  if (plan === "pro" && !wasActivePro) {
    await trackServerEvent({
      event: analyticsEvents.proSubscriptionActivated,
      userId,
      properties: {
        subscription_status: status,
      },
    });
  }
}

async function handleCheckoutSessionCompleted(session: Stripe.Checkout.Session) {
  const type = session.metadata?.type;
  const userId = session.metadata?.user_id;
  const customerId = typeof session.customer === "string" ? session.customer : session.customer?.id;

  if (type === "pro" && userId && customerId) {
    const supabase = createSupabaseServiceRoleClient();
    const { error: billingError } = await supabase.from("user_billing").upsert(
      {
        user_id: userId,
        stripe_customer_id: customerId,
        plan: "free",
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" },
    );

    if (billingError) {
      throw new Error(billingError.message);
    }

    return;
  }

  if (type !== "trip_pass") {
    return;
  }

  if (!userId || session.payment_status !== "paid") {
    return;
  }

  const supabase = createSupabaseServiceRoleClient();

  const { data: existingPass, error: existingPassError } = await supabase
    .from("trip_passes")
    .select("id")
    .eq("stripe_checkout_session_id", session.id)
    .maybeSingle();

  if (existingPassError) {
    throw new Error(existingPassError.message);
  }

  if (existingPass) {
    return;
  }

  const itineraryId = session.metadata?.itinerary_id;
  if (!itineraryId) {
    return;
  }

  const { data: itinerary, error: itineraryError } = await supabase
    .from("itineraries")
    .select("id, owner_id")
    .eq("id", itineraryId)
    .eq("owner_id", userId)
    .maybeSingle();

  if (itineraryError) {
    throw new Error(itineraryError.message);
  }

  if (!itinerary) {
    console.warn("Trip Pass checkout completed for an itinerary that does not belong to the user.", {
      checkoutSessionId: session.id,
      itineraryId,
      userId,
    });
    return;
  }

  const now = new Date().toISOString();
  const { data: existingItineraryPass, error: existingItineraryPassError } = await supabase
    .from("trip_passes")
    .select("id")
    .eq("user_id", userId)
    .eq("itinerary_id", itineraryId)
    .eq("status", "active")
    .maybeSingle();

  if (existingItineraryPassError) {
    throw new Error(existingItineraryPassError.message);
  }

  if (existingItineraryPass?.id) {
    const { error: updateError } = await supabase
      .from("trip_passes")
      .update({
        stripe_checkout_session_id: session.id,
        stripe_payment_intent_id: typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id ?? null,
        purchase_source: "existing_itinerary",
        updated_at: now,
      })
      .eq("id", existingItineraryPass.id);

    if (updateError) {
      throw new Error(updateError.message);
    }
  } else {
    const { error: insertError } = await supabase.from("trip_passes").insert({
      user_id: userId,
      itinerary_id: itineraryId,
      stripe_checkout_session_id: session.id,
      stripe_payment_intent_id: typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id ?? null,
      status: "active",
      purchase_source: "existing_itinerary",
      purchased_at: now,
      activated_at: now,
      updated_at: now,
    });

    if (insertError) {
      throw new Error(insertError.message);
    }

    await trackServerEvent({
      event: analyticsEvents.tripPassActivated,
      userId,
      properties: {
        source: "existing_itinerary",
      },
    });
  }

  if (customerId) {
    const { error: billingError } = await supabase.from("user_billing").upsert(
      {
        user_id: userId,
        stripe_customer_id: customerId,
        plan: "free",
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" },
    );

    if (billingError) {
      throw new Error(billingError.message);
    }
  }
}

export async function POST(request: Request) {
  const body = await request.text();
  const signature = request.headers.get("stripe-signature");

  if (!signature) {
    return NextResponse.json({ error: "Missing Stripe signature." }, { status: 400 });
  }

  let event: Stripe.Event;

  try {
    event = getStripe().webhooks.constructEvent(body, signature, getRequiredEnv("STRIPE_WEBHOOK_SECRET"));
  } catch {
    return NextResponse.json({ error: "Invalid Stripe signature." }, { status: 400 });
  }

  try {
    if (event.type === "checkout.session.completed") {
      await handleCheckoutSessionCompleted(event.data.object as Stripe.Checkout.Session);
    } else if (
      event.type === "customer.subscription.created" ||
      event.type === "customer.subscription.updated" ||
      event.type === "customer.subscription.deleted"
    ) {
      await upsertProSubscription(event.data.object as Stripe.Subscription);
    } else if (event.type === "invoice.payment_succeeded" || event.type === "invoice.payment_failed") {
      const invoice = event.data.object as Stripe.Invoice;
      const subscriptionId = typeof invoice.parent?.subscription_details?.subscription === "string" ? invoice.parent.subscription_details.subscription : null;
      if (subscriptionId) {
        const subscription = await getStripe().subscriptions.retrieve(subscriptionId);
        await upsertProSubscription(subscription);
      }
    }
  } catch (error) {
    console.error("Stripe webhook processing failed.", error);
    return NextResponse.json({ error: "Webhook processing failed." }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}
