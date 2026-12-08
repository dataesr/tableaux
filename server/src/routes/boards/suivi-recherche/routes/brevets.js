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
    rows.reduce((total, row) => total + (Number.isFinite(row[field]) ? row[field] : 0), 0),
  ]));
}

function ratio(numerateur, denominateur) {
  return {
    denominateur,
    numerateur,
    valeur: denominateur ? numerateur / denominateur : null,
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
    "nb_dois",
    "nb_familles_reference",
    "nb_familles_avec_science_reference",
  ]);
  const tauxScience = ratio(values.nb_familles_avec_science, values.nb_familles);
  const tauxReference = ratio(values.nb_familles_avec_science_reference, values.nb_familles_reference);
  return {
    ...values,
    intensite_npr: ratio(values.nb_dois, values.nb_familles_avec_science),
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
  const scienceByYear = new Map(science.map((row) => [row.annee, aggregateScience([row])]));
  const annees = Array.from({ length: filters.periode[1] - filters.periode[0] + 1 }, (_value, index) => {
    const annee = filters.periode[0] + index;
    const totals = scienceByYear.get(annee);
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
