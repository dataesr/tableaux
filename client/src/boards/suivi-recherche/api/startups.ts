import { keepPreviousData, useQuery } from "@tanstack/react-query";

import type { Entite, Selection, SourceDonnees } from "./index.ts";
import { ENTITE_NATIONALE, fetchJson } from "./index.ts";

const { VITE_APP_SERVER_URL } = import.meta.env;
const BASE_URL = `${VITE_APP_SERVER_URL}/suivi-recherche/innovation/startups`;

type Provenance = {
  date_calcul: string;
  date_observation: string | null;
  empreinte_sha256: string | null;
};

type Envelope<T> = { data: T; provenance: Provenance };
export type SecteurOption = { code: string; libelle: string };

export type StartupsMeta = {
  annees: number[];
  annees_provisoires: number[];
  date_observation: string | null;
  controles: {
    nb_siren_comptes: number;
    nb_siren_sans_ror_resolu: number;
    nb_sirets_ambigus: number;
    nb_sirets_distincts: number;
    nb_sirets_non_resolus: number;
    nb_sirets_rattaches_unique: number;
  };
  methode: string[];
  sources: SourceDonnees[];
};

export type StartupsEvolution = {
  annees: {
    annee: number;
    nb_startups: number | null;
    nb_startups_deeptech: number | null;
    nb_startups_non_deeptech: number | null;
    nb_startups_deeptech_inconnue: number | null;
    provisoire: boolean;
  }[];
  entite_id: string;
  periode: [number, number] | null;
  secteur: SecteurOption | null;
  sources: SourceDonnees[];
};

export type StartupsProfil = {
  entite_id: string;
  periode: [number, number] | null;
  secteur: SecteurOption | null;
  secteurs_disponibles: SecteurOption[];
  secteurs: StartupsProfilRepartition[];
  secteurs_deeptech: StartupsProfilRepartition[];
  dates_bpi: string[];
  sources: SourceDonnees[];
};

export type StartupsProfilRepartition = {
  libelle: string;
  nombre: number;
  part: { valeur: number; numerateur: number; denominateur: number };
};

export type StartupsPanels = {
  entite_id: string;
  periode: [number, number] | null;
  panels: { panel: string; nombre: number; provisoire: boolean }[];
  sources: SourceDonnees[];
};

async function fetchData<T>(url: string): Promise<T> {
  const response = await fetchJson<Envelope<T>>(url);
  return response.data;
}

export const useStartupsMeta = (enabled = true) =>
  useQuery({
    enabled,
    queryKey: ["suivi-recherche", "innovation", "startups", "meta"],
    queryFn: () => fetchData<StartupsMeta>(`${BASE_URL}/meta`),
  });

export const useStartupsEntites = (enabled = true) =>
  useQuery({
    enabled,
    queryKey: ["suivi-recherche", "innovation", "startups", "entites"],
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

export const useStartupsEvolution = (selection: Selection | null) =>
  useQuery({
    enabled: Boolean(selection),
    queryKey: ["suivi-recherche", "innovation", "startups", "evolution", ...getSelectionKey(selection)],
    queryFn: () => fetchData<StartupsEvolution>(`${BASE_URL}/evolution?${getParams(selection)}`),
    placeholderData: keepPreviousData,
  });

export const useStartupsProfil = (selection: Selection | null) =>
  useQuery({
    enabled: Boolean(selection),
    queryKey: ["suivi-recherche", "innovation", "startups", "profil", ...getSelectionKey(selection)],
    queryFn: () => fetchData<StartupsProfil>(`${BASE_URL}/profil?${getParams(selection)}`),
    placeholderData: keepPreviousData,
  });

export const useStartupsPanels = (selection: Selection | null) =>
  useQuery({
    enabled: Boolean(selection),
    queryKey: ["suivi-recherche", "innovation", "startups", "panels", ...getSelectionKey(selection)],
    queryFn: () => fetchData<StartupsPanels>(`${BASE_URL}/panels?${getParams(selection)}`),
    placeholderData: keepPreviousData,
  });
