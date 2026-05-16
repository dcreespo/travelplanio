import { PublicHeaderClient } from "@/components/navigation/public-header-client";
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
        return { isAuthenticated: false, profile: null };
      }

      const { data: profile } = await supabase.from("profiles").select("username, display_name").eq("id", user.id).single();

      return { isAuthenticated: true, profile: profile ? { ...profile, email: user.email } : { email: user.email } };
    } catch {
      return { isAuthenticated: false, profile: null };
    }
  }

  return <PublicHeaderContent showAnchors={showAnchors} sessionProfilePromise={getSessionProfile()} />;
}

async function PublicHeaderContent({
  showAnchors,
  sessionProfilePromise,
}: PublicHeaderProps & {
  sessionProfilePromise: Promise<{ isAuthenticated: boolean; profile: { username?: string | null; display_name?: string | null; email?: string | null } | null }>;
}) {
  const { isAuthenticated, profile } = await sessionProfilePromise;

  return <PublicHeaderClient showAnchors={showAnchors} isAuthenticated={isAuthenticated} profile={profile} />;
}
