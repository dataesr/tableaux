import { useSection as useSectionOf } from "../../hooks/use-section.ts";

export const SECTIONS = [
  {
    id: "profil",
    label: "Profil",
    question: "Que sait-on des brevets et des start-ups selon le périmètre et la période choisis ?",
    titleKey: "innovation-profil",
  },
  {
    id: "etablissements",
    label: "Établissements",
    question: "Comment les établissements se positionnent-ils en matière de brevets ?",
    titleKey: "innovation-etablissements",
  },
  {
    id: "international",
    label: "International",
    question: "Quelle est la couverture des sources d’innovation à l’échelle internationale ?",
    titleKey: "innovation-international",
  },
] as const;

export type Section = (typeof SECTIONS)[number];

export const useSection = (): Section => useSectionOf(SECTIONS);
