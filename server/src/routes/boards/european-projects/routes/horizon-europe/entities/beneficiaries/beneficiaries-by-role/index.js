import express from "express";

import { db } from "../../../../../../../../services/mongo.js";
import { recreateIndex } from "../../../../../../../utils.js";

const router = new express.Router();

const collection_projects_entities = "european-projects_projects-entities";

// Champs code / libellés par niveau (noms *_name_* à vérifier dans la collection)
const LEVEL_FIELDS = {
  pillar: ["pilier_code", "pilier_name_fr", "pilier_name_en"],
  program: ["programme_code", "programme_name_fr", "programme_name_en"],
  topic: ["thema_code", "thema_name_fr", "thema_name_en"],
  destination: [
    "destination_code",
    "destination_name_fr",
    "destination_name_en",
  ],
};

router
  .route("/european-projects/beneficiaries/beneficiaries-by-role")
  .get(async (req, res) => {
    try {
      const filters = { framework: "Horizon Europe" };
      // Niveau le plus fin sélectionné (pilier < programme < thématique < destination)
      let levelType = null;

      // Ajouter les filtres optionnels (similaire à main-beneficiaries-pct-50)
      if (req.query.pillars) {
        const pillars = req.query.pillars.split("|");
        filters.pilier_code = { $in: pillars };
        levelType = "pillar";
      }
      if (req.query.programs) {
        const programs = req.query.programs.split("|");
        filters.programme_code = { $in: programs };
        levelType = "program";
      }
      if (req.query.thematics) {
        const thematics = req.query.thematics.split(",");
        const filteredThematics = thematics.filter(
          (thematic) => !["ERC", "MSCA"].includes(thematic),
        );
        // Si seuls ERC / MSCA sont sélectionnés, $in: [] ne renverrait rien
        if (filteredThematics.length) {
          filters.thema_code = { $in: filteredThematics };
          levelType = "topic";
        }
      }
      if (req.query.destinations) {
        const destinations = req.query.destinations.split(",");
        filters.destination_code = { $in: destinations };
        levelType = "destination";
      }
      if (req.query.years) {
        const years = req.query.years.split("|");
        filters.call_year = { $in: years };
      }

      if (req.query.isEjo) {
        filters.is_ejo = { $eq: req.query.isEjo === "true" ? true : false };
      }

      filters.country_code = req.query.country_code;
      filters.stage = "successful";

      const data = await db
        .collection(collection_projects_entities)
        .aggregate([
          {
            $match: filters,
          },
          {
            $group: {
              _id: {
                entity_id: "$entities_id_group",
                entity_name: "$entities_name_group",
                acronym: "$entities_acronym_group",
                country_code: "$country_code",
                country_name_fr: "$country_name_fr",
                country_name_en: "$country_name_en",
                role: "$role",
              },
              total_fund_eur: { $sum: "$calculated_fund" },
            },
          },
          {
            $group: {
              _id: {
                entity_id: "$_id.entity_id",
                entity_name: "$_id.entity_name",
                acronym: "$_id.acronym",
                country_code: "$_id.country_code",
                country_name_fr: "$_id.country_name_fr",
                country_name_en: "$_id.country_name_en",
              },
              total_fund_eur_coordination: {
                $sum: {
                  $cond: [
                    {
                      $eq: [{ $toLower: { $ifNull: ["$_id.role", ""] } }, "coordinator"],
                    },
                    "$total_fund_eur",
                    0,
                  ],
                },
              },
              total_fund_eur_partner: {
                $sum: {
                  $cond: [
                    {
                      $ne: [{ $toLower: { $ifNull: ["$_id.role", ""] } }, "coordinator"],
                    },
                    "$total_fund_eur",
                    0,
                  ],
                },
              },
              total_fund_eur: { $sum: "$total_fund_eur" },
            },
          },
          {
            $project: {
              _id: 0,
              entity_id: "$_id.entity_id",
              entity_name: "$_id.entity_name",
              acronym: "$_id.acronym",
              country_code: "$_id.country_code",
              country_name_fr: "$_id.country_name_fr",
              country_name_en: "$_id.country_name_en",
              total_fund_eur_coordination: 1,
              total_fund_eur_partner: 1,
              total_fund_eur: 1,
            },
          },
          {
            $sort: { total_fund_eur: -1 },
          },
          {
            $limit: 10,
          },
        ])
        .toArray();

      // Libellés du niveau sélectionné, au même format que les routes positioning
      let level = null;
      if (levelType) {
        const [codeField, nameFrField, nameEnField] = LEVEL_FIELDS[levelType];
        const items = await db
          .collection(collection_projects_entities)
          .aggregate([
            {
              $match: filters,
            },
            {
              $group: {
                _id: `$${codeField}`,
                name_fr: { $first: `$${nameFrField}` },
                name_en: { $first: `$${nameEnField}` },
              },
            },
            {
              $project: { _id: 0, code: "$_id", name_fr: 1, name_en: 1 },
            },
            {
              $sort: { code: 1 },
            },
          ])
          .toArray();
        level = { type: levelType, items };
      }

      // Réponse : { level, data } (data = 10 principaux participants)
      res.status(200).json({ level, data });
    } catch (error) {
      console.error("Error fetching beneficiaries by role:", error);
      res.status(500).json({ error: "Erreur interne du serveur" });
    }
  });

// Route pour créer l'index pour beneficiaries-by-role
router
  .route("/european-projects/beneficiaries/beneficiaries-by-role_indexes")
  .get(async (req, res) => {
    try {
      await recreateIndex(
        db.collection(collection_projects_entities),
        {
          // Champs de filtrage
          framework: 1,
          role: 1,
          pilier_code: 1,
          programme_code: 1,
          thema_code: 1,
          destination_code: 1,
          // Champs de groupement et calculs
          entities_name_group: 1,
          entities_id_group: 1,
          entities_acronym_group: 1,
          country_code: 1,
          country_name_fr: 1,
          country_name_en: 1,
          calculated_fund: 1,
          stage: 1,
        },
        "idx_beneficiaries_by_role_covered",
      );

      res.status(201).json({
        message: "Index pour beneficiaries-by-role créé avec succès",
        indexName: "idx_beneficiaries_by_role_covered",
      });
    } catch (error) {
      console.error(
        "Erreur lors de la création de l'index beneficiaries-by-role:",
        error,
      );
      res.status(500).json({ error: "Erreur lors de la création de l'index" });
    }
  });

export default router;