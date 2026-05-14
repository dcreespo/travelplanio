import Link from "next/link";

import { Button } from "@/components/ui/button";
import { locales, type Locale } from "@/lib/i18n/config";

type LocaleSwitcherProps = {
  locale: Locale;
};

export function LocaleSwitcher({ locale }: LocaleSwitcherProps) {
  return (
    <div className="flex items-center gap-1 rounded-full border bg-background/60 p-1 backdrop-blur">
      {locales.map((item) => (
        <Button key={item} asChild size="sm" variant={item === locale ? "secondary" : "ghost"} className="h-7 rounded-full px-3 text-xs uppercase">
          <Link href={`/${item}`}>{item}</Link>
        </Button>
      ))}
    </div>
  );
}
