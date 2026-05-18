import express from "express";
import * as CardGeneration from "./services/card-generation.js";
import multer from "multer";
import prisma from "./lib/prisma.js";

const app = express();
const PORT = 4000;

// RAM
const memoryUpload = multer({ storage: multer.memoryStorage() });

// Temp Files
const diskUpload = multer({ dest: '/tmp/uploads/' });

app.use(express.json());

// Add CORS middleware
app.use((req, res, next) => {
    res.header("Access-Control-Allow-Origin", "*");
    res.header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
    res.header("Access-Control-Allow-Headers", "Origin, X-Requested-With, Content-Type, Accept, Authorization");

    // Handle preflight requests
    if (req.method === 'OPTIONS') {
        return res.sendStatus(200);
    }
    next();
});

app.post("/generate/qna", memoryUpload.single("file"), async (req, res) => {
    try {
        const { prompt } = req.body;

        if (!prompt) {
            return res.status(400).json({ error: "Prompt is required" });
        }

        const result = await CardGeneration.generateQnA(prompt, req.file);

        const card = await prisma.card.create({
            data: {
                type: 'QNA',
                front: result.front,
                back: result.back,
            }
        });

        res.json({
            success: true,
            data: {
                id: card.id,
                front: result.front,
                back: result.back
            }
        });
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
})

app.post('/generate/cloze', memoryUpload.single("file"), async (req, res) => {
    try {
        const { prompt } = req.body;

        if (!prompt) {
            return res.status(400).json({ error: "Prompt is required" });
        }

        const result = await CardGeneration.generateCloze(prompt, req.file);

        const card = await prisma.card.create({
            data: {
                type: 'CLOZE',
                front: result.front,
            }
        });

        res.json({
            success: true,
            data: {
                id: card.id,
                front: result.front
            }
        });
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

// temp any
app.post('/ocr/paddle', diskUpload.single("file"), async (req: any, res: any) => {
    try {
        if (!req.file && !req.body) {
            return res.status(400).json({ error: "No image file provided" });
        }

        let filePath = ""
        if (req.file) {
            filePath = req.file.path;
        } else {
            filePath = req.body.path;
        }

        const result = await CardGeneration.imageOcclusionLink(filePath);

        const card = await prisma.card.create({
            data: {
                type: 'IMAGE_OCCLUSION',
                front: '',
                occlusionBoxes: {
                    create: result.polygons.map((points: string) => ({ points }))
                }
            },
            include: { occlusionBoxes: true }
        });

        res.status(200).json({
            message: "OCR Processing Complete",
            data: {
                id: card.id,
                ...result
            }
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Internal server error" });
    }
})

app.listen(PORT, '0.0.0.0', () => {
    console.log(`Flashcard Server running on http://0.0.0.0:${PORT}`);
});
