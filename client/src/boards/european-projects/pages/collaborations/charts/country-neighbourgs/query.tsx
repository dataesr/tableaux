const { VITE_APP_SERVER_URL } = import.meta.env;

export async function getCollaborations(params: string) {
  if (params === "") {
    return [];
  }
  return fetch(`${VITE_APP_SERVER_URL}/european-projects/collaborations/get-collaborations?${params}`).then((response) => response.json());
}

// Nombre de projets distincts en collaboration
// countriesCollab (optionnel) : limite aux projets avec au moins un partenaire parmi ces pays (codes ISO3)
export async function getCollaborationsTotal(params: string, countriesCollab?: string[]): Promise<{ total_projects: number }> {
  if (params === "") {
    return { total_projects: 0 };
  }
  const countriesParam = countriesCollab?.length ? `&countries_collab=${countriesCollab.join(",")}` : "";
  return fetch(`${VITE_APP_SERVER_URL}/european-projects/collaborations/get-collaborations-total?${params}${countriesParam}`).then((response) =>
    response.json()
  );
}