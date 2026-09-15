import { Router } from "express";
import type { Request, Response } from "express";
import {
    searchPublicDecks,
    getPublicDeckById,
    createPublicDeck,
    incrementDownloadCount,
    recordDeckReaction
} from "../services/shared-deck.js";
import { requireAuth, optionalAuth } from "../middleware/auth.js";
import type { AuthenticatedRequest } from "../middleware/auth.js";

const router = Router();

router.get("/", async (req: Request, res: Response) => {
    try {
        const query = (req.query.q as string) || "";
        const page = parseInt((req.query.page as string) || "1", 10);
        const limit = parseInt((req.query.limit as string) || "20", 10);

        const result = await searchPublicDecks(query, page, limit);
        res.json(result);
    } catch (error: any) {
        console.error("GET /api/shared-decks error:", error);
        res.status(500).json({ error: error.message || "Failed to search shared decks" });
    }
});

router.post("/", async (req: Request, res: Response) => {
    try {
        const { title, description, cards, authorId } = req.body;

        if (!title || !Array.isArray(cards) || cards.length === 0) {
            return res.status(400).json({ error: "Title and non-empty cards array are required" });
        }

        const newDeck = await createPublicDeck({
            title,
            description,
            cards,
            authorId
        });

        res.status(201).json({ success: true, deck: newDeck });
    } catch (error: any) {
        console.error("POST /api/shared-decks error:", error);
        res.status(500).json({ error: error.message || "Failed to create shared deck" });
    }
});

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

router.get("/:id", optionalAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
        const id = req.params.id as string;
        if (!id || !UUID_REGEX.test(id)) {
            return res.status(404).json({ error: "Shared deck not found" });
        }

        const deck = await getPublicDeckById(id, req.userId);

        if (!deck) {
            return res.status(404).json({ error: "Shared deck not found" });
        }

        res.json({ success: true, deck });
    } catch (error: any) {
        console.error("GET /api/shared-decks/:id error:", error);
        res.status(500).json({ error: error.message || "Failed to fetch shared deck detail" });
    }
});

router.post("/:id/download", async (req: Request, res: Response) => {
    try {
        const id = req.params.id as string;
        if (!id || !UUID_REGEX.test(id)) {
            return res.status(404).json({ error: "Shared deck not found" });
        }

        const downloadsCount = await incrementDownloadCount(id);
        res.json({ success: true, downloadsCount });
    } catch (error: any) {
        console.error("POST /api/shared-decks/:id/download error:", error);
        res.status(500).json({ error: error.message || "Failed to increment download count" });
    }
});

router.post("/:id/react", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
        const id = req.params.id as string;
        if (!id || !UUID_REGEX.test(id)) {
            return res.status(404).json({ error: "Shared deck not found" });
        }

        const { reaction } = req.body;
        const userId = req.userId;

        if (!userId) {
            return res.status(401).json({ error: "Authentication required to rate shared decks" });
        }

        if (reaction !== "like" && reaction !== "dislike") {
            return res.status(400).json({ error: "Reaction must be 'like' or 'dislike'" });
        }

        const result = await recordDeckReaction(id, reaction, userId);

        res.json({ success: true, ...result });
    } catch (error: any) {
        console.error("POST /api/shared-decks/:id/react error:", error);
        const status = error.message === "Shared deck not found" ? 404 : 500;
        res.status(status).json({ error: error.message || "Failed to record reaction" });
    }
});

export default router;
