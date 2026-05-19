export type MapPoint = {
  id: string;
  activityId: string;
  googlePlaceId?: string | null;
  dayId: string;
  label: string;
  title: string;
  popupTitle: string;
  longitude: number;
  latitude: number;
  timeSlot?: string;
  category?: string | null;
};

export type MapPoi = {
  placeId: string;
  name: string;
  address: string | null;
  latitude: number;
  longitude: number;
  types: string[];
  rating: number | null;
  userRatingsTotal: number | null;
  openNow: boolean | null;
};
