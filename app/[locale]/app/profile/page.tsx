import Link from "next/link";
import { Mail, Plus, UserCircle } from "lucide-react";
import { redirect } from "next/navigation";

import { ProfileForm } from "@/components/auth/profile-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type ProfilePageProps = {
  params: Promise<{ locale: string }>;
};

export const dynamic = "force-dynamic";

export default async function ProfilePage({ params }: ProfilePageProps) {
  const { locale } = await params;
  const safeLocale = isLocale(locale) ? locale : "en";
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/${safeLocale}/login`);
  }

  const { data: profile } = await supabase.from("profiles").select("username, display_name, created_at").eq("id", user.id).single();
  const copy = getDictionary(safeLocale).app;
  const username = profile?.username ?? copy.traveler.toLowerCase();
  const displayName = profile?.display_name ?? copy.traveler;

  return (
    <main className="px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto grid w-full max-w-5xl min-w-0 gap-6 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
        <section className="min-w-0 rounded-lg border bg-card p-6 shadow-sm">
          <div className="flex items-center gap-4">
            <div className="flex size-14 items-center justify-center rounded-md bg-primary/10 text-primary">
              <UserCircle className="size-7" />
            </div>
            <div className="min-w-0">
              <p className="text-sm text-muted-foreground">@{username}</p>
              <h1 className="truncate text-3xl font-semibold tracking-tight">{displayName}</h1>
            </div>
          </div>
          <div className="mt-6 grid gap-3 text-sm text-muted-foreground">
            <p className="flex items-center gap-2">
              <Mail className="size-4" />
              {user.email}
            </p>
            <p>{copy.memberSince} {profile?.created_at ? new Date(profile.created_at).toLocaleDateString(safeLocale, { month: "short", day: "numeric", year: "numeric" }) : copy.today}</p>
          </div>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button asChild>
              <Link href={`/${safeLocale}/app/new`}>
                <Plus className="size-4" />
                {copy.newItinerary}
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link href={`/${safeLocale}/app`}>{getDictionary(safeLocale).nav.dashboard}</Link>
            </Button>
          </div>
        </section>

        <Card>
          <CardHeader>
            <CardTitle>{copy.profileDetails}</CardTitle>
            <CardDescription>{copy.profileDetailsBody}</CardDescription>
          </CardHeader>
          <CardContent>
            <ProfileForm locale={safeLocale} username={username} displayName={displayName} />
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
