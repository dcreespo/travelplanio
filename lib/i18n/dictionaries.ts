import type { Locale } from "@/lib/i18n/config";

const dictionaries = {
  en: {
    metadata: {
      title: "Travelplanio | AI itinerary planner for focused trips",
      description: "Plan a route-ready itinerary for one destination with AI, editable cards, maps, and shareable read-only trip pages.",
    },
    nav: {
      product: "Product",
      howItWorks: "How it works",
      signIn: "Sign in",
      start: "Start planning",
    },
    hero: {
      badge: "AI travel planning for one destination at a time",
      title: "Turn a destination into a clean, mapped itinerary in minutes.",
      subtitle: "Travelplanio creates structured day plans with morning activities, lunch, afternoon stops, dinner, and a logical route you can edit before sharing.",
      primaryCta: "Plan my trip",
      secondaryCta: "See how it works",
    },
    features: {
      title: "Built for fast, practical trip planning",
      items: [
        {
          title: "Structured AI output",
          description: "Every itinerary is generated as validated data, ready for editable cards instead of loose text.",
        },
        {
          title: "Route-aware days",
          description: "Activities and meals are ordered to make each day feel realistic on the map.",
        },
        {
          title: "Share read-only plans",
          description: "Publish a trip when you want feedback, while keeping editing restricted to the owner.",
        },
      ],
    },
    workflow: {
      title: "From idea to itinerary",
      steps: ["Enter one destination", "Review an AI-generated day plan", "Edit, reorder, map, and share"],
    },
    preview: {
      day: "Day 1",
      destination: "Paris, France",
      stops: ["Morning: Sainte-Chapelle", "Morning: Louvre courtyard", "Lunch: Palais Royal", "Afternoon: Tuileries walk", "Afternoon: Musee d'Orsay", "Dinner: Saint-Germain"],
    },
  },
  es: {
    metadata: {
      title: "Travelplanio | Planificador de itinerarios con IA",
      description: "Planifica un itinerario por rutas para un destino con IA, tarjetas editables, mapas y paginas compartibles de solo lectura.",
    },
    nav: {
      product: "Producto",
      howItWorks: "Como funciona",
      signIn: "Entrar",
      start: "Crear itinerario",
    },
    hero: {
      badge: "Planificacion con IA para un destino a la vez",
      title: "Convierte un destino en un itinerario claro y mapeado en minutos.",
      subtitle: "Travelplanio crea planes diarios estructurados con actividades de manana, comida, visitas de tarde, cena y una ruta logica que puedes editar antes de compartir.",
      primaryCta: "Planificar viaje",
      secondaryCta: "Ver como funciona",
    },
    features: {
      title: "Pensado para planificar viajes rapido y con criterio",
      items: [
        {
          title: "Salida estructurada de IA",
          description: "Cada itinerario se genera como datos validados, listo para tarjetas editables en vez de texto suelto.",
        },
        {
          title: "Dias con ruta logica",
          description: "Las actividades y comidas se ordenan para que cada dia tenga sentido sobre el mapa.",
        },
        {
          title: "Planes compartidos de solo lectura",
          description: "Publica un viaje cuando quieras compartirlo, manteniendo la edicion solo para el propietario.",
        },
      ],
    },
    workflow: {
      title: "De idea a itinerario",
      steps: ["Introduce un destino", "Revisa un plan generado por IA", "Edita, reordena, mapea y comparte"],
    },
    preview: {
      day: "Dia 1",
      destination: "Paris, Francia",
      stops: ["Manana: Sainte-Chapelle", "Manana: Patio del Louvre", "Comida: Palais Royal", "Tarde: Paseo por Tuileries", "Tarde: Musee d'Orsay", "Cena: Saint-Germain"],
    },
  },
} as const;

export type Dictionary = (typeof dictionaries)[Locale];

export function getDictionary(locale: Locale): Dictionary {
  return dictionaries[locale];
}
