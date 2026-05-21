import Stripe from "stripe";

import { getRequiredEnv } from "@/lib/env";

let stripe: Stripe | null = null;

export function getStripe() {
  if (!stripe) {
    stripe = new Stripe(getRequiredEnv("STRIPE_SECRET_KEY"));
  }

  return stripe;
}

export function getStripePriceId(kind: "trip_pass" | "pro_monthly" | "pro_yearly") {
  if (kind === "trip_pass") return getRequiredEnv("STRIPE_PRICE_TRIP_PASS");
  if (kind === "pro_monthly") return getRequiredEnv("STRIPE_PRICE_PRO_MONTHLY");
  return getRequiredEnv("STRIPE_PRICE_PRO_YEARLY");
}
