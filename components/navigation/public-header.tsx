import { PublicHeaderClient } from "@/components/navigation/public-header-client";
import { getUserBillingState } from "@/lib/billing/entitlements";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type PublicHeaderProps = {
  showAnchors?: boolean;
};

export function PublicHeader({ showAnchors = false }: PublicHeaderProps) {
  async function getSessionProfile() {
    try {
      const supabase = await createSupabaseServerClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        return { isAuthenticated: false, profile: null, isPro: false, userId: null };
      }

      const [{ data: profile }, billing] = await Promise.all([
        supabase.from("profiles").select("username, display_name").eq("id", user.id).single(),
        getUserBillingState(user.id, supabase),
      ]);

      return { isAuthenticated: true, profile: profile ? { ...profile, email: user.email } : { email: user.email }, isPro: billing.plan === "pro", userId: user.id };
    } catch {
      return { isAuthenticated: false, profile: null, isPro: false, userId: null };
    }
  }

  return <PublicHeaderContent showAnchors={showAnchors} sessionProfilePromise={getSessionProfile()} />;
}

async function PublicHeaderContent({
  showAnchors,
  sessionProfilePromise,
}: PublicHeaderProps & {
  sessionProfilePromise: Promise<{ isAuthenticated: boolean; profile: { username?: string | null; display_name?: string | null; email?: string | null } | null; isPro: boolean; userId: string | null }>;
}) {
  const { isAuthenticated, profile, isPro, userId } = await sessionProfilePromise;

  return <PublicHeaderClient showAnchors={showAnchors} isAuthenticated={isAuthenticated} profile={profile} isPro={isPro} userId={userId} />;
}
