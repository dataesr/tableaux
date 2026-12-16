import assert from "node:assert/strict";
import { mock, test } from "node:test";

const annees = [2019, 2020, 2021, 2022];
const meta = {
  source_scanr: { date_extraction: "2026-01-02" },
  controles: { familles_france_avec_date: 100 },
  methode: ["Les indicateurs sont provisoires."],
};
const scienceRows = [
  { entite_id: "FR", annee: 2020, cpc_code: null, perimetre: "toutes_cpc", panels_erc_candidats: ["LS1", "PE2"], nb_familles: 100, nb_familles_avec_science: 20, nb_dois: 30, nb_familles_reference: 100, nb_familles_avec_science_reference: 20 },
  { entite_id: "FR", annee: 2021, cpc_code: null, perimetre: "toutes_cpc", panels_erc_candidats: ["PE2"], nb_familles: 200, nb_familles_avec_science: 80, nb_dois: 120, nb_familles_reference: 200, nb_familles_avec_science_reference: 40 },
  { entite_id: "FR", annee: 2022, cpc_code: null, perimetre: "toutes_cpc", panels_erc_candidats: ["SH1"], nb_familles: 100, nb_familles_avec_science: 50, nb_dois: 80, nb_familles_reference: 100, nb_familles_avec_science_reference: 20 },
  { entite_id: "012345678", annee: 2020, cpc_code: null, perimetre: "toutes_cpc", panels_erc_candidats: ["LS1", "PE2"], nb_familles: 40, nb_familles_avec_science: 10, nb_dois: 12, nb_familles_reference: 100, nb_familles_avec_science_reference: 20 },
  { entite_id: "012345678", annee: 2021, cpc_code: null, perimetre: "toutes_cpc", panels_erc_candidats: ["PE2"], nb_familles: 50, nb_familles_avec_science: 20, nb_dois: 25, nb_familles_reference: 100, nb_familles_avec_science_reference: 20 },
  { entite_id: "012345678", annee: 2020, cpc_code: "A61K", perimetre: "sous_classe_cpc", panels_erc_candidats: ["LS1", "PE2"], nb_familles: 30, nb_familles_avec_science: 9, nb_dois: 12, nb_familles_reference: 100, nb_familles_avec_science_reference: 20 },
  { entite_id: "012345678", annee: 2021, cpc_code: "A61K", perimetre: "sous_classe_cpc", panels_erc_candidats: ["PE2"], nb_familles: 10, nb_familles_avec_science: 1, nb_dois: 2, nb_familles_reference: 200, nb_familles_avec_science_reference: 40 },
];
const scienceQueries = [];
const complementaryRows = [];
const alignmentRows = [];
const technologyRows = [];

function matchesId(row, selector) {
  return typeof selector === "string" ? row.entite_id === selector : selector.$in.includes(row.entite_id);
}

function rowsFor(collection, filter) {
  const rows = collection === "brevets_science" ? scienceRows
    : collection === "brevets_alignement" ? alignmentRows
      : collection === "brevets_technologies_panels" ? technologyRows : complementaryRows;
  const matchesEntity = (row, match) => matchesId(row, match.entite_id)
    && (typeof match.entite_type === "string"
      ? row.entite_type === match.entite_type
      : row.entite_type !== match.entite_type.$ne);
  return rows.filter((row) =>
    (filter.$or ? filter.$or.some((match) => matchesEntity(row, match)) : matchesEntity(row, filter))
    && (!filter.perimetre || row.perimetre === filter.perimetre)
    && (!Object.hasOwn(filter, "cpc_code") || (filter.cpc_code === null
      ? row.cpc_code === null : filter.cpc_code.$ne === null && row.cpc_code !== null))
    && (!filter.panels_erc_candidats || row.panels_erc_candidats.some((panel) =>
      typeof filter.panels_erc_candidats === "string"
        ? panel === filter.panels_erc_candidats
        : new RegExp(filter.panels_erc_candidats.$regex).test(panel)))
    && (!filter.annee || (filter.annee.$in
      ? filter.annee.$in.includes(row.annee)
      : row.annee >= filter.annee.$gte && row.annee <= filter.annee.$lte)));
}

const entiteRows = [
  { entite_id: "012345678", entite_type: "etablissement", nom: "Université A", sigle: "UA", categorie: "Université", selecteur: true, groupe_etablissement: "universites" },
  { entite_id: "023456789", entite_type: "etablissement", nom: "Université B", sigle: "UB", categorie: "Université", selecteur: true, groupe_etablissement: "universites" },
];

mock.module(new URL("../collections.js", import.meta.url), {
  namedExports: {
    getCollection: async (name) => {
      if (name === "brevets_meta") return { findOne: async () => meta };
      if (name === "biblio_meta") return { findOne: async () => ({ snapshot_openalex: { date: "2026-01-02" } }) };
      if (name === "brevets_science") {
        return {
          distinct: async (_field, filter) => filter.entite_id === "FR" ? annees : ["012345678"],
          find: (filter, options) => {
            scienceQueries.push({ ...filter, projection: options.projection });
            return { toArray: async () => rowsFor(name, filter) };
          },
        };
      }
      if (["brevets_publications", "brevets_alignement", "brevets_technologies_panels", "brevets_inventeurs"].includes(name)) {
        return {
          distinct: async () => annees,
          find: (filter) => ({ toArray: async () => rowsFor(name, {
            ...filter,
            annee: typeof filter.annee === "number" ? { $gte: filter.annee, $lte: filter.annee } : filter.annee,
          }) }),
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
  assert.deepEqual(result.data.seuils, { familles: 20 });
  assert.equal(result.data.sources[0].libelle, "scanR — brevets (export dénormalisé)");
});

test("les années provisoires proviennent de la source avant filtrage de la période publiée", async () => {
  meta.annees_provisoires = [2022];
  try {
    const metadata = await request("/suivi-recherche/innovation/brevets/meta");
    const evolution = await request("/suivi-recherche/innovation/brevets/evolution", {
      year_min: "2021", year_max: "2022",
    });
    assert.deepEqual(metadata.data.annees_provisoires, [2022]);
    assert.deepEqual(evolution.data.annees.map(({ provisoire }) => provisoire), [false, true]);
  } finally {
    delete meta.annees_provisoires;
  }
});

test("les filtres de période invalides sont rejetés", async () => {
  await assert.rejects(
    () => request("/suivi-recherche/innovation/brevets/indicateurs", { year_min: "2022", year_max: "2020" }),
    /year_min must be lower than or equal to year_max/,
  );
});

test("les indicateurs agrègent les métriques science-brevet", async () => {
  const result = await request("/suivi-recherche/innovation/brevets/indicateurs", {
    ror_id: "012345678", year_min: "2019", year_max: "2022",
  });
  assert.equal(result.data.disponible, true);
  assert.deepEqual(result.data.taux_science, { valeur: 0.3333333333333333, numerateur: 30, denominateur: 90 });
});

test("les lignes d'une année sont additionnées sans répéter la référence ni sommer les DOI", async () => {
  scienceRows.push({
    ...scienceRows[3], panels_erc_candidats: ["LS1"], nb_familles: 10,
    nb_familles_avec_science: 2, nb_dois: 3,
  });
  try {
    const query = { ror_id: "012345678", year_min: "2020", year_max: "2020" };
    const evolution = await request("/suivi-recherche/innovation/brevets/evolution", query);
    assert.equal(evolution.data.annees[0].nb_familles, 50);
    assert.deepEqual(evolution.data.annees[0].taux_science, { valeur: 0.24, numerateur: 12, denominateur: 50 });
    const indicateurs = await request("/suivi-recherche/innovation/brevets/indicateurs", query);
    assert.equal(indicateurs.data.nb_familles_reference, 100);
    assert.equal(indicateurs.data.nb_familles_avec_science_reference, 20);
    assert.equal(indicateurs.data.nb_dois, null);
    assert.equal(indicateurs.data.intensite_npr, null);
  } finally {
    scienceRows.pop();
  }
});

test("les routes des indicateurs retirés ne sont plus exposées", () => {
  for (const indicateur of ["portee", "nouveaute", "technologies"]) {
    assert.equal(router.stack.some((layer) =>
      layer.route?.path === `/suivi-recherche/innovation/brevets/${indicateur}`), false);
  }
});

test("l'alignement expose les effectifs des deux références France", async () => {
  alignmentRows.push({
    ...scienceRows[3], discipline_code: "LS1",
    nb_publications: 30, nb_publications_entite: 100,
    nb_publications_france_panel: 100, nb_publications_france: 500,
  });
  technologyRows.push({
    ...scienceRows[3], discipline_code: "LS1",
    nb_familles_panel: 20, nb_familles_classees: 40,
    nb_familles_france_panel: 100, nb_familles_france_classees: 400,
  });
  try {
    const result = await request("/suivi-recherche/innovation/brevets/alignement", {
      ror_id: "012345678", year_min: "2020", year_max: "2020",
    });
    const point = result.data.points[0];
    assert.ok(Math.abs(point.scientifique.valeur - 1.5) < 1e-12);
    assert.equal(point.technologique.valeur, 2);
    assert.deepEqual(point.technologique.reference, { valeur: 0.25, numerateur: 100, denominateur: 400 });
  } finally {
    alignmentRows.length = 0;
    technologyRows.length = 0;
  }
});

test("les paires inventeur-déposant restent distinctes sans construire de total", async () => {
  complementaryRows.push(
    { ...scienceRows[3], pays_inventeur: "FR", pays_deposant: "FR", nb_familles: 15 },
    { ...scienceRows[3], pays_inventeur: "FR", pays_deposant: "US", nb_familles: 4 },
    { ...scienceRows[3], pays_inventeur: "FR", pays_deposant: "FR", nb_familles: 2 },
  );
  try {
    const result = await request("/suivi-recherche/innovation/brevets/inventeurs", {
      ror_id: "012345678", year_min: "2020", year_max: "2020",
    });
    assert.deepEqual(result.data.points.map(({ inventeur, deposant, nombre }) => ({ inventeur, deposant, nombre })), [
      { inventeur: "FR", deposant: "FR", nombre: 17 },
      { inventeur: "FR", deposant: "US", nombre: 4 },
    ]);
  } finally {
    complementaryRows.length = 0;
  }
});

test("les publications utilisent leur propre dénominateur et refusent la vue avec composantes", async () => {
  complementaryRows.push({
    ...scienceRows[3], discipline_code: "LS1",
    nb_publications: 100, nb_publications_avec_brevet: 5,
  });
  try {
    const result = await request("/suivi-recherche/innovation/brevets/publications", {
      ror_id: "012345678", year_min: "2020", year_max: "2020",
    });
    assert.deepEqual(result.data.annees[0].ratio, { valeur: 0.05, numerateur: 5, denominateur: 100 });
    await assert.rejects(
      () => request("/suivi-recherche/innovation/brevets/publications", { include_components: "true" }),
      /unavailable for establishments with components/,
    );
  } finally {
    complementaryRows.length = 0;
  }
});

test("les années de publication ne reprennent pas les années provisoires de dépôt des brevets", async () => {
  meta.annees_provisoires = [2020, 2021, 2022];
  try {
    const result = await request("/suivi-recherche/innovation/brevets/publications", {
      year_min: "2020", year_max: "2022",
    });
    assert.deepEqual(result.data.annees.map(({ provisoire }) => provisoire), [false, false, false]);
  } finally {
    delete meta.annees_provisoires;
  }
});

test("les seules années de publication déclarées provisoires par Athena sont signalées", async () => {
  meta.annees_provisoires_publications = [2021];
  try {
    const result = await request("/suivi-recherche/innovation/brevets/publications", {
      year_min: "2020", year_max: "2022",
    });
    assert.deepEqual(result.data.annees.map(({ provisoire }) => provisoire), [false, true, false]);
  } finally {
    delete meta.annees_provisoires_publications;
  }
});

test("les panels ERC filtrent les familles de brevets sans dupliquer les panels candidats", async () => {
  const result = await request("/suivi-recherche/innovation/brevets/indicateurs", {
    year_min: "2020", year_max: "2022", discipline: "PE2",
  });
  assert.equal(result.data.nb_familles, 300);
  assert.deepEqual(scienceQueries.at(-1).panels_erc_candidats, "PE2");

  const domaine = await request("/suivi-recherche/innovation/brevets/indicateurs", {
    year_min: "2020", year_max: "2022", domaine: "LS",
  });
  assert.equal(domaine.data.nb_familles, 100);
  await assert.rejects(
    () => request("/suivi-recherche/innovation/brevets/indicateurs", { domaine: "XX" }),
    /domaine must be one of LS, PE, SH/,
  );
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

test("le profil CPC agrège les effectifs avant de calculer les taux et le RSI", async () => {
  const result = await request("/suivi-recherche/innovation/brevets/profil", {
    ror_id: "012345678", year_min: "2020", year_max: "2021",
  });
  assert.equal(result.data.cpc[0].cpc_code, "A61K");
  assert.deepEqual(result.data.cpc[0].taux_science, { valeur: 0.25, numerateur: 10, denominateur: 40 });
  assert.equal(result.data.cpc[0].rsi.valeur, 1.25);
  assert.equal(result.data.disciplines, undefined);
  assert.equal(result.data.domaines, undefined);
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
  await assert.rejects(
    () => request("/suivi-recherche/innovation/brevets/etablissements", { indicateur: "obsolete" }),
    /unsupported parameter/,
  );
});

test("les vues de brevets sélectionnent les séries consolidées sans les additionner", async () => {
  const consolidatedScience = scienceRows.filter((row) => row.entite_id === "012345678")
    .map((row) => ({ ...row, entite_type: "etablissement_avec_composantes", nb_familles: row.nb_familles * 2 }));
  scienceRows.push(...consolidatedScience);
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
    const matrice = await request(`${base}/etablissements`, { ...query, include_components: "true" });
    assert.equal(matrice.data.points[0].avec_composantes, true);
    assert.equal(matrice.data.points[0].taille, 100);
    await assert.rejects(() => request(`${base}/indicateurs`, { include_components: "oui" }), /include_components/);
  } finally {
    scienceRows.splice(-consolidatedScience.length);
  }
});
