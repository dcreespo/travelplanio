"use client";

import { MapPin, Plane, Sparkles } from "lucide-react";

type GenerationOverlayProps = {
  destination?: string;
};

const stages = ["Finding memorable places", "Organizing your days", "Building a logical route", "Preparing your map"];

export function GenerationOverlay({ destination }: GenerationOverlayProps) {
  const destinationLabel = destination?.trim() || "your trip";

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center overflow-hidden bg-background/95 px-6 text-foreground backdrop-blur-xl">
      <div className="absolute inset-x-0 top-1/2 h-px bg-gradient-to-r from-transparent via-primary/40 to-transparent" />
      <div className="absolute left-1/2 top-1/2 h-64 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full border border-primary/15" />
      <div className="absolute left-1/2 top-1/2 h-96 w-96 -translate-x-1/2 -translate-y-1/2 rounded-full border border-primary/10" />

      <div className="relative z-10 flex w-full max-w-xl flex-col items-center text-center">
        <div className="relative mb-8 h-40 w-full">
          <div className="absolute left-[8%] top-1/2 h-2 w-2 rounded-full bg-primary shadow-[0_0_24px_rgba(8,145,178,0.9)]" />
          <div className="absolute right-[8%] top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-primary/30 bg-primary/10">
            <MapPin className="h-5 w-5 text-primary" />
          </div>
          <div className="absolute left-[12%] right-[12%] top-1/2 h-px -translate-y-1/2 border-t border-dashed border-primary/40" />
          <div className="plane-flight absolute top-[calc(50%-18px)] flex h-10 w-10 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-2xl shadow-primary/30">
            <Plane className="h-5 w-5 rotate-45" />
          </div>
        </div>

        <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-4 py-2 text-sm font-medium text-primary">
          <Sparkles className="h-4 w-4" />
          AI itinerary in progress
        </div>
        <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">Creating {destinationLabel}</h2>
        <p className="mt-3 max-w-md text-sm leading-6 text-muted-foreground">We are checking places, shaping the route, and turning your dates into a clean day-by-day plan.</p>

        <div className="mt-8 grid w-full gap-2 sm:grid-cols-2">
          {stages.map((stage, index) => (
            <div key={stage} className="generation-stage rounded-xl border border-border bg-card/80 px-4 py-3 text-left text-sm text-muted-foreground" style={{ animationDelay: `${index * 450}ms` }}>
              {stage}
            </div>
          ))}
        </div>
      </div>

      <style jsx>{`
        .plane-flight {
          animation: plane-flight 2.4s ease-in-out infinite;
        }

        .generation-stage {
          animation: stage-pulse 2.4s ease-in-out infinite;
        }

        @keyframes plane-flight {
          0% {
            left: 8%;
            transform: translateY(10px) rotate(-8deg);
          }
          50% {
            left: calc(50% - 20px);
            transform: translateY(-18px) rotate(4deg);
          }
          100% {
            left: calc(92% - 40px);
            transform: translateY(6px) rotate(10deg);
          }
        }

        @keyframes stage-pulse {
          0%,
          100% {
            border-color: var(--border);
            color: var(--muted-foreground);
          }
          50% {
            border-color: var(--primary);
            color: var(--foreground);
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .plane-flight,
          .generation-stage {
            animation: none;
          }
        }
      `}</style>
    </div>
  );
}
