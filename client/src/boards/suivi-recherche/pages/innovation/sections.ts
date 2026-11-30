import { useSection as useSectionOf } from "../../hooks/use-section.ts";

export const SECTIONS = [
  {
    id: "profil",
    label: "Profil",
    question: "Combien de start-ups sont recensées selon le périmètre et la période choisis ?",
    titleKey: "innovation-profil",
  },
  {
    id: "etablissements",
    label: "Établissements",
    question: "Comment les établissements se positionnent-ils ?",
    titleKey: "innovation-etablissements",
  },
  {
    id: "international",
    label: "International",
    question: "Quelle est la place de la France à l’échelle internationale ?",
    titleKey: "innovation-international",
  },
] as const;

export type Section = (typeof SECTIONS)[number];

export const useSection = (): Section => useSectionOf(SECTIONS);
