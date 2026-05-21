"use server";

import type { UsageEventType } from "@/lib/billing/plans";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type SupabaseServerClient = Awaited<ReturnType<typeof createSupabaseServerClient>>;

export async function recordUsageEvent(input: {
  userId: string;
  eventType: UsageEventType;
  itineraryId?: string | null;
  quantity?: number;
  metadata?: Record<string, unknown> | null;
  supabase?: SupabaseServerClient;
}) {
  const supabase = input.supabase ?? (await createSupabaseServerClient());
  const { error } = await supabase.from("usage_events").insert({
    user_id: input.userId,
    itinerary_id: input.itineraryId ?? null,
    event_type: input.eventType,
    quantity: input.quantity ?? 1,
    metadata: input.metadata ?? null,
  });

  if (error) {
    throw new Error(error.message);
  }
}
