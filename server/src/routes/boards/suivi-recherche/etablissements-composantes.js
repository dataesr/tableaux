import { BadRequestError } from "../../../commons/errors/index.js";
import { getCollection } from "./collections.js";

// Vues des établissements hors bibliométrie (contrat de données d'athena, §1 « Vue avec composantes »).
// Un établissement qui a des établissements composantes (entites.composantes_scanr : PSL avec l'ENS, l'EPHE, l'ESPCI…)
// a deux séries de lignes au même grain dans erc_effectifs, anr_effectifs, prix_effectifs, viviers_effectifs, startups… :
//   etablissement                   l'établissement seul (vue par défaut) ;
//   etablissement_avec_composantes  l'établissement et ses établissements composantes, comme la case « Vision consolidée
//                                   avec ses établissements composantes » du tableau de bord Financements par AAP.
// Les deux vues ne s'additionnent jamais : chaque requête choisit la vue de chaque établissement.
export const AVEC_COMPOSANTES = "etablissement_avec_composantes";

// `include_components` (plugins/tableaux/reference/url-parameters.md) : `true` ou `false` ; absent = false
export function parseIncludeComponents(value) {
  if (value === undefined) return false;
  if (value !== "true" && value !== "false") throw new BadRequestError("include_components must be true or false");
  return value === "true";
}

// Établissements de `entiteIds` comptés avec leurs composantes : ceux qui en ont, quand la vue est demandée
export async function getEtablissementsConsolides(entiteIds, avecComposantes) {
  if (!avecComposantes) return [];
  return (await getCollection("entites"))
    .distinct("entite_id", { entite_id: { $in: entiteIds }, "composantes_scanr.0": { $exists: true } });
}

// Filtre `$match` des lignes des entités `entiteIds` (pays, MONDE, établissements) : chaque établissement seul, ou, avec
// `avecComposantes`, avec ses établissements composantes s'il en a ; un pays et MONDE n'ont qu'une vue.
export async function matchEntites(entiteIds, avecComposantes) {
  const ids = [...new Set(entiteIds)];
  const consolides = await getEtablissementsConsolides(ids, avecComposantes);
  const seuls = { entite_id: { $in: ids.filter((id) => !consolides.includes(id)) }, entite_type: { $ne: AVEC_COMPOSANTES } };
  if (consolides.length === 0) return seuls;
  return { $or: [seuls, { entite_id: { $in: consolides }, entite_type: AVEC_COMPOSANTES }] };
}
