"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

import { loginSchema, profileSchema, signupSchema } from "@/lib/auth/schemas";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type AuthActionState = {
  error?: string;
  message?: string;
};

function getLocale(formData: FormData): Locale {
  const locale = String(formData.get("locale") ?? "en");
  return isLocale(locale) ? locale : "en";
}

export async function loginAction(_state: AuthActionState, formData: FormData): Promise<AuthActionState> {
  const locale = getLocale(formData);
  const input = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!input.success) {
    return { error: getDictionary(locale).auth.invalidLogin };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword(input.data);

  if (error) {
    return { error: error.message };
  }

  redirect(`/${locale}/app`);
}

export async function signupAction(_state: AuthActionState, formData: FormData): Promise<AuthActionState> {
  const locale = getLocale(formData);
  const input = signupSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    username: formData.get("username"),
    displayName: formData.get("displayName"),
  });

  if (!input.success) {
    return { error: getDictionary(locale).auth.invalidSignup };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signUp({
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

  redirect(`/${locale}/app`);
}

export async function logoutAction(formData: FormData) {
  const locale = getLocale(formData);
  const supabase = await createSupabaseServerClient();

  await supabase.auth.signOut();
  redirect(`/${locale}`);
}

export async function updateProfileAction(_state: AuthActionState, formData: FormData): Promise<AuthActionState> {
  const locale = getLocale(formData);
  const input = profileSchema.safeParse({
    username: formData.get("username"),
    displayName: formData.get("displayName"),
  });

  if (!input.success) {
    return { error: getDictionary(locale).auth.invalidProfile };
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/${locale}/login`);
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

  revalidatePath(`/${locale}/app`);
  revalidatePath(`/${locale}/app/profile`);

  return { message: getDictionary(locale).auth.profileUpdated };
}
