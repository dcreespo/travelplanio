import Link from "next/link";
import type { Route } from "next";
import { X } from "lucide-react";

import { AuthForm } from "@/components/auth/auth-form";
import { PublicHeader } from "@/components/navigation/public-header";
import { Button } from "@/components/ui/button";
import type { AuthActionState } from "@/lib/auth/actions";

type AuthPageShellProps = {
  mode: "login" | "signup";
  eyebrow: string;
  title: string;
  body: string;
  points: readonly string[];
  formTitle: string;
  formBody: string;
  alternateHref: Route;
  alternateLabel: string;
  action: (state: AuthActionState, formData: FormData) => Promise<AuthActionState>;
};

export function AuthPageShell({ mode, formTitle, alternateHref, alternateLabel, action }: AuthPageShellProps) {
  return (
    <div className="min-h-screen bg-background">
      <PublicHeader />
      <main className="grid min-h-screen place-items-center bg-black/40 px-4 py-24 backdrop-blur-sm">
        <section className="w-full max-w-sm rounded-xl border border-border bg-card p-6 shadow-2xl">
          <div className="mb-6 flex items-start justify-between gap-4">
            <h1 className="text-xl font-semibold tracking-tight text-foreground">{formTitle}</h1>
            <Button asChild variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:bg-secondary hover:text-foreground">
              <Link href="/" aria-label="Close">
                <X className="h-5 w-5" />
              </Link>
            </Button>
          </div>

          <AuthForm action={action} mode={mode} />

          <div className="mt-5 border-t border-border pt-5 text-center text-sm text-muted-foreground">
            {mode === "signup" ? "Already have an account?" : "New to Travelplanio?"}{" "}
            <Link href={alternateHref} className="font-medium text-foreground underline-offset-4 hover:underline">
              {alternateLabel}
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
