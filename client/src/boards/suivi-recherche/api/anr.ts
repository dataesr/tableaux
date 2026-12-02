import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { ENTITE_NATIONALE, fetchJson } from "./index.ts";
import type { EtablissementPoint, GroupeEtablissements, Matrice, Ratio, Selection, SourceDonnees } from "./index.ts";

const { VITE_APP_SERVER_URL } = import.meta.env;

const BASE_URL = `${VITE_APP_SERVER_URL}/suivi-recherche/financements/anr`;

// Composante du plan d'action de l'ANR (athena : anr_effectifs.composante) : aapg (appel à projets générique, PRCE et
// PRCI compris, comme dans les bilans de l'ANR), eer_international, ierc, specifiques, avant_aapg.
// Par défaut, la page analyse tous les projets : composante null.
export type AnrComposante = {
  annee_max: number;
  annee_min: number;
  code: string;
  description: string;
  instruments: string[];
  libelle: string;
};

// Projets financés seulement : pas de candidatures, donc pas de taux de succès
export type AnrMeta = {
  annees: number[];
  annees_provisoires: number[];
  composantes: AnrComposante[];
  methode: string[];
  pct_projets_classes: number | null;
  plan_action_url: string;
  seuil_fiabilite: number;
  sources: SourceDonnees[];
};

// Projets financés de l'entité, part de ceux qu'elle coordonne et part du total France (null quand l'entité est la France)
export type AnrIndicateurs = {
  coordination: Ratio;
  nb_laureats: number;
  part: Ratio | null;
};

// `periode` null : aucune année d'appel de la composante dans la période choisie
export type AnrIndicateursPeriode =
  | { composante: string | null; periode: null }
  | AnrIndicateurs & { annees_provisoires: number[]; composante: string | null; periode: [number, number] };

export type AnrEvolution = {
  annees: (AnrIndicateurs & { annee: number; provisoire: boolean })[];
  composante: string | null;
  periode: [number, number] | null;
};

export type AnrEtablissementPoint = EtablissementPoint & { nb_laureats: number; min_laureats: number };

type AnrPositionnementContexte = {
  composante: string | null;
  groupe: string;
  groupe_selection: string | null;
  groupes: GroupeEtablissements[];
};
export type AnrPositionnementMatrice = AnrPositionnementContexte & Matrice<AnrEtablissementPoint, "part_laureats"> & {
  annees_provisoires: number[];
  classement: { coordination: Ratio; nb_laureats: number; part: { nb: number; rang: number | null; ratio: Ratio } } | null;
  periode: [number, number];
  provisoire: boolean;
  seuil_fiabilite: number;
};
// `periodes` null : moins de deux années dans la période choisie
export type AnrPositionnement = (AnrPositionnementContexte & { periodes: null }) | AnrPositionnementMatrice;

// `composante` null : toutes les composantes (paramètre absent)
function toSearchParams(selection: Selection, composante: string | null) {
  const params = new URLSearchParams({ year_max: String(selection.anneeFin), year_min: String(selection.anneeDebut) });
  if (composante) params.set("composante", composante);
  if (selection.entiteId !== ENTITE_NATIONALE) params.set("ror_id", selection.entiteId);
  if (selection.avecComposantes) params.set("include_components", "true");
  if (selection.disciplineCode) params.set("discipline", selection.disciplineCode);
  if (selection.domaineCode) params.set("domaine", selection.domaineCode);
  return params;
}

function filtersKey(selection: Selection, composante: string | null) {
  return [
    composante,
    selection.entiteId,
    selection.avecComposantes ?? false,
    selection.anneeDebut,
    selection.anneeFin,
    selection.disciplineCode ?? null,
    selection.domaineCode ?? null,
  ];
}

// `enabled` : faux quand l'ANR est masquée par son interrupteur `visible`
export const useAnrMeta = (enabled = true) =>
  useQuery({
    enabled,
    queryKey: ["suivi-recherche", "anr", "meta"],
    queryFn: () => fetchJson<AnrMeta>(`${BASE_URL}/meta`),
  });

export const useAnrIndicateurs = (selection: Selection, composante: string | null) =>
  useQuery({
    queryKey: ["suivi-recherche", "anr", "indicateurs", ...filtersKey(selection, composante)],
    queryFn: () => fetchJson<AnrIndicateursPeriode>(`${BASE_URL}/indicateurs?${toSearchParams(selection, composante)}`),
    placeholderData: keepPreviousData,
  });

export const useAnrEvolution = (selection: Selection, composante: string | null) =>
  useQuery({
    queryKey: ["suivi-recherche", "anr", "evolution", ...filtersKey(selection, composante)],
    queryFn: () => fetchJson<AnrEvolution>(`${BASE_URL}/evolution?${toSearchParams(selection, composante)}`),
    placeholderData: keepPreviousData,
  });

// Sans groupe : celui de l'établissement sélectionné, sinon les universités (choix du serveur).
// `enabled` : faux quand le bloc ANR est masqué (paramètre `dispositif`) ou que ses métadonnées ne sont pas chargées
export const useAnrPositionnement = (selection: Selection, composante: string | null, groupe?: string, enabled = true) =>
  useQuery({
    enabled,
    queryKey: ["suivi-recherche", "anr", "positionnement-etablissements", groupe ?? null, ...filtersKey(selection, composante)],
    queryFn: () => {
      const params = toSearchParams(selection, composante);
      if (groupe) params.set("groupe", groupe);
      return fetchJson<AnrPositionnement>(`${BASE_URL}/positionnement-etablissements?${params}`);
    },
    placeholderData: keepPreviousData,
  });
