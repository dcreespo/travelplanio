import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, BarChart3, Calendar, CheckCircle2, CreditCard, KeyRound, Lock, Mail, ShieldCheck, Sparkles, UserCircle, Zap } from "lucide-react";
import { redirect } from "next/navigation";

import { AnalyticsIdentify } from "@/app/providers";
import { PasswordResetRequestForm } from "@/components/auth/password-reset-form";
import { ProfileForm } from "@/components/auth/profile-form";
import { AccountControls } from "@/components/navigation/account-controls";
import { Button } from "@/components/ui/button";
import { requestCurrentUserPasswordResetAction } from "@/lib/auth/actions";
import { openBillingPortalAction, startProCheckoutAction } from "@/lib/billing/actions";
import { getTripEntitlement, getUserBillingState } from "@/lib/billing/entitlements";
import { getAccountUsageSummary, type AccountUsageSummary, type UsageMetric } from "@/lib/billing/usage-summary";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { NOINDEX_ROBOTS } from "@/lib/seo";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Account Settings",
  description: "Manage your Travelplanio profile.",
  robots: NOINDEX_ROBOTS,
};

type SettingsPageProps = {
  searchParams: Promise<{ section?: string }>;
};

const sections = [
  { id: "profile", label: "Profile", icon: UserCircle },
  { id: "security", label: "Security", icon: Lock },
  { id: "subscription", label: "Subscription", icon: CreditCard },
  { id: "usage", label: "Usage", icon: BarChart3 },
] as const;

export default async function AccountSettingsPage({ searchParams }: SettingsPageProps) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { section } = await searchParams;
  const activeSection = sections.some((item) => item.id === section) ? section! : "profile";
  const { data: profile } = await supabase.from("profiles").select("username, display_name, created_at").eq("id", user.id).single();
  const [billingState, entitlement, usageSummary] = await Promise.all([
    getUserBillingState(user.id, supabase),
    getTripEntitlement(user.id, null, supabase),
    getAccountUsageSummary(user.id, supabase),
  ]);
  const copy = getDictionary("en").app;
  const username = profile?.username ?? copy.traveler.toLowerCase();
  const displayName = profile?.display_name ?? copy.traveler;
  const accountProfile = profile ? { ...profile, email: user.email } : { email: user.email };

  return (
    <main className="min-h-screen overflow-x-hidden bg-background px-3 py-5 text-foreground sm:px-6 sm:py-6 lg:px-8">
      <AnalyticsIdentify userId={user.id} properties={{ surface: "account_settings" }} />
      <div className="mx-auto w-full max-w-6xl min-w-0">
        <div className="mb-6 flex min-w-0 items-center justify-between gap-3 sm:mb-8 sm:gap-4">
          <Button asChild variant="ghost" size="sm" className="text-muted-foreground hover:text-foreground">
            <Link href="/app">
              <ArrowLeft className="h-4 w-4" />
              Dashboard
            </Link>
          </Button>
          <AccountControls profile={accountProfile} isPro={billingState.plan === "pro"} />
        </div>

        <div className="mb-6 grid min-w-0 gap-4 rounded-2xl border border-border bg-card/70 p-4 shadow-2xl shadow-primary/5 sm:mb-8 sm:rounded-3xl sm:p-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
          <div className="min-w-0">
            <p className="text-sm font-medium uppercase tracking-wide text-primary">Account</p>
            <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-4xl">Account settings</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">Manage your Travelplanio profile and account preferences from one place.</p>
          </div>
          <div className="grid min-w-0 gap-2 text-sm text-muted-foreground sm:grid-cols-2 lg:min-w-80 lg:grid-cols-1">
            <p className="flex min-w-0 items-center gap-2 rounded-xl border border-border bg-secondary/50 px-3 py-2">
              <Mail className="size-4 shrink-0 text-primary" />
              <span className="truncate">{user.email}</span>
            </p>
            <p className="flex min-w-0 items-center gap-2 rounded-xl border border-border bg-secondary/50 px-3 py-2">
              <Calendar className="size-4 shrink-0 text-primary" />
              <span className="truncate">
                {copy.memberSince} {profile?.created_at ? new Date(profile.created_at).toLocaleDateString("en", { month: "short", day: "numeric", year: "numeric" }) : copy.today}
              </span>
            </p>
          </div>
        </div>

        <div className="grid min-w-0 gap-5 md:grid-cols-[220px_minmax(0,1fr)] lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-6">
          <aside className="min-w-0 rounded-2xl border border-border bg-card p-2 md:sticky md:top-6 md:self-start">
            <nav className="flex min-w-0 gap-2 overflow-x-auto overscroll-x-contain pb-1 md:grid md:gap-1 md:overflow-visible md:pb-0" aria-label="Account settings sections">
              {sections.map((item) => {
                const Icon = item.icon;
                const selected = activeSection === item.id;

                return (
                  <Link
                    key={item.id}
                    href={item.id === "profile" ? "/app/settings" : `/app/settings?section=${item.id}`}
                    className={cn(
                      "flex shrink-0 items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:flex-1 sm:gap-3 md:w-full md:justify-start",
                      selected ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-secondary hover:text-foreground",
                    )}
                  >
                    <Icon className="size-4" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </aside>

          <section className="min-w-0 overflow-hidden rounded-2xl border border-border bg-card p-4 text-left shadow-2xl shadow-primary/5 sm:p-6">
            {activeSection === "profile" ? (
              <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
                <div className="min-w-0">
                  <ProfileSectionIntro username={username} displayName={displayName} body={copy.profileDetailsBody} />
                </div>
                <div className="rounded-2xl border border-border bg-background/45 p-4 sm:p-5">
                  <h3 className="mb-4 text-lg font-semibold">{copy.profileDetails}</h3>
                  <ProfileForm username={username} displayName={displayName} />
                </div>
              </div>
            ) : activeSection === "subscription" ? (
              <BillingSection billing={billingState} maxDaysPerTrip={entitlement.limits.maxDaysPerTrip} />
            ) : activeSection === "usage" ? (
              <UsageSection usage={usageSummary} />
            ) : (
              <SecuritySection email={user.email} />
            )}
          </section>
        </div>
      </div>
    </main>
  );
}

function formatBillingDate(value: string | null) {
  if (!value) return null;
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" }).format(new Date(value));
}

function SettingsSectionIntro({
  icon: Icon,
  eyebrow,
  title,
  body,
  detail,
}: {
  icon: typeof UserCircle;
  eyebrow: string;
  title: string;
  body: string;
  detail?: string;
}) {
  return (
    <div className="min-w-0">
      <div className="flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary ring-1 ring-primary/20">
        <Icon className="size-7" />
      </div>
      <p className="mt-5 text-sm font-medium uppercase tracking-wide text-primary">{eyebrow}</p>
      {detail ? <p className="mt-2 truncate text-sm text-muted-foreground">{detail}</p> : null}
      <h2 className="mt-1 truncate text-2xl font-bold tracking-tight text-foreground">{title}</h2>
      <p className="mt-3 text-sm leading-6 text-muted-foreground">{body}</p>
    </div>
  );
}

function ProfileSectionIntro({
  username,
  displayName,
  body,
}: {
  username: string;
  displayName: string;
  body: string;
}) {
  return (
    <div className="min-w-0">
      <div className="flex items-center gap-4">
        <div className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary ring-1 ring-primary/20">
          <UserCircle className="size-7" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm text-muted-foreground">@{username}</p>
          <h2 className="truncate text-2xl font-bold tracking-tight text-foreground">{displayName}</h2>
        </div>
      </div>
      <p className="mt-5 text-sm leading-6 text-muted-foreground">{body}</p>
    </div>
  );
}

function formatUsageValue(metric: UsageMetric) {
  if (metric.notIncluded) {
    return "Not included";
  }

  return `${metric.used}/${metric.limit}`;
}

function getUsagePercent(metric: UsageMetric) {
  if (metric.notIncluded || metric.limit <= 0) {
    return 0;
  }

  return Math.min(100, Math.round((metric.used / metric.limit) * 100));
}

function UsageSection({ usage }: { usage: AccountUsageSummary }) {
  const usedAnyMonthlyQuota = usage.accountMetrics.some((metric) => metric.id !== "owned_trips" && metric.used > 0);
  const ownedTrips = usage.accountMetrics.find((metric) => metric.id === "owned_trips");

  return (
    <div className="grid min-w-0 gap-6">
      <div className="max-w-3xl min-w-0">
        <p className="text-sm font-medium uppercase tracking-wide text-primary">Usage</p>
        <h2 className="mt-2 text-2xl font-bold tracking-tight">Plan usage</h2>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          Your {usage.planLabel} limits for {usage.monthLabel}. Trip Pass usage is shown separately because it only applies to specific unlocked trips.
        </p>
      </div>

      <div className="grid min-w-0 gap-3 lg:grid-cols-2">
        {usage.accountMetrics.map((metric) => (
          <UsageMetricCard key={metric.id} metric={metric} />
        ))}
      </div>

      {ownedTrips?.used === 0 ? <div className="rounded-2xl border border-border bg-background/45 p-4 text-sm text-muted-foreground">No owned itineraries yet.</div> : null}

      {!usedAnyMonthlyQuota ? (
        <div className="rounded-2xl border border-border bg-background/45 p-4 text-sm text-muted-foreground">No monthly AI usage has been recorded yet for this period.</div>
      ) : null}

      <div className="grid gap-4">
        <div>
          <h3 className="text-lg font-semibold text-foreground">Trip structure</h3>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">These limits keep every itinerary readable and editable.</p>
        </div>
        <div className="grid min-w-0 gap-3 sm:grid-cols-2">
          {usage.structureMetrics.map((metric) => (
            <UsageMetricCard key={metric.id} metric={metric} compact />
          ))}
        </div>
      </div>

      <div className="grid gap-4">
        <div>
          <h3 className="text-lg font-semibold text-foreground">Trip Pass usage</h3>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">Trip Pass limits are tied to the itinerary that was unlocked.</p>
        </div>
        {usage.tripPasses.length ? (
          <div className="grid min-w-0 gap-3">
            {usage.tripPasses.map((tripPass) => (
              <div key={tripPass.itineraryId} className="min-w-0 rounded-2xl border border-border bg-background/45 p-4">
                <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <h4 className="truncate text-base font-semibold text-foreground">{tripPass.title}</h4>
                    <p className="truncate text-sm text-muted-foreground">{tripPass.destination}</p>
                  </div>
                  <span className="mt-2 w-fit rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary sm:mt-0">Trip Pass</span>
                </div>
                <div className="mt-4 grid min-w-0 gap-3 lg:grid-cols-3">
                  {tripPass.metrics.map((metric) => (
                    <UsageMetricCard key={`${tripPass.itineraryId}-${metric.id}`} metric={metric} compact />
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-border bg-background/45 p-4 text-sm text-muted-foreground">No Trip Passes are unlocked yet.</div>
        )}
      </div>
    </div>
  );
}

function UsageMetricCard({ metric, compact = false }: { metric: UsageMetric; compact?: boolean }) {
  const percent = getUsagePercent(metric);

  return (
    <div className={cn("min-w-0 rounded-2xl border border-border bg-background/45", compact ? "p-4" : "p-4 sm:p-5")}>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-foreground">{metric.label}</p>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">{metric.description}</p>
        </div>
        {metric.period ? <span className="shrink-0 rounded-full border border-border bg-card px-2.5 py-1 text-[11px] font-medium text-muted-foreground">{metric.period}</span> : null}
      </div>
      <div className="mt-4 flex items-end justify-between gap-3">
        <p className="min-w-0 break-words text-2xl font-bold tracking-tight text-foreground">{formatUsageValue(metric)}</p>
        {!metric.notIncluded ? <p className="shrink-0 text-xs text-muted-foreground">{percent}% used</p> : null}
      </div>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-secondary">
        <div className="h-full rounded-full bg-primary" style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

function BillingSection({
  billing,
  maxDaysPerTrip,
}: {
  billing: Awaited<ReturnType<typeof getUserBillingState>>;
  maxDaysPerTrip: number;
}) {
  const isPro = billing.plan === "pro";
  const periodEnd = formatBillingDate(billing.currentPeriodEnd);
  const status = billing.subscriptionStatus;

  return (
    <div className="grid gap-5 sm:gap-6">
      <div className="overflow-hidden rounded-2xl border border-primary/20 bg-[radial-gradient(circle_at_top_right,rgba(0,150,170,0.24),transparent_34%),linear-gradient(135deg,rgba(10,14,18,0.98),rgba(6,8,10,0.98))] p-5 shadow-2xl shadow-primary/10 sm:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-primary">Subscription</p>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{isPro ? "Travelplanio Pro" : "Free plan"}</h2>
              {isPro ? <span className="rounded-full bg-primary px-3 py-1 text-xs font-bold uppercase text-primary-foreground">Active</span> : null}
            </div>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
              {isPro
                ? status === "past_due"
                  ? "There is a payment issue with your subscription. Open billing to update your payment method."
                  : periodEnd
                    ? `Your Pro plan renews on ${periodEnd}.`
                    : "Your Pro workspace is active across your account."
                : "Upgrade when you are ready to plan longer trips, collaborate, and use more AI edits across your account."}
            </p>
          </div>
          {billing.stripeCustomerId ? (
            <form action={openBillingPortalAction} className="shrink-0">
              <Button type="submit" variant="outline" className="h-11 w-full border-primary/30 bg-background/30 px-5 hover:bg-primary/10 sm:w-auto">
                Manage billing
              </Button>
            </form>
          ) : null}
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <BillingMetric label={isPro ? "Premium trips" : "Basic trips"} value={isPro ? "20" : "5"} />
          <BillingMetric label="Days per trip" value={String(maxDaysPerTrip)} />
          <BillingMetric label="AI edits/month" value={isPro ? "100" : "3"} />
        </div>
      </div>

      {isPro ? <ProActivePanel /> : <UpgradeOptions />}

      <div className="grid gap-3 rounded-2xl border border-border bg-background/45 p-4 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center">
        <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Zap className="size-5" />
        </div>
        <div>
          <h3 className="text-sm font-semibold text-foreground">Trip Passes are itinerary-specific</h3>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">Pro is account-wide. Trip Pass unlocks one saved itinerary and can be bought from an owned trip page or dashboard menu.</p>
        </div>
      </div>
    </div>
  );
}

function BillingMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.035] p-3">
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-bold text-foreground">{value}</p>
    </div>
  );
}

function UpgradeOptions() {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <form action={startProCheckoutAction} className="group rounded-2xl border border-primary/30 bg-primary/10 p-4 transition hover:border-primary/60 hover:bg-primary/15 sm:p-5">
        <input type="hidden" name="interval" value="yearly" />
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-primary">Best value</p>
            <h3 className="mt-2 text-xl font-bold">$39.99/year</h3>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">One annual checkout for the full Pro workspace.</p>
          </div>
          <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
            <Sparkles className="size-5" />
          </div>
        </div>
        <ul className="mt-4 grid gap-2 text-sm text-muted-foreground">
          {["20 premium trips", "10 AI trip generations/month", "Collaboration included"].map((item) => (
            <li key={item} className="flex items-center gap-2">
              <CheckCircle2 className="size-4 text-primary" />
              {item}
            </li>
          ))}
        </ul>
        <Button type="submit" className="mt-5 h-11 w-full bg-primary text-primary-foreground hover:bg-primary/90">
          Go Pro yearly
        </Button>
      </form>

      <form action={startProCheckoutAction} className="group rounded-2xl border border-border bg-background/45 p-4 transition hover:border-primary/40 hover:bg-secondary/60 sm:p-5">
        <input type="hidden" name="interval" value="monthly" />
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Flexible</p>
            <h3 className="mt-2 text-xl font-bold">$4.99/month</h3>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">Use Pro month to month when your planning season is shorter.</p>
          </div>
          <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-secondary text-primary">
            <CreditCard className="size-5" />
          </div>
        </div>
        <ul className="mt-4 grid gap-2 text-sm text-muted-foreground">
          {["Same Pro limits", "Cancel in Stripe Portal", "Account-wide premium"].map((item) => (
            <li key={item} className="flex items-center gap-2">
              <CheckCircle2 className="size-4 text-primary" />
              {item}
            </li>
          ))}
        </ul>
        <Button type="submit" variant="outline" className="mt-5 h-11 w-full">
          Go Pro monthly
        </Button>
      </form>
    </div>
  );
}

function ProActivePanel() {
  return (
    <div className="grid gap-4 rounded-2xl border border-primary/20 bg-primary/[0.06] p-4 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center sm:p-5">
      <div className="flex size-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
        <ShieldCheck className="size-6" />
      </div>
      <div>
        <h3 className="text-lg font-semibold text-foreground">Pro is active on your account</h3>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">Your premium trips, collaboration, and monthly AI usage are available across owned trips. Stripe Portal handles plan changes, invoices, payment methods, and cancellation.</p>
      </div>
    </div>
  );
}

function SecuritySection({ email }: { email?: string | null }) {
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
      <SettingsSectionIntro
        icon={KeyRound}
        eyebrow="Security"
        title="Reset your password"
        body="We will send a secure password reset link to your account email. The link opens a dedicated page to choose a new password."
      />
      <div className="rounded-2xl border border-border bg-background/45 p-4 sm:p-5">
        <div className="mb-4 rounded-xl border border-border bg-card px-3 py-3 text-sm text-muted-foreground">
          <span className="text-foreground">{email}</span>
        </div>
        <PasswordResetRequestForm action={requestCurrentUserPasswordResetAction} email={email} showEmail={false} />
      </div>
    </div>
  );
}
