import { AuthPageShell } from "@/components/auth/auth-page-shell";
import { loginAction } from "@/lib/auth/actions";
import { getDictionary } from "@/lib/i18n/dictionaries";

export const dynamic = "force-dynamic";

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
