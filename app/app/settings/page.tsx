import Link from "next/link";
import { ArrowLeft, Bell, Calendar, CreditCard, HelpCircle, Lock, Mail, UserCircle } from "lucide-react";
import { redirect } from "next/navigation";

import { ProfileForm } from "@/components/auth/profile-form";
import { AccountControls } from "@/components/navigation/account-controls";
import { Button } from "@/components/ui/button";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

type SettingsPageProps = {
  searchParams: Promise<{ section?: string }>;
};

const sections = [
  { id: "profile", label: "Profile", icon: UserCircle },
  { id: "security", label: "Security", icon: Lock },
  { id: "subscription", label: "Subscription", icon: CreditCard },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "help", label: "Help Center", icon: HelpCircle },
] as const;

export default async function AccountSettingsPage({ searchParams }: SettingsPageProps) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { section } = await searchParams;
  const activeSection = sections.some((item) => item.id === section) ? section! : "profile";
  const { data: profile } = await supabase.from("profiles").select("username, display_name, created_at").eq("id", user.id).single();
  const copy = getDictionary("en").app;
  const username = profile?.username ?? copy.traveler.toLowerCase();
  const displayName = profile?.display_name ?? copy.traveler;
  const accountProfile = profile ? { ...profile, email: user.email } : { email: user.email };

  return (
    <main className="min-h-screen bg-background px-4 py-6 text-foreground sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-6xl">
        <div className="mb-8 flex items-center justify-between gap-4">
          <Button asChild variant="ghost" size="sm" className="text-muted-foreground hover:text-foreground">
            <Link href="/app">
              <ArrowLeft className="h-4 w-4" />
              Dashboard
            </Link>
          </Button>
          <AccountControls profile={accountProfile} />
        </div>

        <div className="mb-8 grid gap-4 rounded-3xl border border-border bg-card/70 p-6 shadow-2xl shadow-primary/5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
          <div>
            <p className="text-sm font-medium uppercase tracking-wide text-primary">Account</p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Account settings</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">Manage your Travelplanio profile and account preferences from one place.</p>
          </div>
          <div className="grid gap-2 text-sm text-muted-foreground sm:grid-cols-2 lg:min-w-80 lg:grid-cols-1">
            <p className="flex min-w-0 items-center gap-2 rounded-xl border border-border bg-secondary/50 px-3 py-2">
              <Mail className="size-4 shrink-0 text-primary" />
              <span className="truncate">{user.email}</span>
            </p>
            <p className="flex items-center gap-2 rounded-xl border border-border bg-secondary/50 px-3 py-2">
              <Calendar className="size-4 shrink-0 text-primary" />
              {copy.memberSince} {profile?.created_at ? new Date(profile.created_at).toLocaleDateString("en", { month: "short", day: "numeric", year: "numeric" }) : copy.today}
            </p>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-[240px_minmax(0,1fr)]">
          <aside className="rounded-2xl border border-border bg-card p-2 lg:sticky lg:top-6 lg:self-start">
            <nav className="grid gap-1" aria-label="Account settings sections">
              {sections.map((item) => {
                const Icon = item.icon;
                const selected = activeSection === item.id;

                return (
                  <Link
                    key={item.id}
                    href={item.id === "profile" ? "/app/settings" : `/app/settings?section=${item.id}`}
                    className={cn(
                      "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                      selected ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-secondary hover:text-foreground",
                    )}
                  >
                    <Icon className="size-4" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </aside>

          <section className="min-w-0 rounded-2xl border border-border bg-card p-5 shadow-2xl shadow-primary/5 sm:p-6">
            {activeSection === "profile" ? (
              <div className="grid gap-6 lg:grid-cols-[minmax(0,0.75fr)_minmax(0,1.25fr)]">
                <div className="min-w-0">
                  <div className="flex items-center gap-4">
                    <div className="flex size-16 items-center justify-center rounded-2xl bg-primary/10 text-primary ring-1 ring-primary/20">
                      <UserCircle className="size-8" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm text-muted-foreground">@{username}</p>
                      <h2 className="truncate text-2xl font-bold tracking-tight text-foreground">{displayName}</h2>
                    </div>
                  </div>
                  <p className="mt-4 text-sm leading-6 text-muted-foreground">{copy.profileDetailsBody}</p>
                </div>
                <div>
                  <h3 className="mb-4 text-lg font-semibold">{copy.profileDetails}</h3>
                  <ProfileForm username={username} displayName={displayName} />
                </div>
              </div>
            ) : (
              <ComingSoonSection section={sections.find((item) => item.id === activeSection)?.label ?? "Settings"} />
            )}
          </section>
        </div>
      </div>
    </main>
  );
}

function ComingSoonSection({ section }: { section: string }) {
  return (
    <div className="flex min-h-72 flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-background/40 p-8 text-center">
      <p className="text-sm font-medium uppercase tracking-wide text-primary">{section}</p>
      <h2 className="mt-2 text-2xl font-bold">Coming soon</h2>
      <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">This section is reserved for future account controls and does not save or change any settings yet.</p>
    </div>
  );
}
