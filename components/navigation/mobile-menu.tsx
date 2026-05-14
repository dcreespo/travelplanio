"use client";

import Link from "next/link";
import { LayoutDashboard, LogOut, Menu, Plus, UserCircle, X } from "lucide-react";
import { useEffect, useState } from "react";

import { LocaleSwitcher } from "@/components/locale-switcher";
import { ThemeSwitcher } from "@/components/theme-switcher";
import { Button } from "@/components/ui/button";
import { logoutAction } from "@/lib/auth/actions";
import type { Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";

type MobileMenuProps = {
  locale: Locale;
  mode: "public" | "app";
  isAuthenticated?: boolean;
  showAnchors?: boolean;
  pathSuffix?: string;
};

export function MobileMenu({ locale, mode, isAuthenticated = false, showAnchors = false, pathSuffix = "" }: MobileMenuProps) {
  const [open, setOpen] = useState(false);
  const dictionary = getDictionary(locale);

  useEffect(() => {
    if (!open) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  return (
    <div className="md:hidden">
      <Button type="button" variant="outline" size="icon" aria-label={open ? dictionary.nav.closeMenu : dictionary.nav.openMenu} aria-expanded={open} onClick={() => setOpen((current) => !current)}>
        {open ? <X className="size-4" /> : <Menu className="size-4" />}
      </Button>

      {open ? (
        <div className="fixed inset-0 z-[1000] h-[100dvh] w-[100dvw] overflow-y-auto bg-background text-foreground" style={{ background: "var(--background)" }}>
          <div className="flex min-h-[100dvh] flex-col p-5">
            <div className="flex items-center justify-between gap-4 border-b pb-5">
              <Link href={`/${locale}`} className="font-semibold tracking-tight" onClick={() => setOpen(false)}>
                Travelplanio
              </Link>
              <Button type="button" variant="outline" size="icon" aria-label={dictionary.nav.closeMenu} onClick={() => setOpen(false)}>
                <X className="size-4" />
              </Button>
            </div>

            <div className="grid flex-1 content-start gap-6 py-8">
              {mode === "public" && showAnchors ? (
                <nav className="grid gap-2 text-2xl font-semibold tracking-tight">
                  <a className="rounded-md px-3 py-3 text-foreground transition hover:bg-accent hover:text-accent-foreground" href="#why-choose" onClick={() => setOpen(false)}>
                    {dictionary.nav.whyUs}
                  </a>
                  <a className="rounded-md px-3 py-3 text-foreground transition hover:bg-accent hover:text-accent-foreground" href="#how-it-works" onClick={() => setOpen(false)}>
                    {dictionary.nav.workflow}
                  </a>
                  <a className="rounded-md px-3 py-3 text-foreground transition hover:bg-accent hover:text-accent-foreground" href="#reviews" onClick={() => setOpen(false)}>
                    {dictionary.nav.reviews}
                  </a>
                  <a className="rounded-md px-3 py-3 text-foreground transition hover:bg-accent hover:text-accent-foreground" href="#faq" onClick={() => setOpen(false)}>
                    {dictionary.nav.faq}
                  </a>
                </nav>
              ) : null}

              {mode === "app" ? (
                <nav className="grid gap-2 text-2xl font-semibold tracking-tight">
                  <Link className="inline-flex items-center gap-3 rounded-md px-3 py-3 text-foreground transition hover:bg-accent hover:text-accent-foreground" href={`/${locale}/app`} onClick={() => setOpen(false)}>
                    <LayoutDashboard className="size-5" />
                    {dictionary.nav.dashboard}
                  </Link>
                  <Link className="inline-flex items-center gap-3 rounded-md px-3 py-3 text-foreground transition hover:bg-accent hover:text-accent-foreground" href={`/${locale}/app/new`} onClick={() => setOpen(false)}>
                    <Plus className="size-5" />
                    {dictionary.nav.new}
                  </Link>
                  <Link className="inline-flex items-center gap-3 rounded-md px-3 py-3 text-foreground transition hover:bg-accent hover:text-accent-foreground" href={`/${locale}/app/profile`} onClick={() => setOpen(false)}>
                    <UserCircle className="size-5" />
                    {dictionary.nav.profile}
                  </Link>
                </nav>
              ) : null}

              <div className="flex items-center justify-between gap-3 border-t pt-5">
                <LocaleSwitcher locale={locale} pathSuffix={mode === "app" ? "/app" : pathSuffix} />
                <ThemeSwitcher label={dictionary.nav.toggleTheme} />
              </div>

              {mode === "public" ? (
                isAuthenticated ? (
                  <div className="grid gap-2">
                    <Button asChild size="lg">
                      <Link href={`/${locale}/app`} onClick={() => setOpen(false)}>
                        <LayoutDashboard className="size-4" />
                        {dictionary.nav.openApp}
                      </Link>
                    </Button>
                    <form action={logoutAction}>
                      <input type="hidden" name="locale" value={locale} />
                      <Button type="submit" variant="outline" size="lg" className="w-full">
                        {dictionary.nav.signOut}
                      </Button>
                    </form>
                  </div>
                ) : (
                  <div className="grid gap-2">
                    <Button asChild variant="outline" size="lg">
                      <Link href={`/${locale}/login`} onClick={() => setOpen(false)}>
                        {dictionary.nav.signIn}
                      </Link>
                    </Button>
                    <Button asChild size="lg">
                      <Link href={`/${locale}/signup`} onClick={() => setOpen(false)}>
                        {dictionary.nav.start}
                      </Link>
                    </Button>
                  </div>
                )
              ) : (
                <form action={logoutAction}>
                  <input type="hidden" name="locale" value={locale} />
                  <Button type="submit" variant="outline" size="lg" className="w-full">
                    <LogOut className="size-4" />
                    {dictionary.nav.signOut}
                  </Button>
                </form>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
