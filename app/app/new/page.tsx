import { redirect } from "next/navigation";

import { V0AppShell } from "@/components/app/v0-app-shell";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function NewItineraryPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profile } = await supabase.from("profiles").select("username, display_name").eq("id", user.id).single();

  return <V0AppShell trips={[]} profile={profile ? { ...profile, email: user.email } : { email: user.email }} initialTab="create" />;
}
