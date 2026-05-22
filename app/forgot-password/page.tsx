import type { Metadata } from "next";
import Link from "next/link";
import { X } from "lucide-react";

import { PasswordResetRequestForm } from "@/components/auth/password-reset-form";
import { PublicHeader } from "@/components/navigation/public-header";
import { Button } from "@/components/ui/button";
import { requestPasswordResetAction } from "@/lib/auth/actions";
import { NOINDEX_ROBOTS } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Reset Password",
  description: "Request a Travelplanio password reset link.",
  alternates: {
    canonical: "/forgot-password",
  },
  robots: NOINDEX_ROBOTS,
};

export default function ForgotPasswordPage() {
  return (
    <div className="min-h-screen bg-background">
      <PublicHeader />
      <main className="grid min-h-screen place-items-center bg-black/40 px-4 py-24 backdrop-blur-sm">
        <section className="w-full max-w-sm rounded-xl border border-border bg-card p-6 shadow-2xl">
          <div className="mb-6 flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-primary">Password reset</p>
              <h1 className="mt-1 text-xl font-semibold tracking-tight text-foreground">Get back into your account</h1>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">Enter your email and we will send a secure link to choose a new password.</p>
            </div>
            <Button asChild variant="ghost" size="icon" className="h-8 w-8 shrink-0 text-muted-foreground hover:bg-secondary hover:text-foreground">
              <Link href="/login" aria-label="Close">
                <X className="h-5 w-5" />
              </Link>
            </Button>
          </div>

          <PasswordResetRequestForm action={requestPasswordResetAction} />
        </section>
      </main>
    </div>
  );
}
