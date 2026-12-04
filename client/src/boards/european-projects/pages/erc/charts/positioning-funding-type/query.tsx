const { VITE_APP_SERVER_URL } = import.meta.env;

export interface CountryData {
  country_code: string;
  country_name_fr: string;
  country_name_en: string;
  total_funding_project: number;
  total_funding_entity: number;
  total_involved: number;
  total_pi: number;
  total_projects: number;
}

export interface SynthesisData {
  total_funding_project: number;
  total_funding_entity: number;
  total_involved: number;
  total_pi: number;
  countries: CountryData[];
}

export interface PositioningByFundingTypeData {
  successful: SynthesisData | null;
  evaluated: SynthesisData | null;
}

export interface Destination {
  destination_code: string;
  destination_name_en: string;
  destination_sort: number;
}

// Supprimer le filtre country_code pour avoir tous les pays
const removeCountryCode = (params: string) =>
  params
    .split("&")
    .filter((p) => !p.startsWith("country_code="))
    .join("&");

export async function getData(params: string): Promise<PositioningByFundingTypeData> {
  if (params === "") {
    return { successful: null, evaluated: null };
  }

  return fetch(`${VITE_APP_SERVER_URL}/european-projects/erc/synthesis?${removeCountryCode(params)}`).then((r) => r.json());
}

// Liste des types de financement ERC, lue dans la route existante synthesis-by-destination
// (destination_code / destination_name_en), triée par destination_sort
export async function getDestinations(params: string): Promise<Destination[]> {
  const data: Destination[] = await fetch(`${VITE_APP_SERVER_URL}/european-projects/erc/synthesis-by-destination?${removeCountryCode(params)}`).then((r) => r.json());
  return [...data].sort((a, b) => a.destination_sort - b.destination_sort);
}