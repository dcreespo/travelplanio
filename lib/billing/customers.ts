"use server";

import { getStripe } from "@/lib/billing/stripe";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/service";

type SupabaseServerClient = Awaited<ReturnType<typeof createSupabaseServerClient>>;

export async function getOrCreateStripeCustomer(input: {
  userId: string;
  email?: string | null;
  supabase?: SupabaseServerClient;
}) {
  void input.supabase;
  const serviceSupabase = createSupabaseServiceRoleClient();
  const { data: billing, error } = await serviceSupabase
    .from("user_billing")
    .select("stripe_customer_id")
    .eq("user_id", input.userId)
    .maybeSingle();

  if (error && error.code !== "42P01") {
    throw new Error(error.message);
  }

  if (billing?.stripe_customer_id) {
    return billing.stripe_customer_id as string;
  }

  const stripe = getStripe();
  const customer = await stripe.customers.create({
    email: input.email ?? undefined,
    metadata: {
      user_id: input.userId,
    },
  });

  const { error: upsertError } = await serviceSupabase.from("user_billing").upsert(
    {
      user_id: input.userId,
      stripe_customer_id: customer.id,
      plan: "free",
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" },
  );

  if (upsertError) {
    throw new Error(upsertError.message);
  }

  return customer.id;
}
