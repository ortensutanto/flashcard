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

export async function getCardsLocal(db: SQLiteDatabase): Promise<Card[]> {
    const rows = await db.getAllAsync<any>(
        "SELECT c.*, n.deck_id, n.card_type, n.payload, n.tags " +
        "FROM cards c " +
        "JOIN notes n ON c.note_id = n.id " +
        "WHERE c.is_deleted = 0 AND n.is_deleted = 0 " +
        "ORDER BY c.updated_at DESC"
    );

    return rows.map((row) => ({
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
    }));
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