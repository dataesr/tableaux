import { useQuery } from "@tanstack/react-query";

import type { Entite } from "./index.ts";
import { fetchJson } from "./index.ts";

const { VITE_APP_SERVER_URL } = import.meta.env;
const BASE_URL = `${VITE_APP_SERVER_URL}/suivi-recherche/innovation`;

type Envelope<T> = { data: T; provenance: Record<string, unknown> };

export type InnovationMeta = {
  annees: number[];
  brevets_actif: boolean;
  startups_actif: boolean;
};

async function fetchData<T>(url: string): Promise<T> {
  const response = await fetchJson<Envelope<T>>(url);
  return response.data;
}

export const useInnovationMeta = (enabled = true) =>
  useQuery({
    enabled,
    queryKey: ["suivi-recherche", "innovation", "meta"],
    queryFn: () => fetchData<InnovationMeta>(`${BASE_URL}/meta`),
  });

export const useInnovationEntites = (enabled = true) =>
  useQuery({
    enabled,
    queryKey: ["suivi-recherche", "innovation", "entites"],
    queryFn: () => fetchData<Entite[]>(`${BASE_URL}/entites`),
  });
