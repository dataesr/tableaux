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
const DOMAINES = ["LS", "PE", "SH"];
const ROR_PATTERN = /^0[a-z0-9]{6}[0-9]{2}$/;
const CODE_PATTERN = /^[A-Za-z0-9]+$/;
export const BREVETS_NB_ANNEES_PROVISOIRES = 2;
export const BREVETS_SEUIL_FAMILLES = 20;
export const BREVETS_SEUIL_DOIS = 20;
const NB_CPC = 20;

function provenance(meta) {
  return {
    source_scanr: meta.source_scanr?.date_extraction ?? null,
    snapshot_openalex: meta.openalex?.snapshot ?? null,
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
  const { ror_id, year_min, year_max, discipline, domaine, include_components } = query;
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
    domaine,
    discipline,
    entiteId: ror_id ?? ENTITE_NATIONALE,
    fin,
    periode: debut <= fin ? [debut, fin] : null,
    provisoires: new Set(annees.slice(-BREVETS_NB_ANNEES_PROVISOIRES)),
  };
}

function domaineFilter(filters) {
  if (filters.discipline) return filters.discipline;
  if (filters.domaine) return { $regex: `^${filters.domaine}` };
  return undefined;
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

function calculNoai(rows) {
  const nb_dois = totalise(rows, ["nb_dois"]).nb_dois;
  const nb_dois_oa = totalise(rows, ["nb_dois_oa"]).nb_dois_oa;
  const lignesReference = rows.filter(({ nb_dois }) => nb_dois > 0);
  const referenceIncomplete = lignesReference.some(({ reference_nb_total, reference_nb_oa }) =>
    !reference_nb_total || !reference_nb_oa || reference_nb_oa > reference_nb_total);
  const oaReferenceAttendu = lignesReference.reduce((total, row) => {
    if (!row.reference_nb_total || !row.reference_nb_oa || row.reference_nb_oa > row.reference_nb_total) return total;
    return total + row.nb_dois * row.reference_nb_oa / row.reference_nb_total;
  }, 0);
  const tauxOa = ratio(nb_dois_oa, nb_dois);
  const tauxReference = nb_dois && !referenceIncomplete ? oaReferenceAttendu / nb_dois : null;
  return {
    nb_dois,
    nb_dois_oa,
    noai: !tauxReference
      ? null
      : { denominateur: tauxReference, numerateur: tauxOa.valeur, valeur: tauxOa.valeur / tauxReference },
    taux_oa: tauxOa,
    taux_reference: tauxReference,
  };
}

async function loadNoai(filters) {
  if (!filters.periode) return [];
  const disciplineMatch = domaineFilter(filters);
  return (await getCollection("brevets_oa_detail"))
    .find({
      ...(await matchEntites(Array.isArray(filters.entiteId) ? filters.entiteId : [filters.entiteId], filters.avecComposantes)),
      annee: { $gte: filters.periode[0], $lte: filters.periode[1] },
      ...(disciplineMatch && { discipline_code: disciplineMatch }),
    }, {
      projection: {
        _id: 0, entite_id: 1, annee: 1, annee_publication: 1, discipline_code: 1, nb_dois: 1, nb_dois_oa: 1,
        reference_nb_total: 1, reference_nb_oa: 1,
      },
    })
    .toArray();
}

function getNoaiByYear(rows, provisoires) {
  const grouped = new Map();
  for (const row of rows) {
    const list = grouped.get(row.annee) ?? [];
    list.push(row);
    grouped.set(row.annee, list);
  }
  return [...grouped.entries()]
    .map(([annee, details]) => ({
      annee,
      ...calculNoai(details),
      provisoire: provisoires.has(annee),
    }))
    .sort((a, b) => a.annee - b.annee);
}

function selectLatestNoai(annees) {
  return [...annees].reverse().find(({ noai, provisoire }) => noai && !provisoire)
    ?? [...annees].reverse().find(({ noai }) => noai)
    ?? null;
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
      seuils: { familles: BREVETS_SEUIL_FAMILLES, dois: BREVETS_SEUIL_DOIS },
      controles: meta.controles,
      methode: meta.methode,
      sources: getSourcesBrevets(meta),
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
  const [science, noaiRows] = await Promise.all([loadScience(filters), loadNoai(filters)]);
  const noaiYears = getNoaiByYear(noaiRows, filters.provisoires);
  const noaiYear = selectLatestNoai(noaiYears);
  const totals = aggregateScience(science);
  res.json({
    data: {
      entite_id: filters.entiteId,
      periode: filters.periode,
      disponible: science.length > 0,
      ...totals,
      noai: noaiYear?.noai ?? null,
      annee_noai: noaiYear?.annee ?? null,
      provisoire_noai: noaiYear?.provisoire ?? false,
      fiable_noai: noaiYear ? reliability(noaiYear.nb_dois, BREVETS_SEUIL_DOIS) : false,
      taux_oa_noai: noaiYear?.taux_oa ?? ratio(0, 0),
      filtre_discipline_applique: Boolean(filters.discipline || filters.domaine),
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
      data: { entite_id: filters.entiteId, periode: null, annees: [], sources: getSourcesBrevets(meta) },
      provenance: provenance(meta),
    });
  }
  const [science, noaiRows] = await Promise.all([loadScience(filters), loadNoai(filters)]);
  const scienceByYear = new Map(science.map((row) => [row.annee, aggregateScience([row])]));
  const noaiByYear = new Map(getNoaiByYear(noaiRows, filters.provisoires).map((row) => [row.annee, row]));
  const annees = Array.from({ length: filters.periode[1] - filters.periode[0] + 1 }, (_value, index) => {
    const annee = filters.periode[0] + index;
    const totals = scienceByYear.get(annee);
    const noai = noaiByYear.get(annee);
    return {
      annee,
      nb_familles: totals?.nb_familles ?? null,
      nb_familles_avec_science: totals?.nb_familles_avec_science ?? null,
      taux_science: totals?.taux_science ?? null,
      noai: noai?.noai ?? null,
      taux_oa: noai?.taux_oa ?? null,
      nb_dois: noai?.nb_dois ?? 0,
      provisoire: filters.provisoires.has(annee),
    };
  });
  return res.json({
    data: {
      entite_id: filters.entiteId,
      periode: filters.periode,
      annees,
      filtre_discipline_applique: Boolean(filters.discipline || filters.domaine),
      sources: getSourcesBrevets(meta),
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
        entite_id: filters.entiteId, periode: null, cpc: [], disciplines: [], domaines: [], sources: getSourcesBrevets(meta),
      },
      provenance: provenance(meta),
    });
  }
  const cpcFilters = { ...filters, discipline: undefined, domaine: undefined };
  const [science, oaRows, disciplines] = await Promise.all([
    loadScience(cpcFilters, { cpc: true }),
    loadNoai(filters),
    (await getCollection("biblio_disciplines"))
      .find({ nomenclature_disciplinaire: "panel_erc" }, { projection: { _id: 0, discipline_code: 1, discipline_nom: 1, domaine_code: 1, domaine_nom: 1 } })
      .toArray(),
  ]);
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

  const labels = new Map(disciplines.map((item) => [item.discipline_code, item]));
  const byDiscipline = new Map();
  for (const row of oaRows) {
    const label = labels.get(row.discipline_code);
    const current = byDiscipline.get(row.discipline_code) ?? { label, rows: [] };
    current.rows.push(row);
    byDiscipline.set(row.discipline_code, current);
  }
  const repartition = [...byDiscipline.entries()].map(([discipline_code, group]) => {
    const values = calculNoai(group.rows);
    return {
      discipline_code,
      discipline_nom: group.label?.discipline_nom ?? discipline_code,
      domaine_code: group.label?.domaine_code ?? discipline_code.slice(0, 2),
      domaine_nom: group.label?.domaine_nom ?? group.label?.domaine_code ?? discipline_code.slice(0, 2),
      ...values,
      fiable: reliability(values.nb_dois, BREVETS_SEUIL_DOIS),
    };
  }).sort((a, b) => b.nb_dois - a.nb_dois || a.discipline_code.localeCompare(b.discipline_code));
  const byDomaine = new Map();
  for (const row of oaRows) {
    const code = row.discipline_code.slice(0, 2);
    const group = byDomaine.get(code) ?? [];
    group.push(row);
    byDomaine.set(code, group);
  }
  const domaines = [...byDomaine.entries()].map(([domaine_code, rows]) => {
    const label = labels.get(`${domaine_code}1`);
    const values = calculNoai(rows);
    return {
      domaine_code,
      domaine_nom: label?.domaine_nom ?? domaine_code,
      ...values,
      fiable: reliability(values.nb_dois, BREVETS_SEUIL_DOIS),
    };
  }).sort((a, b) => b.nb_dois - a.nb_dois || a.domaine_code.localeCompare(b.domaine_code));

  return res.json({
    data: {
      entite_id: filters.entiteId,
      periode: filters.periode,
      cpc,
      disciplines: repartition,
      domaines,
      filtre_discipline_applique: Boolean(filters.discipline || filters.domaine),
      sources: getSourcesBrevets(meta),
    },
    provenance: provenance(meta),
  });
});

router.route(`${BASE}/etablissements`).get(async (req, res) => {
  const [meta, annees] = await Promise.all([getMeta(), getYears()]);
  if (!annees.length) throw new NotFoundError("No patent years are available");
  const filters = parseFilters(req.query, annees);
  const { indicateur = "taux_science", groupe } = req.query;
  if (!["taux_science", "noai"].includes(indicateur)) {
    throw new BadRequestError("indicateur must be taux_science or noai");
  }
  if (groupe && !CODES_GROUPES.includes(groupe)) {
    throw new BadRequestError(`groupe must be one of ${CODES_GROUPES.join(", ")}`);
  }
  const { membres, groupe: groupeSelection, groupeSelection: groupeEntite, groupes } = await loadGroupeEtablissements(
    await getCollection("entites"), filters.entiteId === ENTITE_NATIONALE ? null : filters.entiteId, groupe,
  );
  const empty = {
    entite_id: filters.entiteId, groupe: groupeSelection, groupe_selection: groupeEntite,
    groupes, indicateur, periode: filters.periode, points: [], exclus: [], exclus_details: [], quadrants: { hd: [], hg: [], bd: [], bg: [] },
    references: { niveau: { libelle: "Médiane du groupe", valeur: null }, dynamique: { libelle: "Évolution médiane du groupe", valeur: null }, international: null },
    bornes: { x: [null, null], y: [0, 1] }, tailles: [], periodes: null, seuil_fiabilite: indicateur === "noai" ? BREVETS_SEUIL_DOIS : BREVETS_SEUIL_FAMILLES,
    sources: getSourcesBrevets(meta),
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
  const [science, oaRows, consolides] = await Promise.all([
    loadScience(groupFilters),
    loadNoai(groupFilters),
    getEtablissementsConsolides(ids, filters.avecComposantes),
  ]);
  const points = membres.map((membre) => {
    const parEntiteScience = science.filter(({ entite_id }) => entite_id === membre.entite_id);
    const parEntiteNoai = oaRows.filter(({ entite_id }) => entite_id === membre.entite_id);
    const getValue = (anneesCible) => {
      const debut = anneesCible[0];
      const fin = anneesCible[1];
      if (indicateur === "noai") {
        const valeur = calculNoai(parEntiteNoai.filter(({ annee }) => annee >= debut && annee <= fin));
        return { ratio: valeur.noai, taille: valeur.nb_dois, effectif: valeur.nb_dois };
      }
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
    point.min_effectif >= (indicateur === "noai" ? BREVETS_SEUIL_DOIS : BREVETS_SEUIL_FAMILLES));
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
