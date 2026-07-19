import { SQLiteDatabase } from "expo-sqlite";
import { Card, CardMode, CardPayload } from "../../types";
import { createEmptyCard } from "ts-fsrs";

function generateUUID(): string {
    if (typeof crypto !== "undefined" && crypto.randomUUID) {
        return crypto.randomUUID();
    }
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0;
        const v = c === "x" ? r : (r & 0x3) | 0x8;
        return v.toString(16);
    });
}

export interface CreateCardInput {
    deckId: string;
    cardType: CardMode;
    payload: CardPayload;
    activeClozeIndex?: number;
    tags?: string;
    noteId?: string;
}

export async function saveCardLocal(db: SQLiteDatabase, input: CreateCardInput): Promise<Card> {
    const id = generateUUID();
    const now = Date.now();
    const emptyCard = createEmptyCard(new Date(now));
    const payloadString = JSON.stringify(input.payload);

    let resolvedNoteId = input.noteId;
    if (!resolvedNoteId) {
        resolvedNoteId = generateUUID();
        await db.runAsync(
            "INSERT INTO notes (id, deck_id, card_type, payload, tags, updated_at, is_deleted) " +
            "VALUES (?, ?, ?, ?, ?, ?, 0)",
            [resolvedNoteId, input.deckId, input.cardType, payloadString, input.tags ?? null, now]
        );
    }

    await db.runAsync(
        "INSERT INTO cards (" +
        "  id, note_id, active_cloze_index, " +
        "  due, stability, difficulty, elapsed_days, scheduled_days, " +
        "  reps, lapses, state, last_review, updated_at, is_deleted" +
        ") VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)",
        [
            id,
            resolvedNoteId,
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

    return {
        id,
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