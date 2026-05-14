"use client";

import { useActionState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { updateProfileAction, type AuthActionState } from "@/lib/auth/actions";
import { getDictionary } from "@/lib/i18n/dictionaries";

type ProfileFormProps = {
  username: string;
  displayName: string;
};

const initialState: AuthActionState = {};

export function ProfileForm({ username, displayName }: ProfileFormProps) {
  const [state, formAction, pending] = useActionState(updateProfileAction, initialState);
  const dictionary = getDictionary("en");

  return (
    <form action={formAction} className="grid gap-4">
      <label className="grid gap-2 text-sm font-medium text-foreground">
        {dictionary.auth.username}
        <Input
          name="username"
          defaultValue={username}
          required
          pattern="[a-z0-9_]{3,30}"
          autoComplete="username"
        />
      </label>
      <label className="grid gap-2 text-sm font-medium text-foreground">
        {dictionary.auth.displayName}
        <Input
          name="displayName"
          defaultValue={displayName}
          required
          maxLength={80}
          autoComplete="name"
        />
      </label>
      {state.error ? <p className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">{state.error}</p> : null}
      {state.message ? <p className="rounded-md border border-primary/30 bg-primary/10 px-3 py-2 text-sm text-primary">{state.message}</p> : null}
      <Button type="submit" className="h-11 bg-primary text-primary-foreground hover:bg-primary/90" disabled={pending}>
        {pending ? dictionary.auth.saving : dictionary.auth.saveProfile}
      </Button>
    </form>
  );
}
