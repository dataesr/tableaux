import express from "express";

import { NotFoundError } from "../../../../commons/errors/index.js";
import { getCollection } from "../collections.js";
import { AVEC_COMPOSANTES } from "../etablissements-composantes.js";

const router = new express.Router();

// Union des établissements présents dans au moins un des jeux du volet Innovation (startups, brevets).
// Tolère l'absence d'un jeu non encore activé dans /admin/suivi-recherche.
async function getOptionalRors(collectionName) {
  try {
    const col = await getCollection(collectionName);
    return await col.distinct("entite_id", { entite_type: { $in: ["etablissement", AVEC_COMPOSANTES] } });
  } catch (error) {
    if (error instanceof NotFoundError) return null;
    throw error;
  }
}

async function getOptionalMeta(collectionName) {
  try {
    const meta = await (await getCollection(collectionName)).findOne({}, { projection: { _id: 0, annees: 1 } });
    return meta?.annees ?? null;
  } catch (error) {
    if (error instanceof NotFoundError) return null;
    throw error;
  }
}

async function getOptionalPatentYears() {
  try {
    const years = await (await getCollection("brevets_science"))
      .distinct("annee", { entite_id: "FR", perimetre: "toutes_cpc" });
    return years.filter(Number.isInteger);
  } catch (error) {
    if (error instanceof NotFoundError) return null;
    throw error;
  }
}

router.route("/suivi-recherche/innovation/meta").get(async (_req, res) => {
  const [startupsYears, patentYears] = await Promise.all([
    getOptionalMeta("startups_meta"),
    getOptionalPatentYears(),
  ]);
  if (startupsYears === null && patentYears === null) {
    throw new NotFoundError("No Innovation dataset is currently active for suivi-recherche");
  }
  const annees = [...new Set([...(startupsYears ?? []), ...(patentYears ?? [])])].sort((a, b) => a - b);
  res.json({
    data: {
      annees,
      startups_actif: startupsYears !== null,
      brevets_actif: patentYears !== null,
    },
    provenance: {},
  });
});

router.route("/suivi-recherche/innovation/entites").get(async (_req, res) => {
  const [startupsRors, brevetsRors] = await Promise.all([
    getOptionalRors("startups"),
    getOptionalRors("brevets_science"),
  ]);
  if (startupsRors === null && brevetsRors === null) {
    throw new NotFoundError("No Innovation dataset is currently active for suivi-recherche");
  }
  const rors = [...new Set([...(startupsRors ?? []), ...(brevetsRors ?? [])])];
  const data = await (await getCollection("entites"))
    .find(
      { entite_type: "etablissement", entite_id: { $in: rors } },
      { projection: { _id: 0, entite_id: 1, entite_type: 1, nom: 1, sigle: 1, ville: 1, recherche: 1, composantes_scanr: 1 } },
    )
    .sort({ nom: 1 })
    .toArray();
  const composantesIds = [...new Set(data.flatMap(({ composantes_scanr: ids }) => ids ?? []))];
  const composantes = await (await getCollection("entites"))
    .find({ entite_id: { $in: composantesIds } }, { projection: { _id: 0, entite_id: 1, nom: 1 } })
    .toArray();
  const noms = new Map(composantes.map(({ entite_id, nom }) => [entite_id, nom]));
  res.json({
    data: data.map(({ composantes_scanr: ids, ...entite }) => {
      const composantes = (ids ?? []).filter((id) => noms.has(id)).map((id) => ({ entite_id: id, nom: noms.get(id) }));
      return composantes.length ? { ...entite, composantes } : entite;
    }),
    provenance: {
      startups_actif: startupsRors !== null,
      brevets_actif: brevetsRors !== null,
    },
  });
});

export default router;
