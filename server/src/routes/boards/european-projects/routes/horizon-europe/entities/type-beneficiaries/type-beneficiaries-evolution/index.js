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

// Route pour l'évolution temporelle des types de bénéficiaires par pays
router
  .route("/european-projects/type-beneficiaries/type-beneficiaries-evolution")
  .get(async (req, res) => {
    if (!req.query.country_code) {
      return res.status(400).json({ error: "Le code pays est requis" });
    }

    if (!req.query.cordis_type_entity_code) {
      return res
        .status(400)
        .json({ error: "Le code type d'entité CORDIS est requis" });
    }

    try {
      const filters = { framework: "Horizon Europe" };
      const targetCountry = req.query.country_code.toUpperCase();
      const targetEntityType = req.query.cordis_type_entity_code;
      // Niveau le plus fin sélectionné (pilier < programme < thématique < destination)
      let levelType = null;

      // Ajouter les filtres optionnels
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

      if (req.query.isEjo) filters.is_ejo = req.query.isEjo === "true";

      // Ajouter le filtre pour le type d'entité
      filters.cordis_type_entity_code = targetEntityType;

      if (req.query.stage) filters.stage = req.query.stage;

      // Première étape : obtenir le top 10 des pays pour ce type d'entité
      const top10Countries = await db
        .collection(collection_projects_entities)
        .aggregate([
          {
            $match: filters,
          },
          {
            $group: {
              _id: {
                country_code: "$country_code",
                country_name_fr: "$country_name_fr",
                country_name_en: "$country_name_en",
              },
              total_fund_eur: { $sum: "$calculated_fund" },
            },
          },
          {
            $project: {
              _id: 0,
              country_code: "$_id.country_code",
              country_name_fr: "$_id.country_name_fr",
              country_name_en: "$_id.country_name_en",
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

      // Vérifier si le pays cible est dans le top 10, sinon l'ajouter
      const targetCountryIndex = top10Countries.findIndex(
        (item) => item.country_code === targetCountry,
      );
      let selectedCountries = [...top10Countries];

      if (targetCountryIndex === -1) {
        // Le pays cible n'est pas dans le top 10, remplacer le 10ème
        const targetCountryData = await db
          .collection(collection_projects_entities)
          .aggregate([
            {
              $match: { ...filters, country_code: targetCountry },
            },
            {
              $group: {
                _id: {
                  country_code: "$country_code",
                  country_name_fr: "$country_name_fr",
                  country_name_en: "$country_name_en",
                },
                total_fund_eur: { $sum: "$calculated_fund" },
              },
            },
            {
              $project: {
                _id: 0,
                country_code: "$_id.country_code",
                country_name_fr: "$_id.country_name_fr",
                country_name_en: "$_id.country_name_en",
                total_fund_eur: 1,
              },
            },
          ])
          .toArray();

        if (targetCountryData.length > 0) {
          selectedCountries[9] = targetCountryData[0];
        } else {
          return res.status(404).json({
            error: "Aucune donnée trouvée pour ce pays et ce type d'entité",
          });
        }
      }

      // Obtenir les codes des pays sélectionnés
      const selectedCountryCodes = selectedCountries.map((c) => c.country_code);

      // Créer les filtres pour l'évolution temporelle (sans le filtre des années)
      const evolutionFilters = {
        framework: "Horizon Europe",
        cordis_type_entity_code: targetEntityType,
        country_code: { $in: selectedCountryCodes },
        stage: req.query.stage,
      };

      // Ajouter les filtres optionnels (sans les années)
      if (req.query.pillars) {
        const pillars = req.query.pillars.split("|");
        evolutionFilters.pilier_code = { $in: pillars };
      }
      if (req.query.programs) {
        const programs = req.query.programs.split("|");
        evolutionFilters.programme_code = { $in: programs };
      }
      if (req.query.thematics) {
        const thematics = req.query.thematics.split(",");
        const filteredThematics = thematics.filter(
          (thematic) => !["ERC", "MSCA"].includes(thematic),
        );
        if (filteredThematics.length) {
          evolutionFilters.thema_code = { $in: filteredThematics };
        }
      }
      if (req.query.destinations) {
        const destinations = req.query.destinations.split(",");
        evolutionFilters.destination_code = { $in: destinations };
      }
      if (req.query.isEjo) evolutionFilters.is_ejo = req.query.isEjo === "true";

      // Deuxième étape : obtenir l'évolution temporelle pour ces pays
      const evolutionData = await db
        .collection(collection_projects_entities)
        .aggregate([
          {
            $match: evolutionFilters,
          },
          {
            $group: {
              _id: {
                country_code: "$country_code",
                country_name_fr: "$country_name_fr",
                country_name_en: "$country_name_en",
                call_year: "$call_year",
              },
              total_fund_eur: { $sum: "$calculated_fund" },
            },
          },
          {
            $group: {
              _id: "$_id.country_code",
              country_name_fr: { $first: "$_id.country_name_fr" },
              country_name_en: { $first: "$_id.country_name_en" },
              evolution: {
                $push: {
                  year: "$_id.call_year",
                  total_fund_eur: "$total_fund_eur",
                },
              },
            },
          },
          {
            $project: {
              _id: 0,
              country_code: "$_id",
              country_name_fr: 1,
              country_name_en: 1,
              evolution: {
                $sortArray: {
                  input: "$evolution",
                  sortBy: { year: 1 },
                },
              },
            },
          },
          {
            $sort: { country_code: 1 },
          },
        ])
        .toArray();

      // Obtenir la liste des années disponibles
      let yearsList;
      if (req.query.years) {
        // Si des années spécifiques sont filtrées, utiliser ces années
        yearsList = req.query.years
          .split("|")
          .map((year) => parseInt(year))
          .filter((year) => !isNaN(year))
          .sort((a, b) => a - b);
      } else {
        // Sinon, récupérer toutes les années disponibles
        const allYears = await db
          .collection(collection_projects_entities)
          .aggregate([
            {
              $match: {
                framework: "Horizon Europe",
                cordis_type_entity_code: targetEntityType,
                ...(req.query.pillars && {
                  pilier_code: { $in: req.query.pillars.split("|") },
                }),
                ...(req.query.programs && {
                  programme_code: { $in: req.query.programs.split("|") },
                }),
                ...(filters.thema_code && {
                  thema_code: filters.thema_code,
                }),
                ...(req.query.destinations && {
                  destination_code: { $in: req.query.destinations.split(",") },
                }),
                ...(req.query.isEjo && {
                  is_ejo: req.query.isEjo === "true",
                }),
              },
            },
            {
              $group: {
                _id: "$call_year",
              },
            },
            {
              $sort: { _id: 1 },
            },
          ])
          .toArray();

        yearsList = allYears.map((y) => y._id).filter((year) => year != null);
      }

      // Compléter les données manquantes avec 0 pour chaque pays et filtrer par années sélectionnées
      const completeData = evolutionData.map((country) => {
        const existingYears = country.evolution.map((e) => e.year);
        const completeEvolution = yearsList.map((year) => {
          const existingData = country.evolution.find(
            (e) =>
              e.year === year ||
              e.year === year.toString() ||
              e.year === parseInt(year),
          );
          return {
            year,
            total_fund_eur: existingData ? existingData.total_fund_eur : 0,
          };
        });

        // Filtrer l'évolution pour ne garder que les années sélectionnées
        const filteredEvolution = req.query.years
          ? completeEvolution.filter((item) => {
              const selectedYears = req.query.years
                .split("|")
                .map((y) => parseInt(y));
              return selectedYears.includes(parseInt(item.year));
            })
          : completeEvolution;

        return {
          ...country,
          evolution: filteredEvolution,
        };
      });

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

      res.status(200).json({
        level,
        years: yearsList,
        countries: completeData,
        entity_type: targetEntityType,
      });
    } catch (error) {
      console.error("Error fetching type beneficiaries evolution:", error);
      res.status(500).json({ error: "Erreur interne du serveur" });
    }
  });

// Route pour créer l'index pour type-beneficiaries-evolution
router
  .route(
    "/european-projects/type-beneficiaries/type-beneficiaries-evolution_indexes",
  )
  .get(async (req, res) => {
    try {
      await recreateIndex(
        db.collection(collection_projects_entities),
        {
          // Champs de filtrage (ordre optimisé pour la sélectivité)
          framework: 1,
          cordis_type_entity_code: 1,
          pilier_code: 1,
          programme_code: 1,
          thema_code: 1,
          destination_code: 1,
          country_code: 1,
          call_year: 1,
          calculated_fund: 1,
        },
        "idx_type_beneficiaries_evolution_covered",
      );

      res.status(201).json({
        message:
          "Index couvert pour type-beneficiaries-evolution créé avec succès",
        indexName: "idx_type_beneficiaries_evolution_covered",
      });
    } catch (error) {
      console.error("Erreur lors de la création de l'index couvert:", error);
      res
        .status(500)
        .json({ error: "Erreur lors de la création de l'index couvert" });
    }
  });

export default router;