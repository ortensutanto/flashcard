import { SQLiteDatabase } from "expo-sqlite";
import { Card, CardPayload, CardMode } from "@/types";

export interface CreateCardInput {
    deckId: string;
    cardType: CardMode;
    payload: CardPayload;
    activeClozeIndex?: number;
}

export async function saveCardLocal(db: SQLiteDatabase, input: CreateCardInput): Promise<Card> {
    const id = crypto.randomUUID()
    const now = Date.now();

    const fsrsDefault = {
        due: now,
        stability: 0.0,
        difficulty: 0.0,
        elapsedDays: 0,
        scheduledDays: 0,
        reps: 0,
        lapses: 0,
        state: 0,
        lastReview: null
    };

    const payloadString = JSON.stringify(input.payload);

    await db.runAsync(
        `INSERT INTO cards (
            id, deck_id, card_type, active_cloze_index, payload,
            due, stability, difficulty, elapsed_days, scheduled_days,
            reps, lapses, state, last_review, updated_at, is_deleted
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                id,
                input.deckId,
                input.cardType,
                input.activeClozeIndex ?? 0,
                payloadString,
                fsrsDefault.due,
                fsrsDefault.stability,
                fsrsDefault.difficulty,
                fsrsDefault.elapsedDays,
                fsrsDefault.scheduledDays,
                fsrsDefault.reps,
                fsrsDefault.lapses,
                fsrsDefault.state,
                fsrsDefault.lastReview,
                now,
                0 // is_deleted = 0 (false)
            ]
        );

    return {
        id,
        deckId: input.deckId,
        cardType: input.cardType,
        activeClozeIndex: input.activeClozeIndex ?? 0,
        payload: input.payload,
        due: new Date(fsrsDefault.due),
        stability: fsrsDefault.stability,
        difficulty: fsrsDefault.difficulty,
        elapsedDays: fsrsDefault.elapsedDays,
        scheduledDays: fsrsDefault.scheduledDays,
        reps: fsrsDefault.reps,
        lapses: fsrsDefault.lapses,
        state: fsrsDefault.state,
        lastReview: undefined,
        updatedAt: new Date(now),
        isDeleted: false
    };
}

export async function getCardsLocal(db: SQLiteDatabase, deckId: string): Promise<Card[]> {
    const rows = await db.getAllAsync<any>(
        `SELECT * FROM cards WHERE deck_id = ? AND is_deleted = 0`,
        [deckId]
    );
    return rows.map(row => ({
        id: row.id,
        deckId: row.deck_id,
        cardType: row.card_type as CardMode,
        activeClozeIndex: row.active_cloze_index,
        payload: JSON.parse(row.payload) as CardPayload,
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
        isDeleted: row.is_deleted === 1
    }));
}