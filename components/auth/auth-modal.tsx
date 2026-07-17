"use client";

import type { ComponentProps, MouseEventHandler } from "react";
import { useEffect, useState } from "react";
import { X } from "lucide-react";

import { AuthForm } from "@/components/auth/auth-form";
import { Button } from "@/components/ui/button";
import { loginAction, signupAction } from "@/lib/auth/actions";
import type { SelectedItineraryBase } from "@/components/app/itinerary-base-selector";

type AuthMode = "login" | "signup";
export type PendingItineraryDraft = {
  destination: string;
  destinationPlaceId: string;
  destinationSessionToken?: string;
  destinationKind?: "city" | "region" | "country" | null;
  routeChoice?: "automatic" | "custom";
  itineraryBases?: SelectedItineraryBase[];
  startDate: string;
  endDate: string;
};
type AuthModalEvent = CustomEvent<{ mode: AuthMode; pendingItinerary?: PendingItineraryDraft | null; postAuthRedirect?: string | null }>;

const AUTH_MODAL_EVENT = "travelplanio:auth-modal";

export function openAuthModal(mode: AuthMode, pendingItinerary?: PendingItineraryDraft | null, postAuthRedirect?: string | null) {
  window.dispatchEvent(new CustomEvent(AUTH_MODAL_EVENT, { detail: { mode, pendingItinerary, postAuthRedirect } }));
}

export function AuthModalTrigger({
  mode,
  onClick,
  ...props
}: Omit<ComponentProps<typeof Button>, "type" | "onClick"> & {
  mode: AuthMode;
  onClick?: MouseEventHandler<HTMLButtonElement>;
}) {
  return (
    <Button
      {...props}
      type="button"
      onClick={(event) => {
        onClick?.(event);
        openAuthModal(mode);
      }}
    />
  );
}

export function AuthModal() {
  const [mode, setMode] = useState<AuthMode>("login");
  const [pendingItinerary, setPendingItinerary] = useState<PendingItineraryDraft | null>(null);
  const [postAuthRedirect, setPostAuthRedirect] = useState<string | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    function handleOpen(event: Event) {
      const authEvent = event as AuthModalEvent;
      setMode(authEvent.detail.mode);
      setPendingItinerary(authEvent.detail.pendingItinerary ?? null);
      setPostAuthRedirect(authEvent.detail.postAuthRedirect ?? null);
      setIsOpen(true);
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    }

    window.addEventListener(AUTH_MODAL_EVENT, handleOpen);
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener(AUTH_MODAL_EVENT, handleOpen);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  if (!isOpen) {
    return null;
  }

  const isSignup = mode === "signup";

  return (
    <div className="fixed inset-0 z-[100] grid place-items-center bg-black/65 px-4 py-6 backdrop-blur-sm" onMouseDown={() => setIsOpen(false)}>
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-title"
        className="w-full max-w-sm rounded-xl border border-border bg-card p-6 shadow-2xl"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="mb-6 flex items-start justify-between gap-4">
          <div>
            <h2 id="auth-modal-title" className="text-xl font-semibold tracking-tight text-foreground">
              {isSignup ? "Create account" : "Sign in"}
            </h2>
          </div>
          <button type="button" aria-label="Close" onClick={() => setIsOpen(false)} className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground">
            <X className="h-5 w-5" />
          </button>
        </div>

        <AuthForm action={isSignup ? signupAction : loginAction} mode={mode} pendingItinerary={pendingItinerary} postAuthRedirect={postAuthRedirect} onNavigateAway={() => setIsOpen(false)} />

        <div className="mt-5 border-t border-border pt-5 text-center text-sm text-muted-foreground">
          {isSignup ? "Already have an account?" : "New to Travelplanio?"}{" "}
          <button type="button" className="font-medium text-foreground underline-offset-4 hover:underline" onClick={() => setMode(isSignup ? "login" : "signup")}>
            {isSignup ? "Sign in" : "Create account"}
          </button>
        </div>
      </section>
    </div>
  );
}
