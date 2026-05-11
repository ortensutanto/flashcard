import { createPartFromUri, GoogleGenAI, type ContentListUnion } from '@google/genai';
import * as PaddleOCR from '../api/paddle-ocr.js';
import fs from 'fs';

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

if (!GEMINI_API_KEY) {
    throw new Error("Missing GEMINI_API_KEY in environment variables");
}

const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });

export async function generateQnA(userPrompt: string, file?: any) {
    const content: ContentListUnion = [];
    const prompt = "Create a question and answer card in the format 'Front: {Question} Back: {Answer}' based on the following prompt" + userPrompt;
    content.push(prompt);

    if (file) {
		const blob = new Blob([file.buffer], { type: file.mimeType });

        const uploadFile = await ai.files.upload({
            file: blob,
			config: { displayName: file.originalname }
        });

        let getFile = await ai.files.get({ name: uploadFile.name as string });
        while (getFile.state === 'PROCESSING') {
            getFile = await ai.files.get({ name: uploadFile.name as string });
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

export async function generateCloze(userPrompt: string, file?: any) {
    const content: ContentListUnion = [];
    const prompt = "Create a cloze card in the format 'Lorem Ipsum {{cX::Answer}}' if there are multiple good question and answers increment X starting from 1 based on the following prompt. Do not add anything else besides the sentence and the formatting." + userPrompt;
    content.push(prompt);

    if (file) {
		const blob = new Blob([file.buffer], { type: file.mimeType });

        const uploadFile = await ai.files.upload({
            file: blob,
			config: { displayName: file.originalname }
        });

        let getFile = await ai.files.get({ name: uploadFile.name as string });
        while (getFile.state === 'PROCESSING') {
            getFile = await ai.files.get({ name: uploadFile.name as string });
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

export async function imageOcclusionLink(filePath: string) {
	// temp any
	try {
		const paddleResponse: any = await PaddleOCR.getOCR(filePath);

		const ocrData = paddleResponse.result;

		const { width, height } = ocrData.dataInfo;

		const polys: number[][][] = ocrData.ocrResults[0].prunedResult.dt_polys;

		const polygons = polys.map((poly) => 
		   poly.map(([x, y]) => `${x},${y}`).join(" "));

		if (fs.existsSync(filePath)) {
			fs.unlinkSync(filePath);
		}

		return {
			dimensions: { width, height },
			polygons: polygons
		};

	} catch (error) {
		if (fs.existsSync(filePath)) {
			fs.unlinkSync(filePath);
		}
		throw error;
	}
}
