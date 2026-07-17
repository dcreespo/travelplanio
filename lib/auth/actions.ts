"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

import { loginSchema, passwordResetRequestSchema, passwordUpdateSchema, profileSchema, signupSchema } from "@/lib/auth/schemas";
import { getAppUrl } from "@/lib/env";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { createItineraryForUser } from "@/lib/itinerary/actions";
import { itineraryGenerationInputSchema, type ItineraryGenerationInput } from "@/lib/itinerary/schema";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type AuthActionState = {
  error?: string;
  message?: string;
};

function passwordResetRedirectUrl() {
  return `${getAppUrl()}/auth/callback?next=/reset-password`;
}

function getPendingItineraryInput(formData: FormData): ItineraryGenerationInput | null {
  if (formData.get("postAuthIntent") !== "generateItinerary") {
    return null;
  }

  const input = itineraryGenerationInputSchema.safeParse({
    destination: formData.get("pendingDestination"),
    destinationPlaceId: formData.get("pendingDestinationPlaceId"),
    destinationSessionToken: formData.get("pendingDestinationSessionToken"),
    destinationKind: formData.get("pendingDestinationKind") || undefined,
    routeChoice: formData.get("pendingRouteChoice") || "custom",
    itineraryBases: formData.get("pendingItineraryBases") || "[]",
    startDate: formData.get("pendingStartDate"),
    endDate: formData.get("pendingEndDate"),
    locale: "en",
  });

  return input.success ? input.data : null;
}

async function resumePendingItinerary(userId: string, formData: FormData): Promise<AuthActionState | null> {
  const pendingItinerary = getPendingItineraryInput(formData);

  if (!pendingItinerary) {
    return null;
  }

  let itineraryId: string;

  try {
    itineraryId = await createItineraryForUser(userId, pendingItinerary);
  } catch (error) {
    return { error: error instanceof Error ? error.message : "The itinerary could not be generated." };
  }

  redirect(`/app/itineraries/${itineraryId}`);
}

function getSafePostAuthRedirect(formData: FormData) {
  const value = String(formData.get("postAuthRedirect") ?? "");

  if (value === "/app?tab=create") {
    return value;
  }

  return null;
}

export async function loginAction(_state: AuthActionState, formData: FormData): Promise<AuthActionState> {
  const input = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!input.success) {
    return { error: getDictionary("en").auth.invalidLogin };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithPassword(input.data);

  if (error) {
    return { error: error.message };
  }

  const userId = data.user?.id;

  if (userId) {
    const resumeState = await resumePendingItinerary(userId, formData);
    if (resumeState) {
      return resumeState;
    }
  }

  const postAuthRedirect = getSafePostAuthRedirect(formData);
  if (postAuthRedirect) {
    redirect(postAuthRedirect);
  }

  redirect("/app");
}

export async function signupAction(_state: AuthActionState, formData: FormData): Promise<AuthActionState> {
  const input = signupSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    username: formData.get("username"),
    displayName: formData.get("displayName"),
  });

  if (!input.success) {
    return { error: getDictionary("en").auth.invalidSignup };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signUp({
    email: input.data.email,
    password: input.data.password,
    options: {
      data: {
        username: input.data.username,
        display_name: input.data.displayName,
      },
    },
  });

  if (error) {
    return { error: error.message };
  }

  const userId = data.user?.id;

  if (userId) {
    const resumeState = await resumePendingItinerary(userId, formData);
    if (resumeState) {
      return resumeState;
    }
  }

  const postAuthRedirect = getSafePostAuthRedirect(formData);
  if (postAuthRedirect) {
    redirect(postAuthRedirect);
  }

  redirect("/app");
}

export async function logoutAction() {
  const supabase = await createSupabaseServerClient();

  await supabase.auth.signOut();
  redirect("/");
}

export async function updateProfileAction(_state: AuthActionState, formData: FormData): Promise<AuthActionState> {
  const input = profileSchema.safeParse({
    username: formData.get("username"),
    displayName: formData.get("displayName"),
  });

  if (!input.success) {
    return { error: getDictionary("en").auth.invalidProfile };
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { error } = await supabase
    .from("profiles")
    .update({
      username: input.data.username,
      display_name: input.data.displayName,
      updated_at: new Date().toISOString(),
    })
    .eq("id", user.id);

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/app");
  revalidatePath("/app/settings");

  return { message: getDictionary("en").auth.profileUpdated };
}

export async function requestPasswordResetAction(_state: AuthActionState, formData: FormData): Promise<AuthActionState> {
  const input = passwordResetRequestSchema.safeParse({
    email: formData.get("email"),
  });

  if (!input.success) {
    return { error: "Enter the email address for your account." };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.resetPasswordForEmail(input.data.email, {
    redirectTo: passwordResetRedirectUrl(),
  });

  if (error) {
    return { error: error.message };
  }

  return { message: "If an account exists for that email, a password reset link is on its way." };
}

export async function requestCurrentUserPasswordResetAction(_state: AuthActionState, _formData: FormData): Promise<AuthActionState> {
  void _state;
  void _formData;

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user?.email) {
    redirect("/login");
  }

  const { error } = await supabase.auth.resetPasswordForEmail(user.email, {
    redirectTo: passwordResetRedirectUrl(),
  });

  if (error) {
    return { error: error.message };
  }

  return { message: "Password reset email sent. Use the link in your inbox to choose a new password." };
}

export async function updatePasswordAction(_state: AuthActionState, formData: FormData): Promise<AuthActionState> {
  const input = passwordUpdateSchema.safeParse({
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });

  if (!input.success) {
    return { error: "Use at least 8 characters and make sure both passwords match." };
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "This reset link has expired. Request a new password reset email." };
  }

  const { error } = await supabase.auth.updateUser({
    password: input.data.password,
  });

  if (error) {
    return { error: error.message };
  }

  return { message: "Password updated. You can continue using Travelplanio." };
}
