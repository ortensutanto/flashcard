import * as SQLite from "expo-sqlite";

export async function initializeDatabase(db: SQLite.SQLiteDatabase) {
    await db.execAsync(`
        PRAGMA foreign_keys = ON;

        CREATE TABLE IF NOT EXISTS app_settings (
            id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
            interface_language TEXT DEFAULT 'en' NOT NULL,
            ai_assistant_enabled INTEGER DEFAULT 1 NOT NULL,
            study_reminder_enabled INTEGER DEFAULT 0 NOT NULL,
            study_reminder_time TEXT DEFAULT '20:00',
            daily_goal_cards INTEGER DEFAULT 50 NOT NULL,
            achievement_badges TEXT,
            theme TEXT DEFAULT 'system' NOT NULL,
            text_size INTEGER DEFAULT 3 NOT NULL,
            updated_at INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS decks (
            id TEXT PRIMARY KEY NOT NULL,
            title TEXT NOT NULL,
            updated_at INTEGER NOT NULL,
            is_deleted INTEGER DEFAULT 0
        );
        CREATE INDEX IF NOT EXISTS idx_decks_sync ON decks (updated_at);

        CREATE TABLE IF NOT EXISTS deck_options (
            deck_id TEXT PRIMARY KEY NOT NULL,
            new_cards_per_day INTEGER DEFAULT 20 NOT NULL,
            reviews_per_day INTEGER DEFAULT 200 NOT NULL,
            new_cards_ignore_review_limit INTEGER DEFAULT 0 NOT NULL,
            updated_at INTEGER NOT NULL,
            is_deleted INTEGER DEFAULT 0,
            FOREIGN KEY (deck_id) REFERENCES decks (id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_deck_options_sync ON deck_options (updated_at);

        CREATE TABLE IF NOT EXISTS cards (
            id TEXT PRIMARY KEY NOT NULL,
            deck_id TEXT NOT NULL,
            card_type TEXT NOT NULL,
            active_cloze_index INTEGER DEFAULT 0,
            payload TEXT NOT NULL,
            tags TEXT,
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
            last_elapsed_days INTEGER NOT NULL,
            scheduled_days INTEGER NOT NULL,
            learning_steps INTEGER NOT NULL,
            review INTEGER NOT NULL,
            updated_at INTEGER NOT NULL,
            FOREIGN KEY (card_id) REFERENCES cards (id) ON DELETE CASCADE
        );
    `);
}