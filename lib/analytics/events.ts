export const analyticsEvents = {
  landingViewed: "landing_viewed",
  ctaStartPlanningClicked: "cta_start_planning_clicked",
  viewExampleItineraryClicked: "view_example_itinerary_clicked",
  newTripPageViewed: "new_trip_page_viewed",
  destinationSelected: "destination_selected",
  generateAiItineraryClicked: "generate_ai_itinerary_clicked",
  itineraryGenerationStarted: "itinerary_generation_started",
  itineraryGenerationSucceeded: "itinerary_generation_succeeded",
  itineraryGenerationFailed: "itinerary_generation_failed",
  aiGenerationFeedbackSubmitted: "ai_generation_feedback_submitted",
  itineraryOpened: "itinerary_opened",
  aiActionClicked: "ai_action_clicked",
  aiPreviewGenerated: "ai_preview_generated",
  aiPreviewApplied: "ai_preview_applied",
  paywallViewed: "paywall_viewed",
  tripPassCheckoutStarted: "trip_pass_checkout_started",
  proCheckoutStarted: "pro_checkout_started",
  tripPassActivated: "trip_pass_activated",
  proSubscriptionActivated: "pro_subscription_activated",
  billingPortalOpened: "billing_portal_opened",
} as const;

export type AnalyticsEventName = (typeof analyticsEvents)[keyof typeof analyticsEvents];
export type AnalyticsPropertyValue = string | number | boolean | null | undefined;
export type AnalyticsProperties = Record<string, AnalyticsPropertyValue>;
