import Link from "next/link";

import { Button } from "@/components/ui/button";
import { locales, type Locale } from "@/lib/i18n/config";

type LocaleSwitcherProps = {
  locale: Locale;
  pathSuffix?: string;
};

export function LocaleSwitcher({ locale, pathSuffix = "" }: LocaleSwitcherProps) {
  return (
    <div className="flex items-center gap-1 rounded-md border bg-background/70 p-1 backdrop-blur">
      {locales.map((item) => (
        <Button key={item} asChild size="sm" variant={item === locale ? "secondary" : "ghost"} className="h-7 rounded-md px-2.5 text-xs uppercase">
          <Link href={`/${item}${pathSuffix}`}>{item}</Link>
        </Button>
      ))}
    </div>
  );
}
