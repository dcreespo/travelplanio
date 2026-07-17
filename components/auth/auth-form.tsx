"use client";

import Link from "next/link";
import { useActionState } from "react";

import { GenerationOverlay } from "@/components/app/generation-overlay";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { AuthActionState } from "@/lib/auth/actions";
import { serializeItineraryBases, type SelectedItineraryBase } from "@/components/app/itinerary-base-selector";
import { getDictionary } from "@/lib/i18n/dictionaries";

type AuthFormProps = {
  action: (state: AuthActionState, formData: FormData) => Promise<AuthActionState>;
  mode: "login" | "signup";
  pendingItinerary?: {
    destination: string;
    destinationPlaceId: string;
    destinationSessionToken?: string;
    destinationKind?: "city" | "region" | "country" | null;
    routeChoice?: "automatic" | "custom";
    itineraryBases?: SelectedItineraryBase[];
    startDate: string;
    endDate: string;
  } | null;
  postAuthRedirect?: string | null;
  onNavigateAway?: () => void;
};

const initialState: AuthActionState = {};

export function AuthForm({ action, mode, pendingItinerary, postAuthRedirect, onNavigateAway }: AuthFormProps) {
  const [state, formAction, pending] = useActionState(action, initialState);
  const isSignup = mode === "signup";
  const dictionary = getDictionary("en");

  return (
    <>
      {pending && pendingItinerary ? <GenerationOverlay destination={pendingItinerary.destination} /> : null}
      <form action={formAction} className="grid gap-4">
        {pendingItinerary ? (
          <>
            <input type="hidden" name="postAuthIntent" value="generateItinerary" />
            <input type="hidden" name="pendingDestination" value={pendingItinerary.destination} />
            <input type="hidden" name="pendingDestinationPlaceId" value={pendingItinerary.destinationPlaceId} />
            <input type="hidden" name="pendingDestinationSessionToken" value={pendingItinerary.destinationSessionToken ?? ""} />
            <input type="hidden" name="pendingDestinationKind" value={pendingItinerary.destinationKind ?? ""} />
            <input type="hidden" name="pendingRouteChoice" value={pendingItinerary.routeChoice ?? "custom"} />
            <input type="hidden" name="pendingItineraryBases" value={serializeItineraryBases(pendingItinerary.itineraryBases ?? [])} />
            <input type="hidden" name="pendingStartDate" value={pendingItinerary.startDate} />
            <input type="hidden" name="pendingEndDate" value={pendingItinerary.endDate} />
          </>
        ) : null}
        {postAuthRedirect ? <input type="hidden" name="postAuthRedirect" value={postAuthRedirect} /> : null}
        {isSignup ? (
          <>
            <label className="grid gap-2 text-sm font-medium text-foreground">
              {dictionary.auth.username}
              <Input name="username" placeholder="travel_planner" required pattern="[a-z0-9_]{3,30}" autoComplete="username" />
            </label>
            <label className="grid gap-2 text-sm font-medium text-foreground">
              {dictionary.auth.displayName}
              <Input name="displayName" placeholder="Alex Traveler" required maxLength={80} autoComplete="name" />
            </label>
          </>
        ) : null}
        <label className="grid gap-2 text-sm font-medium text-foreground">
          {dictionary.auth.email}
          <Input name="email" type="email" placeholder="you@email.com" required autoComplete="email" />
        </label>
        <label className="grid gap-2 text-sm font-medium text-foreground">
          {dictionary.auth.password}
          <Input name="password" type="password" required minLength={8} autoComplete={isSignup ? "new-password" : "current-password"} />
        </label>
        {!isSignup ? (
          <div className="-mt-2 text-right">
            <Link href="/forgot-password" className="text-sm font-medium text-primary underline-offset-4 hover:underline" onClick={onNavigateAway}>
              Forgot password?
            </Link>
          </div>
        ) : null}
        {state.error ? <p className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">{state.error}</p> : null}
        <Button type="submit" className="h-11 bg-primary text-primary-foreground hover:bg-primary/90" disabled={pending}>
          {pending ? dictionary.auth.pleaseWait : isSignup ? dictionary.auth.createAccountTitle : dictionary.auth.signIn}
        </Button>
      </form>
    </>
  );
}
