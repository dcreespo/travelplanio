import Link from "next/link";
import { LayoutDashboard, LogOut, Plus, UserCircle } from "lucide-react";

import { LocaleSwitcher } from "@/components/locale-switcher";
import { BrandLink } from "@/components/navigation/brand-link";
import { MobileMenu } from "@/components/navigation/mobile-menu";
import { ThemeSwitcher } from "@/components/theme-switcher";
import { Button } from "@/components/ui/button";
import { logoutAction } from "@/lib/auth/actions";
import type { Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";

type AppHeaderProps = {
  locale: Locale;
  profile?: {
    username?: string | null;
    display_name?: string | null;
  } | null;
};

export function AppHeader({ locale }: AppHeaderProps) {
  const dictionary = getDictionary(locale);

  return (
    <header className="sticky top-0 z-40 border-b bg-background/90 backdrop-blur-xl">
      <div className="mx-auto flex min-h-16 w-full max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
        <BrandLink locale={locale} />

        <nav className="hidden items-center gap-2 md:flex">
          <Button asChild variant="ghost" size="sm" className="shrink-0">
            <Link href={`/${locale}/app`}>
              <LayoutDashboard className="size-4" />
              {dictionary.nav.dashboard}
            </Link>
          </Button>
          <Button asChild variant="ghost" size="sm" className="shrink-0">
            <Link href={`/${locale}/app/new`}>
              <Plus className="size-4" />
              {dictionary.nav.new}
            </Link>
          </Button>
          <Button asChild variant="ghost" size="sm" className="shrink-0">
            <Link href={`/${locale}/app/profile`}>
              <UserCircle className="size-4" />
              {dictionary.nav.profile}
            </Link>
          </Button>
        </nav>

        <div className="hidden min-w-0 items-center gap-2 md:flex">
          <div className="hidden lg:block">
            <LocaleSwitcher locale={locale} pathSuffix="/app" />
          </div>
          <ThemeSwitcher label={dictionary.nav.toggleTheme} />
          <form action={logoutAction}>
            <input type="hidden" name="locale" value={locale} />
            <Button type="submit" variant="outline" size="sm">
              <LogOut className="size-4" />
              <span className="hidden sm:inline">{dictionary.nav.signOut}</span>
            </Button>
          </form>
        </div>

        <MobileMenu locale={locale} mode="app" />
      </div>
    </header>
  );
}
