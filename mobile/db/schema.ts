import * as SQLite from "expo-sqlite";

export async function initializeDatabase(db: SQLite.SQLiteDatabase) {
    await db.execAsync(`
        PRAGMA foreign_keys = ON;

        CREATE TABLE IF NOT EXISTS decks (
            id TEXT PRIMARY KEY NOT NULL,
            title TEXT NOT NULL,
            updated_at INTEGER NOT NULL,
            is_deleted INTEGER DEFAULT 0
        );
        CREATE INDEX IF NOT EXISTS idx_decks_sync ON decks (updated_at);

        CREATE TABLE IF NOT EXISTS cards (
            id TEXT PRIMARY KEY NOT NULL,
            deck_id TEXT NOT NULL,
            card_type TEXT NOT NULL,
            active_cloze_index INTEGER DEFAULT 0,
            payload TEXT NOT NULL,
            due INTEGER NOT NULL,
            stability REAL NOT NULL,
            difficulty REAL NOT NULL,
            elapsed_days INTEGER NOT NULL,
            scheduled_days INTEGER NOT NULL,
            reps INTEGER NOT NULL,
            lapses INTEGER NOT NULL,
            state INTEGER NOT NULL,
            last_review INTEGER,
            updated_at INTEGER NOT NULL,
            is_deleted INTEGER DEFAULT 0,
            FOREIGN KEY (deck_id) REFERENCES decks (id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_cards_sync ON cards (updated_at);
        CREATE INDEX IF NOT EXISTS idx_cards_due_query ON cards (deck_id, is_deleted, due);

        CREATE TABLE IF NOT EXISTS review_logs (
            id TEXT PRIMARY KEY NOT NULL,
            card_id TEXT NOT NULL,
            rating INTEGER NOT NULL,
            state INTEGER NOT NULL,
            due INTEGER NOT NULL,
            stability REAL NOT NULL,
            difficulty REAL NOT NULL,
            elapsed_days INTEGER NOT NULL,
            scheduled_days INTEGER NOT NULL,
            review INTEGER NOT NULL,
            updated_at INTEGER NOT NULL,
            FOREIGN KEY (card_id) REFERENCES cards (id) ON DELETE CASCADE
        );
    `);
}