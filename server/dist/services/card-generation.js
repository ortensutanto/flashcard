import { createPartFromUri, GoogleGenAI } from '@google/genai';
import * as PaddleOCR from '../api/paddle-ocr.js';
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
if (!GEMINI_API_KEY) {
    throw new Error("Missing GEMINI_API_KEY in environment variables");
}
const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });
export async function generateQnA(userPrompt, file) {
    const content = [];
    const prompt = "Create a question and answer card in the format 'Front: {Question} Back: {Answer}' based on the following prompt" + userPrompt;
    content.push(prompt);
    if (file) {
        const uploadFile = await ai.files.upload({
            file: file,
        });
        let getFile = await ai.files.get({ name: uploadFile.name });
        while (getFile.state === 'PROCESSING') {
            getFile = await ai.files.get({ name: uploadFile.name });
            console.log(`Current file status: ${getFile.state}`);
            console.log('File is still processing, retrying in 5 seconds');
            await new Promise((resolve) => {
                setTimeout(resolve, 5000);
            });
        }
        if (getFile.state === 'FAILED') {
            throw new Error("File Processing Failed");
        }
        if (getFile.uri && getFile.mimeType) {
            const fileContent = createPartFromUri(getFile.uri, getFile.mimeType);
            content.push(fileContent);
        }
    }
    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: content,
    });
    return response.text;
}
export async function generateCloze(userPrompt, file) {
    const content = [];
    const prompt = "Create a cloze card in the format 'Lorem Ipsum {{cX::Answer}}' if there are multiple good question and answers increment X starting from 1 based on the following prompt. Do not add anything else besides the sentence and the formatting." + userPrompt;
    content.push(prompt);
    if (file) {
        const uploadFile = await ai.files.upload({
            file: file,
        });
        let getFile = await ai.files.get({ name: uploadFile.name });
        while (getFile.state === 'PROCESSING') {
            getFile = await ai.files.get({ name: uploadFile.name });
            console.log(`Current file status: ${getFile.state}`);
            console.log('File is still processing, retrying in 5 seconds');
            await new Promise((resolve) => {
                setTimeout(resolve, 5000);
            });
        }
        if (getFile.state === 'FAILED') {
            throw new Error("File Processing Failed");
        }
        if (getFile.uri && getFile.mimeType) {
            const fileContent = createPartFromUri(getFile.uri, getFile.mimeType);
            content.push(fileContent);
        }
    }
    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: content,
    });
    return response.text;
}
export async function imageOcclusionLink(filePath) {
    // temp any
    const paddleResponse = await PaddleOCR.getOCR(filePath);
    const outerData = JSON.parse(paddleResponse);
    const ocrData = outerData.result;
    const { width, height } = ocrData.dataInfo;
    const polys = ocrData.ocrResults[0].prunedResult.dt_polys;
    const polygons = polys.map((poly) => poly.map(([x, y]) => `${x},${y}`).join(" "));
    return {
        dimensions: { width, height },
        polygons: polygons
    };
}
//# sourceMappingURL=card-generation.js.map