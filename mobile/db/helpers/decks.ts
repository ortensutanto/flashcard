import { SQLiteDatabase } from 'expo-sqlite';
import { Deck } from '../../types';

function generateUUID(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export async function createDeckLocal(db: SQLiteDatabase, title: string): Promise<Deck> {
  const id = generateUUID();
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
