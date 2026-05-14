"use client";

import { useActionState } from "react";

import { Button } from "@/components/ui/button";
import type { AuthActionState } from "@/lib/auth/actions";
import type { Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";

type AuthFormProps = {
  action: (state: AuthActionState, formData: FormData) => Promise<AuthActionState>;
  locale: Locale;
  mode: "login" | "signup";
};

const initialState: AuthActionState = {};

export function AuthForm({ action, locale, mode }: AuthFormProps) {
  const [state, formAction, pending] = useActionState(action, initialState);
  const isSignup = mode === "signup";
  const dictionary = getDictionary(locale);

  return (
    <form action={formAction} className="grid gap-4">
      <input type="hidden" name="locale" value={locale} />
      {isSignup ? (
        <>
          <label className="grid gap-2 text-sm font-medium">
            {dictionary.auth.username}
            <input
              className="h-11 rounded-md border bg-background/70 px-3 text-sm outline-none transition focus:border-ring focus:ring-2 focus:ring-ring/30"
              name="username"
              placeholder="travel_planner"
              required
              pattern="[a-z0-9_]{3,30}"
              autoComplete="username"
            />
          </label>
          <label className="grid gap-2 text-sm font-medium">
            {dictionary.auth.displayName}
            <input
              className="h-11 rounded-md border bg-background/70 px-3 text-sm outline-none transition focus:border-ring focus:ring-2 focus:ring-ring/30"
              name="displayName"
              placeholder="Alex Traveler"
              required
              maxLength={80}
              autoComplete="name"
            />
          </label>
        </>
      ) : null}
      <label className="grid gap-2 text-sm font-medium">
        {dictionary.auth.email}
        <input
          className="h-11 rounded-md border bg-background/70 px-3 text-sm outline-none transition focus:border-ring focus:ring-2 focus:ring-ring/30"
          name="email"
          type="email"
          placeholder="you@email.com"
          required
          autoComplete="email"
        />
      </label>
      <label className="grid gap-2 text-sm font-medium">
        {dictionary.auth.password}
        <input
          className="h-11 rounded-md border bg-background/70 px-3 text-sm outline-none transition focus:border-ring focus:ring-2 focus:ring-ring/30"
          name="password"
          type="password"
          required
          minLength={8}
          autoComplete={isSignup ? "new-password" : "current-password"}
        />
      </label>
      {state.error ? <p className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">{state.error}</p> : null}
      <Button type="submit" disabled={pending}>
        {pending ? dictionary.auth.pleaseWait : isSignup ? dictionary.auth.createAccountTitle : dictionary.auth.signIn}
      </Button>
    </form>
  );
}
