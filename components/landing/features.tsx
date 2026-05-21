import { Calendar, Clock, MapPin, Route, Share2, Sparkles } from "lucide-react";

const features = [
  {
    icon: Sparkles,
    title: "AI-Generated Itineraries",
    description: "Our AI creates personalized day plans based on your preferences, interests, and travel style.",
  },
  {
    icon: Calendar,
    title: "Structured Day Plans",
    description: "Morning activities, lunch spots, afternoon adventures, and dinner recommendations — all organized.",
  },
  {
    icon: Route,
    title: "Logical Routes",
    description: "Smart routing ensures you spend less time traveling and more time exploring.",
  },
  {
    icon: MapPin,
    title: "Local Insights",
    description: "Discover hidden gems and local favorites that tourists typically miss.",
  },
  {
    icon: Clock,
    title: "Time Optimization",
    description: "AI calculates optimal timing for each activity, including travel time between stops.",
  },
  {
    icon: Share2,
    title: "Trip Collaboration",
    description: "Invite travel companions as collaborators so the itinerary can be refined in one workspace.",
  },
];

export function Features() {
  return (
    <section id="features" className="px-4 py-24 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-16 text-center">
          <p className="mb-3 text-sm font-medium text-primary">Features</p>
          <h2 className="text-balance mb-4 text-3xl font-bold text-foreground sm:text-4xl md:text-5xl">Everything you need to plan the perfect trip</h2>
          <p className="mx-auto max-w-2xl text-lg text-muted-foreground">Powerful features that make travel planning effortless and enjoyable.</p>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {features.map((feature, index) => (
            <div key={index} className="hover-lift group relative cursor-pointer overflow-hidden rounded-xl border border-border bg-card p-6 transition-all duration-300 hover:border-primary/50">
              <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
              <div className="relative">
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10 transition-all duration-300 group-hover:scale-110 group-hover:rotate-3 group-hover:bg-primary/20">
                  <feature.icon className="h-6 w-6 text-primary transition-transform duration-300 group-hover:scale-110" />
                </div>
                <h3 className="mb-2 text-lg font-semibold text-card-foreground transition-colors duration-300 group-hover:text-primary">{feature.title}</h3>
                <p className="leading-relaxed text-muted-foreground">{feature.description}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
