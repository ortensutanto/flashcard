import express from "express";
import * as CardGeneration from "./card-generation.js";

const app = express();
const PORT = 4000;

app.use(express.json());

app.post("/generate/qna", async(req, res) => {
	try {
        const { prompt } = req.body;
        
        if (!prompt) {
            return res.status(400).json({ error: "Prompt is required" });
        }

        const result = await CardGeneration.generateQnA(prompt);
        res.json({ success: true, data: result });
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
})

app.post('/generate/cloze', async (req, res) => {
    try {
        const { prompt } = req.body;
        
        if (!prompt) {
            return res.status(400).json({ error: "Prompt is required" });
        }

        const result = await CardGeneration.generateCloze(prompt);
        res.json({ success: true, data: result });
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

app.listen(PORT, '0.0.0.0', () => {
    console.log(`Flashcard Server running on http://0.0.0.0:${PORT}`);
});
