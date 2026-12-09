import assert from "node:assert/strict";
import { mock, test } from "node:test";

// node --experimental-test-module-mocks --test server/src/routes/boards/suivi-recherche/routes/startups.test.js
const calls = [];
const meta = {
  annees: [2020, 2021],
  annees_provisoires: [2021],
  date_calcul: "2022-01-01",
  source: { dataset: "startups", date_observation: "2022-01-01" },
  bpi: { source: { date_extraction: "2022-01-01" } },
};
const collections = {
  startups_meta: { findOne: async () => meta },
  startups: {
    distinct: async (field, filter) => {
      calls.push({ field, filter });
      return ["012345678", "023456789"];
    },
    find: (filter) => {
      calls.push({ filter });
      return { sort: () => ({ toArray: async () => [
        { annee: 2020, nb_startups: 2, is_deeptech: true, secteur: "Santé", statut_bpi: "rattache", panels_erc_candidats: ["LS1", "LS2"] },
        { annee: 2020, nb_startups: 3, is_deeptech: false, secteur: "Numérique", statut_bpi: "rattache", panels_erc_candidats: ["PE2"] },
        { annee: 2021, nb_startups: 0, is_deeptech: null, secteur: "Non renseigné", statut_bpi: "non_applicable", panels_erc_candidats: [] },
      ] }) };
    },
  },
  entites: {
    distinct: async (_field, filter) => filter.entite_id.$in.filter((id) => id === "012345678"),
    find: (filter) => {
      calls.push({ filter });
      return { sort: () => ({ toArray: async () => [
        { entite_id: "012345678", nom: "Université" },
        { entite_id: "023456789", nom: "Autre établissement" },
      ] }) };
    },
  },
};
mock.module(new URL("../collections.js", import.meta.url), {
  namedExports: { getCollection: async (name) => {
    assert.ok(collections[name], `Collection inattendue : ${name}`);
    return collections[name];
  } },
});
const { default: router } = await import("./startups.js");

async function request(path, query = {}) {
  const handler = router.stack.find((layer) => layer.route?.path === path).route.stack[0].handle;
  let response;
  await handler({ query }, { json: (body) => { response = body; } });
  return response;
}

test("le sélecteur startup joint les ROR des effectifs au registre commun", async () => {
  calls.length = 0;
  const result = await request("/suivi-recherche/innovation/startups/entites");
  assert.deepEqual(calls, [
    { field: "entite_id", filter: { entite_type: "etablissement" } },
    { filter: { entite_type: "etablissement", entite_id: { $in: ["012345678", "023456789"] } } },
  ]);
  assert.equal(result.data.length, 2);
  assert.equal(result.provenance.date_observation, "2022-01-01");
});

test("les panels candidats sont agrégés séparément et conservent leur état provisoire", async () => {
  meta.bpi.infos_entreprises = { source: { date_extraction: "2022-01-01" } };
  collections.startups_panels = {
    find: (filter) => {
      calls.push({ filter });
      return { toArray: async () => [
        { discipline_code: "LS1", nb_startups: 2, statut: "disponible" },
        { discipline_code: "LS1", nb_startups: 1, statut: "provisoire" },
        { discipline_code: "LS2", nb_startups: 2, statut: "disponible" },
      ] };
    },
  };
  try {
    const result = await request("/suivi-recherche/innovation/startups/panels", { domaine: "LS" });
    assert.deepEqual(result.data.panels, [
      { panel: "LS1", nombre: 3, provisoire: true },
      { panel: "LS2", nombre: 2, provisoire: false },
    ]);
    assert.deepEqual(calls.at(-1).filter.discipline_code, { $regex: "^LS" });
    await assert.rejects(
      () => request("/suivi-recherche/innovation/startups/panels", { secteur: "c2FudGU" }),
      /Sector filtering is unavailable/,
    );
  } finally {
    delete meta.bpi.infos_entreprises;
    delete collections.startups_panels;
  }
});

test("l'évolution utilise les effectifs startups sans indicateur_id", async () => {
  calls.length = 0;
  const result = await request("/suivi-recherche/innovation/startups/evolution");
  assert.deepEqual(calls[0].filter, {
    entite_id: { $in: ["FR"] }, entite_type: { $ne: "etablissement_avec_composantes" },
    annee: { $gte: 2020, $lte: 2021 },
  });
  assert.deepEqual(result.data.annees, [
    {
      annee: 2020,
      nb_startups: 5,
      nb_startups_deeptech: 2,
      nb_startups_non_deeptech: 3,
      nb_startups_deeptech_inconnue: 0,
      provisoire: false,
    },
    {
      annee: 2021,
      nb_startups: 0,
      nb_startups_deeptech: 0,
      nb_startups_non_deeptech: 0,
      nb_startups_deeptech_inconnue: 0,
      provisoire: true,
    },
  ]);
});

test("les panels ERC filtrent les effectifs startups en évolution et en profil", async () => {
  const collection = collections.startups;
  const find = collection.find;
  const rows = [
    { annee: 2020, nb_startups: 2, is_deeptech: true, secteur: "Santé", secteur_deeptech: "Biotech",
      statut_bpi: "rattache", panels_erc_candidats: ["LS1", "LS2"] },
    { annee: 2020, nb_startups: 3, is_deeptech: false, secteur: "Numérique", secteur_deeptech: "Non renseigné",
      statut_bpi: "rattache", panels_erc_candidats: ["LS2"] },
  ];
  collection.find = (filter) => ({
    sort: () => ({
      toArray: async () => rows.filter(({ panels_erc_candidats }) =>
        panels_erc_candidats.some((panel) => filter.panels_erc_candidats.$regex
          ? new RegExp(filter.panels_erc_candidats.$regex).test(panel)
          : panel === filter.panels_erc_candidats)),
    }),
  });
  try {
    const evolution = await request("/suivi-recherche/innovation/startups/evolution", { discipline: "LS1" });
    assert.equal(evolution.data.annees[0].nb_startups, 2);

    const profil = await request("/suivi-recherche/innovation/startups/profil", { domaine: "LS" });
    assert.equal(profil.data.secteurs.reduce((total, { nombre }) => total + nombre, 0), 5);
    await assert.rejects(
      () => request("/suivi-recherche/innovation/startups/profil", { domaine: "XX" }),
      /domaine must be one of LS, PE, SH/,
    );
  } finally {
    collection.find = find;
  }
});

test("l'évolution filtre les effectifs par secteur sans distinguer le statut deeptech", async () => {
  const collection = collections.startups;
  const find = collection.find;
  collection.find = () => ({ sort: () => ({ toArray: async () => [
    { annee: 2020, nb_startups: 2, is_deeptech: true, secteur: "Santé", statut_bpi: "rattache" },
    { annee: 2020, nb_startups: 3, is_deeptech: false, secteur: "Santé", statut_bpi: "rattache" },
    { annee: 2020, nb_startups: 4, is_deeptech: false, secteur: "Numérique", statut_bpi: "rattache" },
  ] }) });
  try {
    const result = await request("/suivi-recherche/innovation/startups/evolution", {
      secteur: Buffer.from("Santé", "utf8").toString("base64url"),
    });
    assert.deepEqual(result.data.secteur, {
      code: Buffer.from("Santé", "utf8").toString("base64url"),
      libelle: "Santé",
    });
    assert.equal(result.data.annees[0].nb_startups, 5);
    assert.equal(result.data.annees[0].nb_startups_deeptech, 2);
    assert.equal(result.data.annees[0].nb_startups_non_deeptech, 3);
  } finally {
    collection.find = find;
  }
});

test("l'évolution reste indisponible pour une entité sans effectifs", async () => {
  const collection = collections.startups;
  const find = collection.find;
  collection.find = () => ({ sort: () => ({ toArray: async () => [] }) });
  try {
    const result = await request("/suivi-recherche/innovation/startups/evolution");
    assert.ok(result.data.annees.every(({ nb_startups, nb_startups_deeptech }) =>
      nb_startups === null && nb_startups_deeptech === null));
  } finally {
    collection.find = find;
  }
});

test("l'évolution distingue les statuts deeptech inconnus des non-deeptech", async () => {
  const collection = collections.startups;
  const find = collection.find;
  collection.find = () => ({ sort: () => ({ toArray: async () => [
    { annee: 2020, nb_startups: 4, is_deeptech: null, secteur: "Santé", statut_bpi: "rattache" },
  ] }) });
  try {
    const result = await request("/suivi-recherche/innovation/startups/evolution");
    assert.deepEqual(result.data.annees[0], {
      annee: 2020,
      nb_startups: 4,
      nb_startups_deeptech: 0,
      nb_startups_non_deeptech: 0,
      nb_startups_deeptech_inconnue: 4,
      provisoire: false,
    });
  } finally {
    collection.find = find;
  }
});

test("évolution et profil sélectionnent une seule vue d'établissement", async () => {
  const collection = collections.startups;
  const find = collection.find;
  const rows = [
    { entite_id: "012345678", entite_type: "etablissement", annee: 2020, nb_startups: 2, is_deeptech: true,
      secteur: "Santé", secteur_deeptech: "Biotech", statut_bpi: "rattache" },
    { entite_id: "012345678", entite_type: "etablissement_avec_composantes", annee: 2020, nb_startups: 5, is_deeptech: true,
      secteur: "Santé", secteur_deeptech: "Biotech", statut_bpi: "rattache" },
    { entite_id: "023456789", entite_type: "etablissement", annee: 2020, nb_startups: 3, is_deeptech: true,
      secteur: "Santé", secteur_deeptech: "Biotech", statut_bpi: "rattache" },
  ];
  collection.find = (filter) => ({
    sort: () => ({ toArray: async () => rows.filter((row) => {
      const matches = (match) => match.entite_id.$in.includes(row.entite_id)
        && (typeof match.entite_type === "string" ? row.entite_type === match.entite_type : row.entite_type !== match.entite_type.$ne);
      return filter.$or ? filter.$or.some(matches) : matches(filter);
    }) }),
  });
  try {
    const query = { ror_id: "012345678" };
    for (const endpoint of ["evolution", "profil"]) {
      const seul = (await request(`/suivi-recherche/innovation/startups/${endpoint}`, query)).data;
      const avec = (await request(`/suivi-recherche/innovation/startups/${endpoint}`, { ...query, include_components: "true" })).data;
      assert.equal(endpoint === "evolution" ? seul.annees[0].nb_startups : seul.secteurs[0].nombre, 2);
      assert.equal(endpoint === "evolution" ? avec.annees[0].nb_startups : avec.secteurs[0].nombre, 5);
      const sansComposantes = (await request(`/suivi-recherche/innovation/startups/${endpoint}`, {
        ror_id: "023456789", include_components: "true",
      })).data;
      assert.equal(endpoint === "evolution" ? sansComposantes.annees[0].nb_startups : sansComposantes.secteurs[0].nombre, 3);
      await assert.rejects(() => request(`/suivi-recherche/innovation/startups/${endpoint}`, { include_components: "oui" }), /include_components/);
    }
  } finally {
    collection.find = find;
  }
});
