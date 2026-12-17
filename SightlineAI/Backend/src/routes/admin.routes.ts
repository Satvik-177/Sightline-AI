
import express from "express";

import { protect } from "../middleware/auth.middleware.js";
import { restrictTo } from "../middleware/authorize.middleware.js";

import { adminDashboard } from "../controllers/admin.controller.js";
import {
    getQueueMetrics,
    getQueueHealth
} from "../controllers/queue-monitoring.controller.js";

const router = express.Router();

router.get(
    "/dashboard",
    protect,
    restrictTo("admin"),
    adminDashboard
);

router.get(
    "/queue/metrics",
    protect,
    restrictTo("admin"),
    getQueueMetrics
);

router.get(
    "/queue/health",
    protect,
    restrictTo("admin"),
    getQueueHealth
);

export default router;
