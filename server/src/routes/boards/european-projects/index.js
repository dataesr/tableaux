import express from "express";

import ercRoutes from "./routes/erc/index.js";
import evolutionPcriRoutes from "./routes/evolution-pcri.js";
import filtersRoutes from "./routes/filters.js";
import HEbeneficiariesRoutes from "./routes/horizon-europe/entities/beneficiaries/index.js"
import HEcallsRoutes from "./routes/horizon-europe/calls/index.js"
import HEcollaborationsRoutes from "./routes/horizon-europe/collaborations/index.js"
import HEoverviewRoutes from "./routes/horizon-europe/overview/index.js"
import HEpositioningRoutes from "./routes/horizon-europe/positioning/index.js";
import HEtypeBeneficiariesRoutes from "./routes/horizon-europe/entities/type-beneficiaries/index.js"
import methodologyRoutes from "./routes/methodology.js"
import mscaRoutes from "./routes/msca.js"
import paysageRoutes from "./routes/paysage.js"
import projectstypesRoutes from "./routes/projects-types.js";

const router = new express.Router();

router.use(filtersRoutes);

// horizon-europe
router.use(HEbeneficiariesRoutes)
router.use(HEcallsRoutes)
router.use(HEcollaborationsRoutes)
router.use(HEoverviewRoutes);
router.use(HEpositioningRoutes)
router.use(HEtypeBeneficiariesRoutes);

router.use(ercRoutes)
router.use(evolutionPcriRoutes);
router.use(methodologyRoutes)
router.use(mscaRoutes);
router.use(paysageRoutes);
router.use(projectstypesRoutes)

export default router;
