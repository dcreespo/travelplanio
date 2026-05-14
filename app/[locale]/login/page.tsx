import Link from "next/link";
import { notFound } from "next/navigation";

import { AuthForm } from "@/components/auth/auth-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { loginAction } from "@/lib/auth/actions";
import { isLocale } from "@/lib/i18n/config";

type LoginPageProps = {
  params: Promise<{ locale: string }>;
};

export const dynamic = "force-dynamic";

export default async function LoginPage({ params }: LoginPageProps) {
  const { locale } = await params;

  if (!isLocale(locale)) {
    notFound();
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-5 py-16">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Sign in to Travelplanio</CardTitle>
          <CardDescription>Access your saved AI itineraries and continue planning.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          <AuthForm action={loginAction} locale={locale} mode="login" />
          <Button asChild variant="link" className="justify-start px-0">
            <Link href={`/${locale}/signup`}>Need an account? Create one</Link>
          </Button>
        </CardContent>
      </Card>
    </main>
  );
}
