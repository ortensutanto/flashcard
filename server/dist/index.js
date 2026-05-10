import express from "express";
import * as CardGeneration from "./services/card-generation.js";
import * as PaddleOCR from "./api/paddle-ocr.js";
const app = express();
const PORT = 4000;
app.use(express.json());
app.post("/generate/qna", async (req, res) => {
    try {
        const { prompt } = req.body;
        if (!prompt) {
            return res.status(400).json({ error: "Prompt is required" });
        }
        const result = await CardGeneration.generateQnA(prompt);
        res.json({ success: true, data: result });
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
app.post('/generate/cloze', async (req, res) => {
    try {
        const { prompt } = req.body;
        if (!prompt) {
            return res.status(400).json({ error: "Prompt is required" });
        }
        const result = await CardGeneration.generateCloze(prompt);
        res.json({ success: true, data: result });
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
// temp any
app.post('/ocr/paddle', async (req, res) => {
    try {
        if (!req.body) {
            return res.status(400).json({ error: "No image file provided" });
        }
        const filePath = req.body.path;
        const result = await CardGeneration.imageOcclusionLink(filePath);
        res.status(200).json({
            message: "OCR Processing Complete",
            data: result
        });
    }
    catch (error) {
        console.error(error);
        res.status(500).json({ error: "Internal server error" });
    }
});
app.listen(PORT, '0.0.0.0', () => {
    console.log(`Flashcard Server running on http://0.0.0.0:${PORT}`);
});
//# sourceMappingURL=index.js.map