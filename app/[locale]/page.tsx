import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Clock3, Globe2, MapPinned, PencilLine, Share2, Sparkles, Star } from "lucide-react";
import { notFound } from "next/navigation";

import { LandingRoutePreview } from "@/components/landing/route-preview";
import { PublicHeader } from "@/components/navigation/public-header";
import { SiteFooter } from "@/components/navigation/site-footer";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
    <div className="min-h-screen bg-background">
      <PublicHeader locale={locale} showAnchors />
      <main>
        <section className="border-b bg-[linear-gradient(180deg,rgba(255,255,255,0.05),transparent)]">
          <div className="mx-auto grid min-h-[calc(100vh-4rem)] w-full max-w-7xl gap-10 px-4 py-8 sm:px-6 lg:grid-cols-[0.92fr_1.08fr] lg:items-center lg:px-8 lg:py-10">
            <div className="max-w-3xl">
              <div className="mb-5 inline-flex items-center gap-2 rounded-md border bg-card/70 px-3 py-1.5 text-sm text-muted-foreground shadow-sm backdrop-blur">
                <Sparkles className="size-4 text-primary" />
                {dictionary.hero.badge}
              </div>
              <h1 className="text-balance text-4xl font-semibold tracking-tight sm:text-5xl">{dictionary.hero.title}</h1>
              <p className="mt-5 max-w-2xl text-pretty text-lg leading-8 text-muted-foreground">{dictionary.hero.subtitle}</p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Button asChild size="lg">
                  <Link href={`/${locale}/signup`}>
                    {dictionary.hero.primaryCta}
                    <ArrowRight className="size-4" />
                  </Link>
                </Button>
                <Button asChild size="lg" variant="outline">
                  <Link href={`/${locale}/app`}>{dictionary.hero.secondaryCta}</Link>
                </Button>
              </div>
              <div className="mt-8 grid max-w-xl gap-3 text-sm text-muted-foreground sm:grid-cols-3">
                {dictionary.hero.bullets.map((bullet, index) => {
                  const Icon = [CheckCircle2, MapPinned, Globe2][index] ?? CheckCircle2;

                  return (
                    <span key={bullet} className="inline-flex items-center gap-2">
                      <Icon className="size-4 text-primary" />
                      {bullet}
                    </span>
                  );
                })}
              </div>
            </div>

            <LandingRoutePreview locale={locale} />
          </div>
        </section>

        <section id="why-choose" className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="flex max-w-3xl flex-col gap-3">
            <p className="text-sm font-medium text-primary">{dictionary.landing.whyLabel}</p>
            <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">{dictionary.landing.whyTitle}</h2>
          </div>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {dictionary.landing.whyItems.map((feature, index) => {
              const Icon = [Sparkles, Clock3, MapPinned][index] ?? Sparkles;

              return (
              <Card key={feature.title} className="play-card group bg-card/70">
                <CardHeader>
                  <Icon className="play-card-icon size-5 text-primary" />
                  <CardTitle>{feature.title}</CardTitle>
                  <CardDescription>{feature.description}</CardDescription>
                </CardHeader>
              </Card>
              );
            })}
          </div>
        </section>

        <section className="border-y bg-muted/35">
          <div className="mx-auto grid w-full max-w-7xl gap-8 px-4 py-16 sm:px-6 lg:grid-cols-[0.75fr_1.25fr] lg:px-8">
            <div>
              <p className="text-sm font-medium text-primary">{dictionary.landing.problemLabel}</p>
              <h2 className="mt-2 text-3xl font-semibold tracking-tight">{dictionary.landing.problemTitle}</h2>
              <p className="mt-4 text-muted-foreground">{dictionary.landing.problemBody}</p>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              {dictionary.landing.problemItems.map((item, index) => {
                const Icon = [PencilLine, MapPinned, Share2, Globe2][index] ?? PencilLine;

                return (
                <Card key={item.title} className="play-card group bg-card/70">
                  <CardHeader>
                    <Icon className="play-card-icon size-5 text-primary" />
                    <CardTitle>{item.title}</CardTitle>
                    <CardDescription>{item.description}</CardDescription>
                  </CardHeader>
                </Card>
                );
              })}
            </div>
          </div>
        </section>

        <section id="how-it-works" className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="grid gap-8 lg:grid-cols-[0.75fr_1.25fr]">
            <div>
              <p className="text-sm font-medium text-primary">{dictionary.landing.howLabel}</p>
              <h2 className="mt-2 text-3xl font-semibold tracking-tight">{dictionary.landing.howTitle}</h2>
            </div>
            <div className="grid gap-3 md:grid-cols-3">
              {dictionary.landing.howSteps.map((step, index) => (
                <div key={step.title} className="play-card group rounded-lg border bg-card p-5">
                  <div className="play-card-icon flex size-8 items-center justify-center rounded-md bg-primary/10 text-sm font-semibold text-primary transition group-hover:bg-primary group-hover:text-primary-foreground">0{index + 1}</div>
                  <div className="mt-4 text-lg font-medium">{step.title}</div>
                  <p className="mt-2 text-sm text-muted-foreground">{step.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="reviews" className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-3">
            <p className="text-sm font-medium text-primary">{dictionary.landing.reviewsLabel}</p>
            <h2 className="max-w-2xl text-3xl font-semibold tracking-tight sm:text-4xl">{dictionary.landing.reviewsTitle}</h2>
          </div>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {dictionary.landing.reviews.map((review) => (
              <Card key={review.name} className="play-card group bg-card/70">
                <CardHeader>
                  <div className="play-card-icon flex gap-1 text-primary">
                    {Array.from({ length: 5 }).map((_, index) => (
                      <Star key={index} className="size-4 fill-primary" />
                    ))}
                  </div>
                  <CardTitle className="text-lg">{review.quote}</CardTitle>
                  <CardDescription>{review.name}</CardDescription>
                </CardHeader>
              </Card>
            ))}
          </div>
        </section>

        <section id="faq" className="border-t bg-muted/35">
          <div className="mx-auto w-full max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
            <p className="text-sm font-medium text-primary">{dictionary.landing.faqLabel}</p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight">{dictionary.landing.faqTitle}</h2>
            <div className="mt-8 grid gap-3">
              {dictionary.landing.faqs.map((item) => (
                <Card key={item.question} className="play-card bg-card/70">
                  <CardHeader>
                    <CardTitle className="text-lg">{item.question}</CardTitle>
                    <CardDescription>{item.answer}</CardDescription>
                  </CardHeader>
                </Card>
              ))}
            </div>
          </div>
        </section>
      </main>
      <SiteFooter locale={locale} />
    </div>
  );
}
