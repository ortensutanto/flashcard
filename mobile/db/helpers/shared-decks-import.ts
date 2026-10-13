import * as SQLite from "expo-sqlite";
import * as Crypto from "expo-crypto";
import { SharedDeckDetail } from "../../services/sharedDecks";

type BindValue = SQLite.SQLiteBindValue;

export async function downloadAndImportSharedDeck(
    db: SQLite.SQLiteDatabase,
    deckDetail: SharedDeckDetail
): Promise<string> {
    const now = Date.now();
    const newDeckId = Crypto.randomUUID();

await db.withTransactionAsync(async () => {
        await db.runAsync(
            "INSERT INTO decks (id, title, description, updated_at, is_deleted) VALUES (?, ?, ?, ?, 0)",
            [newDeckId, deckDetail.title, deckDetail.description || "", now]
        );

await db.runAsync(
            "INSERT INTO deck_options (deck_id, new_cards_per_day, reviews_per_day, new_cards_ignore_review_limit, extra_new_today, extra_review_today, last_extra_date, updated_at, is_deleted) VALUES (?, 20, 200, 0, 0, 0, 0, ?, 0)",
            [newDeckId, now]
        );

const sampleCards = deckDetail.sampleCards || [];
        const BATCH_SIZE = 50;

for (let i = 0; i < sampleCards.length; i += BATCH_SIZE) {
            const chunk = sampleCards.slice(i, i + BATCH_SIZE);

const noteValues: string[] = [];
            const noteParams: BindValue[] = [];
            const cardValues: string[] = [];
            const cardParams: BindValue[] = [];

for (const sample of chunk) {
                const noteId = Crypto.randomUUID();
                const cardId = Crypto.randomUUID();
                const cardType = sample.cardType || "qna";
                const payloadStr = typeof sample.payload === "string" ? sample.payload : JSON.stringify(sample.payload);
                const sharedCardId = sample.id || null;

noteValues.push("(?, ?, ?, ?, '[]', ?, 0)");
                noteParams.push(noteId, newDeckId, cardType, payloadStr, now);

cardValues.push("(?, ?, 0, ?, 0.0, 0.0, 0, 0, 0, 0, 0, NULL, ?, 0, ?)");
                cardParams.push(cardId, noteId, now, now, sharedCardId);
            }

await db.runAsync(
                "INSERT INTO notes (id, deck_id, card_type, payload, tags, updated_at, is_deleted) VALUES " +
                noteValues.join(", "),
                noteParams
            );

await db.runAsync(
                "INSERT INTO cards (" +
                "id, note_id, active_cloze_index, due, stability, difficulty, elapsed_days, scheduled_days, " +
                "reps, lapses, state, last_review, updated_at, is_deleted, shared_card_id" +
                ") VALUES " +
                cardValues.join(", "),
                cardParams
            );
        }
    });

return newDeckId;
}
