"use client";

import Link from "next/link";
import { useActionState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { AuthActionState } from "@/lib/auth/actions";

type PasswordResetRequestFormProps = {
  action: (state: AuthActionState, formData: FormData) => Promise<AuthActionState>;
  email?: string | null;
  showEmail?: boolean;
};

type PasswordUpdateFormProps = {
  action: (state: AuthActionState, formData: FormData) => Promise<AuthActionState>;
};

const initialState: AuthActionState = {};

export function PasswordResetRequestForm({ action, email, showEmail = true }: PasswordResetRequestFormProps) {
  const [state, formAction, pending] = useActionState(action, initialState);

  return (
    <form action={formAction} className="grid gap-4">
      {showEmail ? (
        <label className="grid gap-2 text-sm font-medium text-foreground">
          Email
          <Input name="email" type="email" defaultValue={email ?? ""} placeholder="you@email.com" required autoComplete="email" />
        </label>
      ) : null}
      {!showEmail && email ? <input type="hidden" name="email" value={email} /> : null}
      {state.error ? <p className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">{state.error}</p> : null}
      {state.message ? <p className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-300">{state.message}</p> : null}
      <Button type="submit" className="h-11 bg-primary text-primary-foreground hover:bg-primary/90" disabled={pending}>
        {pending ? "Sending..." : "Send reset email"}
      </Button>
    </form>
  );
}

export function PasswordUpdateForm({ action }: PasswordUpdateFormProps) {
  const [state, formAction, pending] = useActionState(action, initialState);

  return (
    <form action={formAction} className="grid gap-4">
      <label className="grid gap-2 text-sm font-medium text-foreground">
        New password
        <Input name="password" type="password" required minLength={8} autoComplete="new-password" />
      </label>
      <label className="grid gap-2 text-sm font-medium text-foreground">
        Confirm password
        <Input name="confirmPassword" type="password" required minLength={8} autoComplete="new-password" />
      </label>
      {state.error ? <p className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">{state.error}</p> : null}
      {state.message ? (
        <div className="grid gap-3 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-3 py-3 text-sm text-emerald-300">
          <p>{state.message}</p>
          <Link href="/app" className="font-medium text-foreground underline-offset-4 hover:underline">
            Go to dashboard
          </Link>
        </div>
      ) : null}
      <Button type="submit" className="h-11 bg-primary text-primary-foreground hover:bg-primary/90" disabled={pending}>
        {pending ? "Saving..." : "Update password"}
      </Button>
    </form>
  );
}
