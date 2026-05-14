import Link from "next/link";
import { LayoutDashboard } from "lucide-react";

import { LocaleSwitcher } from "@/components/locale-switcher";
import { BrandLink } from "@/components/navigation/brand-link";
import { MobileMenu } from "@/components/navigation/mobile-menu";
import { ThemeSwitcher } from "@/components/theme-switcher";
import { Button } from "@/components/ui/button";
import { logoutAction } from "@/lib/auth/actions";
import type { Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type PublicHeaderProps = {
  locale: Locale;
  pathSuffix?: string;
  showAnchors?: boolean;
};

export function PublicHeader({ locale, pathSuffix = "", showAnchors = false }: PublicHeaderProps) {
  async function getIsAuthenticated() {
    try {
      const supabase = await createSupabaseServerClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      return Boolean(user);
    } catch {
      return false;
    }
  }

  const isAuthenticatedPromise = getIsAuthenticated();

  return <PublicHeaderContent locale={locale} pathSuffix={pathSuffix} showAnchors={showAnchors} isAuthenticatedPromise={isAuthenticatedPromise} />;
}

async function PublicHeaderContent({
  locale,
  pathSuffix,
  showAnchors,
  isAuthenticatedPromise,
}: PublicHeaderProps & {
  isAuthenticatedPromise: Promise<boolean>;
}) {
  const isAuthenticated = await isAuthenticatedPromise;
  const dictionary = getDictionary(locale);

  return (
    <header className="sticky top-0 z-40 border-b bg-background/88 backdrop-blur-xl">
      <div className="mx-auto flex min-h-16 w-full max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
        <BrandLink locale={locale} />

        {showAnchors ? (
          <nav className="hidden items-center gap-5 text-sm text-muted-foreground md:flex">
            <a href="#why-choose" className="shrink-0 transition hover:text-foreground">
              {dictionary.nav.whyUs}
            </a>
            <a href="#how-it-works" className="shrink-0 transition hover:text-foreground">
              {dictionary.nav.workflow}
            </a>
            <a href="#reviews" className="shrink-0 transition hover:text-foreground">
              {dictionary.nav.reviews}
            </a>
            <a href="#faq" className="shrink-0 transition hover:text-foreground">
              {dictionary.nav.faq}
            </a>
          </nav>
        ) : null}

        <div className="hidden min-w-0 items-center gap-2 md:flex">
          <div>
            <LocaleSwitcher locale={locale} pathSuffix={pathSuffix} />
          </div>
          <ThemeSwitcher label={dictionary.nav.toggleTheme} />
          {isAuthenticated ? (
            <>
              <Button asChild>
                <Link href={`/${locale}/app`}>
                  <LayoutDashboard className="size-4" />
                  <span className="hidden sm:inline">{dictionary.nav.openApp}</span>
                  <span className="sm:hidden">{dictionary.nav.appShort}</span>
                </Link>
              </Button>
              <form action={logoutAction}>
                <input type="hidden" name="locale" value={locale} />
                <Button type="submit" variant="outline">
                  {dictionary.nav.signOut}
                </Button>
              </form>
            </>
          ) : (
            <>
              <Button asChild variant="ghost" className="hidden md:inline-flex">
                <Link href={`/${locale}/login`}>{dictionary.nav.signIn}</Link>
              </Button>
              <Button asChild>
                <Link href={`/${locale}/signup`}>
                  <LayoutDashboard className="size-4" />
                  <span className="hidden sm:inline">{dictionary.nav.start}</span>
                  <span className="sm:hidden">{dictionary.nav.startShort}</span>
                </Link>
              </Button>
            </>
          )}
        </div>

        <MobileMenu locale={locale} mode="public" isAuthenticated={isAuthenticated} showAnchors={showAnchors} pathSuffix={pathSuffix} />
      </div>
    </header>
  );
}
