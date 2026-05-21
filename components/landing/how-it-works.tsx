import { Edit, MessageSquare, Share, Wand2 } from "lucide-react";

const steps = [
  {
    step: "01",
    icon: MessageSquare,
    title: "Tell us your destination",
    description: "Enter where you want to go, your travel dates, and your interests. Our AI will start crafting your perfect itinerary.",
  },
  {
    step: "02",
    icon: Wand2,
    title: "AI generates your plan",
    description: "In seconds, receive a structured day-by-day plan with morning activities, lunch, afternoon stops, dinner, and logical routes.",
  },
  {
    step: "03",
    icon: Edit,
    title: "Customize your itinerary",
    description: "Drag and drop to rearrange, add your own discoveries, or let AI suggest alternatives based on your feedback.",
  },
  {
    step: "04",
    icon: Share,
    title: "Collaborate and explore",
    description: "Invite travel companions as editors, refine the route together, and keep the plan ready while you explore.",
  },
];

export function HowItWorks() {
  return (
    <section id="how-it-works" className="bg-card/50 px-4 py-24 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-16 text-center">
          <p className="mb-3 text-sm font-medium text-primary">How it Works</p>
          <h2 className="text-balance mb-4 text-3xl font-bold text-foreground sm:text-4xl md:text-5xl">From idea to adventure in minutes</h2>
          <p className="mx-auto max-w-2xl text-lg text-muted-foreground">Four simple steps to create your perfect travel itinerary.</p>
        </div>

        <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-4">
          {steps.map((step, index) => (
            <div key={index} className="group relative">
              {index < steps.length - 1 ? <div className="absolute left-full top-12 z-0 hidden h-px w-full -translate-x-1/2 bg-border transition-colors duration-500 group-hover:bg-primary/30 lg:block" /> : null}
              <div className="relative z-10 text-center lg:text-left">
                <div className="mb-6 inline-flex h-24 w-24 items-center justify-center rounded-2xl border border-border bg-secondary transition-all duration-300 group-hover:scale-105 group-hover:border-primary/50 group-hover:shadow-xl group-hover:shadow-primary/10">
                  <step.icon className="h-10 w-10 text-primary transition-all duration-300 group-hover:scale-110 group-hover:rotate-6" />
                </div>
                <div className="mb-2 font-mono text-xs text-primary transition-all duration-300 group-hover:tracking-wider">{step.step}</div>
                <h3 className="mb-3 text-xl font-semibold text-foreground transition-colors duration-300 group-hover:text-primary">{step.title}</h3>
                <p className="leading-relaxed text-muted-foreground">{step.description}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
