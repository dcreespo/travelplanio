import type { GeographicScopeKind, PlanningMode, TransferMode } from "@/lib/itinerary/geography";

export type ActivityPlaceImage = {
  id: string;
  provider: "google_places" | "wikimedia" | "unsplash" | "local";
  width: number | null;
  height: number | null;
  attribution_text: string | null;
  attribution_html: string | null;
};

export type ItineraryActivity = {
  id: string;
  day_id: string;
  activity_type: "activity" | "meal";
  time_slot: "morning" | "lunch" | "afternoon" | "dinner";
  title: string;
  description: string | null;
  category: string | null;
  notes: string | null;
  place_name: string | null;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  google_place_id?: string | null;
  provider_payload?: unknown;
  estimated_duration_minutes: number | null;
  sort_order: number;
  image: ActivityPlaceImage | null;
};

export type ActivityTransferEstimate = {
  id: string;
  day_id: string;
  from_activity_id: string;
  to_activity_id: string;
  travel_mode: "walking" | "transit" | "driving";
  duration_seconds: number;
  distance_meters: number | null;
};

export type ItineraryBase = {
  id: string;
  itinerary_id: string;
  label: string;
  formatted_address: string | null;
  google_place_id: string | null;
  place_kind: "city" | "unknown";
  latitude: number | null;
  longitude: number | null;
  viewport: unknown;
  sort_order: number;
};

export type ItineraryTransfer = {
  id: string;
  itinerary_id: string;
  day_id: string;
  from_base_id: string;
  to_base_id: string;
  transport_mode: TransferMode;
  estimated_duration_minutes: number | null;
  summary: string | null;
  sort_order: number;
};

export type ItineraryDay = {
  id: string;
  base_id?: string | null;
  day_number: number;
  date: string | null;
  title: string | null;
  summary: string | null;
  sort_order: number;
  activities: ItineraryActivity[];
  transfer_estimates: ActivityTransferEstimate[];
  itinerary_transfers?: ItineraryTransfer[];
};

export type ItineraryViewModel = {
  id: string;
  owner_id?: string;
  title: string;
  destination: string;
  destination_google_place_id?: string | null;
  destination_kind?: GeographicScopeKind;
  planning_mode?: PlanningMode;
  destination_latitude?: number | null;
  destination_longitude?: number | null;
  destination_viewport?: unknown;
  start_date: string | null;
  end_date: string | null;
  is_public: boolean;
  is_favorite: boolean;
  bases?: ItineraryBase[];
  days: ItineraryDay[];
};

export type ItineraryAccessRole = "owner" | "editor" | "public_readonly" | "none";

export type ItineraryAccessView = {
  role: ItineraryAccessRole;
  canView: boolean;
  canEditContent: boolean;
  canManageCollaborators: boolean;
  canDeleteTrip: boolean;
  canManagePublicSharing: boolean;
  canFavorite: boolean;
  canUseAiActions: boolean;
};

export type ItineraryComponentProps = {
  itinerary: ItineraryViewModel;
  readonly?: boolean;
};

export type ItineraryBillingView = {
  entitlementKind: "free" | "trip_pass" | "pro";
  maxDaysPerTrip: number;
  maxActivitiesPerDay: number;
  canUseCollaboration: boolean;
};
