import { SQLiteDatabase } from "expo-sqlite";
import * as Crypto from "expo-crypto";
import { Card, CardMode, CardPayload } from "../../types";
import { createEmptyCard } from "ts-fsrs";
import { setNoteTagsLocal } from "./tags";

export interface CreateCardInput {
    deckId: string;
    cardType: CardMode;
    payload: CardPayload;
    activeClozeIndex?: number;
    tags?: string;
    noteId?: string;
}

export async function saveCardLocal(db: SQLiteDatabase, input: CreateCardInput): Promise<Card> {
    const id = Crypto.randomUUID();
    const now = Date.now();
    const emptyCard = createEmptyCard(new Date(now));
    const payloadString = JSON.stringify(input.payload);

    let resolvedNoteId = input.noteId;
    if (!resolvedNoteId) {
        resolvedNoteId = Crypto.randomUUID();
    }

    const noteIdVal = resolvedNoteId;

    await db.withTransactionAsync(async () => {
        await db.runAsync(
            "INSERT OR IGNORE INTO notes (id, deck_id, card_type, payload, tags, updated_at, is_deleted, is_dirty) " +
            "VALUES (?, ?, ?, ?, ?, ?, 0, 1)",
            [noteIdVal, input.deckId, input.cardType, payloadString, input.tags ?? null, now]
        );

        await db.runAsync(
            "INSERT INTO cards (" +
            "  id, note_id, active_cloze_index, " +
            "  due, stability, difficulty, elapsed_days, scheduled_days, " +
            "  reps, lapses, state, last_review, updated_at, is_deleted, is_dirty" +
            ") VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 1)",
            [
                id,
                noteIdVal,
                input.activeClozeIndex ?? 0,
                emptyCard.due.getTime(),
                emptyCard.stability,
                emptyCard.difficulty,
                emptyCard.elapsed_days,
                emptyCard.scheduled_days,
                emptyCard.reps,
                emptyCard.lapses,
                emptyCard.state,
                emptyCard.last_review ? emptyCard.last_review.getTime() : null,
                now
            ]
        );

        if (input.tags) {
            const tagArray = input.tags.split(",").map((t) => t.trim()).filter(Boolean);
            await setNoteTagsLocal(db, noteIdVal, tagArray);
        }
    });

    return {
        id,
        noteId: noteIdVal,
        deckId: input.deckId,
        cardType: input.cardType,
        activeClozeIndex: input.activeClozeIndex ?? 0,
        payload: input.payload,
        tags: input.tags,
        due: emptyCard.due,
        stability: emptyCard.stability,
        difficulty: emptyCard.difficulty,
        elapsedDays: emptyCard.elapsed_days,
        scheduledDays: emptyCard.scheduled_days,
        reps: emptyCard.reps,
        lapses: emptyCard.lapses,
        state: emptyCard.state,
        lastReview: emptyCard.last_review,
        updatedAt: new Date(now),
        isDeleted: false
    };
}

function mapCardRow(row: any): Card {
    return {
        id: row.id,
        noteId: row.note_id,
        deckId: row.deck_id,
        cardType: row.card_type as CardMode,
        activeClozeIndex: row.active_cloze_index,
        payload: JSON.parse(row.payload) as CardPayload,
        tags: row.tags || undefined,
        due: new Date(row.due),
        stability: row.stability,
        difficulty: row.difficulty,
        elapsedDays: row.elapsed_days,
        scheduledDays: row.scheduled_days,
        reps: row.reps,
        lapses: row.lapses,
        state: row.state,
        lastReview: row.last_review ? new Date(row.last_review) : undefined,
        updatedAt: new Date(row.updated_at),
        isDeleted: row.is_deleted === 1,
    };
}

export async function getCardsLocal(db: SQLiteDatabase): Promise<Card[]> {
    const rows = await db.getAllAsync<any>(
        "SELECT c.*, n.deck_id, n.card_type, n.payload, n.tags " +
        "FROM cards c " +
        "JOIN notes n ON c.note_id = n.id " +
        "WHERE c.is_deleted = 0 AND n.is_deleted = 0 " +
        "ORDER BY c.updated_at DESC"
    );

    return rows.map(mapCardRow);
}

export async function getCardByIdLocal(db: SQLiteDatabase, cardId: string): Promise<Card | undefined> {
    const rows = await db.getAllAsync<any>(
        "SELECT c.*, n.deck_id, n.card_type, n.payload, n.tags " +
        "FROM cards c " +
        "JOIN notes n ON c.note_id = n.id " +
        "WHERE c.id = ? AND c.is_deleted = 0 AND n.is_deleted = 0",
        [cardId]
    );

    return rows.length ? mapCardRow(rows[0]) : undefined;
}

export async function getCardsForDeckLocal(db: SQLiteDatabase, deckId: string): Promise<Card[]> {
    const rows = await db.getAllAsync<any>(
        "SELECT c.*, n.deck_id, n.card_type, n.payload, n.tags " +
        "FROM cards c " +
        "JOIN notes n ON c.note_id = n.id " +
        "WHERE c.is_deleted = 0 AND n.is_deleted = 0 AND n.deck_id = ? " +
        "ORDER BY c.updated_at DESC",
        [deckId]
    );

    return rows.map(mapCardRow);
}

export async function getDeckCardCountsLocal(db: SQLiteDatabase): Promise<Record<string, number>> {
    const rows = await db.getAllAsync<any>(
        "SELECT n.deck_id AS deck_id, COUNT(c.id) AS card_count " +
        "FROM notes n " +
        "JOIN cards c ON c.note_id = n.id " +
        "WHERE c.is_deleted = 0 AND n.is_deleted = 0 " +
        "GROUP BY n.deck_id"
    );

    const counts: Record<string, number> = {};
    for (const row of rows) {
        counts[row.deck_id] = row.card_count;
    }
    return counts;
}

export async function deleteCardLocal(db: SQLiteDatabase, cardId: string): Promise<void> {
    const now = Date.now();
    await db.runAsync(
        "UPDATE cards SET is_deleted = 1, updated_at = ?, is_dirty = 1 WHERE id = ?",
        [now, cardId]
    );
}

export async function updateNotePayloadLocal(
    db: SQLiteDatabase,
    noteId: string,
    payload: CardPayload,
    tags?: string,
    deckId?: string
): Promise<void> {
    const now = Date.now();
    const payloadString = JSON.stringify(payload);

    await db.withTransactionAsync(async () => {
        await db.runAsync(
            "UPDATE notes SET payload = ?, tags = ?, deck_id = COALESCE(?, deck_id), updated_at = ?, is_dirty = 1 WHERE id = ?",
            [payloadString, tags ?? null, deckId ?? null, now, noteId]
        );

        await db.runAsync(
            "UPDATE cards SET shared_card_id = NULL, updated_at = ?, is_dirty = 1 WHERE note_id = ?",
            [now, noteId]
        );

        if (tags !== undefined) {
            const tagArray = tags.split(",").map((t) => t.trim()).filter(Boolean);
            await setNoteTagsLocal(db, noteId, tagArray);
        }
    });
}

export interface DuplicateCheckParams {
    cardType: CardMode;
    front?: string;
    back?: string;
    excludeNoteId?: string | null;
}

export interface DuplicateCheckResult {
    isDuplicate: boolean;
    duplicateFront: boolean;
    duplicateBack: boolean;
    matchingDeckTitle?: string;
    matchingNoteId?: string;
}

export async function checkDuplicateCardLocal(
    db: SQLiteDatabase,
    params: DuplicateCheckParams
): Promise<DuplicateCheckResult> {
    const cleanFront = params.front?.trim().toLowerCase();
    const cleanBack = params.back?.trim().toLowerCase();

    if (!cleanFront && !cleanBack) {
        return { isDuplicate: false, duplicateFront: false, duplicateBack: false };
    }

    let query =
        "SELECT n.id, n.payload, d.title as deck_title " +
        "FROM notes n " +
        "LEFT JOIN decks d ON n.deck_id = d.id " +
        "WHERE n.is_deleted = 0 AND n.card_type = ?";
    const queryParams: any[] = [params.cardType];

    if (params.excludeNoteId) {
        query += " AND n.id != ?";
        queryParams.push(params.excludeNoteId);
    }

    const rows = await db.getAllAsync<{ id: string; payload: string; deck_title: string | null }>(
        query,
        queryParams
    );

    let duplicateFront = false;
    let duplicateBack = false;
    let matchingDeckTitle: string | undefined;
    let matchingNoteId: string | undefined;

    for (const row of rows) {
        if (!row.payload) continue;
        try {
            const parsed = JSON.parse(row.payload);
            const deckName = row.deck_title || "Unknown Deck";

            if (params.cardType === "Question and Answer") {
                const existingFront = typeof parsed.front === "string" ? parsed.front.trim().toLowerCase() : "";
                const existingBack = typeof parsed.back === "string" ? parsed.back.trim().toLowerCase() : "";

                const frontMatches = Boolean(cleanFront && cleanFront === existingFront);
                const backMatches = Boolean(cleanBack && cleanBack === existingBack);

                if (frontMatches && backMatches) {
                    duplicateFront = true;
                    duplicateBack = true;
                    matchingDeckTitle = deckName;
                    matchingNoteId = row.id;
                    break;
                }

                if (frontMatches && !duplicateFront) {
                    duplicateFront = true;
                    if (!matchingDeckTitle) {
                        matchingDeckTitle = deckName;
                        matchingNoteId = row.id;
                    }
                }
                if (backMatches && !duplicateBack) {
                    duplicateBack = true;
                    if (!matchingDeckTitle) {
                        matchingDeckTitle = deckName;
                        matchingNoteId = row.id;
                    }
                }

                if (duplicateFront && duplicateBack) {
                    break;
                }
            } else if (params.cardType === "Cloze Deletion") {
                const existingText = typeof parsed.text === "string" ? parsed.text.trim().toLowerCase() : "";
                if (cleanFront && cleanFront === existingText) {
                    duplicateFront = true;
                    matchingDeckTitle = deckName;
                    matchingNoteId = row.id;
                    break;
                }
            }
        } catch {}
    }

    return {
        isDuplicate: duplicateFront || duplicateBack,
        duplicateFront,
        duplicateBack,
        matchingDeckTitle,
        matchingNoteId
    };
}