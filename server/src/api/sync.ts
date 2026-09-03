import { Router } from "express";
import type { Response } from "express";
import { requireAuth } from "../middleware/auth.js";
import type { AuthenticatedRequest } from "../middleware/auth.js";
import { getSyncStatus, processSyncPush, processSyncPull } from "../services/sync.js";

const router = Router();

router.use(requireAuth);

router.get("/status", async (req: AuthenticatedRequest, res: Response) => {
    try {
        if (!req.userId) {
            return res.status(401).json({ error: "Unauthorized" });
        }

        const status = await getSyncStatus(req.userId);
        res.json(status);
    } catch (error: any) {
        res.status(500).json({ error: error.message || "Failed to fetch sync status" });
    }
});

router.post("/push", async (req: AuthenticatedRequest, res: Response) => {
    try {
        if (!req.userId) {
            return res.status(401).json({ error: "Unauthorized" });
        }

        const result = await processSyncPush(req.userId, req.body || {});
        res.json(result);
    } catch (error: any) {
        res.status(500).json({ error: error.message || "Failed to process sync push" });
    }
});

router.get("/pull", async (req: AuthenticatedRequest, res: Response) => {
    try {
        if (!req.userId) {
            return res.status(401).json({ error: "Unauthorized" });
        }

        const entity = String(req.query.entity || "");
        const cursor = req.query.cursor ? String(req.query.cursor) : undefined;
        const limit = req.query.limit ? parseInt(String(req.query.limit), 10) : 500;

        if (!entity) {
            return res.status(400).json({ error: "Query parameter 'entity' is required" });
        }

        const result = await processSyncPull(req.userId, entity, cursor, limit);
        res.json(result);
    } catch (error: any) {
        res.status(500).json({ error: error.message || "Failed to process sync pull" });
    }
});

export default router;
