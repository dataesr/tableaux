import express from "express";
import { db } from "../../../../services/mongo.js";
import { recreateIndex } from "../../../utils.js";
import { EXCLUDED_CALL_YEARS } from "../config.js";

const router = new express.Router();
const routesPrefix = "/european-projects/evolution-pcri";

const collections_projects_evolution = "european-projects_evolution";

// Années exclues (définies dans config.js), en string + number pour couvrir le type stocké
const excludedYearsValues = EXCLUDED_CALL_YEARS.flatMap((y) => [y, Number(y)]);

// Construit le filtre call_year en excluant toujours les années exclues
function buildCallYearFilter(callYearsParam) {
  const filter = { $nin: excludedYearsValues };
  if (callYearsParam) {
    filter.$in = callYearsParam
      .split("|")
      .filter((y) => !EXCLUDED_CALL_YEARS.includes(String(y)));
  }
  return filter;
}

router
  .route(routesPrefix + "/get-evolution-by-country")
  .get(async (req, res) => {
    const filters = {};

    // Filtre optionnel pour country_code
    if (req.query.country_code) {
      filters.country_code = req.query.country_code.toUpperCase();
    }

    // Filtres optionnels
    if (req.query.frameworks) {
      const frameworks = req.query.frameworks.split("|");
      filters.framework = { $in: frameworks };
    }
    if (req.query.stages) {
      const stages = req.query.stages.split("|");
      filters.stage = { $in: stages };
    }
    filters.call_year = buildCallYearFilter(req.query.call_years);

    try {
      const evolution = await db
        .collection(collections_projects_evolution)
        .find(filters)
        .project({
          _id: 0,
          call_year: 1,
          framework: 1,
          country_name_fr: 1,
          country_code: 1,
          stage: 1,
          number_involved: 1,
          coordination_number: 1,
          funding: 1,
          project_number: 1,
          share_number_involved: 1,
          share_coordination_number: 1,
          share_funding: 1,
          share_project_number: 1,
        })
        .sort({ call_year: 1, framework: 1 })
        .toArray();

      res.status(200).json(evolution);
    } catch (error) {
      console.error("Error fetching evolution by country:", error);
      res.status(500).json({ error: "Erreur interne du serveur" });
    }
  });

// Route pour créer l'index pour get-evolution-by-country
router
  .route(routesPrefix + "/get-evolution-by-country_indexes")
  .get(async (req, res) => {
    try {
      await recreateIndex(
        db.collection(collections_projects_evolution),
        {
          country_code: 1,
          framework: 1,
          stage: 1,
          call_year: 1,
        },
        "idx_evolution_by_country",
      );

      res.status(201).json({ message: "Index recréé avec succès" });
    } catch (error) {
      console.error("Erreur lors de la recréation de l'index:", error);
      res
        .status(500)
        .json({ error: "Erreur lors de la recréation de l'index" });
    }
  });

// Route pour récupérer l'évolution globale (tous pays)
router.route(routesPrefix + "/get-evolution-global").get(async (req, res) => {
  const filters = {};

  // Filtres optionnels
  if (req.query.frameworks) {
    const frameworks = req.query.frameworks.split("|");
    filters.framework = { $in: frameworks };
  }
  if (req.query.stages) {
    const stages = req.query.stages.split("|");
    filters.stage = { $in: stages };
  }
  filters.call_year = buildCallYearFilter(req.query.call_years);
  // Filtrer pour obtenir uniquement les données "ALL" (tous pays)
  filters.country_code = "ALL";

  try {
    const evolution = await db
      .collection(collections_projects_evolution)
      .find(filters)
      .project({
        _id: 0,
        call_year: 1,
        framework: 1,
        country_name_fr: 1,
        country_code: 1,
        stage: 1,
        number_involved: 1,
        coordination_number: 1,
        funding: 1,
        project_number: 1,
        share_number_involved: 1,
        share_coordination_number: 1,
        share_funding: 1,
        share_project_number: 1,
      })
      .sort({ call_year: 1, framework: 1 })
      .toArray();

    res.status(200).json(evolution);
  } catch (error) {
    console.error("Error fetching global evolution:", error);
    res.status(500).json({ error: "Erreur interne du serveur" });
  }
});

// Route pour récupérer l'évolution par framework
router
  .route(routesPrefix + "/get-evolution-by-framework")
  .get(async (req, res) => {
    const filters = {};

    if (req.query.country_code) {
      filters.country_code = req.query.country_code;
    }
    if (req.query.stages) {
      const stages = req.query.stages.split("|");
      filters.stage = { $in: stages };
    }
    filters.call_year = buildCallYearFilter(req.query.call_years);

    try {
      const evolution = await db
        .collection(collections_projects_evolution)
        .aggregate([
          { $match: filters },
          {
            $group: {
              _id: {
                framework: "$framework",
                call_year: "$call_year",
                stage: "$stage",
              },
              total_funding: { $sum: "$funding" },
              total_projects: { $sum: "$project_number" },
              total_involved: { $sum: "$number_involved" },
              total_coordination: { $sum: "$coordination_number" },
            },
          },
          {
            $project: {
              _id: 0,
              framework: "$_id.framework",
              call_year: "$_id.call_year",
              stage: "$_id.stage",
              total_funding: 1,
              total_projects: 1,
              total_involved: 1,
              total_coordination: 1,
            },
          },
          {
            $sort: {
              call_year: 1,
              framework: 1,
            },
          },
        ])
        .toArray();

      res.status(200).json(evolution);
    } catch (error) {
      console.error("Error fetching evolution by framework:", error);
      res.status(500).json({ error: "Erreur interne du serveur" });
    }
  });

export default router;
