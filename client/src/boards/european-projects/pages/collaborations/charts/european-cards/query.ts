const { VITE_APP_SERVER_URL } = import.meta.env;

export type CollaborationData = {
  country_code: string;
  country_name_fr: string;
  country_name_en: string;
  total_collaborations: number;
};

export async function getEuropeanCollaborations(
  params: string,
): Promise<CollaborationData[]> {
  if (params === "") {
    return [];
  }

  return fetch(
    `${VITE_APP_SERVER_URL}/european-projects/collaborations/get-collaborations?${params}`,
  ).then((response) => response.json());
}

// Nombre de projets distincts avec au moins un partenaire parmi countriesCollab (codes ISO3)
export async function getEuropeanCollaborationsTotal(
  params: string,
  countriesCollab: string[],
): Promise<{ total_projects: number }> {
  if (params === "" || countriesCollab.length === 0) {
    return { total_projects: 0 };
  }

  return fetch(
    `${VITE_APP_SERVER_URL}/european-projects/collaborations/get-collaborations-total?${params}&countries_collab=${countriesCollab.join(",")}`,
  ).then((response) => response.json());
}
