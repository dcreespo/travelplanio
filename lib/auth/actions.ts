"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

import { loginSchema, profileSchema, signupSchema } from "@/lib/auth/schemas";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { createItineraryForUser } from "@/lib/itinerary/actions";
import { itineraryGenerationInputSchema, type ItineraryGenerationInput } from "@/lib/itinerary/schema";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type AuthActionState = {
  error?: string;
  message?: string;
};

function getPendingItineraryInput(formData: FormData): ItineraryGenerationInput | null {
  if (formData.get("postAuthIntent") !== "generateItinerary") {
    return null;
  }

  const input = itineraryGenerationInputSchema.safeParse({
    destination: formData.get("pendingDestination"),
    destinationPlaceId: formData.get("pendingDestinationPlaceId"),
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
  revalidatePath("/app/profile");

  return { message: getDictionary("en").auth.profileUpdated };
}
