"use server";

import { redirect } from "next/navigation";
import type { Route } from "next";
import { z } from "zod";

import { analyticsEvents, trackServerEvent } from "@/lib/analytics/server";
import { getOrCreateStripeCustomer } from "@/lib/billing/customers";
import { hasActivePro, hasTripPass } from "@/lib/billing/entitlements";
import { getStripe, getStripePriceId } from "@/lib/billing/stripe";
import { getAppUrl } from "@/lib/env";
import { requireItineraryOwner } from "@/lib/itinerary/access";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const proCheckoutSchema = z.object({
  interval: z.enum(["monthly", "yearly"]),
});

const tripPassCheckoutSchema = z.object({
  itineraryId: z.string().uuid(),
});

function absoluteUrl(path: string) {
  return new URL(path, getAppUrl()).toString();
}

async function getAuthenticatedBillingUser() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  return { supabase, user };
}

export async function startProCheckoutAction(formData: FormData) {
  const input = proCheckoutSchema.parse({
    interval: formData.get("interval"),
  });
  const { supabase, user } = await getAuthenticatedBillingUser();
  const customerId = await getOrCreateStripeCustomer({ userId: user.id, email: user.email, supabase });
  const stripe = getStripe();
  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    customer: customerId,
    line_items: [
      {
        price: getStripePriceId(input.interval === "monthly" ? "pro_monthly" : "pro_yearly"),
        quantity: 1,
      },
    ],
    metadata: {
      type: "pro",
      user_id: user.id,
    },
    subscription_data: {
      metadata: {
        type: "pro",
        user_id: user.id,
      },
    },
    success_url: absoluteUrl("/app/settings?section=subscription&checkout=success"),
    cancel_url: absoluteUrl("/app/settings?section=subscription&checkout=cancelled"),
  });

  if (!session.url) {
    throw new Error("Stripe checkout could not be started.");
  }

  await trackServerEvent({
    event: analyticsEvents.proCheckoutStarted,
    userId: user.id,
    properties: {
      interval: input.interval,
    },
  });

  redirect(session.url as Route);
}

export async function startTripPassCheckoutAction(formData: FormData) {
  const input = tripPassCheckoutSchema.parse({
    itineraryId: formData.get("itineraryId"),
  });
  const { user, itinerary } = await requireItineraryOwner(input.itineraryId);

  if (await hasActivePro(user.id)) {
    redirect(`/app/itineraries/${input.itineraryId}?billing=pro-active` as Route);
  }

  if (await hasTripPass(user.id, input.itineraryId)) {
    redirect(`/app/itineraries/${input.itineraryId}?billing=trip-pass-active` as Route);
  }

  const supabase = await createSupabaseServerClient();
  const customerId = await getOrCreateStripeCustomer({ userId: user.id, email: user.email, supabase });
  const stripe = getStripe();
  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    customer: customerId,
    line_items: [
      {
        price: getStripePriceId("trip_pass"),
        quantity: 1,
      },
    ],
    metadata: {
      type: "trip_pass",
      source: "existing_itinerary",
      user_id: user.id,
      itinerary_id: itinerary.id,
    },
    payment_intent_data: {
      metadata: {
        type: "trip_pass",
        source: "existing_itinerary",
        user_id: user.id,
        itinerary_id: itinerary.id,
      },
    },
    success_url: absoluteUrl(`/app/itineraries/${input.itineraryId}?checkout=success`),
    cancel_url: absoluteUrl(`/app/itineraries/${input.itineraryId}?checkout=cancelled`),
  });

  if (!session.url) {
    throw new Error("Stripe checkout could not be started.");
  }

  await trackServerEvent({
    event: analyticsEvents.tripPassCheckoutStarted,
    userId: user.id,
    properties: {
      source: "existing_itinerary",
      has_itinerary: true,
    },
  });

  redirect(session.url as Route);
}

export async function openBillingPortalAction() {
  const { supabase, user } = await getAuthenticatedBillingUser();
  const { data: billing, error } = await supabase
    .from("user_billing")
    .select("stripe_customer_id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error && error.code !== "42P01") {
    throw new Error(error.message);
  }

  if (!billing?.stripe_customer_id) {
    redirect("/app/settings?section=subscription&billing=no-customer" as Route);
  }

  const session = await getStripe().billingPortal.sessions.create({
    customer: billing.stripe_customer_id as string,
    return_url: absoluteUrl("/app/settings?section=subscription"),
  });

  await trackServerEvent({
    event: analyticsEvents.billingPortalOpened,
    userId: user.id,
  });

  redirect(session.url as Route);
}
