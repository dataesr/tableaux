import express from "express";
import { db } from "../../../../services/mongo.js";

const router = new express.Router();
const collection_projects_entities = "european-projects_projects-entities";
const collection_topics = "european-projects_architecture"; // TODO : nom de la collection des topics

router.get("/european-projects/methodology/entities", async (req, res) => {
  // récupération des entités de type ZOI/ZOE par pays (is_ejo = true)
  const countries = await db
    .collection(collection_projects_entities)
    .aggregate([
      { $match: { is_ejo: true } },
      {
        $project: {
          country_code: 1,
          country_name_fr: 1,
          country_name_en: 1,
          entities_acronym: 1,
          entities_name: 1,
          extra_joint_organization: 1,
        },
      },
      {
        $group: {
          _id: {
            country_code: "$country_code",
            entities_name: "$entities_name",
            entities_acronym: "$entities_acronym",
          },
          entity_id: { $first: "$_id" },
          country_name_fr: { $first: "$country_name_fr" },
          country_name_en: { $first: "$country_name_en" },
          extra_joint_organization: { $first: "$extra_joint_organization" },
        },
      },
      {
        $group: {
          _id: "$_id.country_code",
          country_name_fr: { $first: "$country_name_fr" },
          country_name_en: { $first: "$country_name_en" },
          entities: {
            $push: {
              _id: "$entity_id",
              entities_acronym: "$_id.entities_acronym",
              entities_name: "$_id.entities_name",
              extra_joint_organization: "$extra_joint_organization",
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
          entities: 1,
        },
      },
      {
        $addFields: {
          entities: {
            $sortArray: { input: "$entities", sortBy: { entities_name: 1 } },
          },
        },
      },
      { $sort: { country_name_fr: 1 } },
    ])
    .toArray();

  res.json(countries);
});

router.get("/european-projects/methodology/architecture", async (req, res) => {
  // architecture du programme : pilier > programme > thématique > destination > topic
  const topics = await db
    .collection(collection_topics)
    .aggregate([
      { $match: { topic_code: { $ne: null } } },
      {
        $group: {
          _id: {
            pilier_code: "$pilier_code",
            pilier_name_fr: "$pilier_name_fr",
            pilier_name_en: "$pilier_name_en",
            programme_code: "$programme_code",
            programme_name_fr: "$programme_name_fr",
            programme_name_en: "$programme_name_en",
            thema_sort: "$thema_sort",
            thema_code: "$thema_code",
            thema_name_fr: "$thema_name_fr",
            thema_name_en: "$thema_name_en",
            destination_sort: "$destination_sort",
            destination_code: "$destination_code",
            destination_name_en: "$destination_name_en",
            topic_code: "$topic_code",
          },
        },
      },
      { $replaceRoot: { newRoot: "$_id" } },
      {
        $sort: {
          pilier_code: 1,
          programme_code: 1,
          thema_sort: 1,
          destination_sort: 1,
          topic_code: 1,
        },
      },
    ])
    .toArray();

  res.json(topics);
});

export default router;
