"use client";

import { useActionState } from "react";

import { Button } from "@/components/ui/button";
import { updateProfileAction, type AuthActionState } from "@/lib/auth/actions";
import type { Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";

type ProfileFormProps = {
  locale: Locale;
  username: string;
  displayName: string;
};

const initialState: AuthActionState = {};

export function ProfileForm({ locale, username, displayName }: ProfileFormProps) {
  const [state, formAction, pending] = useActionState(updateProfileAction, initialState);
  const dictionary = getDictionary(locale);

  return (
    <form action={formAction} className="grid gap-4">
      <input type="hidden" name="locale" value={locale} />
      <label className="grid gap-2 text-sm font-medium">
        {dictionary.auth.username}
        <input
          className="h-11 rounded-md border bg-background/70 px-3 text-sm outline-none transition focus:border-ring focus:ring-2 focus:ring-ring/30"
          name="username"
          defaultValue={username}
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
          defaultValue={displayName}
          required
          maxLength={80}
          autoComplete="name"
        />
      </label>
      {state.error ? <p className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">{state.error}</p> : null}
      {state.message ? <p className="rounded-md border border-primary/30 bg-primary/10 px-3 py-2 text-sm text-primary">{state.message}</p> : null}
      <Button type="submit" disabled={pending}>
        {pending ? dictionary.auth.saving : dictionary.auth.saveProfile}
      </Button>
    </form>
  );
}
