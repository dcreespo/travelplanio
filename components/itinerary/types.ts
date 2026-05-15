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
  estimated_duration_minutes: number | null;
  sort_order: number;
};

export type ItineraryDay = {
  id: string;
  day_number: number;
  date: string | null;
  title: string | null;
  summary: string | null;
  sort_order: number;
  activities: ItineraryActivity[];
};

export type ItineraryViewModel = {
  id: string;
  title: string;
  destination: string;
  start_date: string | null;
  end_date: string | null;
  is_public: boolean;
  is_favorite: boolean;
  days: ItineraryDay[];
};

export type ItineraryComponentProps = {
  itinerary: ItineraryViewModel;
  readonly?: boolean;
};
