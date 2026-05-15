import { redirect } from "next/navigation";

import { GuestCreateShell } from "@/components/app/guest-create-shell";
import { PublicHeader } from "@/components/navigation/public-header";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function PublicNewItineraryPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    redirect("/app/new");
  }

  return (
    <div className="min-h-screen bg-background">
      <PublicHeader />
      <GuestCreateShell />
    </div>
  );
}
