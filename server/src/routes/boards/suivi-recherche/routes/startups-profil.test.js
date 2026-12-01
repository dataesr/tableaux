import assert from "node:assert/strict";
import { mock, test } from "node:test";

const meta = {
  annees: [2020, 2021], annees_provisoires: [2021], date_calcul: "2022-01-01",
  source: { dataset: "startups", date_observation: "2022-01-01" },
  bpi: { source: { date_extraction: "2022-01-01" }, controles: { dates_observation: ["2022-01-01"] } },
};
let rows = [];
mock.module(new URL("../collections.js", import.meta.url), {
  namedExports: { getCollection: async (name) => {
    if (name === "startups_meta") return { findOne: async () => meta };
    assert.equal(name, "startups");
    return { find: () => ({ sort: () => ({ toArray: async () => rows }) }) };
  } },
});
const { default: router } = await import("./innovation.js");
const handler = router.stack.find((layer) => layer.route?.path.endsWith("/profil")).route.stack[0].handle;

async function request(query = {}) {
  let response;
  await handler({ query }, { json: (body) => { response = body; } });
  return response.data;
}

test("le profil regroupe les créations et préserve les statuts inconnus", async () => {
  rows = [
    { annee: 2020, nb_startups: 2,
      secteur: "Santé", secteur_deeptech: "Biotech", statut_bpi: "rattache", is_deeptech: true },
    { annee: 2020, nb_startups: 1,
      secteur: "Non renseigné", secteur_deeptech: "Non renseigné", statut_bpi: "absent", is_deeptech: null },
    { annee: 2021, nb_startups: 0,
      secteur: "Non renseigné", secteur_deeptech: "Non renseigné", statut_bpi: "non_applicable", is_deeptech: null },
  ];
  const data = await request();
  assert.deepEqual(data.secteurs, [
    { libelle: "Santé", nombre: 2, part: { valeur: 2 / 3, numerateur: 2, denominateur: 3 } },
    { libelle: "Absent de BPI", nombre: 1, part: { valeur: 1 / 3, numerateur: 1, denominateur: 3 } },
  ]);
  assert.deepEqual(data.secteurs_disponibles.map(({ libelle }) => libelle), ["Absent de BPI", "Santé"]);
  assert.deepEqual(data.secteurs_deeptech, [
    { libelle: "Biotech", nombre: 2, part: { valeur: 2 / 3, numerateur: 2, denominateur: 3 } },
    { libelle: "Classification deeptech non renseignée", nombre: 1, part: { valeur: 1 / 3, numerateur: 1, denominateur: 3 } },
  ]);
  assert.equal(data.secteur, null);
  assert.deepEqual(data.dates_bpi, ["2022-01-01"]);
});

test("le profil retourne les secteurs disponibles et filtre le graphique choisi", async () => {
  rows = [
    { annee: 2020, nb_startups: 2, secteur: "Santé", secteur_deeptech: "Biotech", statut_bpi: "rattache", is_deeptech: true },
    { annee: 2020, nb_startups: 3, secteur: "Santé", secteur_deeptech: "Medtech", statut_bpi: "rattache", is_deeptech: true },
    { annee: 2020, nb_startups: 5, secteur: "Santé", secteur_deeptech: "Non renseigné", statut_bpi: "rattache", is_deeptech: false },
    { annee: 2020, nb_startups: 1, secteur: "Santé", secteur_deeptech: "Non renseigné", statut_bpi: "rattache", is_deeptech: true },
    { annee: 2020, nb_startups: 2, secteur: "Santé", secteur_deeptech: "Biotech", statut_bpi: "rattache", is_deeptech: null },
    { annee: 2020, nb_startups: 4, secteur: "Numérique", secteur_deeptech: "E-santé", statut_bpi: "rattache", is_deeptech: true },
  ];
  const data = await request({ secteur: Buffer.from("Santé", "utf8").toString("base64url") });
  assert.deepEqual(data.secteur, {
    code: Buffer.from("Santé", "utf8").toString("base64url"),
    libelle: "Santé",
  });
  assert.deepEqual(data.secteurs_disponibles.map(({ libelle }) => libelle), ["Numérique", "Santé"]);
  assert.deepEqual(data.secteurs, [
    { libelle: "Santé", nombre: 13, part: { valeur: 1, numerateur: 13, denominateur: 13 } },
  ]);
  assert.deepEqual(data.secteurs_deeptech, [
    { libelle: "Non deeptech", nombre: 5, part: { valeur: 5 / 13, numerateur: 5, denominateur: 13 } },
    { libelle: "Medtech", nombre: 3, part: { valeur: 3 / 13, numerateur: 3, denominateur: 13 } },
    { libelle: "Biotech", nombre: 2, part: { valeur: 2 / 13, numerateur: 2, denominateur: 13 } },
    { libelle: "Classification deeptech non renseignée", nombre: 2, part: { valeur: 2 / 13, numerateur: 2, denominateur: 13 } },
    { libelle: "Secteur deeptech non renseigné", nombre: 1, part: { valeur: 1 / 13, numerateur: 1, denominateur: 13 } },
  ]);
});

test("le profil sectoriel ne dépend pas des données d'incubateur", async () => {
  rows = [{
    annee: 2020, nb_startups: 1, secteur: "Santé", secteur_deeptech: "Biotech",
    statut_bpi: "rattache", is_deeptech: true,
  }];
  const data = await request();
  assert.deepEqual(data.secteurs, [
    { libelle: "Santé", nombre: 1, part: { valeur: 1, numerateur: 1, denominateur: 1 } },
  ]);
});

test("une sélection sans données reste vide", async () => {
  rows = [];
  const data = await request({ ror_id: "035xkbk20" });
  assert.deepEqual(data.secteurs, []);
});
