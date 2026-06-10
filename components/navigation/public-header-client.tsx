"use client";

import Link from "next/link";
import { Menu, X } from "lucide-react";
import { type MouseEvent, useState } from "react";

import { AnalyticsIdentify } from "@/app/providers";
import { AuthModalTrigger } from "@/components/auth/auth-modal";
import { AccountControls } from "@/components/navigation/account-controls";
import { Button } from "@/components/ui/button";
import { analyticsEvents, trackEvent } from "@/lib/analytics/client";

type PublicHeaderClientProps = {
  showAnchors?: boolean;
  isAuthenticated: boolean;
  profile?: {
    username?: string | null;
    display_name?: string | null;
    email?: string | null;
  } | null;
  isPro?: boolean;
  userId?: string | null;
};

const navItems = [
  { href: "#features", label: "Features" },
  { href: "#how-it-works", label: "How it Works" },
  { href: "#pricing", label: "Pricing" },
  { href: "#faq", label: "FAQ" },
];

export function PublicHeaderClient({ showAnchors = false, isAuthenticated, profile, isPro = false, userId = null }: PublicHeaderClientProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const scrollToLandingTop = (event: MouseEvent<HTMLAnchorElement>) => {
    if (!showAnchors) {
      return;
    }

    event.preventDefault();
    window.scrollTo({ top: 0, behavior: "smooth" });
    window.history.replaceState(null, "", window.location.pathname);
  };

  return (
    <header className="fixed left-0 right-0 top-0 z-50 border-b border-border bg-background/80 backdrop-blur-md">
      <AnalyticsIdentify userId={userId} properties={{ surface: "public_header" }} />
      <nav className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between">
          <Link href={showAnchors ? "#top" : "/"} className="group flex items-center gap-2" onClick={scrollToLandingTop}>
            <div className="flex size-8 items-center justify-center overflow-hidden rounded-lg transition-all duration-300 group-hover:scale-110 group-hover:rotate-6 group-hover:shadow-lg group-hover:shadow-primary/30">
              {/* eslint-disable-next-line @next/next/no-img-element -- Next exposes the app icon as the favicon/brand mark. */}
              <img src="/icon.svg" alt="" aria-hidden="true" className="size-full object-cover" />
            </div>
            <span className="text-xl font-semibold text-foreground transition-colors group-hover:text-primary">Travelplanio</span>
          </Link>

          {showAnchors ? (
            <div className="hidden items-center gap-8 md:flex">
              {navItems.map((item) => (
                <a key={item.href} href={item.href} className="relative text-sm text-muted-foreground transition-colors after:absolute after:bottom-0 after:left-0 after:h-0.5 after:w-0 after:bg-primary after:transition-all hover:text-foreground hover:after:w-full">
                  {item.label}
                </a>
              ))}
            </div>
          ) : null}

          <div className="hidden items-center gap-3 md:flex">
            {isAuthenticated ? (
              <>
                <Button asChild size="sm" className="bg-primary text-primary-foreground transition-all duration-200 hover:bg-primary/90 hover:shadow-lg hover:shadow-primary/25">
                  <Link href="/app">Dashboard</Link>
                </Button>
                <AccountControls profile={profile} isPro={isPro} />
              </>
            ) : (
              <>
                <AuthModalTrigger mode="login" variant="ghost" size="sm" className="text-muted-foreground transition-all duration-200 hover:bg-secondary/80 hover:text-foreground">
                  Log in
                </AuthModalTrigger>
                <Button asChild size="sm" className="btn-bounce bg-primary text-primary-foreground transition-all duration-200 hover:bg-primary/90 hover:shadow-lg hover:shadow-primary/25">
                  <Link href="/new" onClick={() => trackEvent(analyticsEvents.ctaStartPlanningClicked, { surface: "public_header", cta: "get_started" })}>Get Started</Link>
                </Button>
              </>
            )}
          </div>

          <button className="rounded-lg p-2 text-muted-foreground transition-all hover:bg-secondary/50 hover:text-foreground md:hidden" type="button" aria-label="Toggle menu" onClick={() => setMobileMenuOpen((current) => !current)}>
            {mobileMenuOpen ? <X className="size-6" /> : <Menu className="size-6" />}
          </button>
        </div>

        {mobileMenuOpen ? (
          <div className="animate-in slide-in-from-top-2 border-t border-border py-4 duration-200 md:hidden">
            <div className="flex flex-col gap-4">
              {showAnchors
                ? navItems.map((item) => (
                    <a key={item.href} href={item.href} className="text-sm text-muted-foreground transition-colors duration-200 hover:translate-x-1 hover:text-foreground" onClick={() => setMobileMenuOpen(false)}>
                      {item.label}
                    </a>
                  ))
                : null}
              <div className="flex flex-col gap-2 border-t border-border pt-4">
                {isAuthenticated ? (
                  <>
                    <div className="flex items-center justify-between gap-3">
                      <Button asChild size="sm" className="bg-primary text-primary-foreground">
                        <Link href="/app" onClick={() => setMobileMenuOpen(false)}>
                          Dashboard
                        </Link>
                      </Button>
                      <AccountControls profile={profile} isPro={isPro} />
                    </div>
                  </>
                ) : (
                  <>
                    <AuthModalTrigger mode="login" variant="ghost" size="sm" className="w-full justify-start text-muted-foreground" onClick={() => setMobileMenuOpen(false)}>
                      Log in
                    </AuthModalTrigger>
                    <Button asChild size="sm" className="w-full bg-primary text-primary-foreground">
                      <Link
                        href="/new"
                        onClick={() => {
                          trackEvent(analyticsEvents.ctaStartPlanningClicked, { surface: "public_header_mobile", cta: "get_started" });
                          setMobileMenuOpen(false);
                        }}
                      >
                        Get Started
                      </Link>
                    </Button>
                  </>
                )}
              </div>
            </div>
          </div>
        ) : null}
      </nav>
    </header>
  );
}
