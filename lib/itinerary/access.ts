import { redirect } from "next/navigation";

import { canUseCollaboration } from "@/lib/billing/entitlements";
import type { GeographicScopeKind, PlanningMode } from "@/lib/itinerary/geography";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type SupabaseServerClient = Awaited<ReturnType<typeof createSupabaseServerClient>>;

export type ItineraryAccessRole = "owner" | "editor" | "public_readonly" | "none";

export type ItineraryAccess = {
  role: ItineraryAccessRole;
  canView: boolean;
  canEditContent: boolean;
  canManageCollaborators: boolean;
  canDeleteTrip: boolean;
  canManagePublicSharing: boolean;
  canFavorite: boolean;
  canUseAiActions: boolean;
};

export type AccessItinerary = {
  id: string;
  owner_id: string;
  start_date: string | null;
  destination: string;
  destination_google_place_id?: string | null;
  destination_kind?: GeographicScopeKind;
  planning_mode?: PlanningMode;
  destination_latitude?: number | null;
  destination_longitude?: number | null;
  destination_viewport?: unknown;
  is_public?: boolean | null;
};

export const noItineraryAccess: ItineraryAccess = {
  role: "none",
  canView: false,
  canEditContent: false,
  canManageCollaborators: false,
  canDeleteTrip: false,
  canManagePublicSharing: false,
  canFavorite: false,
  canUseAiActions: false,
};

export function accessForRole(role: ItineraryAccessRole): ItineraryAccess {
  if (role === "owner") {
    return {
      role,
      canView: true,
      canEditContent: true,
      canManageCollaborators: true,
      canDeleteTrip: true,
      canManagePublicSharing: true,
      canFavorite: true,
      canUseAiActions: true,
    };
  }

  if (role === "editor") {
    return {
      role,
      canView: true,
      canEditContent: true,
      canManageCollaborators: false,
      canDeleteTrip: false,
      canManagePublicSharing: false,
      canFavorite: false,
      canUseAiActions: true,
    };
  }

  if (role === "public_readonly") {
    return {
      role,
      canView: true,
      canEditContent: false,
      canManageCollaborators: false,
      canDeleteTrip: false,
      canManagePublicSharing: false,
      canFavorite: false,
      canUseAiActions: false,
    };
  }

  return noItineraryAccess;
}

export async function getAuthenticatedUser(supabase: SupabaseServerClient) {
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  return user;
}

export async function getItineraryAccess(supabase: SupabaseServerClient, itineraryId: string, userId?: string | null): Promise<ItineraryAccess> {
  const { data: itinerary } = await supabase.from("itineraries").select("id, owner_id, is_public").eq("id", itineraryId).single();

  if (!itinerary) {
    return noItineraryAccess;
  }

  if (userId && itinerary.owner_id === userId) {
    return accessForRole("owner");
  }

  if (userId) {
    const { data: collaborator } = await supabase
      .from("itinerary_collaborators")
      .select("role")
      .eq("itinerary_id", itineraryId)
      .eq("user_id", userId)
      .eq("role", "editor")
      .maybeSingle();

    if (collaborator) {
      return accessForRole("editor");
    }
  }

  if (itinerary.is_public) {
    return accessForRole("public_readonly");
  }

  return noItineraryAccess;
}

export async function requireItineraryOwner(itineraryId: string) {
  const supabase = await createSupabaseServerClient();
  const user = await getAuthenticatedUser(supabase);
  const { data: itinerary, error } = await supabase
    .from("itineraries")
    .select("id, owner_id, start_date, destination, destination_google_place_id, destination_kind, planning_mode, destination_latitude, destination_longitude, destination_viewport, is_public")
    .eq("id", itineraryId)
    .eq("owner_id", user.id)
    .single();

  if (error || !itinerary) {
    throw new Error("Itinerary not found or not editable.");
  }

  return { supabase, user, itinerary: itinerary as AccessItinerary };
}

export async function requireItineraryEditorAccess(itineraryId: string) {
  const supabase = await createSupabaseServerClient();
  const user = await getAuthenticatedUser(supabase);
  const { data: itinerary, error } = await supabase
    .from("itineraries")
    .select("id, owner_id, start_date, destination, destination_google_place_id, destination_kind, planning_mode, destination_latitude, destination_longitude, destination_viewport, is_public")
    .eq("id", itineraryId)
    .single();

  if (error || !itinerary) {
    throw new Error("Itinerary not found or not editable.");
  }

  if (itinerary.owner_id !== user.id) {
    const { data: collaborator } = await supabase
      .from("itinerary_collaborators")
      .select("role")
      .eq("itinerary_id", itineraryId)
      .eq("user_id", user.id)
      .eq("role", "editor")
      .maybeSingle();

    if (!collaborator) {
      throw new Error("Itinerary not found or not editable.");
    }
  }

  return { supabase, user, itinerary: itinerary as AccessItinerary };
}

export async function assertCanUseCollaborativeAiAction(input: { userId: string; itineraryId: string; ownerId: string; action: string }) {
  if (input.userId === input.ownerId) {
    return true;
  }

  const result = await canUseCollaboration(input.ownerId, input.itineraryId);

  if (!result.allowed) {
    throw new Error(result.reason);
  }

  return true;
}
