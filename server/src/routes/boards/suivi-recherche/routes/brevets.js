import express from "express";

import { BadRequestError, NotFoundError } from "../../../../commons/errors/index.js";
import { getCollection } from "../collections.js";
import {
  CODES_GROUPES,
  computePeriodes,
  getReferencesMedianes,
  loadGroupeEtablissements,
  shapeMatrice,
} from "../matrice.js";
import { getSourcesBrevets } from "../sources.js";
import { getEtablissementsConsolides, matchEntites, parseIncludeComponents } from "../etablissements-composantes.js";

const router = new express.Router();

const BASE = "/suivi-recherche/innovation/brevets";
const ENTITE_NATIONALE = "FR";
const ROR_PATTERN = /^0[a-z0-9]{6}[0-9]{2}$/;
const DOMAINES = ["LS", "PE", "SH"];
const CODE_PATTERN = /^[A-Za-z0-9]+$/;
export const BREVETS_NB_ANNEES_PROVISOIRES = 2;
export const BREVETS_SEUIL_FAMILLES = 20;
const NB_CPC = 20;

function provenance(meta) {
  return {
    source_scanr: meta.source_scanr?.date_extraction ?? null,
  };
}

async function getMeta() {
  const meta = await (await getCollection("brevets_meta")).findOne({}, { projection: { _id: 0 } });
  if (!meta) throw new NotFoundError("Patent metadata is unavailable");
  return meta;
}

async function getYears() {
  const annees = await (await getCollection("brevets_science"))
    .distinct("annee", { entite_id: ENTITE_NATIONALE, perimetre: "toutes_cpc" });
  return annees.filter(Number.isInteger).sort((a, b) => a - b);
}

function parseYear(value, name) {
  const year = Number(value);
  if (!Number.isInteger(year) || String(year) !== String(value)) {
    throw new BadRequestError(`${name} must be a year`);
  }
  return year;
}

function parseFilters(query, annees) {
  const { ror_id, year_min, year_max, include_components, discipline, domaine } = query;
  if (ror_id && (typeof ror_id !== "string" || !ROR_PATTERN.test(ror_id))) {
    throw new BadRequestError("invalid ror_id");
  }
  if (discipline && (typeof discipline !== "string" || !CODE_PATTERN.test(discipline))) {
    throw new BadRequestError("invalid discipline");
  }
  if (domaine && (typeof domaine !== "string" || !DOMAINES.includes(domaine))) {
    throw new BadRequestError(`domaine must be one of ${DOMAINES.join(", ")}`);
  }

  const debutDemande = year_min === undefined ? annees[0] : parseYear(year_min, "year_min");
  const finDemandee = year_max === undefined ? annees.at(-1) : parseYear(year_max, "year_max");
  if (debutDemande > finDemandee) throw new BadRequestError("year_min must be lower than or equal to year_max");
  const debut = Math.max(debutDemande, annees[0]);
  const fin = Math.min(finDemandee, annees.at(-1));
  return {
    debut,
    avecComposantes: parseIncludeComponents(include_components),
    panelMatch: discipline ?? (domaine ? { $regex: `^${domaine}` } : null),
    entiteId: ror_id ?? ENTITE_NATIONALE,
    fin,
    periode: debut <= fin ? [debut, fin] : null,
    provisoires: new Set(annees.slice(-BREVETS_NB_ANNEES_PROVISOIRES)),
  };
}

function totalise(rows, fields) {
  return Object.fromEntries(fields.map((field) => [
    field,
    rows.reduce((total, row) => {
      if (!Number.isInteger(row[field]) || row[field] < 0) {
        throw new NotFoundError(`Invalid patent aggregate: ${field}`);
      }
      return total + row[field];
    }, 0),
  ]));
}

function ratio(numerateur, denominateur) {
  return {
    denominateur,
    numerateur,
    valeur: denominateur ? numerateur / denominateur : null,
  };
}

function specialisation(numerateur, denominateur, referenceNumerateur, referenceDenominateur) {
  const counts = [numerateur, denominateur, referenceNumerateur, referenceDenominateur];
  if (counts.some((value) => !Number.isInteger(value) || value < 0)
    || numerateur > denominateur || referenceNumerateur > referenceDenominateur) {
    throw new NotFoundError("Invalid specialization counts");
  }
  const part = ratio(numerateur, denominateur);
  const reference = ratio(referenceNumerateur, referenceDenominateur);
  return {
    valeur: part.valeur === null || !reference.valeur ? null : part.valeur / reference.valeur,
    part,
    reference,
  };
}

async function getScienceQuery(filters, { cpc = false } = {}) {
  return {
    ...(await matchEntites(Array.isArray(filters.entiteId) ? filters.entiteId : [filters.entiteId], filters.avecComposantes)),
    perimetre: cpc ? "sous_classe_cpc" : "toutes_cpc",
    ...(cpc && { cpc_code: { $ne: null } }),
    ...(filters.panelMatch && { panels_erc_candidats: filters.panelMatch }),
    ...(filters.periode && { annee: { $gte: filters.periode[0], $lte: filters.periode[1] } }),
  };
}

async function loadScience(filters, options) {
  if (!filters.periode) return [];
  return (await getCollection("brevets_science"))
    .find(await getScienceQuery(filters, options), {
      projection: {
        _id: 0, entite_id: 1, annee: 1, cpc_code: 1, nb_familles: 1, nb_familles_avec_science: 1,
        nb_dois: 1, nb_familles_reference: 1, nb_familles_avec_science_reference: 1, statut: 1,
      },
    })
    .toArray();
}

function reliability(value, seuil) {
  return value >= seuil;
}

function aggregateScience(rows) {
  const values = totalise(rows, [
    "nb_familles",
    "nb_familles_avec_science",
  ]);
  const references = new Map();
  for (const row of rows) {
    const reference = references.get(row.annee);
    if (reference && (reference.nb_familles_reference !== row.nb_familles_reference
      || reference.nb_familles_avec_science_reference !== row.nb_familles_avec_science_reference)) {
      throw new NotFoundError("Inconsistent patent reference counts for the same year");
    }
    references.set(row.annee, row);
  }
  Object.assign(values, totalise([...references.values()], [
    "nb_familles_reference",
    "nb_familles_avec_science_reference",
  ]));
  const nbDois = rows.length === 1 && Number.isFinite(rows[0].nb_dois) ? rows[0].nb_dois : null;
  const tauxScience = ratio(values.nb_familles_avec_science, values.nb_familles);
  const tauxReference = ratio(values.nb_familles_avec_science_reference, values.nb_familles_reference);
  return {
    ...values,
    nb_dois: nbDois,
    intensite_npr: nbDois === null ? null : ratio(nbDois, values.nb_familles_avec_science),
    rsi: {
      denominateur: tauxReference.valeur,
      numerateur: tauxScience.valeur,
      valeur: tauxScience.valeur === null || !tauxReference.valeur ? null : tauxScience.valeur / tauxReference.valeur,
    },
    taux_science: tauxScience,
    taux_science_reference: tauxReference,
    fiable: reliability(values.nb_familles, BREVETS_SEUIL_FAMILLES),
  };
}

router.route(`${BASE}/meta`).get(async (_req, res) => {
  const [meta, annees] = await Promise.all([getMeta(), getYears()]);
  if (!annees.length) throw new NotFoundError("No patent years are available");
  res.json({
    data: {
      annees,
      annees_provisoires: annees.slice(-BREVETS_NB_ANNEES_PROVISOIRES),
      seuils: { familles: BREVETS_SEUIL_FAMILLES },
      controles: meta.controles,
      methode: meta.methode,
      sources: getSourcesBrevets(),
    },
    provenance: provenance(meta),
  });
});

router.route(`${BASE}/entites`).get(async (_req, res) => {
  const meta = await getMeta();
  const rors = await (await getCollection("brevets_science"))
    .distinct("entite_id", { entite_type: "etablissement", perimetre: "toutes_cpc" });
  const data = await (await getCollection("entites"))
    .find(
      { entite_type: "etablissement", entite_id: { $in: rors } },
      { projection: { _id: 0, entite_id: 1, entite_type: 1, nom: 1, sigle: 1, ville: 1, recherche: 1 } },
    )
    .sort({ nom: 1 })
    .toArray();
  res.json({ data, provenance: provenance(meta) });
});

router.route(`${BASE}/indicateurs`).get(async (req, res) => {
  const [meta, annees] = await Promise.all([getMeta(), getYears()]);
  if (!annees.length) throw new NotFoundError("No patent years are available");
  const filters = parseFilters(req.query, annees);
  const science = await loadScience(filters);
  const totals = aggregateScience(science);
  res.json({
    data: {
      entite_id: filters.entiteId,
      periode: filters.periode,
      disponible: science.length > 0,
      ...totals,
    },
    provenance: provenance(meta),
  });
});

router.route(`${BASE}/evolution`).get(async (req, res) => {
  const [meta, anneesDisponibles] = await Promise.all([getMeta(), getYears()]);
  if (!anneesDisponibles.length) throw new NotFoundError("No patent years are available");
  const filters = parseFilters(req.query, anneesDisponibles);
  if (!filters.periode) {
    return res.json({
      data: { entite_id: filters.entiteId, periode: null, annees: [], sources: getSourcesBrevets() },
      provenance: provenance(meta),
    });
  }
  const science = await loadScience(filters);
  const scienceByYear = new Map();
  for (const row of science) {
    const rows = scienceByYear.get(row.annee) ?? [];
    rows.push(row);
    scienceByYear.set(row.annee, rows);
  }
  const annees = Array.from({ length: filters.periode[1] - filters.periode[0] + 1 }, (_value, index) => {
    const annee = filters.periode[0] + index;
    const rows = scienceByYear.get(annee);
    const totals = rows ? aggregateScience(rows) : null;
    return {
      annee,
      nb_familles: totals?.nb_familles ?? null,
      nb_familles_avec_science: totals?.nb_familles_avec_science ?? null,
      taux_science: totals?.taux_science ?? null,
      provisoire: filters.provisoires.has(annee),
    };
  });
  return res.json({
    data: {
      entite_id: filters.entiteId,
      periode: filters.periode,
      annees,
      sources: getSourcesBrevets(),
    },
    provenance: provenance(meta),
  });
});

router.route(`${BASE}/profil`).get(async (req, res) => {
  const [meta, annees] = await Promise.all([getMeta(), getYears()]);
  if (!annees.length) throw new NotFoundError("No patent years are available");
  const filters = parseFilters(req.query, annees);
  if (!filters.periode) {
    return res.json({
      data: {
        entite_id: filters.entiteId, periode: null, cpc: [], sources: getSourcesBrevets(),
      },
      provenance: provenance(meta),
    });
  }
  const science = await loadScience(filters, { cpc: true });
  const cpcGroups = new Map();
  for (const row of science) {
    const current = cpcGroups.get(row.cpc_code) ?? [];
    current.push(row);
    cpcGroups.set(row.cpc_code, current);
  }
  const cpc = [...cpcGroups.entries()]
    .map(([cpc_code, rows]) => ({ cpc_code, ...aggregateScience(rows) }))
    .sort((a, b) => b.nb_familles - a.nb_familles || a.cpc_code.localeCompare(b.cpc_code))
    .slice(0, NB_CPC);

  return res.json({
    data: {
      entite_id: filters.entiteId,
      periode: filters.periode,
      cpc,
      sources: getSourcesBrevets(),
    },
    provenance: provenance(meta),
  });
});

const INDICATEURS_COMPLEMENTAIRES = {
  portee: {
    collection: "brevets_portee",
    numerateur: "nb_familles_multi_offices",
    denominateur: "nb_familles",
    toutesCpc: true,
  },
  nouveaute: {
    collection: "brevets_nouveaute",
    numerateur: "nb_familles_combinaison_inedite",
    denominateur: "nb_familles_avec_combinaison_cpc",
    toutesCpc: false,
  },
  publications: {
    collection: "brevets_publications",
    numerateur: "nb_publications_avec_brevet",
    denominateur: "nb_publications",
    toutesCpc: false,
    panelsPublications: true,
  },
};

for (const [nom, indicateur] of Object.entries(INDICATEURS_COMPLEMENTAIRES)) {
  router.route(`${BASE}/${nom}`).get(async (req, res) => {
    const [meta, collection] = await Promise.all([getMeta(), getCollection(indicateur.collection)]);
    const anneesDisponibles = indicateur.panelsPublications
      ? (await collection.distinct("annee", { entite_id: ENTITE_NATIONALE })).filter(Number.isInteger).sort((a, b) => a - b)
      : await getYears();
    if (!anneesDisponibles.length) throw new NotFoundError("No patent years are available");
    const filters = parseFilters(req.query, anneesDisponibles);
    if (indicateur.panelsPublications && filters.avecComposantes) {
      throw new BadRequestError("Publication links are unavailable for establishments with components");
    }
    const biblioMeta = indicateur.panelsPublications
      ? await (await getCollection("biblio_meta")).findOne({}, { projection: { snapshot_openalex: 1 } })
      : null;
    const rows = filters.periode ? await collection.find({
      ...(await matchEntites([filters.entiteId], filters.avecComposantes)),
      annee: { $gte: filters.periode[0], $lte: filters.periode[1] },
      ...(indicateur.toutesCpc && { cpc_code: null }),
      ...(filters.panelMatch && (indicateur.panelsPublications
        ? { discipline_code: filters.panelMatch }
        : { panels_erc_candidats: filters.panelMatch })),
    }, {
      projection: { _id: 0, annee: 1, [indicateur.numerateur]: 1, [indicateur.denominateur]: 1 },
    }).toArray() : [];
    const parAnnee = new Map();
    for (const row of rows) {
      const numerateur = row[indicateur.numerateur];
      const denominateur = row[indicateur.denominateur];
      if (!Number.isInteger(row.annee) || !Number.isInteger(numerateur) || !Number.isInteger(denominateur)
        || numerateur < 0 || denominateur < 0 || numerateur > denominateur) {
        throw new NotFoundError(`Invalid ${indicateur.collection} aggregate`);
      }
      const counts = parAnnee.get(row.annee) ?? { numerateur: 0, denominateur: 0 };
      counts.numerateur += numerateur;
      counts.denominateur += denominateur;
      parAnnee.set(row.annee, counts);
    }
    const annees = filters.periode
      ? Array.from({ length: filters.periode[1] - filters.periode[0] + 1 }, (_value, index) => {
        const annee = filters.periode[0] + index;
        const counts = parAnnee.get(annee);
        return {
          annee,
          ratio: counts ? ratio(counts.numerateur, counts.denominateur) : null,
          fiable: counts ? reliability(counts.denominateur, BREVETS_SEUIL_FAMILLES) : null,
          provisoire: indicateur.panelsPublications || filters.provisoires.has(annee),
        };
      })
      : [];
    res.json({
      data: {
        entite_id: filters.entiteId,
        periode: filters.periode,
        annees,
        sources: [
          ...getSourcesBrevets().map((source, index) => index === 0
            ? { ...source, date: meta.source_scanr?.date_extraction ?? null } : source),
          ...(indicateur.panelsPublications ? [{ libelle: "OpenAlex", url: "https://openalex.org", date: biblioMeta?.snapshot_openalex?.date ?? null }] : []),
        ],
      },
      provenance: provenance(meta),
    });
  });
}

router.route(`${BASE}/alignement`).get(async (req, res) => {
  const [meta, annees, alignement, technologies, biblioMeta] = await Promise.all([
    getMeta(), getYears(), getCollection("brevets_alignement"), getCollection("brevets_technologies_panels"),
    getCollection("biblio_meta").then((collection) => collection.findOne({}, { projection: { snapshot_openalex: 1 } })),
  ]);
  if (!annees.length) throw new NotFoundError("No patent years are available");
  const filters = parseFilters(req.query, annees);
  const match = {
    ...(await matchEntites([filters.entiteId], filters.avecComposantes)),
    annee: filters.fin,
    ...(filters.panelMatch && { discipline_code: filters.panelMatch }),
  };
  const [science, tech] = filters.periode
    ? await Promise.all([
      alignement.find(match, { projection: { _id: 0 } }).toArray(),
      technologies.find(match, { projection: { _id: 0 } }).toArray(),
    ])
    : [[], []];
  const techByPanel = new Map(tech.map((row) => [row.discipline_code, row]));
  const points = science.map((row) => {
    if (typeof row.discipline_code !== "string" || !/^(PE|LS|SH)\d+$/.test(row.discipline_code)) {
      throw new NotFoundError("Invalid specialization panel");
    }
    const technologie = techByPanel.get(row.discipline_code);
    if (!technologie) throw new NotFoundError("Patent technology reference counts are unavailable");
    return {
      panel: row.discipline_code,
      scientifique: specialisation(row.nb_publications, row.nb_publications_entite,
        row.nb_publications_france_panel, row.nb_publications_france),
      technologique: specialisation(technologie.nb_familles_panel, technologie.nb_familles_classees,
        technologie.nb_familles_france_panel, technologie.nb_familles_france_classees),
      fiable: row.nb_publications_entite >= BREVETS_SEUIL_FAMILLES
        && technologie.nb_familles_classees >= BREVETS_SEUIL_FAMILLES,
    };
  }).filter((row) => row.scientifique.valeur !== null && row.technologique.valeur !== null);
  res.json({
    data: {
      entite_id: filters.entiteId,
      annee: filters.periode ? filters.fin : null,
      provisoire: filters.provisoires.has(filters.fin),
      points,
      sources: [
        ...getSourcesBrevets().map((source, index) => index === 0
          ? { ...source, date: meta.source_scanr?.date_extraction ?? null } : source),
        { libelle: "OpenAlex", url: "https://openalex.org", date: biblioMeta?.snapshot_openalex?.date ?? null },
      ],
    },
    provenance: provenance(meta),
  });
});

router.route(`${BASE}/technologies`).get(async (req, res) => {
  const [meta, annees, collection] = await Promise.all([
    getMeta(), getYears(), getCollection("brevets_technologies"),
  ]);
  if (!annees.length) throw new NotFoundError("No patent years are available");
  const filters = parseFilters(req.query, annees);
  const rows = filters.periode ? await collection.find({
    ...(await matchEntites([filters.entiteId], filters.avecComposantes)),
    annee: { $in: [filters.fin - 5, filters.fin] },
    ...(filters.panelMatch && { panels_erc_candidats: filters.panelMatch }),
  }, { projection: { _id: 0 } }).toArray() : [];
  const anciennes = new Map(rows.filter(({ annee }) => annee === filters.fin - 5).map((row) => [row.cpc_code, row]));
  const points = rows.filter(({ annee }) => annee === filters.fin).map((row) => {
    if (typeof row.cpc_code !== "string" || !/^[A-Z0-9]+$/.test(row.cpc_code)) {
      throw new NotFoundError("Invalid patent CPC code");
    }
    const indice = specialisation(row.nb_familles, row.nb_familles_entite,
      row.nb_familles_source_cpc, row.nb_familles_source);
    const ancienne = anciennes.get(row.cpc_code);
    const depart = ancienne?.nb_familles_source_cpc;
    const arrivee = row.nb_familles_source_cpc;
    if (depart !== undefined && (!Number.isInteger(depart) || depart < 0)) {
      throw new NotFoundError("Invalid technology growth counts");
    }
    const croissance = depart > 0
      ? { valeur: (arrivee / depart - 1) * 100, depart, arrivee }
      : null;
    return {
      cpc: row.cpc_code,
      indice,
      croissance,
      nombre: row.nb_familles,
      fiable: row.nb_familles_entite >= BREVETS_SEUIL_FAMILLES && row.nb_familles_source_cpc >= BREVETS_SEUIL_FAMILLES,
    };
  }).filter((row) => row.indice.valeur !== null && row.croissance !== null)
    .sort((a, b) => b.nombre - a.nombre || a.cpc.localeCompare(b.cpc))
    .slice(0, NB_CPC);
  res.json({
    data: {
      entite_id: filters.entiteId,
      annee: filters.periode ? filters.fin : null,
      points,
      sources: getSourcesBrevets().map((source, index) => index === 0
        ? { ...source, date: meta.source_scanr?.date_extraction ?? null } : source),
    },
    provenance: provenance(meta),
  });
});

router.route(`${BASE}/inventeurs`).get(async (req, res) => {
  const [meta, annees, collection] = await Promise.all([
    getMeta(), getYears(), getCollection("brevets_inventeurs"),
  ]);
  if (!annees.length) throw new NotFoundError("No patent years are available");
  const filters = parseFilters(req.query, annees);
  const rows = filters.periode ? await collection.find({
    ...(await matchEntites([filters.entiteId], filters.avecComposantes)),
    annee: { $gte: filters.periode[0], $lte: filters.periode[1] },
    ...(filters.panelMatch && { panels_erc_candidats: filters.panelMatch }),
  }, {
    projection: { _id: 0, pays_inventeur: 1, pays_deposant: 1, nb_familles: 1 },
  }).toArray() : [];
  const paires = new Map();
  for (const row of rows) {
    const validCountry = (value) => typeof value === "string" && /^[\p{L}0-9 .-]{1,60}$/u.test(value);
    if (!validCountry(row.pays_inventeur) || !validCountry(row.pays_deposant)
      || !Number.isInteger(row.nb_familles) || row.nb_familles < 0) {
      throw new NotFoundError("Invalid inventor and applicant aggregate");
    }
    const key = JSON.stringify([row.pays_inventeur, row.pays_deposant]);
    const paire = paires.get(key) ?? { inventeur: row.pays_inventeur, deposant: row.pays_deposant, nombre: 0 };
    paire.nombre += row.nb_familles;
    paires.set(key, paire);
  }
  const points = [...paires.values()]
    .sort((a, b) => b.nombre - a.nombre || a.inventeur.localeCompare(b.inventeur) || a.deposant.localeCompare(b.deposant))
    .slice(0, 20);
  const inventeurs = [...new Set(points.map((point) => point.inventeur))].sort();
  const deposants = [...new Set(points.map((point) => point.deposant))].sort();
  res.json({
    data: {
      entite_id: filters.entiteId,
      periode: filters.periode,
      inventeurs,
      deposants,
      points: points.map((point) => ({
        ...point, x: inventeurs.indexOf(point.inventeur), y: deposants.indexOf(point.deposant),
      })),
      sources: getSourcesBrevets().map((source, index) => index === 0
        ? { ...source, date: meta.source_scanr?.date_extraction ?? null } : source),
    },
    provenance: provenance(meta),
  });
});

router.route(`${BASE}/etablissements`).get(async (req, res) => {
  const [meta, annees] = await Promise.all([getMeta(), getYears()]);
  if (!annees.length) throw new NotFoundError("No patent years are available");
  const filters = parseFilters(req.query, annees);
  if (Object.hasOwn(req.query, "indicateur")) {
    throw new BadRequestError("unsupported parameter: indicateur");
  }
  const { groupe } = req.query;
  if (groupe && !CODES_GROUPES.includes(groupe)) {
    throw new BadRequestError(`groupe must be one of ${CODES_GROUPES.join(", ")}`);
  }
  const { membres, groupe: groupeSelection, groupeSelection: groupeEntite, groupes } = await loadGroupeEtablissements(
    await getCollection("entites"), filters.entiteId === ENTITE_NATIONALE ? null : filters.entiteId, groupe,
  );
  const empty = {
    entite_id: filters.entiteId, groupe: groupeSelection, groupe_selection: groupeEntite,
    groupes, periode: filters.periode, points: [], exclus: [], exclus_details: [], quadrants: { hd: [], hg: [], bd: [], bg: [] },
    references: { niveau: { libelle: "Médiane du groupe", valeur: null }, dynamique: { libelle: "Évolution médiane du groupe", valeur: null }, international: null },
    bornes: { x: [null, null], y: [0, 1] }, tailles: [], periodes: null, seuil_fiabilite: BREVETS_SEUIL_FAMILLES,
    sources: getSourcesBrevets(),
  };
  if (!filters.periode) return res.json({ data: empty, provenance: provenance(meta) });

  const periodes = computePeriodes(
    filters.periode[0], filters.periode[1],
    Array.from({ length: filters.periode[1] - filters.periode[0] + 1 }, (_value, index) => filters.periode[0] + index),
    [...filters.provisoires], false,
  );
  if (!periodes) return res.json({ data: { ...empty, periodes: null }, provenance: provenance(meta) });
  const ids = membres.map(({ entite_id }) => entite_id);
  const range = [periodes.depart[0], periodes.arrivee[1]];
  const groupFilters = { ...filters, entiteId: ids, periode: range };
  const [science, consolides] = await Promise.all([
    loadScience(groupFilters),
    getEtablissementsConsolides(ids, filters.avecComposantes),
  ]);
  const points = membres.map((membre) => {
    const parEntiteScience = science.filter(({ entite_id }) => entite_id === membre.entite_id);
    const getValue = (anneesCible) => {
      const debut = anneesCible[0];
      const fin = anneesCible[1];
      const valeur = aggregateScience(parEntiteScience.filter(({ annee }) => annee >= debut && annee <= fin));
      return { ratio: valeur.taux_science, taille: valeur.nb_familles, effectif: valeur.nb_familles };
    };
    const depart = getValue(periodes.depart);
    const arrivee = getValue(periodes.arrivee);
    const dynamique = depart.ratio?.valeur && arrivee.ratio?.valeur != null
      ? (arrivee.ratio.valeur / depart.ratio.valeur - 1) * 100
      : null;
    return {
      categorie: membre.categorie ?? "",
      avec_composantes: consolides.includes(membre.entite_id),
      entite_id: membre.entite_id,
      focus: membre.entite_id === filters.entiteId,
      nom: membre.nom,
      sigle: membre.sigle ?? null,
      niveau: arrivee.ratio ?? ratio(0, 0),
      niveau_depart: depart.ratio ?? ratio(0, 0),
      dynamique,
      taille: arrivee.taille,
      min_effectif: Math.min(depart.effectif, arrivee.effectif),
    };
  });
  const references = getReferencesMedianes(points, (point) => point.entite_id);
  const matrice = shapeMatrice(points, references, (point) => point.entite_id, (point) =>
    point.min_effectif >= BREVETS_SEUIL_FAMILLES);
  const noms = new Map(membres.map(({ entite_id, nom }) => [entite_id, nom]));
  return res.json({
    data: {
      ...empty,
      periodes,
      ...matrice,
      // Établissements du groupe sans valeur sur l'une des deux périodes : leur évolution n'est pas calculable
      exclus_details: matrice.exclus.map((id) => ({ entite_id: id, nom: noms.get(id) ?? id, focus: id === filters.entiteId })),
    },
    provenance: provenance(meta),
  });
});

export default router;
