import Link from "next/link";
import type { Route as NextRoute } from "next";
import { Route } from "lucide-react";

import type { Locale } from "@/lib/i18n/config";

type BrandLinkProps = {
  locale: Locale;
  href?: NextRoute;
};

export function BrandLink({ locale, href }: BrandLinkProps) {
  const target = href ?? (`/${locale}` as NextRoute);

  return (
    <Link href={target} className="flex min-w-0 items-center gap-2 font-semibold tracking-tight">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground shadow-sm shadow-primary/20">
        <Route className="size-4" />
      </span>
      <span className="truncate text-base">Travelplanio</span>
    </Link>
  );
}
