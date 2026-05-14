import Link from "next/link";
import { ArrowLeft, Calendar, Mail, Plus, UserCircle } from "lucide-react";
import { redirect } from "next/navigation";

import { ProfileForm } from "@/components/auth/profile-form";
import { Button } from "@/components/ui/button";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profile } = await supabase.from("profiles").select("username, display_name, created_at").eq("id", user.id).single();
  const copy = getDictionary("en").app;
  const username = profile?.username ?? copy.traveler.toLowerCase();
  const displayName = profile?.display_name ?? copy.traveler;

  return (
    <main className="min-h-screen bg-background px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-5xl">
        <Button asChild variant="ghost" size="sm" className="mb-6 text-muted-foreground hover:text-foreground">
          <Link href="/app">
            <ArrowLeft className="h-4 w-4" />
            Dashboard
          </Link>
        </Button>

        <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
          <section className="min-w-0 rounded-2xl border border-border bg-card p-6 shadow-2xl shadow-primary/5">
            <div className="flex items-center gap-4">
              <div className="flex size-16 items-center justify-center rounded-2xl bg-primary/10 text-primary ring-1 ring-primary/20">
                <UserCircle className="size-8" />
              </div>
              <div className="min-w-0">
                <p className="text-sm text-muted-foreground">@{username}</p>
                <h1 className="truncate text-3xl font-bold tracking-tight text-foreground">{displayName}</h1>
              </div>
            </div>

            <div className="mt-6 grid gap-3 text-sm text-muted-foreground">
              <p className="flex items-center gap-2 rounded-xl border border-border bg-secondary/50 px-3 py-2">
                <Mail className="size-4 text-primary" />
                {user.email}
              </p>
              <p className="flex items-center gap-2 rounded-xl border border-border bg-secondary/50 px-3 py-2">
                <Calendar className="size-4 text-primary" />
                {copy.memberSince} {profile?.created_at ? new Date(profile.created_at).toLocaleDateString("en", { month: "short", day: "numeric", year: "numeric" }) : copy.today}
              </p>
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <Button asChild className="bg-primary text-primary-foreground hover:bg-primary/90">
                <Link href="/app/new">
                  <Plus className="size-4" />
                  {copy.newItinerary}
                </Link>
              </Button>
              <Button asChild variant="outline" className="border-border bg-transparent hover:bg-secondary">
                <Link href="/app">{getDictionary("en").nav.dashboard}</Link>
              </Button>
            </div>
          </section>

          <section className="rounded-2xl border border-border bg-card p-6 shadow-2xl shadow-primary/5">
            <div className="mb-6">
              <h2 className="text-xl font-bold text-foreground">{copy.profileDetails}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{copy.profileDetailsBody}</p>
            </div>
            <ProfileForm username={username} displayName={displayName} />
          </section>
        </div>
      </div>
    </main>
  );
}
