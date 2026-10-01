import { SQLiteDatabase } from "expo-sqlite";
import * as Crypto from "expo-crypto";
import { Deck } from "../../types";
import { getRolloverTimestamp, getDayCutoffHours } from "./rollover";

export async function createDeckLocal(db: SQLiteDatabase, title: string, description: string = ""): Promise<Deck> {
  const id = Crypto.randomUUID();
  const now = Date.now();

  await db.runAsync(
    `INSERT INTO decks (id, title, description, updated_at, is_deleted, is_dirty) VALUES (?, ?, ?, ?, ?, 1)`,
    [id, title, description, now, 0]
  );

  return {
    id,
    title,
    description,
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
    description: row.description || "",
    updatedAt: new Date(row.updated_at),
    isDeleted: row.is_deleted === 1,
    publishedDeckId: row.published_deck_id || null,
  }));
}

export async function setDeckPublishedDeckIdLocal(
  db: SQLiteDatabase,
  deckId: string,
  publishedDeckId: string | null
): Promise<void> {
  await db.runAsync(
    "UPDATE decks SET published_deck_id = ? WHERE id = ?",
    [publishedDeckId, deckId]
  );
}

export async function updateDeckMetadataLocal(
  db: SQLiteDatabase,
  deckId: string,
  title: string,
  description: string
): Promise<void> {
  const now = Date.now();
  await db.runAsync(
    "UPDATE decks SET title = ?, description = ?, updated_at = ?, is_dirty = 1 WHERE id = ?",
    [title, description, now, deckId]
  );
}

export async function updateDeckTitleLocal(db: SQLiteDatabase, deckId: string, title: string): Promise<void> {
    const now = Date.now();
    await db.runAsync(
        "UPDATE decks SET title = ?, updated_at = ?, is_dirty = 1 WHERE id = ?",
        [title, now, deckId]
    );
}

export async function deleteDeckLocal(db: SQLiteDatabase, deckId: string): Promise<void> {
    const canonicalId = await resolveCanonicalDeckId(db, deckId);
    const now = Date.now();

    const targetDeck = await db.getFirstAsync<any>(
        "SELECT id, title FROM decks WHERE id = ? OR title = ?",
        [deckId, deckId]
    );

    const validDeckIds = new Set<string>([deckId, canonicalId]);
    if (targetDeck) {
        if (targetDeck.id) validDeckIds.add(targetDeck.id);
        if (targetDeck.title) validDeckIds.add(targetDeck.title);
    }

    const placeholders = Array.from(validDeckIds).map(() => "?").join(",");
    const params = Array.from(validDeckIds);

    await db.runAsync(
        `UPDATE decks SET is_deleted = 1, updated_at = ${now}, is_dirty = 1 WHERE id IN (${placeholders}) OR title IN (${placeholders})`,
        [...params, ...params]
    );

    await db.runAsync(
        `UPDATE notes SET is_deleted = 1, updated_at = ${now}, is_dirty = 1 WHERE deck_id IN (${placeholders})`,
        params
    );

    await db.runAsync(
        `UPDATE cards SET is_deleted = 1, updated_at = ${now}, is_dirty = 1 WHERE note_id IN (SELECT id FROM notes WHERE deck_id IN (${placeholders}))`,
        params
    );
}

export interface DeckOptionsData {
    newCardsPerDay: number;
    reviewsPerDay: number;
    newCardsIgnoreReviewLimit: boolean;
    extraNewToday: number;
    extraReviewToday: number;
    lastExtraDate: number;
}

export const getRolloverTimestampForDecks = getRolloverTimestamp;

export async function resolveCanonicalDeckId(db: SQLiteDatabase, deckId: string): Promise<string> {
    const row = await db.getFirstAsync<any>(
        "SELECT id FROM decks WHERE (id = ? OR title = ?) AND is_deleted = 0",
        [deckId, deckId]
    );
    return row ? row.id : deckId;
}

export async function getDeckOptionsLocal(
    db: SQLiteDatabase,
    deckId: string,
    rolloverHour?: number
): Promise<DeckOptionsData> {
    const canonicalId = await resolveCanonicalDeckId(db, deckId);
    const resolvedRolloverHour = rolloverHour ?? (await getDayCutoffHours(db));

    await db.execAsync(
        "CREATE TABLE IF NOT EXISTS deck_options (" +
        "deck_id TEXT PRIMARY KEY NOT NULL, " +
        "new_cards_per_day INTEGER DEFAULT 20 NOT NULL, " +
        "reviews_per_day INTEGER DEFAULT 200 NOT NULL, " +
        "new_cards_ignore_review_limit INTEGER DEFAULT 0 NOT NULL, " +
        "extra_new_today INTEGER DEFAULT 0, " +
        "extra_review_today INTEGER DEFAULT 0, " +
        "last_extra_date INTEGER DEFAULT 0, " +
        "updated_at INTEGER NOT NULL, " +
        "is_deleted INTEGER DEFAULT 0);"
    );

    const row = await db.getFirstAsync<any>(
        "SELECT * FROM deck_options WHERE deck_id = ? AND is_deleted = 0",
        [canonicalId]
    );

    const todayRollover = getRolloverTimestamp(new Date(), resolvedRolloverHour);

    if (!row) {
        return {
            newCardsPerDay: 20,
            reviewsPerDay: 200,
            newCardsIgnoreReviewLimit: false,
            extraNewToday: 0,
            extraReviewToday: 0,
            lastExtraDate: todayRollover
        };
    }

    const isSameDay = row.last_extra_date >= todayRollover;
    const extraNew = isSameDay ? (row.extra_new_today || 0) : 0;
    const extraReview = isSameDay ? (row.extra_review_today || 0) : 0;

    return {
        newCardsPerDay: row.new_cards_per_day,
        reviewsPerDay: row.reviews_per_day,
        newCardsIgnoreReviewLimit: row.new_cards_ignore_review_limit === 1,
        extraNewToday: extraNew,
        extraReviewToday: extraReview,
        lastExtraDate: row.last_extra_date || todayRollover
    };
}

export async function saveDeckOptionsLocal(
    db: SQLiteDatabase,
    deckId: string,
    options: Partial<DeckOptionsData>
): Promise<void> {
    const canonicalId = await resolveCanonicalDeckId(db, deckId);
    const now = Date.now();
    const cutoffHour = await getDayCutoffHours(db);
    const current = await getDeckOptionsLocal(db, canonicalId, cutoffHour);
    const ignoreVal = (options.newCardsIgnoreReviewLimit ?? current.newCardsIgnoreReviewLimit) ? 1 : 0;
    const newCards = options.newCardsPerDay ?? current.newCardsPerDay;
    const reviews = options.reviewsPerDay ?? current.reviewsPerDay;
    const extraNew = options.extraNewToday ?? current.extraNewToday;
    const extraReview = options.extraReviewToday ?? current.extraReviewToday;
    const lastDate = options.lastExtraDate ?? getRolloverTimestamp(new Date(), cutoffHour);

    await db.runAsync(
        "INSERT INTO deck_options (deck_id, new_cards_per_day, reviews_per_day, new_cards_ignore_review_limit, extra_new_today, extra_review_today, last_extra_date, updated_at, is_deleted, is_dirty) " +
        "VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 1) " +
        "ON CONFLICT(deck_id) DO UPDATE SET " +
        "new_cards_per_day = excluded.new_cards_per_day, " +
        "reviews_per_day = excluded.reviews_per_day, " +
        "new_cards_ignore_review_limit = excluded.new_cards_ignore_review_limit, " +
        "extra_new_today = excluded.extra_new_today, " +
        "extra_review_today = excluded.extra_review_today, " +
        "last_extra_date = excluded.last_extra_date, " +
        "updated_at = excluded.updated_at, " +
        "is_deleted = 0, " +
        "is_dirty = 1",
        [canonicalId, newCards, reviews, ignoreVal, extraNew, extraReview, lastDate, now]
    );
}

export async function increaseTodayLimitsLocal(
    db: SQLiteDatabase,
    deckId: string,
    addExtraNew: number,
    addExtraReview: number
): Promise<void> {
    const cutoffHour = await getDayCutoffHours(db);
    const current = await getDeckOptionsLocal(db, deckId, cutoffHour);
    const todayRollover = getRolloverTimestamp(new Date(), cutoffHour);

    await saveDeckOptionsLocal(db, deckId, {
        extraNewToday: current.extraNewToday + addExtraNew,
        extraReviewToday: current.extraReviewToday + addExtraReview,
        lastExtraDate: todayRollover
    });
}
