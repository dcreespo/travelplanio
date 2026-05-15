"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";

const plans = [
  {
    name: "Free",
    price: "$0",
    period: "forever",
    description: "Perfect for casual travelers",
    features: ["3 trip plans per month", "Basic AI itinerary generation", "Community support", "Export to PDF"],
    cta: "Get Started",
    popular: false,
  },
  {
    name: "Pro",
    price: "$12",
    period: "per month",
    description: "For frequent travelers",
    features: ["Unlimited trip plans", "Advanced AI with local insights", "Collaborative planning", "Offline access", "Priority support", "Custom branding for shared trips"],
    cta: "Start Free Trial",
    popular: true,
  },
  {
    name: "Team",
    price: "$29",
    period: "per month",
    description: "For travel groups & agencies",
    features: ["Everything in Pro", "Up to 10 team members", "Shared trip library", "Analytics dashboard", "API access", "Dedicated account manager"],
    cta: "Contact Sales",
    popular: false,
  },
];

export function Pricing() {
  const [hoveredPlan, setHoveredPlan] = useState<number | null>(null);

  return (
    <section id="pricing" className="bg-card/50 px-4 py-24 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-16 text-center">
          <p className="mb-3 text-sm font-medium text-primary">Pricing</p>
          <h2 className="text-balance mb-4 text-3xl font-bold text-foreground sm:text-4xl md:text-5xl">Simple, transparent pricing</h2>
          <p className="mx-auto max-w-2xl text-lg text-muted-foreground">Start for free, upgrade when you need more. No hidden fees.</p>
        </div>

        <div className="mx-auto grid max-w-5xl grid-cols-1 gap-8 md:grid-cols-3">
          {plans.map((plan, index) => (
            <div
              key={index}
              onMouseEnter={() => setHoveredPlan(index)}
              onMouseLeave={() => setHoveredPlan(null)}
              className={`relative flex cursor-pointer flex-col rounded-2xl border p-8 transition-all duration-500 ${
                plan.popular ? "scale-105 border-primary bg-card shadow-lg shadow-primary/10 hover:shadow-xl hover:shadow-primary/20" : "border-border bg-card hover:border-primary/50 hover:shadow-lg hover:shadow-primary/5"
              } ${hoveredPlan === index ? "hover-lift" : ""}`}
            >
              {plan.popular ? (
                <div className="absolute -top-4 left-1/2 -translate-x-1/2">
                  <span className="animate-pulse-glow flex items-center gap-1.5 rounded-full bg-primary px-4 py-1.5 text-xs font-medium text-primary-foreground shadow-lg">
                    <Sparkles className="h-3 w-3" />
                    Most Popular
                  </span>
                </div>
              ) : null}

              <div className="mb-6">
                <h3 className={`mb-2 text-lg font-semibold transition-colors duration-300 ${hoveredPlan === index ? "text-primary" : "text-card-foreground"}`}>{plan.name}</h3>
                <p className="text-sm text-muted-foreground">{plan.description}</p>
              </div>

              <div className="mb-6">
                <span className={`text-4xl font-bold transition-all duration-300 ${hoveredPlan === index ? "inline-block scale-105 text-primary" : "text-card-foreground"}`}>{plan.price}</span>
                <span className="text-muted-foreground">/{plan.period}</span>
              </div>

              <ul className="mb-8 flex-grow space-y-3">
                {plan.features.map((feature, featureIndex) => (
                  <li key={featureIndex} className="group/item flex items-start gap-3">
                    <div className={`rounded-full p-0.5 transition-all duration-300 ${hoveredPlan === index ? "bg-primary/20" : ""}`}>
                      <Check className={`h-4 w-4 shrink-0 text-primary transition-transform duration-300 ${hoveredPlan === index ? "scale-110" : ""}`} />
                    </div>
                    <span className="text-sm text-muted-foreground transition-colors group-hover/item:text-foreground">{feature}</span>
                  </li>
                ))}
              </ul>

              {plan.name === "Free" ? (
                <Button asChild className={`btn-bounce w-full transition-all duration-300 ${plan.popular ? "bg-primary text-primary-foreground hover:bg-primary/90 hover:shadow-lg hover:shadow-primary/25" : "bg-secondary text-secondary-foreground hover:bg-primary hover:text-primary-foreground"}`} size="lg">
                  <Link href="/new">{plan.cta}</Link>
                </Button>
              ) : (
                <Button asChild className={`btn-bounce w-full transition-all duration-300 ${plan.popular ? "bg-primary text-primary-foreground hover:bg-primary/90 hover:shadow-lg hover:shadow-primary/25" : "bg-secondary text-secondary-foreground hover:bg-primary hover:text-primary-foreground"}`} size="lg">
                  <Link href="/app">{plan.cta}</Link>
                </Button>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
