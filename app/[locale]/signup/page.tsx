import Link from "next/link";
import { notFound } from "next/navigation";

import { AuthForm } from "@/components/auth/auth-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { signupAction } from "@/lib/auth/actions";
import { isLocale } from "@/lib/i18n/config";

type SignupPageProps = {
  params: Promise<{ locale: string }>;
};

export const dynamic = "force-dynamic";

export default async function SignupPage({ params }: SignupPageProps) {
  const { locale } = await params;

  if (!isLocale(locale)) {
    notFound();
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-5 py-16">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Create your Travelplanio account</CardTitle>
          <CardDescription>Use email and password, plus a public username and display name for your profile.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          <AuthForm action={signupAction} locale={locale} mode="signup" />
          <Button asChild variant="link" className="justify-start px-0">
            <Link href={`/${locale}/login`}>Already have an account? Sign in</Link>
          </Button>
        </CardContent>
      </Card>
    </main>
  );
}
