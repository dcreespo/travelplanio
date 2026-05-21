import type { Metadata } from "next";

import { AuthPageShell } from "@/components/auth/auth-page-shell";
import { signupAction } from "@/lib/auth/actions";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { NOINDEX_ROBOTS } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Create Account",
  description: "Create a Travelplanio account to save and edit AI-generated itineraries.",
  alternates: {
    canonical: "/signup",
  },
  robots: NOINDEX_ROBOTS,
};

export default function SignupPage() {
  const dictionary = getDictionary("en");

  return (
    <AuthPageShell
      mode="signup"
      eyebrow={dictionary.auth.createWorkspace}
      title={dictionary.auth.signupTitle}
      body={dictionary.auth.signupBody}
      points={dictionary.auth.signupPoints}
      formTitle={dictionary.auth.createAccountTitle}
      formBody={dictionary.auth.createAccountBody}
      alternateHref="/login"
      alternateLabel={dictionary.auth.signInInstead}
      action={signupAction}
    />
  );
}
