import { keepPreviousData, useQuery } from "@tanstack/react-query";

import type { Entite, Selection, SourceDonnees } from "./index.ts";
import { ENTITE_NATIONALE, fetchJson } from "./index.ts";

const { VITE_APP_SERVER_URL } = import.meta.env;
const BASE_URL = `${VITE_APP_SERVER_URL}/suivi-recherche/innovation/brevets`;

type Provenance = {
  source_scanr: string | null;
};
type Envelope<T> = { data: T; provenance: Provenance };
export type BrevetsRatio = { denominateur: number; numerateur: number; valeur: number | null };

export type BrevetsMeta = {
  annees: number[];
  annees_provisoires: number[];
  seuils: { familles: number };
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
  nb_dois: number | null;
  nb_familles_reference: number;
  nb_familles_avec_science_reference: number;
  taux_science: BrevetsRatio;
  taux_science_reference: BrevetsRatio;
  intensite_npr: BrevetsRatio | null;
  rsi: BrevetsRatio;
  fiable: boolean;
};

export type BrevetsEvolution = {
  entite_id: string;
  periode: [number, number] | null;
  annees: {
    annee: number;
    nb_familles: number | null;
    nb_familles_avec_science: number | null;
    taux_science: BrevetsRatio | null;
    provisoire: boolean;
  }[];
  sources: SourceDonnees[];
};

export type BrevetsComplementaire = {
  entite_id: string;
  periode: [number, number] | null;
  annees: {
    annee: number;
    ratio: BrevetsRatio | null;
    fiable: boolean | null;
    provisoire: boolean;
  }[];
  sources: SourceDonnees[];
};

export type BrevetsAlignement = {
  entite_id: string;
  annee: number | null;
  provisoire: boolean;
  points: {
    panel: string;
    scientifique: { valeur: number; part: BrevetsRatio; reference: BrevetsRatio };
    technologique: { valeur: number; part: BrevetsRatio; reference: BrevetsRatio };
    fiable: boolean;
  }[];
  sources: SourceDonnees[];
};

export type BrevetsInventeurs = {
  entite_id: string;
  periode: [number, number] | null;
  inventeurs: string[];
  deposants: string[];
  points: { inventeur: string; deposant: string; nombre: number; x: number; y: number }[];
  sources: SourceDonnees[];
};

export type BrevetsTechnologies = {
  entite_id: string;
  annee: number | null;
  points: {
    cpc: string;
    indice: { valeur: number; part: BrevetsRatio; reference: BrevetsRatio };
    croissance: { valeur: number; depart: number; arrivee: number };
    nombre: number;
    fiable: boolean;
  }[];
  sources: SourceDonnees[];
};

export type BrevetsCpc = {
  cpc_code: string;
  nb_familles: number;
  nb_familles_avec_science: number;
  taux_science: BrevetsRatio;
  taux_science_reference: BrevetsRatio;
  intensite_npr: BrevetsRatio | null;
  rsi: BrevetsRatio;
  fiable: boolean;
};

export type BrevetsProfil = {
  entite_id: string;
  periode: [number, number] | null;
  cpc: BrevetsCpc[];
  sources: SourceDonnees[];
};

export type GroupeEtablissement = { code: string; libelle: string; nb: number };
export type BrevetsEtablissements = {
  entite_id: string;
  groupe: string;
  groupe_selection: string | null;
  groupes: GroupeEtablissement[];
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

export const useBrevetsComplementaire = (selection: Selection | null, indicateur: "portee" | "nouveaute" | "publications") =>
  useQuery({
    enabled: Boolean(selection),
    queryKey: ["suivi-recherche", "innovation", "brevets", indicateur, ...getSelectionKey(selection)],
    queryFn: () => fetchData<BrevetsComplementaire>(`${BASE_URL}/${indicateur}?${getParams(selection)}`),
    placeholderData: keepPreviousData,
  });

export const useBrevetsAlignement = (selection: Selection | null) =>
  useQuery({
    enabled: Boolean(selection),
    queryKey: ["suivi-recherche", "innovation", "brevets", "alignement", ...getSelectionKey(selection)],
    queryFn: () => fetchData<BrevetsAlignement>(`${BASE_URL}/alignement?${getParams(selection)}`),
    placeholderData: keepPreviousData,
  });

export const useBrevetsInventeurs = (selection: Selection | null) =>
  useQuery({
    enabled: Boolean(selection),
    queryKey: ["suivi-recherche", "innovation", "brevets", "inventeurs", ...getSelectionKey(selection)],
    queryFn: () => fetchData<BrevetsInventeurs>(`${BASE_URL}/inventeurs?${getParams(selection)}`),
    placeholderData: keepPreviousData,
  });

export const useBrevetsTechnologies = (selection: Selection | null) =>
  useQuery({
    enabled: Boolean(selection),
    queryKey: ["suivi-recherche", "innovation", "brevets", "technologies", ...getSelectionKey(selection)],
    queryFn: () => fetchData<BrevetsTechnologies>(`${BASE_URL}/technologies?${getParams(selection)}`),
    placeholderData: keepPreviousData,
  });

export const useBrevetsProfil = (selection: Selection | null) =>
  useQuery({
    enabled: Boolean(selection),
    queryKey: ["suivi-recherche", "innovation", "brevets", "profil", ...getSelectionKey(selection)],
    queryFn: () => fetchData<BrevetsProfil>(`${BASE_URL}/profil?${getParams(selection)}`),
    placeholderData: keepPreviousData,
  });

export const useBrevetsEtablissements = (selection: Selection | null, groupe?: string) => {
  const params = getParams(selection);
  if (groupe) params.set("groupe", groupe);
  return useQuery({
    enabled: Boolean(selection),
    queryKey: ["suivi-recherche", "innovation", "brevets", "etablissements", groupe ?? null, ...getSelectionKey(selection)],
    queryFn: () => fetchData<BrevetsEtablissements>(`${BASE_URL}/etablissements?${params}`),
    placeholderData: keepPreviousData,
  });
};
