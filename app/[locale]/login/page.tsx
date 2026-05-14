import Link from "next/link";
import { notFound } from "next/navigation";

import { AuthForm } from "@/components/auth/auth-form";
import { PublicHeader } from "@/components/navigation/public-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { loginAction } from "@/lib/auth/actions";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";

type LoginPageProps = {
  params: Promise<{ locale: string }>;
};

export const dynamic = "force-dynamic";

export default async function LoginPage({ params }: LoginPageProps) {
  const { locale } = await params;

  if (!isLocale(locale)) {
    notFound();
  }
  const dictionary = getDictionary(locale);

  return (
    <div className="min-h-screen bg-background">
      <PublicHeader locale={locale} pathSuffix="/login" />
      <main className="px-4 py-10 sm:px-6 lg:px-8">
        <div className="mx-auto grid w-full max-w-5xl gap-6 lg:grid-cols-[0.9fr_1.1fr] lg:items-stretch">
          <section className="rounded-lg border bg-card p-6 shadow-sm">
            <p className="text-sm font-medium text-primary">{dictionary.auth.welcomeBack}</p>
            <h1 className="mt-3 text-3xl font-semibold tracking-tight">{dictionary.auth.loginTitle}</h1>
            <p className="mt-3 text-muted-foreground">{dictionary.auth.loginBody}</p>
            <div className="mt-8 grid gap-3 text-sm text-muted-foreground">
              {dictionary.auth.loginPoints.map((point) => (
                <div key={point} className="rounded-md border bg-background/70 p-3">{point}</div>
              ))}
            </div>
          </section>

          <Card>
            <CardHeader>
              <CardTitle>{dictionary.auth.accountAccess}</CardTitle>
              <CardDescription>{dictionary.auth.accountAccessBody}</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4">
              <AuthForm action={loginAction} locale={locale} mode="login" />
              <Button asChild variant="outline">
                <Link href={`/${locale}/signup`}>{dictionary.auth.createAccount}</Link>
              </Button>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
