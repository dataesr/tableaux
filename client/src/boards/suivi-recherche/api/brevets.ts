import { keepPreviousData, useQuery } from "@tanstack/react-query";

import type { Entite, Selection, SourceDonnees } from "./index.ts";
import { ENTITE_NATIONALE, fetchJson } from "./index.ts";

const { VITE_APP_SERVER_URL } = import.meta.env;
const BASE_URL = `${VITE_APP_SERVER_URL}/suivi-recherche/innovation/brevets`;

type Provenance = {
  source_scanr: string | null;
  snapshot_openalex: string | null;
};
type Envelope<T> = { data: T; provenance: Provenance };
export type BrevetsRatio = { denominateur: number; numerateur: number; valeur: number | null };
export type BrevetsNoai = { denominateur: number; numerateur: number; valeur: number };

export type BrevetsMeta = {
  annees: number[];
  annees_provisoires: number[];
  seuils: { familles: number; dois: number };
  controles: Record<string, number>;
  methode: string[];
  sources: SourceDonnees[];
};

export type BrevetsIndicateurs = {
  entite_id: string;
  disponible: boolean;
  periode: [number, number] | null;
  nb_familles: number;
  nb_familles_avec_science: number;
  nb_dois: number;
  nb_familles_reference: number;
  nb_familles_avec_science_reference: number;
  taux_science: BrevetsRatio;
  taux_science_reference: BrevetsRatio;
  intensite_npr: BrevetsRatio;
  rsi: BrevetsRatio;
  fiable: boolean;
  noai: BrevetsNoai | null;
  annee_noai: number | null;
  provisoire_noai: boolean;
  fiable_noai: boolean;
  taux_oa_noai: BrevetsRatio;
  filtre_discipline_applique: boolean;
};

export type BrevetsEvolution = {
  entite_id: string;
  periode: [number, number] | null;
  annees: {
    annee: number;
    nb_familles: number | null;
    nb_familles_avec_science: number | null;
    taux_science: BrevetsRatio | null;
    noai: BrevetsNoai | null;
    taux_oa: BrevetsRatio | null;
    nb_dois: number;
    provisoire: boolean;
  }[];
  filtre_discipline_applique: boolean;
  sources: SourceDonnees[];
};

export type BrevetsCpc = {
  cpc_code: string;
  nb_familles: number;
  nb_familles_avec_science: number;
  taux_science: BrevetsRatio;
  intensite_npr: BrevetsRatio;
  rsi: BrevetsRatio;
  fiable: boolean;
};

export type BrevetsDiscipline = {
  discipline_code: string;
  discipline_nom: string;
  domaine_code: string;
  domaine_nom: string;
  nb_dois: number;
  nb_dois_oa: number;
  noai: BrevetsNoai | null;
  taux_oa: BrevetsRatio;
  taux_reference: number | null;
  fiable: boolean;
};

export type BrevetsDomaine = {
  domaine_code: string;
  domaine_nom: string;
  nb_dois: number;
  nb_dois_oa: number;
  noai: BrevetsNoai | null;
  taux_oa: BrevetsRatio;
  taux_reference: number | null;
  fiable: boolean;
};

export type BrevetsProfil = {
  entite_id: string;
  periode: [number, number] | null;
  cpc: BrevetsCpc[];
  disciplines: BrevetsDiscipline[];
  domaines: BrevetsDomaine[];
  filtre_discipline_applique: boolean;
  sources: SourceDonnees[];
};

export type GroupeEtablissement = { code: string; libelle: string; nb: number };
export type BrevetsEtablissements = {
  entite_id: string;
  groupe: string;
  groupe_selection: string | null;
  groupes: GroupeEtablissement[];
  indicateur: "taux_science" | "noai";
  periode: [number, number] | null;
  periodes: { depart: [number, number]; arrivee: [number, number] } | null;
  points: {
    categorie: string;
    avec_composantes: boolean;
    dynamique: number | null;
    entite_id: string;
    focus: boolean;
    fiable: boolean;
    niveau: BrevetsRatio;
    niveau_depart: BrevetsRatio;
    nom: string;
    sigle: string | null;
    taille: number;
    quadrant: "hd" | "hg" | "bd" | "bg";
    hors_cadre: "haut" | "bas" | null;
  }[];
  exclus: string[];
  exclus_details: { entite_id: string; nom: string; focus: boolean }[];
  quadrants: Record<"hd" | "hg" | "bd" | "bg", string[]>;
  references: {
    niveau: { libelle: string; valeur: number | null; point?: string | null };
    dynamique: { libelle: string; valeur: number | null; point?: string | null };
    international: null;
  };
  bornes: { x: [number | null, number | null]; y: [number, number] };
  tailles: number[];
  seuil_fiabilite: number;
  sources: SourceDonnees[];
};

async function fetchData<T>(url: string): Promise<T> {
  const response = await fetchJson<Envelope<T>>(url);
  return response.data;
}

export const useBrevetsMeta = (enabled = true) =>
  useQuery({
    enabled,
    queryKey: ["suivi-recherche", "innovation", "brevets", "meta"],
    queryFn: () => fetchData<BrevetsMeta>(`${BASE_URL}/meta`),
  });

export const useBrevetsEntites = (enabled = true) =>
  useQuery({
    enabled,
    queryKey: ["suivi-recherche", "innovation", "brevets", "entites"],
    queryFn: () => fetchData<Entite[]>(`${BASE_URL}/entites`),
  });

function getParams(selection: Selection | null) {
  const params = new URLSearchParams();
  if (!selection) return params;
  params.set("year_min", String(selection.anneeDebut));
  params.set("year_max", String(selection.anneeFin));
  if (selection.entiteId !== ENTITE_NATIONALE) params.set("ror_id", selection.entiteId);
  if (selection.avecComposantes) params.set("include_components", "true");
  if (selection.disciplineCode) params.set("discipline", selection.disciplineCode);
  if (selection.domaineCode) params.set("domaine", selection.domaineCode);
  return params;
}

function getSelectionKey(selection: Selection | null) {
  return [
    selection?.entiteId ?? null,
    selection?.avecComposantes ?? false,
    selection?.anneeDebut ?? null,
    selection?.anneeFin ?? null,
    selection?.disciplineCode ?? null,
    selection?.domaineCode ?? null,
  ];
}

export const useBrevetsIndicateurs = (selection: Selection | null) =>
  useQuery({
    enabled: Boolean(selection),
    queryKey: ["suivi-recherche", "innovation", "brevets", "indicateurs", ...getSelectionKey(selection)],
    queryFn: () => fetchData<BrevetsIndicateurs>(`${BASE_URL}/indicateurs?${getParams(selection)}`),
    placeholderData: keepPreviousData,
  });

export const useBrevetsEvolution = (selection: Selection | null) =>
  useQuery({
    enabled: Boolean(selection),
    queryKey: ["suivi-recherche", "innovation", "brevets", "evolution", ...getSelectionKey(selection)],
    queryFn: () => fetchData<BrevetsEvolution>(`${BASE_URL}/evolution?${getParams(selection)}`),
    placeholderData: keepPreviousData,
  });

export const useBrevetsProfil = (selection: Selection | null) =>
  useQuery({
    enabled: Boolean(selection),
    queryKey: ["suivi-recherche", "innovation", "brevets", "profil", ...getSelectionKey(selection)],
    queryFn: () => fetchData<BrevetsProfil>(`${BASE_URL}/profil?${getParams(selection)}`),
    placeholderData: keepPreviousData,
  });

export const useBrevetsEtablissements = (
  selection: Selection | null,
  indicateur: "taux_science" | "noai",
  groupe?: string,
) => {
  const params = getParams(selection);
  params.set("indicateur", indicateur);
  if (groupe) params.set("groupe", groupe);
  return useQuery({
    enabled: Boolean(selection),
    queryKey: ["suivi-recherche", "innovation", "brevets", "etablissements", indicateur, groupe ?? null, ...getSelectionKey(selection)],
    queryFn: () => fetchData<BrevetsEtablissements>(`${BASE_URL}/etablissements?${params}`),
    placeholderData: keepPreviousData,
  });
};
