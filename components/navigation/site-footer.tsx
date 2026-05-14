import Link from "next/link";
import { Route } from "lucide-react";

import type { Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";

type SiteFooterProps = {
  locale: Locale;
};

export function SiteFooter({ locale }: SiteFooterProps) {
  const dictionary = getDictionary(locale);

  return (
    <footer className="border-t bg-card/40">
      <div className="mx-auto flex w-full max-w-3xl flex-col items-center gap-4 px-4 py-10 text-center sm:px-6 lg:px-8">
        <Link href={`/${locale}`} className="flex items-center gap-2 font-semibold tracking-tight">
            <span className="flex size-9 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <Route className="size-4" />
            </span>
          Travelplanio
        </Link>
        <p className="max-w-sm text-sm leading-6 text-muted-foreground">{dictionary.footer.body}</p>
        <p className="text-xs text-muted-foreground">{dictionary.footer.copyright}</p>
      </div>
    </footer>
  );
}
