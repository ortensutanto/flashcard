import "dotenv/config";
import express from "express";
import * as CardGeneration from "./services/card-generation.js";
import * as CardService from "./services/card.js";
import multer from "multer";

import sharedDecksRouter from "./api/shared-decks.js";
import authRouter from "./api/auth.js";
import syncRouter from "./api/sync.js";
import { errorLoggingMiddleware } from "./middleware/error-handler.js";

(BigInt.prototype as any).toJSON = function () {
    return Number(this);
};

const app = express();
const PORT = Number(process.env.PORT) || 4000;

app.set("etag", false);

const memoryUpload = multer({ storage: multer.memoryStorage() });

const diskUpload = multer({ dest: "/tmp/uploads/" });

app.use(express.json({ limit: "25mb" }));
app.use(express.urlencoded({ limit: "25mb", extended: true }));

app.use((req, res, next) => {
    res.header("Access-Control-Allow-Origin", "*");
    res.header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
    res.header("Access-Control-Allow-Headers", "Origin, X-Requested-With, Content-Type, Accept, Authorization");

    if (req.method === "OPTIONS") {
        return res.sendStatus(200);
    }
    next();
});

app.use("/api/auth", authRouter);
app.use("/api/sync", syncRouter);
app.use("/api/shared-decks", sharedDecksRouter);

app.post("/generate/qna", memoryUpload.single("file"), async (req, res, next) => {
    try {
        const { prompt } = req.body;
        const count = Math.max(1, Math.min(20, Math.floor(Number(req.body.count)) || 1));

        if (!prompt && !req.file) {
            return res.status(400).json({ error: "Prompt is required" });
        }

        const result = await CardGeneration.generateQnA(prompt || "", req.file, count);
        if (count > 1) {
            const cards = Array.isArray(result?.cards) ? result.cards.slice(0, count) : [];
            res.json({
                success: true,
                data: { cards }
            });
        } else {
            res.json({
                success: true,
                data: {
                    front: result.front,
                    back: result.back
                }
            });
        }
    } catch (error: any) {
        next(error);
    }
});

app.post("/generate/cloze", memoryUpload.single("file"), async (req, res, next) => {
    try {
        const { prompt } = req.body;
        const count = Math.max(1, Math.min(20, Math.floor(Number(req.body.count)) || 1));

        if (!prompt && !req.file) {
            return res.status(400).json({ error: "Prompt is required" });
        }

        const result = await CardGeneration.generateCloze(prompt || "", req.file, count);
        if (count > 1) {
            const cards = Array.isArray(result?.cards) ? result.cards.slice(0, count) : [];
            res.json({
                success: true,
                data: { cards }
            });
        } else {
            res.json({
                success: true,
                data: {
                    front: result.front
                }
            });
        }
    } catch (error: any) {
        next(error);
    }
});

app.post("/generate/deck", memoryUpload.single("file"), async (req, res, next) => {
    try {
        const { prompt, count: countInput } = req.body;
        if (!prompt && !req.file) {
            return res.status(400).json({ error: "Prompt is required" });
        }

        let count = parseInt(countInput, 10);
        if (isNaN(count)) count = 20;
        count = Math.max(5, Math.min(30, count));

        const result = await CardGeneration.generateDeck(prompt, count, req.file);
        res.json({
            success: true,
            data: result
        });
    } catch (error: any) {
        next(error);
    }
});

// temp any
app.post("/ocr/paddle", diskUpload.single("file"), async (req: any, res: any, next: any) => {
    try {
        if (!req.file && !req.body) {
            return res.status(400).json({ error: "No image file provided" });
        }

        let filePath = "";
        if (req.file) {
            filePath = req.file.path;
        } else {
            filePath = req.body.path;
        }

        const result = await CardGeneration.imageOcclusionLink(filePath);

        res.status(200).json({
            message: "OCR Processing Complete",
            data: result
        });
    } catch (error) {
        next(error);
    }
});

app.post("/cards", async (req, res, next) => {
    try {
        const { type, data } = req.body;
        if (!type || !data) {
            return res.status(400).json({ error: "Type and data are required" });
        }

        const card = await CardService.createCard(type, data);
        res.status(201).json({
            success: true,
            data: card
        });
    } catch (error: any) {
        next(error);
    }
});

app.use(errorLoggingMiddleware);

const server = app.listen(PORT, "0.0.0.0", () => {
    console.log(`Flashcard Server running on http://0.0.0.0:${PORT}`);
});

server.requestTimeout = 600000;
server.headersTimeout = 605000;
server.keepAliveTimeout = 120000;
