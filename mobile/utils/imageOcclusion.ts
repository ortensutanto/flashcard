import { Platform } from "react-native";
import type { ImagePickerAsset } from "expo-image-picker";
import { API_URL } from "../constants/api";
import { CardMode, OcclusionBox } from "../types";

export const CREATE_CARD_DRAFT_STORAGE_KEY = "synapz_create_card_draft_v1";

export interface CreateCardDraft {
    cardType: CardMode;
    deckTitle: string;
    qnaFront: string;
    qnaBack: string;
    clozeText: string;
    selectedTags: string[];
    imageUri: string | null;
    imageFileName: string;
    imageFileType: string;
    imageDimensions: { width: number; height: number };
    manualBoxes: OcclusionBox[];
}

export function saveCreateCardDraft(draft: CreateCardDraft): void {
    if (Platform.OS !== "web" || typeof window === "undefined") return;
    try {
        window.localStorage.setItem(CREATE_CARD_DRAFT_STORAGE_KEY, JSON.stringify(draft));
    } catch {
        // Ignore storage quota or private-mode errors
    }
}

export function loadCreateCardDraft(): CreateCardDraft | null {
    if (Platform.OS !== "web" || typeof window === "undefined") return null;
    try {
        const raw = window.localStorage.getItem(CREATE_CARD_DRAFT_STORAGE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== "object") return null;
        return parsed as CreateCardDraft;
    } catch {
        return null;
    }
}

export function clearCreateCardDraft(): void {
    if (Platform.OS !== "web" || typeof window === "undefined") return;
    try {
        window.localStorage.removeItem(CREATE_CARD_DRAFT_STORAGE_KEY);
    } catch {
        // Ignore storage errors
    }
}

/**
 * Normalizes various image URI shapes (data URIs, http(s) URLs, relative backend paths,
 * or bare base64 strings) into a renderable URI string.
 */
export function normalizeImageUri(rawUri?: string | null): string {
    if (!rawUri || typeof rawUri !== "string") return "";
    const trimmed = rawUri.trim();
    if (!trimmed) return "";

    if (
        trimmed.startsWith("data:image/") ||
        trimmed.startsWith("https://") ||
        trimmed.startsWith("http://") ||
        trimmed.startsWith("blob:") ||
        trimmed.startsWith("file://") ||
        trimmed.startsWith("content://") ||
        trimmed.startsWith("ph://") ||
        trimmed.startsWith("assets-library://")
    ) {
        return trimmed;
    }

    // Bare base64 image signatures (check before leading "/" path rule since JPEG base64 starts with "/9j/")
    if (trimmed.startsWith("/9j/")) {
        return `data:image/jpeg;base64,${trimmed}`;
    }
    if (trimmed.startsWith("iVBOR")) {
        return `data:image/png;base64,${trimmed}`;
    }
    if (trimmed.startsWith("R0lGOD")) {
        return `data:image/gif;base64,${trimmed}`;
    }
    if (trimmed.startsWith("UklGR")) {
        return `data:image/webp;base64,${trimmed}`;
    }

    if (trimmed.startsWith("/")) {
        const base = API_URL.replace(/\/+$/, "");
        return `${base}${trimmed}`;
    }

    // Fallback for long base64-like payloads without header
    if (trimmed.length > 128 && /^[A-Za-z0-9+/=\r\n]+$/.test(trimmed)) {
        return `data:image/jpeg;base64,${trimmed.replace(/[\r\n]+/g, "")}`;
    }

    return trimmed;
}

/**
 * Detects device-local URIs (e.g. Android/iOS cache paths) that a web browser cannot read.
 */
export function isUnreachableLocalImageUriOnWeb(uri?: string | null): boolean {
    if (Platform.OS !== "web" || !uri) return false;
    const trimmed = uri.trim();
    return (
        trimmed.startsWith("file://") ||
        trimmed.startsWith("content://") ||
        trimmed.startsWith("ph://") ||
        trimmed.startsWith("assets-library://")
    );
}

const BASE64_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

/**
 * Decodes a data URI or raw base64 string into Uint8Array (used by Native Skia useImage).
 */
export function base64ToUint8Array(dataUriOrBase64: string): Uint8Array | null {
    try {
        const commaIdx = dataUriOrBase64.indexOf(",");
        const rawBase64 = (commaIdx >= 0 ? dataUriOrBase64.slice(commaIdx + 1) : dataUriOrBase64).replace(
            /[^A-Za-z0-9+/=]/g,
            ""
        );
        if (!rawBase64) return null;

        if (typeof globalThis.atob === "function") {
            const bin = globalThis.atob(rawBase64);
            const bytes = new Uint8Array(bin.length);
            for (let i = 0; i < bin.length; i++) {
                bytes[i] = bin.charCodeAt(i);
            }
            return bytes;
        }

        const output: number[] = [];
        for (let i = 0; i < rawBase64.length; i += 4) {
            const c1 = BASE64_CHARS.indexOf(rawBase64[i]);
            const c2 = BASE64_CHARS.indexOf(rawBase64[i + 1]);
            const c3 = rawBase64[i + 2] === "=" ? -1 : BASE64_CHARS.indexOf(rawBase64[i + 2]);
            const c4 = rawBase64[i + 3] === "=" ? -1 : BASE64_CHARS.indexOf(rawBase64[i + 3]);
            if (c1 < 0 || c2 < 0) break;

            output.push((c1 << 2) | (c2 >> 4));
            if (c3 >= 0) {
                output.push(((c2 & 15) << 4) | (c3 >> 2));
                if (c4 >= 0) {
                    output.push(((c3 & 3) << 6) | c4);
                }
            }
        }
        return new Uint8Array(output);
    } catch {
        return null;
    }
}

export function scaleOcclusionBoxes(
    boxes: OcclusionBox[],
    oldWidth: number,
    oldHeight: number,
    newWidth: number,
    newHeight: number
): OcclusionBox[] {
    if (
        !Array.isArray(boxes) ||
        boxes.length === 0 ||
        oldWidth <= 0 ||
        oldHeight <= 0 ||
        newWidth <= 0 ||
        newHeight <= 0 ||
        (oldWidth === newWidth && oldHeight === newHeight)
    ) {
        return Array.isArray(boxes) ? boxes : [];
    }

    const sx = newWidth / oldWidth;
    const sy = newHeight / oldHeight;

    return boxes.map((box) => {
        let scaledLabel = box.label;
        if (typeof box.label === "string" && box.label.includes(",")) {
            scaledLabel = box.label
                .trim()
                .split(/\s+/)
                .map((pair) => {
                    const [px, py] = pair.split(",").map(Number);
                    if (Number.isFinite(px) && Number.isFinite(py)) {
                        return `${(px * sx).toFixed(1)},${(py * sy).toFixed(1)}`;
                    }
                    return pair;
                })
                .join(" ");
        }

        return {
            ...box,
            x: box.x * sx,
            y: box.y * sy,
            width: box.width * sx,
            height: box.height * sy,
            ...(scaledLabel !== undefined ? { label: scaledLabel } : {})
        };
    });
}

function loadWebHtmlImage(src: string, crossOriginAnonymous = false): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
        const img = new window.Image();
        if (crossOriginAnonymous) {
            img.crossOrigin = "anonymous";
        }
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error("Failed to load image"));
        img.src = src;
    });
}

export async function getWebImageDimensions(uri: string): Promise<{ width: number; height: number } | null> {
    if (Platform.OS !== "web" || typeof window === "undefined" || !uri) return null;
    try {
        const isRemote = uri.startsWith("http://") || uri.startsWith("https://");
        const img = await loadWebHtmlImage(uri, isRemote);
        const width = img.naturalWidth || img.width || 0;
        const height = img.naturalHeight || img.height || 0;
        if (width > 0 && height > 0) {
            return { width, height };
        }
        return null;
    } catch {
        return null;
    }
}

async function compressWebImageElementToDataUri(
    img: HTMLImageElement,
    maxDimension: number,
    targetMaxChars: number
): Promise<{ uri: string; width: number; height: number; mimeType: string }> {
    const natW = img.naturalWidth || img.width || 800;
    const natH = img.naturalHeight || img.height || 600;

    let currentMaxDim = maxDimension;
    let quality = 0.78;
    let bestUri = "";
    let finalW = natW;
    let finalH = natH;

    for (let attempt = 0; attempt < 5; attempt++) {
        const scale = Math.min(1, currentMaxDim / Math.max(natW, natH));
        finalW = Math.max(1, Math.round(natW * scale));
        finalH = Math.max(1, Math.round(natH * scale));

        const canvas = document.createElement("canvas");
        canvas.width = finalW;
        canvas.height = finalH;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
            break;
        }
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, finalW, finalH);
        ctx.drawImage(img, 0, 0, finalW, finalH);

        bestUri = canvas.toDataURL("image/jpeg", quality);
        if (bestUri.length <= targetMaxChars) {
            return { uri: bestUri, width: finalW, height: finalH, mimeType: "image/jpeg" };
        }

        quality = Math.max(0.42, quality - 0.12);
        currentMaxDim = Math.max(480, Math.round(currentMaxDim * 0.78));
    }

    return {
        uri: bestUri,
        width: finalW,
        height: finalH,
        mimeType: "image/jpeg"
    };
}

function readBlobAsDataUri(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
            if (typeof reader.result === "string") {
                resolve(reader.result);
            } else {
                reject(new Error("FileReader returned non-string result"));
            }
        };
        reader.onerror = () => reject(new Error("Failed to read blob as data URI"));
        reader.readAsDataURL(blob);
    });
}

/**
 * Converts a newly picked ImagePickerAsset into a persistent, portable data URI
 * so it survives web page refreshes, navigation, cloud sync, and shared deck uploads.
 */
export async function convertPickedAssetToPersistentImage(
    asset: ImagePickerAsset,
    maxDimension = 1080,
    targetMaxChars = 82000
): Promise<{ uri: string; width: number; height: number; mimeType: string }> {
    const fallbackMime = asset.mimeType || "image/jpeg";
    const fallbackW = asset.width || 800;
    const fallbackH = asset.height || 600;

    if (Platform.OS === "web" && typeof window !== "undefined") {
        const rawFile = (asset as any).file as File | Blob | undefined;
        let tempObjectUrl: string | null = null;
        try {
            const srcToLoad = rawFile
                ? (tempObjectUrl = URL.createObjectURL(rawFile))
                : asset.uri;
            const img = await loadWebHtmlImage(srcToLoad, false);
            const compressed = await compressWebImageElementToDataUri(img, maxDimension, targetMaxChars);
            if (asset.uri && asset.uri.startsWith("blob:") && asset.uri !== tempObjectUrl) {
                try {
                    URL.revokeObjectURL(asset.uri);
                } catch {}
            }
            return compressed;
        } catch {
            if (rawFile) {
                const dataUri = await readBlobAsDataUri(rawFile);
                return { uri: dataUri, width: fallbackW, height: fallbackH, mimeType: fallbackMime };
            }
            if (asset.base64) {
                return {
                    uri: `data:${fallbackMime};base64,${asset.base64}`,
                    width: fallbackW,
                    height: fallbackH,
                    mimeType: fallbackMime
                };
            }
        } finally {
            if (tempObjectUrl) {
                try {
                    URL.revokeObjectURL(tempObjectUrl);
                } catch {}
            }
        }
    }

    if (asset.base64) {
        return {
            uri: `data:${fallbackMime};base64,${asset.base64}`,
            width: fallbackW,
            height: fallbackH,
            mimeType: fallbackMime
        };
    }

    try {
        const response = await fetch(asset.uri);
        const blob = await response.blob();
        const dataUri = await readBlobAsDataUri(blob);
        return {
            uri: dataUri,
            width: fallbackW,
            height: fallbackH,
            mimeType: blob.type || fallbackMime
        };
    } catch {
        return {
            uri: asset.uri,
            width: fallbackW,
            height: fallbackH,
            mimeType: fallbackMime
        };
    }
}

/**
 * Ensures any existing card's imageUri (blob:, file://, oversized data:, or CORS-enabled http(s))
 * is converted into a portable, size-bounded URI suitable for Shared Decks & local storage.
 */
export async function ensurePortableImageUri(
    rawUri?: string | null,
    maxDimension = 960,
    targetMaxChars = 75000
): Promise<{ uri: string; width?: number; height?: number } | null> {
    const normalized = normalizeImageUri(rawUri);
    if (!normalized) return null;

    if (Platform.OS === "web" && typeof window !== "undefined") {
        if (isUnreachableLocalImageUriOnWeb(normalized)) {
            return null;
        }

        const needsWebConversion =
            normalized.startsWith("blob:") ||
            (normalized.startsWith("data:image/") && normalized.length > targetMaxChars);

        if (needsWebConversion) {
            try {
                const img = await loadWebHtmlImage(normalized, false);
                const compressed = await compressWebImageElementToDataUri(img, maxDimension, targetMaxChars);
                return { uri: compressed.uri, width: compressed.width, height: compressed.height };
            } catch {
                return normalized.startsWith("data:image/") ? { uri: normalized } : null;
            }
        }

        if (normalized.startsWith("http://") || normalized.startsWith("https://")) {
            try {
                const img = await loadWebHtmlImage(normalized, true);
                const compressed = await compressWebImageElementToDataUri(img, maxDimension, targetMaxChars);
                return { uri: compressed.uri, width: compressed.width, height: compressed.height };
            } catch {
                // Keep remote URL as-is when server lacks CORS headers; <Image> can still render it
                const dims = await getWebImageDimensions(normalized);
                return dims ? { uri: normalized, width: dims.width, height: dims.height } : { uri: normalized };
            }
        }

        if (normalized.startsWith("data:image/")) {
            const dims = await getWebImageDimensions(normalized);
            return dims ? { uri: normalized, width: dims.width, height: dims.height } : { uri: normalized };
        }

        return { uri: normalized };
    }

    // Native (iOS / Android): convert local file:// or content:// URIs into portable data URIs
    if (
        normalized.startsWith("file://") ||
        normalized.startsWith("content://") ||
        normalized.startsWith("ph://")
    ) {
        try {
            const response = await fetch(normalized);
            const blob = await response.blob();
            const dataUri = await readBlobAsDataUri(blob);
            return { uri: dataUri };
        } catch {
            return { uri: normalized };
        }
    }

    return { uri: normalized };
}

export function normalizeImportedCardType(rawType?: string | null, payload?: any): CardMode {
    const t = (rawType || "").trim().toLowerCase();
    if (
        rawType === "Image Occlusion" ||
        t === "image_occlusion" ||
        t === "image-occlusion" ||
        t === "imageocclusion" ||
        (payload && typeof payload === "object" && (payload.imageUri || payload.ocrImage || Array.isArray(payload.boxes)))
    ) {
        return "Image Occlusion";
    }

    if (
        rawType === "Cloze Deletion" ||
        t === "cloze" ||
        t === "cloze_deletion" ||
        t === "cloze-deletion" ||
        (payload && typeof payload === "object" && typeof payload.text === "string" && payload.front === undefined)
    ) {
        return "Cloze Deletion";
    }

    return "Question and Answer";
}
