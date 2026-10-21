import * as PaddleOCR from "../api/paddle-ocr.js";
import fs from "fs";
import crypto from "crypto";
import { isPowerPoint, extractPresentationText } from "./office-extractor.js";

const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;
const OPENROUTER_MODEL = process.env.OPENROUTER_MODEL || "deepseek/deepseek-v4.1-flash-1017";
const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";

if (!OPENROUTER_API_KEY) {
    throw new Error("Missing OPENROUTER_API_KEY in environment variables");
}

type MessageContentPart =
    | { type: "text"; text: string }
    | { type: "image_url"; image_url: { url: string } }
    | { type: "file"; file: { filename: string; file_data: string } };

interface ResolvedFileContent {
    part?: MessageContentPart;
    textBlock?: string;
}

/**
 * Resolves an uploaded file into an OpenRouter message part.
 * PowerPoint files are parsed to text server-side. Images and PDFs are sent as
 * base64 data URLs so the multimodal model can read them.
 */
async function resolveFileContent(file: any): Promise<ResolvedFileContent> {
    if (isPowerPoint(file?.mimetype, file?.originalname)) {
        const slideText = await extractPresentationText(file.buffer, file.originalname);
        return { textBlock: slideText };
    }

    const mime = file?.mimetype || "application/octet-stream";
    const dataUrl = `data:${mime};base64,${Buffer.from(file.buffer).toString("base64")}`;

    if (mime.startsWith("image/")) {
        return { part: { type: "image_url", image_url: { url: dataUrl } } };
    }

    if (mime === "application/pdf") {
        return { part: { type: "file", file: { filename: file.originalname, file_data: dataUrl } } };
    }

    return {};
}

function buildContent(systemPrompt: string, userPrompt: string, resolved?: ResolvedFileContent): MessageContentPart[] {
    const content: MessageContentPart[] = [{ type: "text", text: systemPrompt + userPrompt }];
    if (resolved?.textBlock) {
        content.push({ type: "text", text: resolved.textBlock });
    } else if (resolved?.part) {
        content.push(resolved.part);
    }
    return content;
}

async function callOpenRouter(
    label: string,
    content: MessageContentPart[],
    jsonMode: boolean
): Promise<string> {
    const body: any = {
        model: OPENROUTER_MODEL,
        messages: [{ role: "user", content }]
    };
    if (jsonMode) {
        body.response_format = { type: "json_object" };
    }

    const response = await fetch(OPENROUTER_URL, {
        method: "POST",
        headers: {
            "Authorization": `Bearer ${OPENROUTER_API_KEY}`,
            "Content-Type": "application/json"
        },
        body: JSON.stringify(body)
    }).catch((err) => {
        console.error(`[${label}] [Content Generation] Failed:`, err);
        throw err;
    });

    if (!response.ok) {
        const errText = await response.text();
        console.error(`[${label}] [Content Generation] Failed: ${response.status} ${errText}`);
        throw new Error(`OpenRouter request failed with status ${response.status}`);
    }

    const result: any = await response.json();
    const raw = result?.choices?.[0]?.message?.content;
    const text = typeof raw === "string"
        ? raw
        : Array.isArray(raw)
            ? raw.map((p: any) => p?.text ?? "").join("")
            : "";

    if (text.trim() === "") {
        console.error(`[${label}] [Content Generation] No text in response`);
        throw new Error("No response from LLM");
    }
    return text;
}

export async function generateQnA(userPrompt: string, file?: any, count = 1) {
    try {
        // const prompt = "Create a question and answer card in the format 'Front: {Question} Back: {Answer}' based on the following prompt" + userPrompt;
        const cardCount = Math.max(1, Math.min(20, Math.floor(count) || 1));
        const systemPrompt = cardCount > 1
            ? `You are a strict JSON generation API. Your task is to create exactly ${cardCount} distinct question and answer cards based on the user prompt provided below.

    ### Output Format Rules:
    1. Respond ONLY with a valid, raw JSON object. 
    2. Do NOT wrap the JSON in markdown code blocks (e.g., do NOT use \`\`\`json or \`\`\`).
    3. Once again DO NOT I repeat DO NOT surround the JSON with backticks. DO NOT wrap it in markdown. PAY ATTENTION DO NOT WRAP IN MARKDOWN
    4. Do NOT include any conversational text, explanations, or notes.
    5. The JSON must exactly match this schema:
    {
    "cards": [
    { "front": "The question or prompt for the front of the card", "back": "The answer or explanation for the back of the card" }
    ]
    }
    6. The "cards" array MUST contain exactly ${cardCount} items, each covering a different fact or concept.

    ### Input Prompt:
    `
            : `You are a strict JSON generation API. Your task is to create a question and answer card based on the user prompt provided below.

    ### Output Format Rules:
    1. Respond ONLY with a valid, raw JSON object. 
    2. Do NOT wrap the JSON in markdown code blocks (e.g., do NOT use \`\`\`json or \`\`\`).
    3. Once again DO NOT I repeat DO NOT surround the JSON with backticks. DO NOT wrap it in markdown. PAY ATTENTION DO NOT WRAP IN MARKDOWN
    4. Do NOT include any conversational text, explanations, or notes.
    5. The JSON must exactly match this schema:
    {
    "front": "The question or prompt for the front of the card",
    "back": "The answer or explanation for the back of the card"
    }

    ### Input Prompt:
    `;

        let resolved: ResolvedFileContent | undefined;
        if (file) {
            console.log(`[generateQnA] [File Processing] Received: ${file.originalname} (${file.mimetype})`);
            resolved = await resolveFileContent(file);
        }

        const text = await callOpenRouter("generateQnA", buildContent(systemPrompt, userPrompt, resolved), true);
        console.log(text);
        try {
            const responseJson = JSON.parse(text);
            return responseJson;
        } catch (parseError) {
            console.error(`[generateQnA] [JSON Parse] Failed to parse LLM response:`, text);
            throw new Error("Invalid JSON response from LLM");
        }
    } catch (error) {
        console.error(`[generateQnA] Error:`, error);
        throw error;
    }
}

export async function generateCloze(userPrompt: string, file?: any, count = 1) {
    try {
        const cardCount = Math.max(1, Math.min(20, Math.floor(count) || 1));

        const systemPrompt = cardCount > 1
            ? `You are a strict JSON generation API. Your task is to create exactly ${cardCount} distinct cloze cards based on the user prompt provided below.

    ### Output Format Rules:
    1. Respond ONLY with a valid, raw JSON object. 
    2. Do NOT wrap the JSON in markdown code blocks (e.g., do NOT use \`\`\`json or \`\`\`).
    3. Once again DO NOT I repeat DO NOT surround the JSON with backticks. DO NOT wrap it in markdown. PAY ATTENTION DO NOT WRAP IN MARKDOWN
    4. Do NOT include any conversational text, explanations, or notes.
    5. The JSON must exactly match this schema:
    {
    "cards": [
    { "front": "String containing the text and cloze deletions" }
    ]
    }
    6. The "cards" array MUST contain exactly ${cardCount} items, each covering a different fact or concept.

    ### Cloze Deletion Rules:
    - Format clozes exactly as: {{cX::Answer}}
    - If there are multiple good questions/answers that are NOT related to each other, increment X starting from 1 (e.g., {{c1::Answer}}, {{c2::Different Answer}}).
    - If the questions/answers ARE related to each other, use the same X value (e.g., {{c1::First Part}}, {{c1::Second Part}}).

    ### Input Prompt:`
            : `
    You are a strict JSON generation API. Your task is to create a cloze card based on the user prompt provided below.

    ### Output Format Rules:
    1. Respond ONLY with a valid, raw JSON object. 
    2. Do NOT wrap the JSON in markdown code blocks (e.g., do NOT use \`\`\`json or \`\`\`).
    3. Do NOT include any conversational text, explanations, or notes.
    4. The JSON must exactly match this schema:
    {
    "front": "String containing the text and cloze deletions"
    }

    ### Cloze Deletion Rules:
    - Format clozes exactly as: {{cX::Answer}}
    - If there are multiple good questions/answers that are NOT related to each other, increment X starting from 1 (e.g., {{c1::Answer}}, {{c2::Different Answer}}).
    - If the questions/answers ARE related to each other, use the same X value (e.g., {{c1::First Part}}, {{c1::Second Part}}).

    ### Input Prompt:`;

        let resolved: ResolvedFileContent | undefined;
        if (file) {
            console.log(`[generateCloze] [File Processing] Received: ${file.originalname} (${file.mimetype})`);
            resolved = await resolveFileContent(file);
        }

        const text = await callOpenRouter("generateCloze", buildContent(systemPrompt, userPrompt, resolved), true);
        try {
            const responseJson = JSON.parse(text);
            return responseJson;
        } catch (parseError) {
            console.error(`[generateCloze] [JSON Parse] Failed to parse LLM response:`, text);
            throw new Error("Invalid JSON response from LLM");
        }
    } catch (error) {
        console.error(`[generateCloze] Error:`, error);
        throw error;
    }
}

export async function imageOcclusionLink(filePath: string) {
    // temp any
    try {
        const paddleResponse: any = await PaddleOCR.getOCR(filePath);
        console.log(paddleResponse);

        const ocrData = paddleResponse.result;

        const { width, height } = ocrData.dataInfo;
        const polys: number[][][] = ocrData.ocrResults[0].prunedResult.dt_polys;

        const boxes = polys.map((poly) => {
            let minX = Infinity;
            let maxX = -Infinity;
            let minY = Infinity;
            let maxY = -Infinity;

            poly.forEach((pt) => {
                if (pt && pt.length >= 2) {
                    const x = pt[0];
                    const y = pt[1];
                    if (typeof x === "number" && typeof y === "number") {
                        if (x < minX) minX = x;
                        if (x > maxX) maxX = x;
                        if (y < minY) minY = y;
                        if (y > maxY) maxY = y;
                    }
                }
            });

            return {
                id: crypto.randomUUID(),
                x: minX,
                y: minY,
                width: maxX - minX,
                height: maxY - minY,
                label: ""
            };
        });

        if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
        }

        return {
            dimensions: { width, height },
            boxes: boxes,
            ocrImage: ocrData.ocrResults[0].ocrImage
        };

    } catch (error) {
        if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
        }
        throw error;
    }
}

export async function generateDeck(userPrompt: string, count: number = 20, file?: any) {
    try {
        const systemPrompt = `You are a strict JSON generation API. Generate exactly ${count} flashcards based on the prompt and attachment provided below.\n\nInput Prompt:\n`;

        let resolved: ResolvedFileContent | undefined;
        if (file) {
            resolved = await resolveFileContent(file);
        }

        const text = await callOpenRouter("generateDeck", buildContent(systemPrompt, userPrompt, resolved), true);
        const parsed = JSON.parse(text.trim());
        return parsed.cards || [];
    } catch (error) {
        throw error;
    } finally {
        if (file && file.path && fs.existsSync(file.path)) {
            try {
                fs.unlinkSync(file.path);
            } catch (e) {}
        }
    }
}
