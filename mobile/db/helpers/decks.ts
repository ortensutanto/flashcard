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
