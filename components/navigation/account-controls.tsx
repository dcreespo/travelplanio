import Link from "next/link";
import { LayoutDashboard, LogOut, Settings, UserCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { logoutAction } from "@/lib/auth/actions";

type AccountControlsProps = {
  profile?: {
    username?: string | null;
    display_name?: string | null;
  } | null;
};

export function AccountControls({ profile }: AccountControlsProps) {
  const displayName = profile?.display_name?.trim() || profile?.username?.trim() || "Traveler";
  const initials = displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  return (
    <div className="flex items-center gap-2">
      <Button type="button" variant="ghost" size="icon" aria-label="Settings" title="Settings">
        <Settings className="size-5" />
      </Button>

      <details className="group relative">
        <summary className="flex size-9 cursor-pointer list-none items-center justify-center rounded-full bg-primary/20 text-sm font-semibold text-primary ring-2 ring-transparent transition hover:bg-primary/30 hover:ring-primary/20 [&::-webkit-details-marker]:hidden">
          {initials || <UserCircle className="size-5" />}
        </summary>
        <div className="absolute right-0 top-full z-50 mt-2 w-56 overflow-hidden rounded-lg border border-border bg-popover p-1 text-popover-foreground shadow-xl">
          <div className="px-3 py-2">
            <p className="truncate text-sm font-medium">{displayName}</p>
            {profile?.username ? <p className="truncate text-xs text-muted-foreground">@{profile.username}</p> : null}
          </div>
          <div className="my-1 h-px bg-border" />
          <Link href="/app" className="flex items-center gap-2 rounded-md px-3 py-2 text-sm transition hover:bg-secondary">
            <LayoutDashboard className="size-4" />
            Dashboard
          </Link>
          <Link href="/app/profile" className="flex items-center gap-2 rounded-md px-3 py-2 text-sm transition hover:bg-secondary">
            <UserCircle className="size-4" />
            View Profile
          </Link>
          <div className="my-1 h-px bg-border" />
          <form action={logoutAction}>
            <button type="submit" className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm text-red-500 transition hover:bg-red-500/10">
              <LogOut className="size-4" />
              Sign Out
            </button>
          </form>
        </div>
      </details>
    </div>
  );
}
