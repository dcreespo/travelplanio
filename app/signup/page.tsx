import { AuthPageShell } from "@/components/auth/auth-page-shell";
import { signupAction } from "@/lib/auth/actions";
import { getDictionary } from "@/lib/i18n/dictionaries";

export const dynamic = "force-dynamic";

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
