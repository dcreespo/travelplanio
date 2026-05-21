"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { assertLimitAllowed, canUseCollaboration } from "@/lib/billing/entitlements";
import { getAuthenticatedUser, requireItineraryOwner } from "@/lib/itinerary/access";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const searchSchema = z.object({
  itineraryId: z.string().uuid(),
  query: z.string().trim().min(2).max(120),
});

const collaboratorSchema = z.object({
  itineraryId: z.string().uuid(),
  userId: z.string().uuid(),
});

export type CollaborationUserResult = {
  userId: string;
  username: string;
  displayName: string;
  email: string | null;
};

export type ItineraryCollaboratorView = CollaborationUserResult & {
  role: "editor";
  createdAt: string;
};

export type CollaborationActionResult<T = undefined> =
  | {
      ok: true;
      data: T;
      message?: string;
    }
  | {
      ok: false;
      error: string;
    };

function revalidateCollaborationPaths(itineraryId: string) {
  revalidatePath("/app");
  revalidatePath(`/app/itineraries/${itineraryId}`);
  revalidatePath(`/itineraries/${itineraryId}`);
}

function normalizeUser(row: Record<string, unknown>): CollaborationUserResult {
  return {
    userId: String(row.user_id ?? ""),
    username: String(row.username ?? ""),
    displayName: String(row.display_name ?? ""),
    email: row.email ? String(row.email) : null,
  };
}

export async function searchUsersForCollaboration(input: z.infer<typeof searchSchema>): Promise<CollaborationActionResult<CollaborationUserResult[]>> {
  try {
    const { itineraryId, query } = searchSchema.parse(input);
    const { user } = await requireItineraryOwner(itineraryId);
    await assertLimitAllowed(canUseCollaboration(user.id, itineraryId));
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc("search_users_for_itinerary_collaboration", {
      p_itinerary_id: itineraryId,
      p_query: query,
      p_limit: 8,
    });

    if (error) {
      throw new Error(error.message);
    }

    return { ok: true, data: ((data ?? []) as Record<string, unknown>[]).map(normalizeUser) };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "User search failed." };
  }
}

export async function listItineraryCollaborators(itineraryId: string): Promise<CollaborationActionResult<ItineraryCollaboratorView[]>> {
  try {
    const input = z.string().uuid().parse(itineraryId);
    const { user } = await requireItineraryOwner(input);
    await assertLimitAllowed(canUseCollaboration(user.id, input));
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc("get_itinerary_collaborators", {
      p_itinerary_id: input,
    });

    if (error) {
      throw new Error(error.message);
    }

    return {
      ok: true,
      data: ((data ?? []) as Record<string, unknown>[]).map((row) => ({
        ...normalizeUser(row),
        role: "editor",
        createdAt: String(row.created_at ?? ""),
      })),
    };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Collaborators could not be loaded." };
  }
}

export async function addItineraryCollaborator(input: z.infer<typeof collaboratorSchema>): Promise<CollaborationActionResult<undefined>> {
  try {
    const { itineraryId, userId } = collaboratorSchema.parse(input);
    const { supabase, user, itinerary } = await requireItineraryOwner(itineraryId);
    await assertLimitAllowed(canUseCollaboration(user.id, itineraryId));

    if (userId === user.id || userId === itinerary.owner_id) {
      return { ok: false, error: "You cannot invite yourself to collaborate on this trip." };
    }

    const { error } = await supabase.from("itinerary_collaborators").insert({
      itinerary_id: itineraryId,
      user_id: userId,
      role: "editor",
      invited_by: user.id,
    });

    if (error) {
      if (error.code === "23505") {
        return { ok: false, error: "This user is already a collaborator on this trip." };
      }
      if (error.code === "23503") {
        return { ok: false, error: "No Travelplanio user found with that email or username." };
      }
      throw new Error(error.message);
    }

    revalidateCollaborationPaths(itineraryId);
    return { ok: true, data: undefined, message: "Collaborator invited." };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Collaborator could not be invited." };
  }
}

export async function removeItineraryCollaborator(input: z.infer<typeof collaboratorSchema>): Promise<CollaborationActionResult<undefined>> {
  try {
    const { itineraryId, userId } = collaboratorSchema.parse(input);
    const { supabase, itinerary } = await requireItineraryOwner(itineraryId);

    if (userId === itinerary.owner_id) {
      return { ok: false, error: "The trip owner cannot be removed." };
    }

    const { error } = await supabase.from("itinerary_collaborators").delete().eq("itinerary_id", itineraryId).eq("user_id", userId);

    if (error) {
      throw new Error(error.message);
    }

    revalidateCollaborationPaths(itineraryId);
    return { ok: true, data: undefined, message: "Collaborator removed." };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Collaborator could not be removed." };
  }
}

export async function leaveSharedItinerary(itineraryId: string): Promise<CollaborationActionResult<undefined>> {
  try {
    const input = z.string().uuid().parse(itineraryId);
    const supabase = await createSupabaseServerClient();
    const user = await getAuthenticatedUser(supabase);
    const { error } = await supabase.from("itinerary_collaborators").delete().eq("itinerary_id", input).eq("user_id", user.id);

    if (error) {
      throw new Error(error.message);
    }

    revalidateCollaborationPaths(input);
    return { ok: true, data: undefined, message: "Shared trip removed from your dashboard." };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Shared trip could not be left." };
  }
}
