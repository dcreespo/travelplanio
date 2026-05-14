import { redirect } from "next/navigation";

import { isLocale } from "@/lib/i18n/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type AppLayoutProps = {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
};

export const dynamic = "force-dynamic";

export default async function AppLayout({ children, params }: AppLayoutProps) {
  const { locale } = await params;
  const safeLocale = isLocale(locale) ? locale : "en";
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/${safeLocale}/login`);
  }

  return <>{children}</>;
}
