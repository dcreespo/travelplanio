import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Map, Route, Sparkles } from "lucide-react";
import { notFound } from "next/navigation";

import { LocaleSwitcher } from "@/components/locale-switcher";
import { ThemeSwitcher } from "@/components/theme-switcher";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { isLocale, type Locale } from "@/lib/i18n/config";

type HomePageProps = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({ params }: HomePageProps): Promise<Metadata> {
  const { locale } = await params;

  if (!isLocale(locale)) {
    return {};
  }

  const dictionary = getDictionary(locale);

  return {
    title: dictionary.metadata.title,
    description: dictionary.metadata.description,
    alternates: {
      canonical: `/${locale}`,
      languages: {
        en: "/en",
        es: "/es",
      },
    },
    openGraph: {
      title: dictionary.metadata.title,
      description: dictionary.metadata.description,
      type: "website",
      locale,
      siteName: "Travelplanio",
    },
  };
}

export default async function HomePage({ params }: HomePageProps) {
  const { locale: rawLocale } = await params;

  if (!isLocale(rawLocale)) {
    notFound();
  }

  const locale: Locale = rawLocale;
  const dictionary = getDictionary(locale);

  return (
    <main className="min-h-screen overflow-hidden bg-background">
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(circle_at_top_left,rgba(255,255,255,0.16),transparent_32rem),radial-gradient(circle_at_80%_20%,rgba(148,163,184,0.18),transparent_28rem)]" />
      <header className="mx-auto flex w-full max-w-7xl items-center justify-between px-5 py-5 sm:px-8">
        <Link href={`/${locale}`} className="flex items-center gap-2 font-semibold tracking-tight">
          <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Route className="size-4" />
          </span>
          Travelplanio
        </Link>
        <nav className="hidden items-center gap-6 text-sm text-muted-foreground md:flex">
          <a href="#product" className="transition hover:text-foreground">
            {dictionary.nav.product}
          </a>
          <a href="#how-it-works" className="transition hover:text-foreground">
            {dictionary.nav.howItWorks}
          </a>
          <Link href={`/${locale}/login`} className="transition hover:text-foreground">
            {dictionary.nav.signIn}
          </Link>
        </nav>
        <div className="flex items-center gap-2">
          <LocaleSwitcher locale={locale} />
          <ThemeSwitcher />
          <Button asChild className="hidden sm:inline-flex">
            <Link href={`/${locale}/signup`}>{dictionary.nav.start}</Link>
          </Button>
        </div>
      </header>

      <section className="mx-auto grid w-full max-w-7xl gap-12 px-5 pb-20 pt-12 sm:px-8 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:pb-28 lg:pt-20">
        <div className="max-w-3xl">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border bg-card/60 px-3 py-1 text-sm text-muted-foreground shadow-sm backdrop-blur">
            <Sparkles className="size-4" />
            {dictionary.hero.badge}
          </div>
          <h1 className="text-balance text-5xl font-semibold tracking-tight sm:text-6xl lg:text-7xl">{dictionary.hero.title}</h1>
          <p className="mt-6 max-w-2xl text-pretty text-lg leading-8 text-muted-foreground sm:text-xl">{dictionary.hero.subtitle}</p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Button asChild size="lg">
              <Link href={`/${locale}/signup`}>
                {dictionary.hero.primaryCta}
                <ArrowRight className="size-4" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <a href="#how-it-works">{dictionary.hero.secondaryCta}</a>
            </Button>
          </div>
        </div>

        <Card className="relative overflow-hidden border-white/10 bg-card/70 shadow-2xl backdrop-blur">
          <CardHeader>
            <div className="flex items-center justify-between gap-4">
              <div>
                <CardDescription>{dictionary.preview.day}</CardDescription>
                <CardTitle className="mt-2 text-2xl">{dictionary.preview.destination}</CardTitle>
              </div>
              <div className="flex size-12 items-center justify-center rounded-full bg-primary text-primary-foreground">
                <Map className="size-5" />
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3">
              {dictionary.preview.stops.map((stop, index) => (
                <div key={stop} className="flex items-center gap-3 rounded-xl border bg-background/70 p-3">
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-medium">{index + 1}</span>
                  <span className="text-sm text-muted-foreground">{stop}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </section>

      <section id="product" className="mx-auto w-full max-w-7xl px-5 py-16 sm:px-8">
        <h2 className="max-w-2xl text-3xl font-semibold tracking-tight sm:text-4xl">{dictionary.features.title}</h2>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {dictionary.features.items.map((feature) => (
            <Card key={feature.title} className="bg-card/60">
              <CardHeader>
                <CardTitle>{feature.title}</CardTitle>
                <CardDescription>{feature.description}</CardDescription>
              </CardHeader>
            </Card>
          ))}
        </div>
      </section>

      <section id="how-it-works" className="mx-auto w-full max-w-7xl px-5 py-16 sm:px-8">
        <Card className="bg-primary text-primary-foreground">
          <CardHeader>
            <CardTitle className="text-3xl">{dictionary.workflow.title}</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-3">
            {dictionary.workflow.steps.map((step, index) => (
              <div key={step} className="rounded-xl border border-primary-foreground/20 p-5">
                <div className="text-sm opacity-70">0{index + 1}</div>
                <div className="mt-3 text-lg font-medium">{step}</div>
              </div>
            ))}
          </CardContent>
        </Card>
      </section>
    </main>
  );
}
