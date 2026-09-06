import { OfficeParser } from "officeparser";

const PPTX_MIME = "application/vnd.openxmlformats-officedocument.presentationml.presentation";
const PPT_MIME = "application/vnd.ms-powerpoint";

const PPTX_EXT = ".pptx";
const PPT_EXT = ".ppt";

const MAX_SLIDE_CHARS = 25000;

export function isPowerPoint(mimeType?: string, filename?: string): boolean {
    if (filename) {
        const lower = filename.toLowerCase();
        if (lower.endsWith(PPTX_EXT)) return true;
        if (lower.endsWith(PPT_EXT)) return true;
    }
    if (mimeType) {
        const lower = mimeType.toLowerCase();
        if (lower === PPTX_MIME || lower === PPT_MIME) return true;
    }
    return false;
}

function isLegacyPpt(filename?: string): boolean {
    if (!filename) return false;
    return filename.toLowerCase().endsWith(PPT_EXT);
}

/**
 * Parses a PowerPoint buffer into structured, LLM-friendly slide text.
 * Only the modern OOXML .pptx format is supported. Legacy binary .ppt is
 * rejected with a clear message asking the user to re-save as .pptx.
 */
export async function extractPresentationText(
    buffer: Buffer,
    filename?: string
): Promise<string> {
    if (isLegacyPpt(filename)) {
        throw new Error(
            "The uploaded .ppt file could not be parsed. Please re-save it as .pptx and try again."
        );
    }

    if (!buffer || buffer.length === 0) {
        throw new Error("The uploaded presentation file is empty.");
    }

    let ast: any;
    try {
        const fileType = isPowerPoint(undefined, filename) ? "pptx" : undefined;
        ast = await OfficeParser.parseOffice(buffer, fileType ? { fileType } : undefined);
    } catch (e: any) {
        throw new Error(
            "The uploaded presentation could not be read. Please make sure it is a valid .pptx file."
        );
    }

    let raw: string = "";
    try {
        const generated = await ast.to("markdown");
        raw = generated?.value || "";
    } catch {
        try {
            const generated = await ast.to("text");
            raw = generated?.value || "";
        } catch {
            raw = "";
        }
    }

    if (!raw.trim()) {
        throw new Error(
            "No readable text was found in the presentation. The slides may be image-only."
        );
    }

    return formatSlideText(raw, filename);
}

function formatSlideText(raw: string, filename?: string): string {
    const header = filename
        ? `[Presentation Content from ${filename}]:`
        : "[Presentation Content]:";

    const cleaned = raw.replace(/\r\n/g, "\n").trim();

    if (cleaned.length <= MAX_SLIDE_CHARS) {
        return `\n\n${header}\n${cleaned}\n`;
    }

    return `\n\n${header}\n${cleaned.slice(0, MAX_SLIDE_CHARS)}\n...(truncated to keep the response within limits)\n`;
}