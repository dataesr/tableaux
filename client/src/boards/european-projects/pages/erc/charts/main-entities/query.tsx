const { VITE_APP_SERVER_URL } = import.meta.env;

export interface ErcEntityData {
  name: string;
  acronym: string | null;
  total_fund_eur: number;
  total_projects: number;
  total_pi: number;
}

export interface ErcMainEntitiesData {
  total_fund_eur: number;
  total_projects: number;
  total_pi: number;
  list: ErcEntityData[];
}

export async function getData(params: string): Promise<ErcMainEntitiesData> {
  if (!params) return { total_fund_eur: 0, total_projects: 0, total_pi: 0, list: [] };
  return fetch(`${VITE_APP_SERVER_URL}/european-projects/erc/main-entities?${params}`).then((r) => r.json());
}

export async function getAllData(params: string): Promise<ErcMainEntitiesData> {
  if (!params) return { total_fund_eur: 0, total_projects: 0, total_pi: 0, list: [] };
  return fetch(`${VITE_APP_SERVER_URL}/european-projects/erc/main-entities?${params}&limit=all`).then((r) => r.json());
}