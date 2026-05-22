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
      "Yes. Trip owners can invite existing Travelplanio users as editor collaborators so they can help update itinerary content.",
  },
  {
    question: "Does Travelplanio use real places on the map?",
    answer:
      "Yes. Travelplanio uses Google Places-backed destination and activity data where available, including coordinates, place details, photos, and map pins.",
  },
  {
    question: "Is there a free plan?",
    answer:
      "Yes. The Free plan lets you try Travelplanio with limited AI trip generation and smart edits before choosing a paid option.",
  },
  {
    question: "What is a Trip Pass?",
    answer:
      "A Trip Pass is a one-time unlock for one premium trip, including higher trip limits, more AI edits, collaborative editing, and one full trip recreation.",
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

        <div className="divide-y divide-border rounded-2xl border border-border bg-card">
          {landingFaqs.map((item) => (
            <details key={item.question} className="group p-6 open:bg-secondary/30">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-left text-lg font-semibold text-card-foreground">
                {item.question}
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-border text-primary transition-transform group-open:rotate-45">
                  <Plus className="size-4" />
                </span>
              </summary>
              <p className="mt-3 max-w-3xl leading-7 text-muted-foreground">{item.answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
