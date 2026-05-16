export type MapPoint = {
  id: string;
  activityId: string;
  dayId: string;
  label: string;
  title: string;
  popupTitle: string;
  longitude: number;
  latitude: number;
  timeSlot?: string;
  category?: string | null;
};
