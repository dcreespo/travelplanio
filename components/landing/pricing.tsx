"use client";

import { useState } from "react";
import Link from "next/link";
import type { Route } from "next";
import { Check, Minus, Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import { analyticsEvents, trackEvent } from "@/lib/analytics/client";

const pricingCtaHref = "/new" as Route;

type PricingFeature = {
  text: string;
  unavailable?: boolean;
};

type PricingPlan = {
  name: string;
  badge: string | null;
  price: string;
  secondaryPrice: string;
  description: string;
  features: PricingFeature[];
  cta: string;
  emphasis: "standard" | "primary" | "premium";
  href: Route;
};

const plans: PricingPlan[] = [
  {
    name: "Free",
    badge: null,
    price: "$0",
    secondaryPrice: "Free forever",
    description: "Try Travelplanio with one AI-generated trip.",
    features: [
      { text: "Up to 5 basic trips" },
      { text: "Up to 3 days/trip" },
      { text: "Generate 1 AI trip/month" },
      { text: "3 AI edits/month" },
      { text: "No collaborative editing", unavailable: true },
    ],
    cta: "Start planning",
    emphasis: "standard",
    href: pricingCtaHref,
  },
  {
    name: "Trip Pass",
    badge: "Most popular",
    price: "$4.99",
    secondaryPrice: "One-time per trip",
    description: "Unlock premium tools for one specific trip.",
    features: [
      { text: "Unlock 1 existing premium trip" },
      { text: "Up to 21 days" },
      { text: "5 AI trip generations" },
      { text: "50 AI edits" },
      { text: "Collaborative editing" },
    ],
    cta: "Unlock one trip",
    emphasis: "primary",
    href: "/trip-pass" as Route,
  },
  {
    name: "Pro",
    badge: "Best for multiple trips",
    price: "$39.99/year",
    secondaryPrice: "or $4.99/month",
    description: "For frequent travelers planning multiple trips.",
    features: [
      { text: "Up to 20 premium trips" },
      { text: "Up to 21 days/trip" },
      { text: "10 AI trip generations/month" },
      { text: "100 AI edits/month" },
      { text: "Collaborative editing" },
    ],
    cta: "Go Pro",
    emphasis: "premium",
    href: "/app/settings?section=subscription" as Route,
  },
];

export function Pricing() {
  const [hoveredPlan, setHoveredPlan] = useState<number | null>(null);

  return (
    <section id="pricing" className="bg-card/50 px-4 py-24 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-16 text-center">
          <p className="mb-3 text-sm font-medium text-primary">Pricing</p>
          <h2 className="text-balance mb-4 text-3xl font-bold text-foreground sm:text-4xl md:text-5xl">Simple pricing for smarter trip planning</h2>
          <p className="mx-auto max-w-2xl text-lg text-muted-foreground">Start free, unlock one trip, or plan more with Pro.</p>
        </div>

        <div className="mx-auto grid max-w-5xl grid-cols-1 gap-8 md:grid-cols-3">
          {plans.map((plan, index) => (
            <div
              key={index}
              onMouseEnter={() => setHoveredPlan(index)}
              onMouseLeave={() => setHoveredPlan(null)}
              className={`relative flex cursor-pointer flex-col rounded-2xl border p-8 transition-all duration-500 ${
                plan.emphasis === "primary"
                  ? "border-primary bg-card shadow-xl shadow-primary/15 hover:shadow-2xl hover:shadow-primary/25 md:-translate-y-3"
                  : plan.emphasis === "premium"
                    ? "border-primary/35 bg-card shadow-lg shadow-primary/5 hover:border-primary/60 hover:shadow-xl hover:shadow-primary/10"
                    : "border-border bg-card hover:border-primary/50 hover:shadow-lg hover:shadow-primary/5"
              } ${hoveredPlan === index ? "hover-lift" : ""}`}
            >
              {plan.badge ? (
                <div className="absolute -top-4 left-1/2 -translate-x-1/2">
                  <span className={`flex min-w-max items-center gap-1.5 whitespace-nowrap rounded-full px-5 py-1.5 text-xs font-medium shadow-lg ${plan.emphasis === "primary" ? "animate-pulse-glow bg-primary text-primary-foreground" : "border border-primary/25 bg-background text-primary"}`}>
                    <Sparkles className="h-3 w-3" />
                    {plan.badge}
                  </span>
                </div>
              ) : null}

              <div className="mb-6">
                <h3 className={`mb-2 text-lg font-semibold transition-colors duration-300 ${hoveredPlan === index ? "text-primary" : "text-card-foreground"}`}>{plan.name}</h3>
                <p className="text-sm text-muted-foreground">{plan.description}</p>
              </div>

              <div className="mb-6">
                <span className={`text-4xl font-bold transition-all duration-300 ${hoveredPlan === index || plan.emphasis === "primary" ? "inline-block scale-105 text-primary" : "text-card-foreground"}`}>{plan.price}</span>
                {plan.secondaryPrice ? <p className="mt-1 text-sm text-muted-foreground">{plan.secondaryPrice}</p> : null}
              </div>

              <ul className="mb-8 flex-grow divide-y divide-border/70">
                {plan.features.map((feature, featureIndex) => (
                  <li key={featureIndex} className="group/item flex min-h-10 items-center gap-3 py-2.5">
                    <div className={`rounded-full p-0.5 transition-all duration-300 ${hoveredPlan === index && !feature.unavailable ? "bg-primary/20" : ""}`}>
                      {feature.unavailable ? (
                        <Minus className="h-4 w-4 shrink-0 text-muted-foreground/70" aria-hidden="true" />
                      ) : (
                        <Check className={`h-4 w-4 shrink-0 text-primary transition-transform duration-300 ${hoveredPlan === index ? "scale-110" : ""}`} aria-hidden="true" />
                      )}
                    </div>
                    <span className={`text-sm transition-colors group-hover/item:text-foreground ${feature.unavailable ? "text-muted-foreground/70" : "text-muted-foreground"}`}>{feature.text}</span>
                  </li>
                ))}
              </ul>

              <Button asChild className={`btn-bounce w-full transition-all duration-300 ${plan.emphasis === "primary" ? "bg-primary text-primary-foreground hover:bg-primary/90 hover:shadow-lg hover:shadow-primary/25" : "border border-primary/35 bg-primary/10 text-primary hover:bg-primary hover:text-primary-foreground hover:shadow-lg hover:shadow-primary/15"}`} size="lg">
                <Link
                  href={plan.href}
                  aria-label={`${plan.cta} with ${plan.name}`}
                  onClick={() => {
                    if (plan.name === "Free") {
                      trackEvent(analyticsEvents.ctaStartPlanningClicked, { surface: "landing_pricing", cta: "free_plan" });
                    }
                  }}
                >
                  {plan.cta}
                </Link>
              </Button>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
