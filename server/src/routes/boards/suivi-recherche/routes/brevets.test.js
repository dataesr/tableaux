import assert from "node:assert/strict";
import { mock, test } from "node:test";

const annees = [2019, 2020, 2021, 2022];
const meta = {
  source_scanr: { date_extraction: "2026-01-02" },
  openalex: { snapshot: "2026-01-01" },
  controles: { familles_france_avec_date: 100 },
  methode: ["Les indicateurs sont provisoires."],
};
const scienceRows = [
  { entite_id: "FR", annee: 2020, cpc_code: null, perimetre: "toutes_cpc", nb_familles: 100, nb_familles_avec_science: 20, nb_dois: 30, nb_familles_reference: 100, nb_familles_avec_science_reference: 20 },
  { entite_id: "FR", annee: 2021, cpc_code: null, perimetre: "toutes_cpc", nb_familles: 200, nb_familles_avec_science: 80, nb_dois: 120, nb_familles_reference: 200, nb_familles_avec_science_reference: 40 },
  { entite_id: "FR", annee: 2022, cpc_code: null, perimetre: "toutes_cpc", nb_familles: 100, nb_familles_avec_science: 50, nb_dois: 80, nb_familles_reference: 100, nb_familles_avec_science_reference: 20 },
  { entite_id: "012345678", annee: 2020, cpc_code: null, perimetre: "toutes_cpc", nb_familles: 40, nb_familles_avec_science: 10, nb_dois: 12, nb_familles_reference: 100, nb_familles_avec_science_reference: 20 },
  { entite_id: "012345678", annee: 2021, cpc_code: null, perimetre: "toutes_cpc", nb_familles: 50, nb_familles_avec_science: 20, nb_dois: 25, nb_familles_reference: 100, nb_familles_avec_science_reference: 20 },
  { entite_id: "012345678", annee: 2020, cpc_code: "A61K", perimetre: "sous_classe_cpc", nb_familles: 30, nb_familles_avec_science: 9, nb_dois: 12, nb_familles_reference: 100, nb_familles_avec_science_reference: 20 },
  { entite_id: "012345678", annee: 2021, cpc_code: "A61K", perimetre: "sous_classe_cpc", nb_familles: 10, nb_familles_avec_science: 1, nb_dois: 2, nb_familles_reference: 200, nb_familles_avec_science_reference: 40 },
];
const details = [
  ...[2019, 2020, 2021, 2022].map((annee) => ({
    entite_id: "012345678",
    annee,
    annee_publication: annee,
    discipline_code: "LS1",
    nb_dois: 30,
    nb_dois_oa: annee === 2020 ? 6 : 12,
    reference_nb_total: 100,
    reference_nb_oa: 40,
  })),
  {
    entite_id: "012345678",
    annee: 2020,
    annee_publication: 2020,
    discipline_code: "PE1",
    nb_dois: 10,
    nb_dois_oa: 8,
    reference_nb_total: 100,
    reference_nb_oa: 50,
  },
];
const scienceQueries = [];
const detailQueries = [];

function matchesId(row, selector) {
  return typeof selector === "string" ? row.entite_id === selector : selector.$in.includes(row.entite_id);
}

function matchesDiscipline(row, selector) {
  if (!selector) return true;
  return typeof selector === "string" ? row.discipline_code === selector : selector.$regex.test(row.discipline_code);
}

function rowsFor(collection, filter) {
  const rows = collection === "brevets_science" ? scienceRows : details;
  const matchesEntity = (row, match) => matchesId(row, match.entite_id)
    && (typeof match.entite_type === "string"
      ? row.entite_type === match.entite_type
      : row.entite_type !== match.entite_type.$ne);
  return rows.filter((row) =>
    (filter.$or ? filter.$or.some((match) => matchesEntity(row, match)) : matchesEntity(row, filter))
    && (!filter.perimetre || row.perimetre === filter.perimetre)
    && (!filter.cpc_code || filter.cpc_code.$ne === null && row.cpc_code !== null)
    && (!filter.annee || row.annee >= filter.annee.$gte && row.annee <= filter.annee.$lte)
    && matchesDiscipline(row, filter.discipline_code));
}

const entiteRows = [
  { entite_id: "012345678", entite_type: "etablissement", nom: "Université A", sigle: "UA", categorie: "Université", selecteur: true, groupe_etablissement: "universites" },
  { entite_id: "023456789", entite_type: "etablissement", nom: "Université B", sigle: "UB", categorie: "Université", selecteur: true, groupe_etablissement: "universites" },
];

mock.module(new URL("../collections.js", import.meta.url), {
  namedExports: {
    getCollection: async (name) => {
      if (name === "brevets_meta") return { findOne: async () => meta };
      if (name === "brevets_science") {
        return {
          distinct: async (_field, filter) => filter.entite_id === "FR" ? annees : ["012345678"],
          find: (filter, options) => {
            scienceQueries.push({ ...filter, projection: options.projection });
            return { toArray: async () => rowsFor(name, filter) };
          },
        };
      }
      if (name === "brevets_oa_detail") {
        return {
          find: (filter, options) => {
            detailQueries.push({ ...filter, projection: options.projection });
            return { toArray: async () => rowsFor(name, filter) };
          },
        };
      }
      if (name === "biblio_disciplines") {
        return {
          find: () => ({
            toArray: async () => [
              { discipline_code: "LS1", discipline_nom: "LS1 label", domaine_code: "LS", domaine_nom: "Sciences de la vie" },
              { discipline_code: "PE1", discipline_nom: "PE1 label", domaine_code: "PE", domaine_nom: "Sciences physiques" },
            ],
          }),
        };
      }
      assert.equal(name, "entites");
      return {
        distinct: async (_field, filter) => filter.entite_id.$in.filter((id) => id === "012345678"),
        find: (filter) => ({
          sort: () => ({ toArray: async () => entiteRows.filter(({ entite_type, entite_id }) =>
            entite_type === filter.entite_type && filter.entite_id.$in.includes(entite_id)) }),
          toArray: async () => entiteRows.filter(({ selecteur, entite_type }) => selecteur && entite_type === filter.entite_type),
        }),
      };
    },
  },
});

const { default: router } = await import("./brevets.js");

async function request(path, query = {}) {
  const handler = router.stack.find((layer) => layer.route?.path === path).route.stack[0].handle;
  let response;
  await handler({ query }, { json: (body) => { response = body; } });
  return response;
}

test("les métadonnées dérivent les années provisoires et exposent seuils, méthode et sources", async () => {
  const result = await request("/suivi-recherche/innovation/brevets/meta");
  assert.deepEqual(result.data.annees, annees);
  assert.deepEqual(result.data.annees_provisoires, [2021, 2022]);
  assert.deepEqual(result.data.seuils, { familles: 20, dois: 20 });
  assert.equal(result.data.sources[0].libelle, "scanR — brevets (export dénormalisé)");
});

test("les filtres de période invalides sont rejetés", async () => {
  await assert.rejects(
    () => request("/suivi-recherche/innovation/brevets/indicateurs", { year_min: "2022", year_max: "2020" }),
    /year_min must be lower than or equal to year_max/,
  );
});

test("le NOAI de la carte utilise la dernière année consolidée sans moyenner les années", async () => {
  const result = await request("/suivi-recherche/innovation/brevets/indicateurs", {
    ror_id: "012345678", year_min: "2019", year_max: "2022",
  });
  assert.equal(result.data.annee_noai, 2020);
  assert.equal(result.data.disponible, true);
  assert.equal(result.data.provisoire_noai, false);
  assert.equal(result.data.noai.valeur, 0.8235294117647058);
  assert.equal(result.data.noai.numerateur, 0.35);
  assert.equal(result.data.noai.denominateur, 0.425);
  assert.equal(result.data.taux_oa_noai.valeur, 0.35);
  assert.equal(result.data.taux_oa_noai.numerateur, 14);
  assert.equal(result.data.taux_oa_noai.denominateur, 40);
  assert.deepEqual(result.data.taux_science, { valeur: 0.3333333333333333, numerateur: 30, denominateur: 90 });
});

test("les indicateurs distinguent une sélection sans données de brevet d'un zéro observé", async () => {
  const result = await request("/suivi-recherche/innovation/brevets/indicateurs", {
    ror_id: "023456789", year_min: "2020", year_max: "2021",
  });
  assert.equal(result.data.disponible, false);
  scienceRows.push({ ...scienceRows[0], entite_id: "023456789", nb_familles: 0, nb_familles_avec_science: 0 });
  try {
    const zero = await request("/suivi-recherche/innovation/brevets/indicateurs", {
      ror_id: "023456789", year_min: "2020", year_max: "2021",
    });
    assert.equal(zero.data.disponible, true);
    assert.equal(zero.data.nb_familles, 0);
  } finally {
    scienceRows.pop();
  }
});

test("le filtre discipline s'applique au NOAI et pas aux indicateurs de familles", async () => {
  detailQueries.length = 0;
  const result = await request("/suivi-recherche/innovation/brevets/indicateurs", {
    ror_id: "012345678", year_min: "2020", year_max: "2020", discipline: "LS1",
  });
  assert.equal(detailQueries[0].discipline_code, "LS1");
  assert.equal(result.data.filtre_discipline_applique, true);
  assert.equal(result.data.nb_familles, 40);
  assert.equal(result.data.taux_oa_noai.denominateur, 30);
  assert.equal(result.data.noai.valeur, 0.5);
  assert.equal(result.data.noai.denominateur, 0.4);
});

test("le profil CPC agrège les effectifs avant de calculer les taux et le RSI", async () => {
  const result = await request("/suivi-recherche/innovation/brevets/profil", {
    ror_id: "012345678", year_min: "2020", year_max: "2021",
  });
  assert.equal(result.data.cpc[0].cpc_code, "A61K");
  assert.deepEqual(result.data.cpc[0].taux_science, { valeur: 0.25, numerateur: 10, denominateur: 40 });
  assert.equal(result.data.cpc[0].rsi.valeur, 1.25);
  assert.equal(result.data.disciplines.length, 2);
  assert.equal(result.data.domaines.length, 2);
});

test("la matrice établissements conserve les identifiants pour calculer chaque point", async () => {
  const result = await request("/suivi-recherche/innovation/brevets/etablissements", {
    year_min: "2020", year_max: "2021",
  });
  assert.deepEqual(result.data.points.map(({ entite_id, focus }) => ({ entite_id, focus })), [
    { entite_id: "012345678", focus: false },
  ]);
  assert.deepEqual(scienceQueries.at(-1).entite_id, { $in: ["012345678", "023456789"] });
  assert.equal(scienceQueries.at(-1).projection.entite_id, 1);
  assert.equal(detailQueries.at(-1).projection.entite_id, 1);
});

test("les vues de brevets sélectionnent les séries consolidées sans les additionner", async () => {
  const consolidatedScience = scienceRows.filter((row) => row.entite_id === "012345678")
    .map((row) => ({ ...row, entite_type: "etablissement_avec_composantes", nb_familles: row.nb_familles * 2 }));
  const consolidatedDetails = details.filter((row) => row.entite_id === "012345678")
    .map((row) => ({ ...row, entite_type: "etablissement_avec_composantes", nb_dois: row.nb_dois * 2, nb_dois_oa: row.nb_dois_oa * 2 }));
  scienceRows.push(...consolidatedScience);
  details.push(...consolidatedDetails);
  try {
    const query = { ror_id: "012345678", year_min: "2020", year_max: "2021" };
    const base = "/suivi-recherche/innovation/brevets";
    const seul = await request(`${base}/indicateurs`, query);
    const consolide = await request(`${base}/indicateurs`, { ...query, include_components: "true" });
    assert.equal(seul.data.nb_familles, 90);
    assert.equal(consolide.data.nb_familles, 180);
    const evolution = await request(`${base}/evolution`, { ...query, include_components: "true" });
    assert.equal(evolution.data.annees[0].nb_familles, 80);
    const profil = await request(`${base}/profil`, { ...query, include_components: "true" });
    assert.equal(profil.data.cpc[0].nb_familles, 80);
    assert.equal(profil.data.disciplines.find(({ discipline_code }) => discipline_code === "LS1").nb_dois, 120);
    const matrice = await request(`${base}/etablissements`, { ...query, include_components: "true" });
    assert.equal(matrice.data.points[0].avec_composantes, true);
    assert.equal(matrice.data.points[0].taille, 100);
    await assert.rejects(() => request(`${base}/indicateurs`, { include_components: "oui" }), /include_components/);
  } finally {
    scienceRows.splice(-consolidatedScience.length);
    details.splice(-consolidatedDetails.length);
  }
});
