import express from "express";

import anrRoutes from "./routes/anr.js";
import bibliometrieRoutes from "./routes/bibliometrie.js";
import brevetsRoutes from "./routes/brevets.js";
import ercRoutes from "./routes/erc.js";
import innovationRoutes from "./routes/innovation.js";
import prixRoutes from "./routes/prix.js";
import startupsRoutes from "./routes/startups.js";

const router = new express.Router();

router.use(anrRoutes);
router.use(bibliometrieRoutes);
router.use(brevetsRoutes);
router.use(ercRoutes);
router.use(innovationRoutes);
router.use(prixRoutes);
router.use(startupsRoutes);

export default router;
