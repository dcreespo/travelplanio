"use server";

import { redirect } from "next/navigation";

import { loginSchema, signupSchema } from "@/lib/auth/schemas";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type AuthActionState = {
  error?: string;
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
    return { error: "Enter a valid email and password." };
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
    return { error: input.error.issues[0]?.message ?? "Check the signup form and try again." };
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
