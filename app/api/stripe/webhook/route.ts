import { NextResponse } from "next/server";
import type Stripe from "stripe";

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
  const { data: existing } = await supabase.from("user_billing").select("user_id").eq("stripe_customer_id", customerId).maybeSingle();
  const userId = (existing?.user_id as string | undefined) ?? metadataUserId;

  if (!userId) {
    return;
  }

  const status = subscription.status;
  const plan = isActiveProStatus(status) ? "pro" : "free";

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
}

async function handleCheckoutSessionCompleted(session: Stripe.Checkout.Session) {
  const type = session.metadata?.type;
  const userId = session.metadata?.user_id;
  const customerId = typeof session.customer === "string" ? session.customer : session.customer?.id;

  if (type === "pro" && userId && customerId) {
    const supabase = createSupabaseServiceRoleClient();
    await supabase.from("user_billing").upsert(
      {
        user_id: userId,
        stripe_customer_id: customerId,
        plan: "free",
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" },
    );
    return;
  }

  if (type !== "trip_pass") {
    return;
  }

  const itineraryId = session.metadata?.itinerary_id;
  if (!userId || !itineraryId || session.payment_status !== "paid") {
    return;
  }

  const supabase = createSupabaseServiceRoleClient();
  const { data: itinerary } = await supabase.from("itineraries").select("id, owner_id").eq("id", itineraryId).eq("owner_id", userId).single();

  if (!itinerary) {
    return;
  }

  await supabase.from("trip_passes").upsert(
    {
      user_id: userId,
      itinerary_id: itineraryId,
      stripe_checkout_session_id: session.id,
      stripe_payment_intent_id: typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id ?? null,
      status: "active",
      purchased_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id,itinerary_id" },
  );

  if (customerId) {
    await supabase.from("user_billing").upsert(
      {
        user_id: userId,
        stripe_customer_id: customerId,
        plan: "free",
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" },
    );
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
