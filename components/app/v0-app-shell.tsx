"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useMemo, useState } from "react";
import {
  Bell,
  Calendar,
  ChevronRight,
  Clock,
  Compass,
  CreditCard,
  Edit3,
  Globe,
  Heart,
  HelpCircle,
  LogOut,
  MapPin,
  MoreHorizontal,
  Plus,
  Search,
  Settings,
  Share2,
  Shield,
  Sparkles,
  Trash2,
  User,
  X,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { logoutAction } from "@/lib/auth/actions";
import { generateItineraryAction, type GenerateItineraryState } from "@/lib/itinerary/actions";

export type TripCardView = {
  id: string;
  title: string;
  destination: string;
  dates: string;
  days: number;
  activities: number;
  image: string;
  lastEdited: string;
  isFavorite: boolean;
};

type ProfileView = {
  username?: string | null;
  display_name?: string | null;
  email?: string | null;
};

type TabType = "trips" | "explore" | "create";

const initialGenerationState: GenerateItineraryState = {};

export function V0AppShell({ trips, profile, initialTab = "trips" }: { trips: TripCardView[]; profile: ProfileView | null; initialTab?: TabType }) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<TabType>(initialTab);
  const [searchQuery, setSearchQuery] = useState("");
  const [showDropdown, setShowDropdown] = useState<string | null>(null);
  const [destination, setDestination] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [generationState, generateAction, isGenerating] = useActionState(generateItineraryAction, initialGenerationState);

  const displayName = profile?.display_name || profile?.username || "John Doe";
  const initials = displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  const filteredItineraries = useMemo(
    () =>
      trips.filter(
        (it) =>
          it.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
          it.destination.toLowerCase().includes(searchQuery.toLowerCase()),
      ),
    [searchQuery, trips],
  );

  function getDayCount() {
    if (!startDate || !endDate) return 1;
    const diff = Math.ceil((new Date(endDate).getTime() - new Date(startDate).getTime()) / (1000 * 60 * 60 * 24));
    return Math.max(1, Math.min(diff + 1, 7));
  }

  const dayCount = getDayCount();

  function handleEndDateChange(val: string) {
    if (startDate) {
      const diff = Math.ceil((new Date(val).getTime() - new Date(startDate).getTime()) / (1000 * 60 * 60 * 24));
      if (diff + 1 > 7) {
        const capped = new Date(startDate);
        capped.setDate(capped.getDate() + 6);
        setEndDate(capped.toISOString().split("T")[0]);
        return;
      }
    }
    setEndDate(val);
  }

  function toggleFavorite(e: React.MouseEvent) {
    e.stopPropagation();
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-50 border-b border-border bg-background/95 backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 items-center justify-between">
            <Link href="/" className="group flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary transition-all duration-300 group-hover:scale-110 group-hover:rotate-3">
                <MapPin className="h-5 w-5 text-primary-foreground" />
              </div>
              <span className="hidden text-xl font-bold text-foreground sm:block">Travelplanio</span>
            </Link>

            <nav className="hidden items-center gap-1 rounded-xl bg-secondary/50 p-1 md:flex">
              {[
                { id: "trips" as TabType, label: "My Trips", icon: Globe },
                { id: "explore" as TabType, label: "Explore", icon: Compass },
                { id: "create" as TabType, label: "Create", icon: Plus },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-all duration-200 ${
                    activeTab === tab.id ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                  }`}
                >
                  <tab.icon className="h-4 w-4" />
                  {tab.label}
                </button>
              ))}
            </nav>

            <div className="flex items-center gap-2">
              <Button variant="ghost" size="icon" onClick={() => setSettingsOpen(true)} className="text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground">
                <Settings className="h-5 w-5" />
              </Button>

              <details className="group relative">
                <summary className="flex h-9 w-9 cursor-pointer list-none items-center justify-center rounded-full bg-primary/20 text-sm font-semibold text-primary ring-2 ring-transparent transition-colors hover:bg-primary/30 hover:ring-primary/20 [&::-webkit-details-marker]:hidden">
                  {initials || "JD"}
                </summary>
                <div className="absolute right-0 top-full z-50 mt-2 w-56 overflow-hidden rounded-xl border border-border bg-card shadow-xl">
                  <div className="px-3 py-2">
                    <p className="text-sm font-medium">{displayName}</p>
                    <p className="text-xs text-muted-foreground">{profile?.email || (profile?.username ? `@${profile.username}` : "john@example.com")}</p>
                  </div>
                  <div className="h-px bg-border" />
                  <Link href="/app" className="flex cursor-pointer items-center px-3 py-2.5 text-sm text-foreground transition-colors hover:bg-secondary">
                    <Globe className="mr-2 h-4 w-4" />
                    Dashboard
                  </Link>
                  <Link href="/app/profile" className="flex cursor-pointer items-center px-3 py-2.5 text-sm text-foreground transition-colors hover:bg-secondary">
                    <User className="mr-2 h-4 w-4" />
                    View Profile
                  </Link>
                  <div className="h-px bg-border" />
                  <form action={logoutAction}>
                    <button type="submit" className="flex w-full cursor-pointer items-center px-3 py-2.5 text-left text-sm text-red-500 transition-colors hover:bg-red-500/10">
                      <LogOut className="mr-2 h-4 w-4" />
                      Sign Out
                    </button>
                  </form>
                </div>
              </details>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 overflow-x-auto px-4 pb-3 md:hidden">
          {[
            { id: "trips" as TabType, label: "My Trips", icon: Globe },
            { id: "explore" as TabType, label: "Explore", icon: Compass },
            { id: "create" as TabType, label: "Create", icon: Plus },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 whitespace-nowrap rounded-lg px-4 py-2 text-sm font-medium transition-all ${
                activeTab === tab.id ? "bg-primary text-primary-foreground" : "bg-secondary/50 text-muted-foreground"
              }`}
            >
              <tab.icon className="h-4 w-4" />
              {tab.label}
            </button>
          ))}
        </div>
      </header>

      {settingsOpen ? <SettingsPanel onClose={() => setSettingsOpen(false)} /> : null}

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {activeTab === "trips" ? (
          <div className="space-y-6">
            <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <h1 className="text-2xl font-bold text-foreground">My Trips</h1>
                <p className="text-muted-foreground">{trips.length} saved itineraries</p>
              </div>
              <div className="relative w-full sm:w-auto">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input placeholder="Search trips..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="w-full border-border bg-secondary pl-10 transition-colors focus:border-primary sm:w-64" />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              <button
                type="button"
                onClick={() => setActiveTab("create")}
                className="group flex min-h-[320px] flex-col items-center justify-center rounded-2xl border-2 border-dashed border-border bg-card p-8 transition-all duration-300 hover:border-primary/50 hover:bg-primary/5"
              >
                <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 transition-all duration-300 group-hover:scale-110 group-hover:bg-primary/20">
                  <Plus className="h-8 w-8 text-primary transition-transform duration-300 group-hover:rotate-90" />
                </div>
                <span className="text-lg font-medium text-foreground transition-colors group-hover:text-primary">Create New Trip</span>
                <span className="mt-1 text-sm text-muted-foreground">Plan your next adventure</span>
              </button>

              {filteredItineraries.map((itinerary) => (
                <div
                  key={itinerary.id}
                  className="group relative cursor-pointer overflow-hidden rounded-2xl border border-border bg-card transition-all duration-300 hover:border-primary/50 hover:shadow-xl hover:shadow-primary/5"
                  onClick={() => router.push(`/app/itineraries/${itinerary.id}`)}
                >
                  <div className="relative h-40 overflow-hidden">
                    {/* eslint-disable-next-line @next/next/no-img-element -- v0 card behavior uses img and the project uses a local placeholder until image enrichment exists. */}
                    <img src={itinerary.image} alt={itinerary.title} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110" />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />

                    <button
                      type="button"
                      onClick={toggleFavorite}
                      className={`absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full backdrop-blur-md transition-all duration-200 ${
                        itinerary.isFavorite ? "bg-red-500/90 text-white" : "bg-black/30 text-white hover:bg-black/50"
                      }`}
                    >
                      <Heart className={`h-4 w-4 ${itinerary.isFavorite ? "fill-current" : ""}`} />
                    </button>

                    <div className="absolute left-3 top-3">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setShowDropdown(showDropdown === itinerary.id ? null : itinerary.id);
                        }}
                        className="flex h-9 w-9 items-center justify-center rounded-full bg-black/30 text-white backdrop-blur-md transition-colors hover:bg-black/50"
                      >
                        <MoreHorizontal className="h-4 w-4" />
                      </button>
                      {showDropdown === itinerary.id ? (
                        <div className="animate-in fade-in slide-in-from-top-2 absolute left-0 top-full z-10 mt-1 w-40 overflow-hidden rounded-xl border border-border bg-card shadow-xl duration-200">
                          <button type="button" onClick={(e) => e.stopPropagation()} className="flex w-full items-center gap-2 px-4 py-2.5 text-sm text-foreground transition-colors hover:bg-secondary">
                            <Edit3 className="h-4 w-4" />
                            Edit
                          </button>
                          <button type="button" onClick={(e) => e.stopPropagation()} className="flex w-full items-center gap-2 px-4 py-2.5 text-sm text-foreground transition-colors hover:bg-secondary">
                            <Share2 className="h-4 w-4" />
                            Share
                          </button>
                          <button type="button" onClick={(e) => e.stopPropagation()} className="flex w-full items-center gap-2 px-4 py-2.5 text-sm text-red-500 transition-colors hover:bg-red-500/10">
                            <Trash2 className="h-4 w-4" />
                            Delete
                          </button>
                        </div>
                      ) : null}
                    </div>

                    <div className="absolute bottom-3 left-3 right-3">
                      <h3 className="text-lg font-semibold text-white drop-shadow-lg">{itinerary.title}</h3>
                      <p className="text-sm text-white/80">{itinerary.destination}</p>
                    </div>
                  </div>

                  <div className="p-4">
                    <div className="mb-3 flex items-center gap-4 text-sm text-muted-foreground">
                      <div className="flex items-center gap-1.5">
                        <Calendar className="h-4 w-4" />
                        {itinerary.dates}
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="rounded-lg bg-secondary px-2.5 py-1 text-xs font-medium text-foreground">{itinerary.days} days</span>
                        <span className="rounded-lg bg-secondary px-2.5 py-1 text-xs font-medium text-foreground">{itinerary.activities} stops</span>
                      </div>
                      <div className="flex items-center gap-1 text-xs text-muted-foreground">
                        <Clock className="h-3 w-3" />
                        {itinerary.lastEdited}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {activeTab === "explore" ? (
          <div className="py-16 text-center">
            <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-primary/10">
              <Compass className="h-10 w-10 text-primary" />
            </div>
            <h2 className="mb-2 text-2xl font-bold text-foreground">Explore Public Trips</h2>
            <p className="mx-auto mb-6 max-w-md text-muted-foreground">Discover itineraries shared by other travelers for inspiration on your next adventure.</p>
            <p className="text-sm text-muted-foreground">Coming soon...</p>
          </div>
        ) : null}

        {activeTab === "create" ? (
          <div className="mx-auto max-w-2xl">
            <div className="mb-8 text-center">
              <div className="mb-4 inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10">
                <Sparkles className="h-8 w-8 text-primary" />
              </div>
              <h1 className="mb-2 text-2xl font-bold text-foreground">Create New Trip</h1>
              <p className="text-muted-foreground">Let AI plan your perfect itinerary</p>
            </div>

            <form action={generateAction} className="space-y-6 rounded-2xl border border-border bg-card p-6">
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">Where do you want to go?</label>
                <div className="relative">
                  <MapPin className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
                  <Input placeholder="Enter destination (e.g., Paris, France)" name="destination" value={destination} onChange={(e) => setDestination(e.target.value)} className="h-12 border-border bg-secondary pl-11 transition-all focus:border-primary" required />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium text-foreground">
                    Start Date <span className="font-normal text-muted-foreground">(optional)</span>
                  </label>
                  <div className="relative">
                    <Calendar className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      type="date"
                      name="startDate"
                      value={startDate}
                      min={new Date().toISOString().split("T")[0]}
                      onChange={(e) => {
                        setStartDate(e.target.value);
                        if (endDate && endDate < e.target.value) setEndDate("");
                      }}
                      className="h-12 border-border bg-secondary pl-11 transition-all focus:border-primary"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium text-foreground">
                    End Date <span className="font-normal text-muted-foreground">(optional)</span>
                  </label>
                  <div className="relative">
                    <Calendar className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
                    <Input type="date" name="endDate" value={endDate} min={startDate || new Date().toISOString().split("T")[0]} onChange={(e) => handleEndDateChange(e.target.value)} className="h-12 border-border bg-secondary pl-11 transition-all focus:border-primary" />
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 rounded-xl border border-primary/20 bg-primary/10 px-4 py-3">
                <Clock className="h-4 w-4 shrink-0 text-primary" />
                <p className="text-sm text-foreground">
                  {startDate && endDate ? (
                    <>
                      Your trip will be <span className="font-semibold text-primary">{dayCount} day{dayCount > 1 ? "s" : ""}</span>
                      {dayCount === 7 ? <span className="text-muted-foreground"> (maximum)</span> : null}
                    </>
                  ) : (
                    <>
                      No dates set - a <span className="font-semibold text-primary">1-day</span> itinerary will be generated. Max is <span className="font-semibold text-primary">7 days</span>.
                    </>
                  )}
                </p>
              </div>

              {generationState.error ? <p className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">{generationState.error}</p> : null}

              <Button className="group h-12 w-full bg-primary text-primary-foreground transition-all duration-300 hover:bg-primary/90 disabled:opacity-50" disabled={!destination.trim() || isGenerating}>
                <Sparkles className="mr-2 h-5 w-5 transition-transform duration-300 group-hover:rotate-12" />
                {isGenerating ? "Generating..." : "Generate Itinerary"}
                <ChevronRight className="ml-2 h-5 w-5 transition-transform duration-300 group-hover:translate-x-1" />
              </Button>
            </form>
          </div>
        ) : null}
      </main>
    </div>
  );
}

function SettingsPanel({ onClose }: { onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className="animate-in slide-in-from-right relative w-full max-w-md border-l border-border bg-background shadow-2xl duration-300">
        <div className="flex items-center justify-between border-b border-border p-4">
          <h2 className="text-lg font-semibold">Settings</h2>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="h-5 w-5" />
          </Button>
        </div>
        <div className="h-[calc(100vh-65px)] space-y-6 overflow-y-auto p-4">
          <SettingsSection title="Account" items={[
            { icon: User, title: "Profile", body: "Manage your profile information" },
            { icon: Shield, title: "Security", body: "Password and authentication" },
            { icon: CreditCard, title: "Subscription", body: "Manage your plan" },
          ]} />
          <SettingsSection title="Preferences" items={[{ icon: Bell, title: "Notifications", body: "Email and push notifications" }]} />
          <SettingsSection title="Support" items={[{ icon: HelpCircle, title: "Help Center", body: "FAQs and guides" }]} />
          <div className="border-t border-border pt-4">
            <form action={logoutAction}>
              <button type="submit" className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-red-500 transition-colors hover:bg-red-500/10">
                <LogOut className="h-5 w-5" />
                <span className="text-sm font-medium">Sign Out</span>
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}

function SettingsSection({ title, items }: { title: string; items: Array<{ icon: React.ElementType; title: string; body: string }> }) {
  return (
    <div>
      <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{title}</h3>
      <div className="space-y-1">
        {items.map((item) => (
          <button key={item.title} type="button" className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-secondary">
            <item.icon className="h-5 w-5 text-muted-foreground" />
            <div>
              <p className="text-sm font-medium">{item.title}</p>
              <p className="text-xs text-muted-foreground">{item.body}</p>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
