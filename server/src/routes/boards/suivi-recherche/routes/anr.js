import express from "express";

import { BadRequestError } from "../../../../commons/errors/index.js";
import { getCollection } from "../collections.js";
import { getEtablissementsConsolides, matchEntites, parseIncludeComponents } from "../etablissements-composantes.js";
import { CODES_GROUPES, computePeriodes, getReferencesMedianes, loadGroupeEtablissements, shapeMatrice } from "../matrice.js";
import { getSourcesAnr } from "../sources.js";

// Projets ANR (athena : anr_meta, anr_effectifs ; contrat de données, « anr_effectifs »).
// Projets financés seulement : les candidatures ne sont pas disponibles, donc ni taux de succès ni taux de candidature.
// Par défaut, tous les projets ANR ; filtre en option : la composante du plan d'action de l'ANR
// (anr_effectifs.composante). L'appel à projets générique (`aapg`) comprend ses cinq instruments (PRC, JCJC, PRCE, PRCI,
// PRME), comme dans les bilans de l'ANR : la France (FR, qui compte tous les projets) retrouve les totaux publiés.
// Indicateurs : projets financés, part des projets coordonnés, part du total France (établissement).
// Un projet compte 1 pour chaque établissement de ses partenaires (tutelles comprises) : les parts ne s'additionnent pas.
// Établissements : participations de scanR, mêmes règles et mêmes chiffres que le tableau de bord Financements par AAP ;
// l'établissement seul, ou avec ses établissements composantes (`include_components`, etablissements-composantes.js).

const router = new express.Router();

const ENTITE_NATIONALE = "FR";
const DOMAINES = ["LS", "PE", "SH"];
const CODE_PATTERN = /^[A-Za-z0-9]+$/;
const ROR_PATTERN = /^0[a-z0-9]{6}[0-9]{2}$/;
// En dessous de ce nombre de projets (part de coordination, ou une des deux périodes de la matrice), l'indicateur est
// signalé comme peu fiable
const SEUIL_PROJETS = 10;

async function getMeta() {
  return (await getCollection("anr_meta")).findOne({}, { projection: { _id: 0, parametres: 0, instruments: 0 } });
}

function parseYear(value, name) {
  const year = Number.parseInt(value, 10);
  if (!Number.isInteger(year) || String(year) !== String(value)) throw new BadRequestError(`${name} must be a year`);
  return year;
}

// Mêmes paramètres que la bibliométrie, l'ERC et les prix (plugins/tableaux/reference/url-parameters.md, dont
// `include_components`), plus `composante` : code de anr_meta.composantes (absent : toutes les composantes, choix du
// tableau). La période demandée est ramenée aux années d'appel (de la composante choisie) ; `periode` est null si elles ne
// se recoupent pas.
function parseFilters(query, meta) {
  const { ror_id, year_min, year_max, discipline, domaine, composante, include_components } = query;
  if (ror_id && !ROR_PATTERN.test(ror_id)) throw new BadRequestError("invalid ror_id");
  if (discipline && !CODE_PATTERN.test(discipline)) throw new BadRequestError("invalid discipline");
  if (domaine && !DOMAINES.includes(domaine)) throw new BadRequestError(`domaine must be one of ${DOMAINES.join(", ")}`);
  const codes = meta.composantes.map(({ code }) => code);
  if (composante && !codes.includes(composante)) throw new BadRequestError(`composante must be one of ${codes.join(", ")}`);

  const choisie = meta.composantes.find(({ code }) => code === composante);
  const [premiere, derniere] = choisie ? [choisie.annee_min, choisie.annee_max] : [meta.annees[0], meta.annees.at(-1)];
  const debut = Math.max(year_min ? parseYear(year_min, "year_min") : premiere, premiere);
  const fin = Math.min(year_max ? parseYear(year_max, "year_max") : derniere, derniere);
  return {
    avecComposantes: parseIncludeComponents(include_components),
    composante: choisie?.code ?? null,
    entiteId: ror_id ?? ENTITE_NATIONALE,
    periode: debut <= fin ? [debut, fin] : null,
    disciplineMatch: discipline ?? (domaine ? { $regex: `^${domaine}` } : undefined),
  };
}

function ratio(numerateur = 0, denominateur = 0) {
  return { valeur: denominateur ? numerateur / denominateur : null, numerateur, denominateur };
}

function range([debut, fin]) {
  return Array.from({ length: fin - debut + 1 }, (_, index) => debut + index);
}

// Projets financés et projets coordonnés par entité et année d'appel, dans la composante choisie ou toutes (France
// toujours chargée : dénominateur des parts), chaque établissement dans sa vue (seul ou avec ses composantes). Avec une
// discipline, les projets sans panel ERC ne comptent pas.
async function loadEffectifs({ avecComposantes, composante, disciplineMatch, periode }, entiteIds) {
  const match = {
    ...(await matchEntites([...entiteIds, ENTITE_NATIONALE], avecComposantes)),
    annee_appel: { $gte: periode[0], $lte: periode[1] },
  };
  if (composante) match.composante = composante;
  if (disciplineMatch) match.discipline_code = disciplineMatch;
  return (await getCollection("anr_effectifs"))
    .aggregate([
      { $match: match },
      {
        $group: {
          _id: { entite_id: "$entite_id", annee: "$annee_appel" },
          nb: { $sum: "$nb_laureats" },
          coordination: { $sum: "$nb_laureats_coordination" },
        },
      },
    ])
    .toArray();
}

function somme(rows, entiteId, annees, champ = "nb") {
  return rows
    .filter(({ _id }) => _id.entite_id === entiteId && annees.includes(_id.annee))
    .reduce((total, row) => total + row[champ], 0);
}

// On additionne d'abord, on divise ensuite (contrat de données §4) : projets, part coordonnée, part du total France
function computeIndicateurs(rows, entiteId, annees) {
  const nb = somme(rows, entiteId, annees);
  return {
    nb_laureats: nb,
    coordination: ratio(somme(rows, entiteId, annees, "coordination"), nb),
    part: entiteId === ENTITE_NATIONALE ? null : ratio(nb, somme(rows, ENTITE_NATIONALE, annees)),
  };
}

function classer(ratios, entiteId) {
  const classees = ratios.filter(({ ratio: r }) => r.valeur !== null).sort((a, b) => b.ratio.valeur - a.ratio.valeur);
  const index = classees.findIndex(({ entite_id: id }) => id === entiteId);
  return { rang: index >= 0 ? index + 1 : null, nb: classees.length };
}

function getProvisoires(meta, annees) {
  return meta.annees_provisoires.filter((annee) => annees.includes(annee));
}

router.route("/suivi-recherche/financements/anr/meta").get(async (req, res) => {
  const meta = await getMeta();
  res.json({
    annees: meta.annees,
    annees_provisoires: meta.annees_provisoires,
    composantes: meta.composantes.map(({ code, libelle, description, annee_min, annee_max, instruments }) => ({
      code,
      libelle,
      description,
      annee_min,
      annee_max,
      instruments: instruments.map(({ code: instrument }) => instrument),
    })),
    plan_action_url: meta.plan_action_url,
    pct_projets_classes: meta.controles?.pct_projets_classes ?? null,
    seuil_fiabilite: SEUIL_PROJETS,
    methode: meta.methode,
    sources: getSourcesAnr(meta),
  });
});

// Chiffres clés de l'entité sur la période, dans la composante choisie (`composante` null : toutes)
router.route("/suivi-recherche/financements/anr/indicateurs").get(async (req, res) => {
  const meta = await getMeta();
  const filters = parseFilters(req.query, meta);
  if (!filters.periode) return res.json({ composante: filters.composante, periode: null });

  const annees = range(filters.periode);
  const rows = await loadEffectifs(filters, [filters.entiteId]);
  return res.json({
    composante: filters.composante,
    periode: filters.periode,
    annees_provisoires: getProvisoires(meta, annees),
    ...computeIndicateurs(rows, filters.entiteId, annees),
  });
});

// Projets financés de l'entité, année d'appel par année d'appel, dans la composante choisie (null : toutes)
router.route("/suivi-recherche/financements/anr/evolution").get(async (req, res) => {
  const meta = await getMeta();
  const filters = parseFilters(req.query, meta);
  if (!filters.periode) return res.json({ composante: filters.composante, periode: null, annees: [] });

  const rows = await loadEffectifs(filters, [filters.entiteId]);
  return res.json({
    composante: filters.composante,
    periode: filters.periode,
    annees: range(filters.periode).map((annee) => ({
      annee,
      provisoire: meta.annees_provisoires.includes(annee),
      ...computeIndicateurs(rows, filters.entiteId, [annee]),
    })),
  });
});

// Établissements d'un groupe comparable : matrice niveau × dynamique, même grammaire que l'ERC et les prix.
// Niveau : part des projets français (de la composante choisie, sinon de tous) ; dynamique : évolution relative entre deux périodes ;
// références : médianes du groupe ; pas de repère international (financeur national) ; taille : projets de la période
// d'arrivée. Rang de l'établissement choisi sur la période. Avec `include_components`, chaque établissement qui a des
// établissements composantes compte avec elles (`avec_composantes` du point).
router.route("/suivi-recherche/financements/anr/positionnement-etablissements").get(async (req, res) => {
  const meta = await getMeta();
  const { groupe: groupeDemande } = req.query;
  if (groupeDemande && !CODES_GROUPES.includes(groupeDemande)) throw new BadRequestError(`groupe must be one of ${CODES_GROUPES.join(", ")}`);
  const filters = parseFilters(req.query, meta);
  const selectionId = req.query.ror_id ?? null;

  const { groupe, groupeSelection, groupes, membres } = await loadGroupeEtablissements(await getCollection("entites"), selectionId, groupeDemande);
  const contexte = { composante: filters.composante, groupe, groupes, groupe_selection: groupeSelection };
  const periodes = filters.periode
    ? computePeriodes(filters.periode[0], filters.periode[1], range(filters.periode), meta.annees_provisoires, true)
    : null;
  if (!periodes) return res.json({ ...contexte, periodes: null });

  const annees = range(filters.periode);
  const ids = membres.map(({ entite_id: id }) => id);
  const [rows, consolides] = await Promise.all([loadEffectifs(filters, ids), getEtablissementsConsolides(ids, filters.avecComposantes)]);
  const part = (id, ans) => ratio(somme(rows, id, ans), somme(rows, ENTITE_NATIONALE, ans));

  const depart = range(periodes.depart);
  const arrivee = range(periodes.arrivee);
  const points = membres.map((etablissement) => {
    const id = etablissement.entite_id;
    const niveauArrivee = part(id, arrivee);
    const niveauDepart = part(id, depart);
    return {
      entite_id: id,
      nom: etablissement.nom,
      sigle: etablissement.sigle ?? null,
      categorie: etablissement.categorie,
      niveau: niveauArrivee,
      niveau_depart: niveauDepart,
      dynamique: niveauDepart.valeur && niveauArrivee.valeur !== null ? (niveauArrivee.valeur / niveauDepart.valeur - 1) * 100 : null,
      nb_laureats: niveauArrivee.numerateur,
      taille: niveauArrivee.numerateur,
      // Projets les moins nombreux des deux périodes, pour la fiabilité de l'évolution
      min_laureats: Math.min(niveauDepart.numerateur, niveauArrivee.numerateur),
      avec_composantes: consolides.includes(id),
      focus: id === selectionId,
    };
  });

  const parts = membres.map(({ entite_id: id }) => ({ entite_id: id, ratio: part(id, annees) }));
  const choisi = parts.find(({ entite_id: id }) => id === selectionId);
  const coordination = choisi ? ratio(somme(rows, selectionId, annees, "coordination"), choisi.ratio.numerateur) : null;

  return res.json({
    ...contexte,
    indicateur: "part_laureats",
    periode: filters.periode,
    periodes,
    annees_provisoires: getProvisoires(meta, annees),
    provisoire: arrivee.some((annee) => meta.annees_provisoires.includes(annee)),
    seuil_fiabilite: SEUIL_PROJETS,
    classement: choisi
      ? { nb_laureats: choisi.ratio.numerateur, coordination, part: { ratio: choisi.ratio, ...classer(parts, selectionId) } }
      : null,
    ...shapeMatrice(points, getReferencesMedianes(points, (p) => p.entite_id), (p) => p.entite_id, (p) => p.min_laureats >= SEUIL_PROJETS),
  });
});

export default router;
