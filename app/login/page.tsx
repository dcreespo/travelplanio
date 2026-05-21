import type { Metadata } from "next";

import { AuthPageShell } from "@/components/auth/auth-page-shell";
import { loginAction } from "@/lib/auth/actions";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { NOINDEX_ROBOTS } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Sign In",
  description: "Sign in to your Travelplanio account.",
  alternates: {
    canonical: "/login",
  },
  robots: NOINDEX_ROBOTS,
};

export default function LoginPage() {
  const dictionary = getDictionary("en");

  return (
    <AuthPageShell
      mode="login"
      eyebrow={dictionary.auth.welcomeBack}
      title={dictionary.auth.loginTitle}
      body={dictionary.auth.loginBody}
      points={dictionary.auth.loginPoints}
      formTitle={dictionary.auth.accountAccess}
      formBody={dictionary.auth.accountAccessBody}
      alternateHref="/signup"
      alternateLabel={dictionary.auth.createAccount}
      action={loginAction}
    />
  );
}
