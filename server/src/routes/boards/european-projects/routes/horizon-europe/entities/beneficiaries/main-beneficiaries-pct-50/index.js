import express from "express";

import { db } from "../../../../../../../../services/mongo.js";
import { checkQuery, recreateIndex } from "../../../../../../../utils.js";

const router = new express.Router();

const collection_projects_entities = "european-projects_projects-entities";

// Niveau sélectionné le plus fin (destination > thématique > programme > pilier)
// Renvoyé au front dans le champ "level" : { type, items: [{ code, name_fr, name_en }] } ou null
const LEVELS = [
  { type: "destination", param: "destinations", separator: ",", codeKey: "destination_code", nameKey: null },
  { type: "topic", param: "thematics", separator: ",", codeKey: "thema_code", nameKey: "thema_name" },
  { type: "program", param: "programs", separator: "|", codeKey: "programme_code", nameKey: "programme_name" },
  { type: "pillar", param: "pillars", separator: "|", codeKey: "pilier_code", nameKey: "pilier_name" },
];

async function getLevel(query) {
  const level = LEVELS.find((l) => query[l.param]);
  if (!level) return null;

  let codes = query[level.param].split(level.separator);
  if (level.type === "topic") {
    codes = codes.filter((code) => !["ERC", "MSCA"].includes(code));
  }
  if (codes.length === 0) return null;

  // les destinations sont affichées par leur code
  if (!level.nameKey) {
    return { type: level.type, items: codes.map((code) => ({ code })) };
  }

  const items = await db
    .collection(collection_projects_entities)
    .aggregate([
      {
        $match: { [level.codeKey]: { $in: codes } },
      },
      {
        $group: {
          _id: `$${level.codeKey}`,
          name_fr: { $first: `$${level.nameKey}_fr` },
          name_en: { $first: `$${level.nameKey}_en` },
        },
      },
      {
        $project: {
          _id: 0,
          code: "$_id",
          name_fr: 1,
          name_en: 1,
        },
      },
    ])
    .toArray();

  // garde l'ordre de la sélection et le code si aucun nom n'est trouvé
  return {
    type: level.type,
    items: codes.map((code) => items.find((item) => item.code === code) ?? { code }),
  };
}

router
  .route("/european-projects/beneficiaries/main-beneficiaries-pct-50")
  .get(async (req, res) => {
    if (!req.query.country_code) {
      return res.status(400).json({ error: "Le code pays est requis" });
    }

    try {
      const filters = checkQuery(req.query, ["country_code"], res);

      // test filters (thematics, programs, thematics, destinations)
      if (req.query.pillars) {
        const pillars = req.query.pillars.split("|");
        filters.pilier_code = { $in: pillars };
      }
      if (req.query.programs) {
        const programs = req.query.programs.split("|");
        filters.programme_code = { $in: programs };
      }
      if (req.query.thematics) {
        const thematics = req.query.thematics.split(",");
        const filteredThematics = thematics.filter(
          (thematic) => !["ERC", "MSCA"].includes(thematic),
        );
        filters.thema_code = { $in: filteredThematics };
      }
      if (req.query.destinations) {
        const destinations = req.query.destinations.split(",");
        filters.destination_code = { $in: destinations };
      }
      if (req.query.years) {
        const years = req.query.years.split("|");
        filters.call_year = { $in: years };
      }
      if (req.query.isEjo) {
        filters.is_ejo = { $eq: req.query.isEjo === "true" ? true : false };
      }
      filters.framework = "Horizon Europe";
      filters.stage = "successful";

      const [data, level] = await Promise.all([
        db
          .collection(collection_projects_entities)
          .aggregate([
            {
              $match: filters,
            },
            {
              $group: {
                _id: {
                  name: "$entities_name_group",
                  acronym: "$entities_acronym_group",
                },
                total_fund_eur: { $sum: "$calculated_fund" },
              },
            },
            {
              $project: {
                _id: 0,
                name: "$_id.name",
                acronym: "$_id.acronym",
                total_fund_eur: 1,
              },
            },
            {
              $sort: { total_fund_eur: -1 },
            },
          ])
          .toArray(),
        getLevel(req.query),
      ]);

      const total = data.reduce((acc, el) => acc + el.total_fund_eur, 0);
      const half = total / 2;

      // get list who represent 50% of the total
      const list = [];
      let currentTotal = 0;
      for (let i = 0; i < data.length; i++) {
        if (currentTotal < half) {
          list.push(data[i]);
          currentTotal += data[i].total_fund_eur;
        }
      }

      res.status(200).json({ total_fund_eur: total, list, level });
    } catch (error) {
      console.error("Error fetching main beneficiaries:", error);
      res.status(500).json({ error: "Erreur interne du serveur" });
    }
  });

// Route pour créer l'index pour main-beneficiaries-pct-50
router
  .route("/european-projects/beneficiaries/main-beneficiaries-pct-50_indexes")
  .get(async (req, res) => {
    try {
      await recreateIndex(
        db.collection(collection_projects_entities),
        {
          // Champs de filtrage (ordre optimisé pour la sélectivité)
          country_code: 1,
          framework: 1,
          pilier_code: 1,
          programme_code: 1,
          thema_code: 1,
          destination_code: 1,
          // Champs utilisés dans le groupement et la projection
          entities_name_group: 1,
          entities_acronym_group: 1,
          fund_eur: 1,
          stage: 1,
        },
        "idx_main_beneficiaries_pct_50_covered",
      );

      res.status(201).json({
        message:
          "Index couvert pour main-beneficiaries-pct-50 créé avec succès",
        indexName: "idx_main_beneficiaries_pct_50_covered",
      });
    } catch (error) {
      console.error("Erreur lors de la création de l'index couvert:", error);
      res
        .status(500)
        .json({ error: "Erreur lors de la création de l'index couvert" });
    }
  });

export default router;