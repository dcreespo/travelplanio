import Link from "next/link";
import { ArrowRight, MapPin, ShieldCheck, Sparkles } from "lucide-react";

import { AuthForm } from "@/components/auth/auth-form";
import { PublicHeader } from "@/components/navigation/public-header";
import { Button } from "@/components/ui/button";
import { signupAction } from "@/lib/auth/actions";
import { getDictionary } from "@/lib/i18n/dictionaries";

export const dynamic = "force-dynamic";

export default function SignupPage() {
  const dictionary = getDictionary("en");

  return (
    <div className="min-h-screen bg-background">
      <PublicHeader />
      <main className="px-4 py-12 sm:px-6 lg:px-8">
        <div className="mx-auto grid w-full max-w-6xl gap-8 lg:grid-cols-[0.95fr_1.05fr] lg:items-center">
          <section className="min-w-0">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-4 py-2 text-sm font-medium text-primary">
              <Sparkles className="h-4 w-4" />
              {dictionary.auth.createWorkspace}
            </div>
            <h1 className="max-w-xl text-4xl font-bold tracking-tight text-foreground sm:text-5xl">{dictionary.auth.signupTitle}</h1>
            <p className="mt-5 max-w-lg text-lg leading-relaxed text-muted-foreground">{dictionary.auth.signupBody}</p>
            <div className="mt-8 grid gap-3 text-sm text-muted-foreground">
              {dictionary.auth.signupPoints.map((point) => (
                <div key={point} className="flex items-center gap-3 rounded-xl border border-border bg-card/70 p-3">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-primary" />
                  {point}
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-border bg-card p-6 shadow-2xl shadow-primary/5 sm:p-8">
            <div className="mb-6 flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                <MapPin className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-foreground">{dictionary.auth.createAccountTitle}</h2>
                <p className="text-sm text-muted-foreground">{dictionary.auth.createAccountBody}</p>
              </div>
            </div>
            <div className="grid gap-4">
              <AuthForm action={signupAction} mode="signup" />
              <Button asChild variant="outline" className="h-11 border-border bg-transparent hover:bg-secondary">
                <Link href="/login">
                  {dictionary.auth.signInInstead}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
