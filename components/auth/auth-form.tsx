"use client";

import { useActionState } from "react";

import type { AuthActionState } from "@/lib/auth/actions";
import type { Locale } from "@/lib/i18n/config";

type AuthFormProps = {
  action: (state: AuthActionState, formData: FormData) => Promise<AuthActionState>;
  locale: Locale;
  mode: "login" | "signup";
};

const initialState: AuthActionState = {};

export function AuthForm({ action, locale, mode }: AuthFormProps) {
  const [state, formAction, pending] = useActionState(action, initialState);
  const isSignup = mode === "signup";

  return (
    <form action={formAction} className="grid gap-4">
      <input type="hidden" name="locale" value={locale} />
      {isSignup ? (
        <>
          <label className="grid gap-2 text-sm font-medium">
            Username
            <input
              className="h-10 rounded-md border bg-background px-3 text-sm outline-none transition focus:border-ring focus:ring-2 focus:ring-ring/30"
              name="username"
              placeholder="travel_planner"
              required
              pattern="[a-z0-9_]{3,30}"
              autoComplete="username"
            />
          </label>
          <label className="grid gap-2 text-sm font-medium">
            Display name
            <input
              className="h-10 rounded-md border bg-background px-3 text-sm outline-none transition focus:border-ring focus:ring-2 focus:ring-ring/30"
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
        Email
        <input
          className="h-10 rounded-md border bg-background px-3 text-sm outline-none transition focus:border-ring focus:ring-2 focus:ring-ring/30"
          name="email"
          type="email"
          placeholder="you@example.com"
          required
          autoComplete="email"
        />
      </label>
      <label className="grid gap-2 text-sm font-medium">
        Password
        <input
          className="h-10 rounded-md border bg-background px-3 text-sm outline-none transition focus:border-ring focus:ring-2 focus:ring-ring/30"
          name="password"
          type="password"
          required
          minLength={8}
          autoComplete={isSignup ? "new-password" : "current-password"}
        />
      </label>
      {state.error ? <p className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">{state.error}</p> : null}
      <button
        className="inline-flex h-10 items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground transition hover:bg-primary/90 disabled:opacity-60"
        type="submit"
        disabled={pending}
      >
        {pending ? "Please wait..." : isSignup ? "Create account" : "Sign in"}
      </button>
    </form>
  );
}
