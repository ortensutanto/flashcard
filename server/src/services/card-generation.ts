import { createPartFromUri, GoogleGenAI, type ContentListUnion, Type } from "@google/genai";
import * as PaddleOCR from "../api/paddle-ocr.js";
import fs from "fs";
import crypto from "crypto";

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

if (!GEMINI_API_KEY) {
    throw new Error("Missing GEMINI_API_KEY in environment variables");
}

const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });

const DECK_RESPONSE_SCHEMA = {
    type: Type.OBJECT,
    properties: {
        cards: {
            type: Type.ARRAY,
            description: "List of generated flashcards",
            items: {
                type: Type.OBJECT,
                properties: {
                    cardType: { type: Type.STRING },
                    front: { type: Type.STRING },
                    back: { type: Type.STRING }
                },
                required: ["cardType", "front", "back"]
            }
        }
    },
    required: ["cards"]
};

export async function generateQnA(userPrompt: string, file?: any) {
    try {
        const content: ContentListUnion = [];
        // const prompt = "Create a question and answer card in the format 'Front: {Question} Back: {Answer}' based on the following prompt" + userPrompt;
        const systemPrompt = `You are a strict JSON generation API. Your task is to create a question and answer card based on the user prompt provided below.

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
    `

        const prompt = systemPrompt + userPrompt;
        content.push(prompt);

        if (file) {
            console.log(`[generateQnA] [File Processing] Received: ${file.originalname} (${file.mimetype})`);
            const blob = new Blob([file.buffer], { type: file.mimetype });

            console.log(`[generateQnA] [File Processing] Uploading to Gemini...`);
            const uploadFile = await ai.files.upload({
                file: blob,
                config: { displayName: file.originalname }
            }).catch(err => {
                console.error(`[generateQnA] [File Upload] Failed:`, err);
                throw new Error("File Upload Failed");
            });
            console.log(`[generateQnA] [File Processing] Uploaded: ${uploadFile.name}`);

            let getFile = await ai.files.get({ name: uploadFile.name as string });
            while (getFile.state === 'PROCESSING') {
                getFile = await ai.files.get({ name: uploadFile.name as string });
                console.log(`[generateQnA] [File Processing] Status: ${getFile.state}`);

                await new Promise((resolve) => {
                    setTimeout(resolve, 5000);
                });
            }
            if (getFile.state === 'FAILED') {
                console.error(`[generateQnA] [File Processing] Failed for ${file.originalname}`);
                throw new Error("File Processing Failed");
            }

            if (getFile.uri && getFile.mimeType) {
                console.log(`[generateQnA] [File Processing] Ready: ${getFile.uri}`);
                const fileContent = createPartFromUri(getFile.uri, getFile.mimeType);
                content.push(fileContent);
            }
        }

        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: content,
        }).catch(err => {
            console.error(`[generateQnA] [Content Generation] Failed:`, err);
            throw err;
        });

        if (response.text != null) {
            console.log(response.text);
            try {
                const responseJson = JSON.parse(response.text);
                return responseJson;
            } catch (parseError) {
                console.error(`[generateQnA] [JSON Parse] Failed to parse LLM response:`, response.text);
                throw new Error("Invalid JSON response from LLM");
            }
        } else {
            console.error(`[generateQnA] [Content Generation] No text in response`);
            throw new Error("No response from LLM");
        }
    } catch (error) {
        console.error(`[generateQnA] Error:`, error);
        throw error;
    }
}

export async function generateCloze(userPrompt: string, file?: any) {
    try {
        const content: ContentListUnion = [];

        const systemPrompt = `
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

    ### Input Prompt:`

        const prompt = systemPrompt + userPrompt;
        content.push(prompt);

        if (file) {
            console.log(`[generateCloze] [File Processing] Received: ${file.originalname} (${file.mimetype})`);
            const blob = new Blob([file.buffer], { type: file.mimetype });

            console.log(`[generateCloze] [File Processing] Uploading to Gemini...`);
            const uploadFile = await ai.files.upload({
                file: blob,
                config: { displayName: file.originalname }
            }).catch(err => {
                console.error(`[generateCloze] [File Upload] Failed:`, err);
                throw new Error("File Upload Failed");
            });
            console.log(`[generateCloze] [File Processing] Uploaded: ${uploadFile.name}`);

            let getFile = await ai.files.get({ name: uploadFile.name as string });
            while (getFile.state === 'PROCESSING') {
                getFile = await ai.files.get({ name: uploadFile.name as string });
                console.log(`[generateCloze] [File Processing] Status: ${getFile.state}`);

                await new Promise((resolve) => {
                    setTimeout(resolve, 5000);
                });
            }
            if (getFile.state === 'FAILED') {
                console.error(`[generateCloze] [File Processing] Failed for ${file.originalname}`);
                throw new Error("File Processing Failed");
            }

            if (getFile.uri && getFile.mimeType) {
                console.log(`[generateCloze] [File Processing] Ready: ${getFile.uri}`);
                const fileContent = createPartFromUri(getFile.uri, getFile.mimeType);
                content.push(fileContent);
            }
        }

        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: content,
        }).catch(err => {
            console.error(`[generateCloze] [Content Generation] Failed:`, err);
            throw err;
        });

        if (response.text != null) {
            try {
                const responseJson = JSON.parse(response.text);
                return responseJson;
            } catch (parseError) {
                console.error(`[generateCloze] [JSON Parse] Failed to parse LLM response:`, response.text);
                throw new Error("Invalid JSON response from LLM");
            }
        } else {
            console.error(`[generateCloze] [Content Generation] No text in response`);
            throw new Error("No response from LLM");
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
    let uploadedFileName: string | null = null;
    try {
        const content: ContentListUnion = [];
        const systemPrompt = `You are a strict JSON generation API. Generate exactly ${count} flashcards based on the prompt and attachment provided below.\n\nInput Prompt:\n`;
        const prompt = systemPrompt + userPrompt;
        content.push(prompt);

        if (file) {
            const blob = new Blob([file.buffer], { type: file.mimetype });
            const uploadFile = await ai.files.upload({
                file: blob,
                config: { displayName: file.originalname }
            }).catch(err => {
                throw new Error("File Upload Failed");
            });

            uploadedFileName = uploadFile.name as string;

            let getFile = await ai.files.get({ name: uploadedFileName });
            while (getFile.state === "PROCESSING") {
                getFile = await ai.files.get({ name: uploadedFileName });
                await new Promise((resolve) => setTimeout(resolve, 3000));
            }

            if (getFile.uri && getFile.mimeType) {
                const fileContent = createPartFromUri(getFile.uri, getFile.mimeType);
                content.push(fileContent);
            }
        }

        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: content,
            config: {
                responseMimeType: "application/json",
                responseSchema: DECK_RESPONSE_SCHEMA
            }
        });

        if (response.text != null) {
            const parsed = JSON.parse(response.text.trim());
            return parsed.cards || [];
        } else {
            throw new Error("No response text from Gemini");
        }
    } catch (error) {
        throw error;
    } finally {
        if (uploadedFileName) {
            try {
                await ai.files.delete({ name: uploadedFileName });
            } catch (e) {}
        }
        if (file && file.path && fs.existsSync(file.path)) {
            try {
                fs.unlinkSync(file.path);
            } catch (e) {}
        }
    }
}