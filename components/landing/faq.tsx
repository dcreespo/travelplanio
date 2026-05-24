import { Plus } from "lucide-react";

export const landingFaqs = [
  {
    question: "What is Travelplanio?",
    answer:
      "Travelplanio is an AI travel itinerary planner that turns one destination into a structured trip with days, activities, meals, routes, and editable itinerary details.",
  },
  {
    question: "How does the AI trip planner work?",
    answer:
      "Choose a destination and optional dates. Travelplanio validates the destination, generates a day-by-day itinerary, and saves it as editable cards with place and map context when available.",
  },
  {
    question: "Can I edit the itinerary after it is generated?",
    answer:
      "Yes. You can adjust trip titles, day details, add Google Place-backed activities, delete stops, reorder activities, and use AI editing tools where they are available.",
  },
  {
    question: "Can I collaborate with others?",
    answer:
      "Yes. Trip owners can invite existing Travelplanio users as editor collaborators so they can help update itinerary content. This feature is only available for Trip Pass and Pro Plan.",
  },
  {
    question: "Does Travelplanio use real places on the map?",
    answer:
      "Yes. Travelplanio uses Google Places-backed destination and activity data where available, including coordinates, place details, photos, and map pins.",
  },
  {
    question: "Is there a free plan?",
    answer:
      "Yes. The Free plan lets you try Travelplanio with limited AI trip generation and AI edits before choosing a paid option.",
  },
  {
    question: "What is a Trip Pass?",
    answer:
      "A Trip Pass is a one-time unlock for one saved itinerary, including higher trip limits, more AI generations, AI edits, and collaborative editing for that trip.",
  },
] as const;

export function FAQ() {
  return (
    <section id="faq" className="px-4 pb-12 pt-24 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-4xl">
        <div className="mb-12 text-center">
          <p className="mb-3 text-sm font-medium text-primary">FAQ</p>
          <h2 className="text-balance mb-4 text-3xl font-bold text-foreground sm:text-4xl md:text-5xl">AI trip planning questions, answered clearly</h2>
          <p className="mx-auto max-w-2xl text-lg text-muted-foreground">A quick look at how Travelplanio creates editable, map-based itineraries.</p>
        </div>

        <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-xl shadow-primary/5 transition-all duration-500 hover:border-primary/25 hover:shadow-2xl hover:shadow-primary/10">
          {landingFaqs.map((item) => (
            <details key={item.question} className="group relative border-b border-border transition-colors duration-300 last:border-b-0 open:bg-secondary/30 hover:bg-secondary/20">
              <span className="absolute inset-y-0 left-0 w-1 bg-primary opacity-0 transition-opacity duration-300 group-hover:opacity-60 group-open:opacity-100" aria-hidden="true" />
              <summary className="relative flex cursor-pointer list-none items-center justify-between gap-4 px-6 py-6 text-left text-lg font-semibold text-card-foreground transition-colors duration-300 group-hover:text-primary [&::-webkit-details-marker]:hidden">
                <span className="min-w-0 flex-1">{item.question}</span>
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full border border-border bg-primary/5 text-primary leading-none transition-all duration-300 group-hover:scale-110 group-hover:border-primary/50 group-hover:bg-primary/15 group-hover:shadow-lg group-hover:shadow-primary/10 group-open:rotate-45 group-open:border-primary/60 group-open:bg-primary/20">
                  <Plus className="block size-4" />
                </span>
              </summary>
              <p className="relative max-w-3xl px-6 pb-6 leading-7 text-muted-foreground opacity-0 transition-all duration-300 group-open:opacity-100">{item.answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
