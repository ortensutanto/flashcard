import { SQLiteDatabase } from "expo-sqlite";
import * as Crypto from "expo-crypto";
import { Deck } from "../../types";

export async function createDeckLocal(db: SQLiteDatabase, title: string): Promise<Deck> {
  const id = Crypto.randomUUID();
  const now = Date.now();

  await db.runAsync(
    `INSERT INTO decks (id, title, updated_at, is_deleted) VALUES (?, ?, ?, ?)`,
    [id, title, now, 0]
  );

  return {
    id,
    title,
    updatedAt: new Date(now),
    isDeleted: false,
  };
}

export async function getDecksLocal(db: SQLiteDatabase): Promise<Deck[]> {
  const rows = await db.getAllAsync<any>(
    `SELECT * FROM decks WHERE is_deleted = 0 ORDER BY updated_at DESC`
  );

  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    updatedAt: new Date(row.updated_at),
    isDeleted: row.is_deleted === 1,
  }));
}

export async function updateDeckTitleLocal(db: SQLiteDatabase, deckId: string, title: string): Promise<void> {
    const now = Date.now();
    await db.runAsync(
        "UPDATE decks SET title = ?, updated_at = ? WHERE id = ?",
        [title, now, deckId]
    );
}

export interface DeckOptionsData {
    newCardsPerDay: number;
    reviewsPerDay: number;
    newCardsIgnoreReviewLimit: boolean;
}

export async function getDeckOptionsLocal(db: SQLiteDatabase, deckId: string): Promise<DeckOptionsData> {
    const row = await db.getFirstAsync<any>(
        "SELECT * FROM deck_options WHERE deck_id = ? AND is_deleted = 0",
        [deckId]
    );

    if (!row) {
        return {
            newCardsPerDay: 20,
            reviewsPerDay: 200,
            newCardsIgnoreReviewLimit: false
        };
    }

    return {
        newCardsPerDay: row.new_cards_per_day,
        reviewsPerDay: row.reviews_per_day,
        newCardsIgnoreReviewLimit: row.new_cards_ignore_review_limit === 1
    };
}

export async function saveDeckOptionsLocal(db: SQLiteDatabase, deckId: string, options: DeckOptionsData): Promise<void> {
    const now = Date.now();
    const ignoreVal = options.newCardsIgnoreReviewLimit ? 1 : 0;

    await db.runAsync(
        "INSERT INTO deck_options (deck_id, new_cards_per_day, reviews_per_day, new_cards_ignore_review_limit, updated_at, is_deleted) " +
        "VALUES (?, ?, ?, ?, ?, 0) " +
        "ON CONFLICT(deck_id) DO UPDATE SET " +
        "new_cards_per_day = excluded.new_cards_per_day, " +
        "reviews_per_day = excluded.reviews_per_day, " +
        "new_cards_ignore_review_limit = excluded.new_cards_ignore_review_limit, " +
        "updated_at = excluded.updated_at, " +
        "is_deleted = 0",
        [deckId, options.newCardsPerDay, options.reviewsPerDay, ignoreVal, now]
    );
}
