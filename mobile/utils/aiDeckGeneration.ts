import { ClozePayload, QnaPayload } from "../types";

export const AI_DECK_TIMEOUT_MS = 120000;

export type NormalizedGeneratedCard =
    | { cardType: "Question and Answer"; payload: QnaPayload }
    | { cardType: "Cloze Deletion"; payload: ClozePayload; clozeIndices: number[] };

export interface BuildAiDeckPromptOptions {
    topic: string;
    userPrompt: string;
    count: number;
    hasAttachment: boolean;
}

export interface BuildAiQnaFallbackPromptOptions {
    topic: string;
    userPrompt: string;
    hasAttachment: boolean;
}

/**
 * Builds the deck prompt with explicit JSON schema instructions so OpenRouter
 * models return `{ cards: [{ cardType, front, back }] }` reliably.
 */
export function buildAiDeckPrompt({
    topic,
    userPrompt,
    count,
    hasAttachment
}: BuildAiDeckPromptOptions): string {
    const trimmedTopic = topic.trim();
    const trimmedPrompt = userPrompt.trim();
    const lines: string[] = [];

    if (trimmedTopic) {
        lines.push(`Deck topic: ${trimmedTopic}`);
    }

    if (trimmedPrompt) {
        lines.push(`User request: ${trimmedPrompt}`);
    } else if (hasAttachment) {
        lines.push("User request: Generate flashcards summarizing the key concepts from the attached file.");
    }

    lines.push(
        "",
        `Generate exactly ${count} distinct flashcards in the same language as the user request or deck topic.`,
        "Return ONLY a valid raw JSON object matching this exact schema:",
        '{"cards":[{"cardType":"Question and Answer","front":"question text","back":"answer text"}]}',
        'Every item in the "cards" array MUST use the exact keys "cardType", "front", and "back" (use "Question and Answer" for Q&A cards).'
    );

    return lines.join("\n");
}

/**
 * Builds a concise prompt for `/generate/qna` fallback when `/generate/deck`
 * yields no usable cards.
 */
export function buildAiQnaFallbackPrompt({
    topic,
    userPrompt,
    hasAttachment
}: BuildAiQnaFallbackPromptOptions): string {
    const trimmedTopic = topic.trim();
    const trimmedPrompt = userPrompt.trim();
    const lines: string[] = [];

    if (trimmedTopic) {
        lines.push(`Deck topic: ${trimmedTopic}`);
    }

    if (trimmedPrompt) {
        lines.push(`User request: ${trimmedPrompt}`);
    } else if (hasAttachment) {
        lines.push("User request: Generate flashcards summarizing the key concepts from the attached file.");
    }

    lines.push("Write all questions and answers in the same language as the user request or deck topic.");
    return lines.join("\n");
}

function pickText(...values: unknown[]): string {
    for (const val of values) {
        if (typeof val === "string") {
            const trimmed = val.trim();
            if (trimmed.length > 0) {
                return trimmed;
            }
        }
    }
    return "";
}

/**
 * Extracts raw generated card entries across supported server response shapes.
 */
export function extractRawGeneratedCards(data: unknown): any[] {
    if (Array.isArray(data)) {
        return data;
    }
    if (!data || typeof data !== "object") {
        return [];
    }

    const record = data as Record<string, any>;
    const inner = record.data && typeof record.data === "object" ? (record.data as Record<string, any>) : null;

    const candidates: unknown[] = [
        record.data,
        inner?.cards,
        record.cards,
        record.flashcards,
        inner?.flashcards
    ];

    for (const candidate of candidates) {
        if (Array.isArray(candidate)) {
            return candidate;
        }
    }

    if (inner && (pickText(inner.front, inner.question, inner.text) || pickText(inner.back, inner.answer))) {
        return [inner];
    }

    return [];
}

/**
 * Normalizes LLM card objects into local Q&A or Cloze card payloads and filters
 * out incomplete entries.
 */
export function normalizeGeneratedCards(rawCards: unknown[]): NormalizedGeneratedCard[] {
    const normalized: NormalizedGeneratedCard[] = [];

    for (const item of rawCards) {
        if (!item || typeof item !== "object") {
            continue;
        }

        const obj = item as Record<string, any>;
        const payloadObj = obj.payload && typeof obj.payload === "object" ? (obj.payload as Record<string, any>) : null;
        const rawType = typeof obj.cardType === "string" ? obj.cardType.trim().toLowerCase() : "";
        const clozeCandidate = pickText(payloadObj?.text, obj.text, payloadObj?.front, obj.front);

        if ((rawType === "cloze deletion" || rawType === "cloze") && /\{\{c\d+::/.test(clozeCandidate)) {
            const clozeRegex = /\{\{c(\d+)::/g;
            const uniqueIndices = new Set<number>();
            let match: RegExpExecArray | null;
            while ((match = clozeRegex.exec(clozeCandidate)) !== null) {
                const idx = parseInt(match[1], 10);
                if (!Number.isNaN(idx) && idx > 0) {
                    uniqueIndices.add(idx);
                }
            }
            const clozeIndices = uniqueIndices.size > 0 ? Array.from(uniqueIndices) : [1];
            normalized.push({
                cardType: "Cloze Deletion",
                payload: { text: clozeCandidate },
                clozeIndices
            });
            continue;
        }

        const front = pickText(
            payloadObj?.front,
            obj.front,
            obj.question,
            obj.q,
            obj.term,
            obj.prompt,
            payloadObj?.text,
            obj.text
        );
        const back = pickText(
            payloadObj?.back,
            obj.back,
            obj.answer,
            obj.a,
            obj.definition,
            obj.explanation
        );

        if (front && back) {
            normalized.push({
                cardType: "Question and Answer",
                payload: { front, back }
            });
        }
    }

    return normalized;
}
