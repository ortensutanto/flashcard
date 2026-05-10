import pkg from 'fs-extra';
const { readFile, pathExists, ensureDir, writeFile } = pkg;
import path from 'path';
export async function getOCR(filePath) {
    let jobId;
    const JOB_URL = "https://paddleocr.aistudio-app.com/api/v2/ocr/jobs";
    const MODEL = "PP-OCRv5";
    const headers = {
        "Authorization": `bearer ${process.env.PADDLE_OCR_TOKEN}`,
        "Content-Type": "application/json"
    };
    const optionalPayload = {
        "useDocOrientationClassify": false,
        "useDocUnwarping": false,
        "useTextlineOrientation": false,
    };
    const outputDir = "output";
    try {
        if (filePath.startsWith("http")) {
            const payload = {
                fileUrl: filePath,
                model: MODEL,
                optionalPayload: optionalPayload
            };
            const response = await fetch(JOB_URL, {
                method: "POST",
                body: JSON.stringify(payload),
                headers: headers
            });
            // temp any
            const result = (await response.json());
            jobId = result.data.jobId;
        }
        else {
            if (!await pathExists(filePath)) {
                console.error(`Error: File not found at ${filePath}`);
                return;
            }
            const form = new FormData();
            form.append('model', MODEL);
            form.append('optionalPayload', JSON.stringify(optionalPayload));
            // Image / File
            const fileBuffer = await readFile(filePath);
            const fileBlob = new Blob([fileBuffer]);
            form.append('file', fileBlob);
            const response = await fetch(JOB_URL, {
                method: "POST",
                body: form,
                headers: headers
            });
            const result = (await response.json());
            jobId = result.jobId;
        }
        console.log(`Job submitted successfuly. Job ID: ${jobId}`);
        let jsonUrl = "";
        // Polling
        while (true) {
            const pollResponse = await fetch(`${JOB_URL}/${jobId}`, { headers });
            // Temporary any, don't know the response shape yet
            const pollResult = (await pollResponse.json());
            const state = pollResult.data.state;
            if (state === 'pending') {
                console.log("Status: Pending...");
            }
            else if (state === 'running') {
                console.log("Status: Running...");
            }
            else if (state === 'done') {
                console.log("Job completed successfully.");
                jsonUrl = pollResult.data.resultUrl.jsonUrl;
                break;
            }
            else if (state === 'failed') {
                throw new Error(`OCR Job Failed: ${pollResult.data.errorMsg}`);
            }
            await new Promise(resolve => setTimeout(resolve, 5000)); // Set delay before next poll
        }
        if (jsonUrl) {
            const jsonResponse = await fetch(jsonUrl);
            const text = await jsonResponse.text();
            const lines = text.trim().split('\n');
            return lines;
            await ensureDir(outputDir);
            let pageNum = 0;
            for (const line of lines) {
                const parsed = JSON.parse(line);
                for (const res of parsed.result.ocrResults) {
                    const imgUrl = res.ocrImage;
                    const imgRes = await fetch(imgUrl);
                    if (imgRes.ok) {
                        const buffer = Buffer.from(await imgRes.arrayBuffer());
                        const savePath = path.join(outputDir, `img_output_${pageNum}.jpg`);
                        await writeFile(savePath, buffer);
                        console.log(`Saved: ${savePath}`);
                    }
                    pageNum++;
                }
            }
        }
    }
    catch (error) {
        console.error("OCR Error:", error instanceof Error ? error.message : error);
    }
}
//# sourceMappingURL=paddle-ocr.js.map