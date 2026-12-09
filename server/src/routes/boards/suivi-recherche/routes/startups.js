import express from "express";

import { BadRequestError, NotFoundError } from "../../../../commons/errors/index.js";
import { getCollection } from "../collections.js";
import { getSourcesStartups, getSourcesStartupsBpi } from "../sources.js";
import { matchEntites, parseIncludeComponents } from "../etablissements-composantes.js";

const router = new express.Router();

const ENTITE_NATIONALE = "FR";
const ROR_PATTERN = /^0[a-z0-9]{6}[0-9]{2}$/;
const STARTUPS_BASE = "/suivi-recherche/innovation/startups";
const DOMAINES = ["LS", "PE", "SH"];
const CODE_PATTERN = /^[A-Za-z0-9]+$/;

async function getMeta() {
  const meta = await (await getCollection("startups_meta"))
    .findOne({}, { projection: { _id: 0 } });
  if (!meta) throw new NotFoundError("Startup metadata is unavailable");
  return meta;
}

function parseYear(value, name) {
  const year = Number.parseInt(value, 10);
  if (!Number.isInteger(year) || String(year) !== String(value)) {
    throw new BadRequestError(`${name} must be a year`);
  }
  return year;
}

function getPeriode(query, annees) {
  if (!annees.length) throw new NotFoundError("No startup years are available");
  const debut = Math.max(query.year_min ? parseYear(query.year_min, "year_min") : annees[0], annees[0]);
  const fin = Math.min(query.year_max ? parseYear(query.year_max, "year_max") : annees.at(-1), annees.at(-1));
  return debut <= fin ? [debut, fin] : null;
}

function getSecteur(query) {
  if (query.secteur === undefined) return null;
  if (typeof query.secteur !== "string" || !/^[A-Za-z0-9_-]+$/.test(query.secteur)) {
    throw new BadRequestError("secteur must be a valid sector identifier");
  }
  const libelle = Buffer.from(query.secteur, "base64url").toString("utf8");
  if (!libelle.trim() || Buffer.from(libelle, "utf8").toString("base64url") !== query.secteur) {
    throw new BadRequestError("secteur must be a valid sector identifier");
  }
  return { code: query.secteur, libelle };
}

function getPanelMatch(query) {
  const { discipline, domaine } = query;
  if (discipline && (typeof discipline !== "string" || !CODE_PATTERN.test(discipline))) {
    throw new BadRequestError("invalid discipline");
  }
  if (domaine && (typeof domaine !== "string" || !DOMAINES.includes(domaine))) {
    throw new BadRequestError(`domaine must be one of ${DOMAINES.join(", ")}`);
  }
  if (discipline) return discipline;
  if (domaine) return { $regex: `^${domaine}` };
  return null;
}

function getSecteurLibelle(row) {
  if (row.statut_bpi === "absent") return "Absent de BPI";
  if (row.statut_bpi === "conflit") return "Classification BPI contradictoire";
  return row.secteur;
}

function getSecteurOption(libelle) {
  return { code: Buffer.from(libelle, "utf8").toString("base64url"), libelle };
}

function provenance(meta) {
  return {
    date_calcul: meta.date_calcul,
    date_observation: meta.source?.date_observation ?? null,
    empreinte_sha256: meta.source?.empreinte_sha256 ?? null,
  };
}

router.route(`${STARTUPS_BASE}/meta`).get(async (_req, res) => {
  const meta = await getMeta();
  res.json({
    data: {
      annees: meta.annees,
      annees_provisoires: meta.annees_provisoires,
      controles: meta.controles,
      date_observation: meta.source?.date_observation ?? null,
      methode: meta.methode,
      sources: getSourcesStartups(meta),
    },
    provenance: provenance(meta),
  });
});

router.route(`${STARTUPS_BASE}/entites`).get(async (_req, res) => {
  const meta = await getMeta();
  const rors = await (await getCollection("startups"))
    .distinct("entite_id", { entite_type: "etablissement" });
  const data = await (await getCollection("entites"))
    .find(
      { entite_type: "etablissement", entite_id: { $in: rors } },
      { projection: { _id: 0, entite_id: 1, entite_type: 1, nom: 1, sigle: 1, ville: 1, recherche: 1 } },
    )
    .sort({ nom: 1 })
    .toArray();
  res.json({ data, provenance: provenance(meta) });
});

router.route(`${STARTUPS_BASE}/evolution`).get(async (req, res) => {
  const meta = await getMeta();
  const { ror_id } = req.query;
  if (ror_id && !ROR_PATTERN.test(ror_id)) throw new BadRequestError("invalid ror_id");
  if (!meta.bpi?.source) throw new NotFoundError("Startup BPI metadata is unavailable");

  const entiteId = ror_id ?? ENTITE_NATIONALE;
  const avecComposantes = parseIncludeComponents(req.query.include_components);
  const panelMatch = getPanelMatch(req.query);
  const secteur = getSecteur(req.query);
  const periode = getPeriode(req.query, meta.annees);
  const sources = getSourcesStartupsBpi(meta);
  if (!periode) {
    return res.json({
      data: { entite_id: entiteId, periode: null, secteur, annees: [], sources },
      provenance: provenance(meta),
    });
  }

  const anneesProvisoires = new Set(meta.annees_provisoires);
  const effectifs = await (await getCollection("startups"))
    .find({
      ...(await matchEntites([entiteId], avecComposantes)),
      annee: { $gte: periode[0], $lte: periode[1] },
      ...(panelMatch && { panels_erc_candidats: panelMatch }),
    }, { projection: { _id: 0, annee: 1, nb_startups: 1, is_deeptech: 1, secteur: 1, statut_bpi: 1 } })
    .sort({ annee: 1 })
    .toArray();
  const parAnnee = new Map();
  for (const row of effectifs) {
    if (!Number.isInteger(row.nb_startups) || row.nb_startups < 0
      || !Object.hasOwn(row, "is_deeptech") || ![true, false, null].includes(row.is_deeptech)
      || typeof row.secteur !== "string" || typeof row.statut_bpi !== "string"
      || (row.statut_bpi !== "absent" && row.statut_bpi !== "conflit" && !row.secteur.trim())) {
      throw new NotFoundError("Startup aggregates require updated startup classifications");
    }
    if (secteur && getSecteurLibelle(row) !== secteur.libelle) continue;
    const annee = parAnnee.get(row.annee) ?? {
      nb_startups: 0,
      nb_startups_deeptech: 0,
      nb_startups_non_deeptech: 0,
      nb_startups_deeptech_inconnue: 0,
    };
    annee.nb_startups += row.nb_startups;
    if (row.is_deeptech === true) annee.nb_startups_deeptech += row.nb_startups;
    else if (row.is_deeptech === false) annee.nb_startups_non_deeptech += row.nb_startups;
    else annee.nb_startups_deeptech_inconnue += row.nb_startups;
    parAnnee.set(row.annee, annee);
  }
  const annees = Array.from({ length: periode[1] - periode[0] + 1 }, (_value, index) => {
    const annee = periode[0] + index;
    const effectifsAnnee = parAnnee.get(annee);
    return {
      annee,
      nb_startups: effectifsAnnee?.nb_startups ?? null,
      nb_startups_deeptech: effectifsAnnee?.nb_startups_deeptech ?? null,
      nb_startups_non_deeptech: effectifsAnnee?.nb_startups_non_deeptech ?? null,
      nb_startups_deeptech_inconnue: effectifsAnnee?.nb_startups_deeptech_inconnue ?? null,
      provisoire: anneesProvisoires.has(annee),
    };
  });

  return res.json({
    data: { entite_id: entiteId, periode, secteur, annees, sources },
    provenance: provenance(meta),
  });
});

router.route(`${STARTUPS_BASE}/profil`).get(async (req, res) => {
  const meta = await getMeta();
  const { ror_id } = req.query;
  if (ror_id && !ROR_PATTERN.test(ror_id)) throw new BadRequestError("invalid ror_id");
  if (!meta.bpi?.source) throw new NotFoundError("Startup BPI metadata is unavailable");
  const entiteId = ror_id ?? ENTITE_NATIONALE;
  const avecComposantes = parseIncludeComponents(req.query.include_components);
  const panelMatch = getPanelMatch(req.query);
  const secteur = getSecteur(req.query);
  const periode = getPeriode(req.query, meta.annees);
  const empty = {
    entite_id: entiteId, periode, secteur, secteurs_disponibles: [], secteurs: [], secteurs_deeptech: [],
    dates_bpi: meta.bpi.controles?.dates_observation ?? [],
    sources: getSourcesStartupsBpi(meta),
  };
  if (!periode) return res.json({ data: empty, provenance: provenance(meta) });

  const effectifs = await (await getCollection("startups")).find({
    ...(await matchEntites([entiteId], avecComposantes)),
    annee: { $gte: periode[0], $lte: periode[1] },
    ...(panelMatch && { panels_erc_candidats: panelMatch }),
  }, {
    projection: {
      _id: 0, annee: 1, nb_startups: 1, secteur: 1, secteur_deeptech: 1,
      statut_bpi: 1, is_deeptech: 1,
    },
  }).sort({ annee: 1 }).toArray();
  const secteurs = new Map();
  const secteursDisponibles = new Map();
  const secteursDeeptech = new Map();
  for (const row of effectifs) {
    if (!Number.isInteger(row.nb_startups) || row.nb_startups < 0
      || typeof row.secteur !== "string" || typeof row.secteur_deeptech !== "string"
      || !row.secteur_deeptech.trim() || typeof row.statut_bpi !== "string"
      || !Object.hasOwn(row, "is_deeptech") || ![true, false, null].includes(row.is_deeptech)
      || (row.statut_bpi !== "absent" && row.statut_bpi !== "conflit" && !row.secteur.trim())) {
      throw new NotFoundError("Startup profile requires updated startup aggregates");
    }
    if (!row.nb_startups) continue;
    const libelleSecteur = getSecteurLibelle(row);
    secteursDisponibles.set(libelleSecteur, getSecteurOption(libelleSecteur));
    if (secteur && libelleSecteur !== secteur.libelle) continue;
    secteurs.set(libelleSecteur, (secteurs.get(libelleSecteur) ?? 0) + row.nb_startups);
    const libelleDeeptech = row.is_deeptech === true
      ? row.secteur_deeptech === "Non renseigné" ? "Secteur deeptech non renseigné" : row.secteur_deeptech
      : row.is_deeptech === false ? "Non deeptech" : "Classification deeptech non renseignée";
    secteursDeeptech.set(libelleDeeptech, (secteursDeeptech.get(libelleDeeptech) ?? 0) + row.nb_startups);
  }
  const total = [...secteurs.values()].reduce((sum, nombre) => sum + nombre, 0);
  const distribution = (map) => [...map]
    .map(([libelle, nombre]) => ({
      libelle,
      nombre,
      part: {
        valeur: nombre / total,
        numerateur: nombre,
        denominateur: total,
      },
    }))
    .sort((a, b) => b.nombre - a.nombre || a.libelle.localeCompare(b.libelle, "fr"));
  return res.json({
    data: {
      ...empty,
      secteurs_disponibles: [...secteursDisponibles.values()]
        .sort((a, b) => a.libelle.localeCompare(b.libelle, "fr")),
      secteurs: distribution(secteurs),
      secteurs_deeptech: distribution(secteursDeeptech),
    },
    provenance: provenance(meta),
  });
});

router.route(`${STARTUPS_BASE}/panels`).get(async (req, res) => {
  const meta = await getMeta();
  const { ror_id } = req.query;
  if (ror_id && !ROR_PATTERN.test(ror_id)) throw new BadRequestError("invalid ror_id");
  if (req.query.secteur !== undefined) throw new BadRequestError("Sector filtering is unavailable for candidate panels");
  if (!meta.bpi?.infos_entreprises?.source) throw new NotFoundError("Startup BPI company metadata is unavailable");
  const entiteId = ror_id ?? ENTITE_NATIONALE;
  const avecComposantes = parseIncludeComponents(req.query.include_components);
  const panelMatch = getPanelMatch(req.query);
  const periode = getPeriode(req.query, meta.annees);
  const collection = await getCollection("startups_panels");
  const rows = periode ? await collection.find({
    ...(await matchEntites([entiteId], avecComposantes)),
    annee: { $gte: periode[0], $lte: periode[1] },
    ...(panelMatch && { discipline_code: panelMatch }),
  }, { projection: { _id: 0, discipline_code: 1, nb_startups: 1, statut: 1 } }).toArray() : [];
  const panels = new Map();
  for (const row of rows) {
    if (typeof row.discipline_code !== "string" || !/^(PE|LS|SH)\d+$/.test(row.discipline_code)
      || !Number.isInteger(row.nb_startups) || row.nb_startups < 0
      || !["disponible", "provisoire"].includes(row.statut)) {
      throw new NotFoundError("Invalid startup candidate panel aggregate");
    }
    const panel = panels.get(row.discipline_code) ?? { panel: row.discipline_code, nombre: 0, provisoire: false };
    panel.nombre += row.nb_startups;
    panel.provisoire ||= row.statut === "provisoire";
    panels.set(row.discipline_code, panel);
  }
  res.json({
    data: {
      entite_id: entiteId,
      periode,
      panels: [...panels.values()].sort((a, b) => b.nombre - a.nombre || a.panel.localeCompare(b.panel)),
      sources: [
        ...getSourcesStartupsBpi(meta),
        { libelle: "Bpifrance, informations entreprises (jeu non public)", url: null, date: meta.bpi.infos_entreprises.source.date_extraction ?? null },
      ],
    },
    provenance: provenance(meta),
  });
});

export default router;
