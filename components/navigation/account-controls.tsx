"use client";

import Link from "next/link";
import { CreditCard, HelpCircle, LayoutDashboard, LogOut, Settings, UserCircle, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { logoutAction } from "@/lib/auth/actions";
import { cn } from "@/lib/utils";

type AccountControlsProps = {
  profile?: {
    username?: string | null;
    display_name?: string | null;
    email?: string | null;
  } | null;
};

export function AccountControls({ profile }: AccountControlsProps) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const isDashboard = pathname === "/app";
  const displayName = profile?.display_name?.trim() || profile?.username?.trim() || "Traveler";
  const secondaryIdentity = profile?.username?.trim() ? `@${profile.username.trim()}` : profile?.email?.trim();
  const initials = displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
  const mobilePanel =
    open && typeof document !== "undefined"
      ? createPortal(
          <div className="fixed inset-0 z-[120] bg-background text-foreground md:hidden" role="dialog" aria-modal="true" aria-label="Account menu">
            <div className="flex h-full flex-col">
              <div className="flex h-16 items-center justify-between border-b border-border px-4">
                <p className="text-sm font-semibold">Account</p>
                <button type="button" onClick={() => setOpen(false)} className="flex size-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground" aria-label="Close account menu">
                  <X className="size-5" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto px-4 py-5">
                <AccountMenuContent displayName={displayName} secondaryIdentity={secondaryIdentity} isDashboard={isDashboard} onNavigate={() => setOpen(false)} mobile />
              </div>
            </div>
          </div>,
          document.body,
        )
      : null;

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(event: PointerEvent) {
      if (!window.matchMedia("(min-width: 768px)").matches) return;
      if (containerRef.current?.contains(event.target as Node)) return;
      setOpen(false);
    }

    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button type="button" onClick={() => setOpen((current) => !current)} className="flex size-9 cursor-pointer list-none items-center justify-center rounded-full bg-primary/20 text-sm font-semibold text-primary ring-2 ring-transparent transition hover:bg-primary/30 hover:ring-primary/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60" aria-label="Open account menu" aria-expanded={open}>
        {initials || <UserCircle className="size-5" />}
      </button>

      {open ? (
        <>
          <div className="absolute right-0 top-full z-50 mt-2 hidden w-64 overflow-hidden rounded-xl border border-border bg-popover p-1 text-popover-foreground shadow-xl md:block">
            <AccountMenuContent displayName={displayName} secondaryIdentity={secondaryIdentity} isDashboard={isDashboard} onNavigate={() => setOpen(false)} />
          </div>
          {mobilePanel}
        </>
      ) : null}
    </div>
  );
}

function AccountMenuContent({
  displayName,
  secondaryIdentity,
  isDashboard,
  onNavigate,
  mobile = false,
}: {
  displayName: string;
  secondaryIdentity?: string | null;
  isDashboard: boolean;
  onNavigate: () => void;
  mobile?: boolean;
}) {
  const itemClassName = cn("flex w-full items-center gap-3 rounded-xl px-3 text-left transition-colors", mobile ? "py-4 text-base" : "py-2 text-sm");
  const iconClassName = mobile ? "size-5" : "size-4";

  return (
    <div className={cn(mobile ? "mx-auto max-w-sm" : null)}>
      <div className={cn("rounded-2xl border border-border bg-card", mobile ? "p-4" : "border-0 bg-transparent px-3 py-3")}>
        <div className="flex items-center gap-3">
          <div className="flex size-12 items-center justify-center rounded-full bg-primary/20 text-sm font-semibold text-primary ring-1 ring-primary/20">
            {displayName
              .split(/\s+/)
              .slice(0, 2)
              .map((part) => part[0])
              .join("")
              .toUpperCase() || <UserCircle className="size-5" />}
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{displayName}</p>
            {secondaryIdentity ? <p className="mt-0.5 truncate text-xs text-muted-foreground">{secondaryIdentity}</p> : null}
          </div>
        </div>
      </div>

      <div className={cn("my-1 h-px bg-border", mobile ? "my-4" : null)} />
      <div className={cn(mobile ? "space-y-2" : null)}>
        {isDashboard ? (
          <div className={cn(itemClassName, "text-muted-foreground")}>
            <LayoutDashboard className={iconClassName} />
            Dashboard
          </div>
        ) : (
          <Link href="/app" onClick={onNavigate} className={cn(itemClassName, "hover:bg-secondary")}>
            <LayoutDashboard className={iconClassName} />
            Dashboard
          </Link>
        )}
        <Link href="/app/settings" onClick={onNavigate} className={cn(itemClassName, "hover:bg-secondary")}>
          <Settings className={iconClassName} />
          Account settings
        </Link>
        <Link href="/app/settings?section=subscription" onClick={onNavigate} className={cn(itemClassName, "hover:bg-secondary")}>
          <CreditCard className={iconClassName} />
          Subscription
        </Link>
      </div>

      <div className={cn("my-1 h-px bg-border", mobile ? "my-4" : null)} />
      <Link href="/app/settings?section=help" onClick={onNavigate} className={cn(itemClassName, "hover:bg-secondary")}>
        <HelpCircle className={iconClassName} />
        Help Center
      </Link>

      <div className={cn("my-1 h-px bg-border", mobile ? "my-4" : null)} />
      <form action={logoutAction}>
        <button type="submit" className={cn(itemClassName, "text-red-500 hover:bg-red-500/10")}>
          <LogOut className={iconClassName} />
          Sign out
        </button>
      </form>
    </div>
  );
}
