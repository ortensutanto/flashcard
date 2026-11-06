import * as SQLite from "expo-sqlite";
import * as Crypto from "expo-crypto";
import { createEmptyCard } from "ts-fsrs";
import { SharedDeckDetail } from "../../services/sharedDecks";
import { CardMode, OcclusionBox } from "../../types";
import {
    ensurePortableImageUri,
    getWebImageDimensions,
    normalizeImageUri,
    normalizeImportedCardType,
    scaleOcclusionBoxes
} from "../../utils/imageOcclusion";

interface PreparedNoteImport {
    noteId: string;
    cardType: CardMode;
    payloadStr: string;
    cards: Array<{
        cardId: string;
        activeClozeIndex: number;
        sharedCardId: string | null;
    }>;
}

function parseRawSamplePayload(raw: unknown): Record<string, any> {
    if (raw && typeof raw === "object") {
        return { ...(raw as Record<string, any>) };
    }
    if (typeof raw === "string") {
        const trimmed = raw.trim();
        if (!trimmed) return {};
        try {
            const parsed = JSON.parse(trimmed);
            if (parsed && typeof parsed === "object") {
                return parsed as Record<string, any>;
            }
        } catch {
            return { front: raw, back: "" };
        }
    }
    return {};
}

export async function downloadAndImportSharedDeck(
    db: SQLite.SQLiteDatabase,
    deckDetail: SharedDeckDetail
): Promise<string> {
    const now = Date.now();
    const newDeckId = Crypto.randomUUID();
    const emptyFsrs = createEmptyCard(new Date(now));
    const sampleCards = deckDetail.sampleCards || [];

    const preparedNotes: PreparedNoteImport[] = [];
    const groupedImageNotes = new Map<
        string,
        {
            note: PreparedNoteImport;
            boxCount: number;
            sampleIds: Array<string | null>;
            explicitIndices: number[];
        }
    >();
    const groupedClozeNotes = new Map<
        string,
        {
            note: PreparedNoteImport;
            clozeIndices: number[];
            sampleIds: Array<string | null>;
            explicitIndices: number[];
        }
    >();

    for (const sample of sampleCards) {
        const rawPayload = parseRawSamplePayload(sample.payload);
        const cardType = normalizeImportedCardType(sample.cardType, rawPayload);
        const sharedCardId = sample.id || null;

        if (cardType === "Image Occlusion") {
            const rawImg =
                rawPayload.imageUri ||
                rawPayload.ocrImage ||
                rawPayload.image ||
                rawPayload.uri ||
                "";

            const portable = await ensurePortableImageUri(rawImg, 1080, 90000);
            const resolvedUri = portable?.uri || normalizeImageUri(rawImg);

            const origW = Number(rawPayload.imageWidth) || Number(rawPayload.dimensions?.width) || 0;
            const origH = Number(rawPayload.imageHeight) || Number(rawPayload.dimensions?.height) || 0;

            let imgW = origW;
            let imgH = origH;
            let rawBoxes: OcclusionBox[] = Array.isArray(rawPayload.boxes) ? rawPayload.boxes : [];

            if (portable?.width && portable?.height) {
                if (origW > 0 && origH > 0 && (origW !== portable.width || origH !== portable.height)) {
                    rawBoxes = scaleOcclusionBoxes(rawBoxes, origW, origH, portable.width, portable.height);
                }
                imgW = portable.width;
                imgH = portable.height;
            } else if ((imgW <= 0 || imgH <= 0) && resolvedUri) {
                const measured = await getWebImageDimensions(resolvedUri);
                if (measured) {
                    imgW = measured.width;
                    imgH = measured.height;
                }
            }

            const cleanBoxes: OcclusionBox[] = rawBoxes.map((b, idx) => ({
                id: b?.id || `box-${idx}-${Crypto.randomUUID()}`,
                x: Number(b?.x) || 0,
                y: Number(b?.y) || 0,
                width: Number(b?.width) || 0,
                height: Number(b?.height) || 0,
                ...(b?.label ? { label: String(b.label) } : {})
            }));

            const normalizedPayload = {
                imageUri: resolvedUri,
                imageWidth: imgW,
                imageHeight: imgH,
                boxes: cleanBoxes
            };
            const payloadStr = JSON.stringify(normalizedPayload);
            const groupKey = `io::${payloadStr}`;

            let group = groupedImageNotes.get(groupKey);
            if (!group) {
                const note: PreparedNoteImport = {
                    noteId: Crypto.randomUUID(),
                    cardType: "Image Occlusion",
                    payloadStr,
                    cards: []
                };
                preparedNotes.push(note);
                group = {
                    note,
                    boxCount: Math.max(1, cleanBoxes.length),
                    sampleIds: [],
                    explicitIndices: []
                };
                groupedImageNotes.set(groupKey, group);
            }

            group.sampleIds.push(sharedCardId);
            if (typeof rawPayload.activeClozeIndex === "number" && Number.isFinite(rawPayload.activeClozeIndex)) {
                group.explicitIndices.push(rawPayload.activeClozeIndex);
            }
            continue;
        }

        if (cardType === "Cloze Deletion") {
            const text =
                typeof rawPayload.text === "string"
                    ? rawPayload.text
                    : typeof rawPayload.front === "string"
                        ? rawPayload.front
                        : "";

            const clozeRegex = /\{\{c(\d+)::/g;
            const uniqueIndices = new Set<number>();
            let match: RegExpExecArray | null;
            while ((match = clozeRegex.exec(text)) !== null) {
                uniqueIndices.add(parseInt(match[1], 10));
            }
            const indicesArray = uniqueIndices.size > 0 ? Array.from(uniqueIndices) : [1];

            const payloadStr = JSON.stringify({ text });
            const groupKey = `cloze::${payloadStr}`;

            let group = groupedClozeNotes.get(groupKey);
            if (!group) {
                const note: PreparedNoteImport = {
                    noteId: Crypto.randomUUID(),
                    cardType: "Cloze Deletion",
                    payloadStr,
                    cards: []
                };
                preparedNotes.push(note);
                group = {
                    note,
                    clozeIndices: indicesArray,
                    sampleIds: [],
                    explicitIndices: []
                };
                groupedClozeNotes.set(groupKey, group);
            }

            group.sampleIds.push(sharedCardId);
            if (typeof rawPayload.activeClozeIndex === "number" && Number.isFinite(rawPayload.activeClozeIndex)) {
                group.explicitIndices.push(rawPayload.activeClozeIndex);
            }
            continue;
        }

        // Question and Answer
        const front = typeof rawPayload.front === "string" ? rawPayload.front : "";
        const back = typeof rawPayload.back === "string" ? rawPayload.back : "";
        preparedNotes.push({
            noteId: Crypto.randomUUID(),
            cardType: "Question and Answer",
            payloadStr: JSON.stringify({ front, back }),
            cards: [
                {
                    cardId: Crypto.randomUUID(),
                    activeClozeIndex: 0,
                    sharedCardId
                }
            ]
        });
    }

    // Finalize grouped Image Occlusion cards
    for (const group of groupedImageNotes.values()) {
        if (group.explicitIndices.length > 0) {
            const seen = new Set<number>();
            group.explicitIndices.forEach((idx, i) => {
                if (seen.has(idx)) return;
                seen.add(idx);
                group.note.cards.push({
                    cardId: Crypto.randomUUID(),
                    activeClozeIndex: idx,
                    sharedCardId: group.sampleIds[i] ?? null
                });
            });
        } else {
            for (let idx = 0; idx < group.boxCount; idx++) {
                group.note.cards.push({
                    cardId: Crypto.randomUUID(),
                    activeClozeIndex: idx,
                    sharedCardId: group.sampleIds[idx] ?? null
                });
            }
        }
    }

    // Finalize grouped Cloze Deletion cards
    for (const group of groupedClozeNotes.values()) {
        if (group.explicitIndices.length > 0) {
            const seen = new Set<number>();
            group.explicitIndices.forEach((idx, i) => {
                if (seen.has(idx)) return;
                seen.add(idx);
                group.note.cards.push({
                    cardId: Crypto.randomUUID(),
                    activeClozeIndex: idx,
                    sharedCardId: group.sampleIds[i] ?? null
                });
            });
        } else {
            group.clozeIndices.forEach((clozeIdx, i) => {
                group.note.cards.push({
                    cardId: Crypto.randomUUID(),
                    activeClozeIndex: clozeIdx,
                    sharedCardId: group.sampleIds[i] ?? null
                });
            });
        }
    }

    await db.withTransactionAsync(async () => {
        await db.runAsync(
            "INSERT INTO decks (id, title, description, updated_at, is_deleted, is_dirty) VALUES (?, ?, ?, ?, 0, 1)",
            [newDeckId, deckDetail.title, deckDetail.description || "", now]
        );

        await db.runAsync(
            "INSERT INTO deck_options (deck_id, new_cards_per_day, reviews_per_day, new_cards_ignore_review_limit, extra_new_today, extra_review_today, last_extra_date, updated_at, is_deleted, is_dirty) VALUES (?, 20, 200, 0, 0, 0, 0, ?, 0, 1)",
            [newDeckId, now]
        );

        const dueTs = emptyFsrs.due.getTime();
        const lastReviewTs = emptyFsrs.last_review ? emptyFsrs.last_review.getTime() : null;

        for (const item of preparedNotes) {
            await db.runAsync(
                "INSERT INTO notes (id, deck_id, card_type, payload, tags, updated_at, is_deleted, is_dirty) VALUES (?, ?, ?, ?, NULL, ?, 0, 1)",
                [item.noteId, newDeckId, item.cardType, item.payloadStr, now]
            );

            for (const c of item.cards) {
                await db.runAsync(
                    "INSERT INTO cards (" +
                        "id, note_id, active_cloze_index, due, stability, difficulty, elapsed_days, scheduled_days, " +
                        "reps, lapses, state, last_review, updated_at, is_deleted, shared_card_id, is_dirty" +
                        ") VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, 1)",
                    [
                        c.cardId,
                        item.noteId,
                        c.activeClozeIndex,
                        dueTs,
                        emptyFsrs.stability,
                        emptyFsrs.difficulty,
                        emptyFsrs.elapsed_days,
                        emptyFsrs.scheduled_days,
                        emptyFsrs.reps,
                        emptyFsrs.lapses,
                        emptyFsrs.state,
                        lastReviewTs,
                        now,
                        c.sharedCardId
                    ]
                );
            }
        }
    });

    return newDeckId;
}
