import type { DSFRColors } from "@dataesr/dsfr-plus";
import { useSearchParams } from "react-router-dom";

import { useSetParams } from "../../hooks/use-selection";

export const SUJETS = [
  {
    id: "brevets",
    label: "Brevets",
    nature: "Propriété intellectuelle",
    couleur: "blue-cumulus",
    description: "Familles de brevets, liens avec les publications scientifiques et accès ouvert.",
  },
  {
    id: "startups",
    label: "Startups",
    nature: "Entrepreneuriat",
    couleur: "green-menthe",
    description: "Créations de start-ups liées à l’enseignement supérieur et à la recherche.",
  },
] as const satisfies readonly {
  id: string;
  label: string;
  nature: string;
  couleur: DSFRColors;
  description: string;
}[];

export type Sujet = (typeof SUJETS)[number];
export type SujetId = Sujet["id"];

export function useSujets(ids: readonly SujetId[] = SUJETS.map(({ id }) => id)) {
  const [searchParams] = useSearchParams();
  const setParams = useSetParams();
  const demandes = (searchParams.get("sujet") ?? "").split(",");
  const visibles = ids.filter((id) => demandes.includes(id));
  const affiches = visibles.length ? visibles : [...ids];

  const basculer = (id: SujetId) => {
    const suivants = affiches.includes(id)
      ? affiches.filter((item) => item !== id)
      : ids.filter((item) => item === id || affiches.includes(item));
    if (!suivants.length) return;
    setParams({ sujet: suivants.length === ids.length ? null : suivants.join(",") });
  };

  return {
    affiches,
    basculer,
    estAffiche: (id: SujetId) => affiches.includes(id),
  };
}
