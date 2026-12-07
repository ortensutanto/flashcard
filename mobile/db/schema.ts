import * as SQLite from "expo-sqlite";
import { DEFAULT_SYNC_TIMEOUT_SEC, MIN_SYNC_TIMEOUT_SEC } from "../constants/sync";

export async function initializeDatabase(db: SQLite.SQLiteDatabase) {
    const result = await db.getFirstAsync<{ user_version: number }>("PRAGMA user_version;");
    const currentVersion = result?.user_version ?? 0;

    if (currentVersion === 0) {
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
                description TEXT DEFAULT '',
                updated_at INTEGER NOT NULL,
                is_deleted INTEGER DEFAULT 0,
                published_deck_id TEXT DEFAULT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_decks_sync ON decks (updated_at);

            CREATE TABLE IF NOT EXISTS deck_options (
                deck_id TEXT PRIMARY KEY NOT NULL,
                new_cards_per_day INTEGER DEFAULT 20 NOT NULL,
                reviews_per_day INTEGER DEFAULT 200 NOT NULL,
                new_cards_ignore_review_limit INTEGER DEFAULT 0 NOT NULL,
                extra_new_today INTEGER DEFAULT 0,
                extra_review_today INTEGER DEFAULT 0,
                last_extra_date INTEGER DEFAULT 0,
                updated_at INTEGER NOT NULL,
                is_deleted INTEGER DEFAULT 0,
                FOREIGN KEY (deck_id) REFERENCES decks (id) ON DELETE CASCADE
            );
            CREATE INDEX IF NOT EXISTS idx_deck_options_sync ON deck_options (updated_at);

            CREATE TABLE IF NOT EXISTS notes (
                id TEXT PRIMARY KEY NOT NULL,
                deck_id TEXT NOT NULL,
                card_type TEXT NOT NULL,
                payload TEXT NOT NULL,
                tags TEXT,
                updated_at INTEGER NOT NULL,
                is_deleted INTEGER DEFAULT 0,
                FOREIGN KEY (deck_id) REFERENCES decks (id) ON DELETE CASCADE
            );
            CREATE INDEX IF NOT EXISTS idx_notes_sync ON notes (updated_at);

            CREATE TABLE IF NOT EXISTS cards (
                id TEXT PRIMARY KEY NOT NULL,
                note_id TEXT NOT NULL,
                active_cloze_index INTEGER DEFAULT 0,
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
                shared_card_id TEXT DEFAULT NULL,
                FOREIGN KEY (note_id) REFERENCES notes (id) ON DELETE CASCADE
            );
            CREATE INDEX IF NOT EXISTS idx_cards_sync ON cards (updated_at);
            CREATE INDEX IF NOT EXISTS idx_cards_shared_id ON cards (shared_card_id);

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
                review_duration INTEGER DEFAULT 0,
                updated_at INTEGER NOT NULL,
                FOREIGN KEY (card_id) REFERENCES cards (id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS tags (
                id TEXT PRIMARY KEY NOT NULL,
                name TEXT UNIQUE NOT NULL,
                updated_at INTEGER NOT NULL,
                is_deleted INTEGER DEFAULT 0
            );
            CREATE INDEX IF NOT EXISTS idx_tags_name ON tags (name);

            CREATE TABLE IF NOT EXISTS note_tags (
                note_id TEXT NOT NULL,
                tag_id TEXT NOT NULL,
                PRIMARY KEY (note_id, tag_id),
                FOREIGN KEY (note_id) REFERENCES notes (id) ON DELETE CASCADE,
                FOREIGN KEY (tag_id) REFERENCES tags (id) ON DELETE CASCADE
            );
            CREATE INDEX IF NOT EXISTS idx_note_tags_note ON note_tags (note_id);
            CREATE INDEX IF NOT EXISTS idx_note_tags_tag ON note_tags (tag_id);
        `);
        await db.execAsync("PRAGMA user_version = 8;");
    } else if (currentVersion < 3) {
        await db.execAsync(`
            DROP TABLE IF EXISTS review_logs;
            DROP TABLE IF EXISTS cards;
            DROP TABLE IF EXISTS notes;

            CREATE TABLE IF NOT EXISTS notes (
                id TEXT PRIMARY KEY NOT NULL,
                deck_id TEXT NOT NULL,
                card_type TEXT NOT NULL,
                payload TEXT NOT NULL,
                tags TEXT,
                updated_at INTEGER NOT NULL,
                is_deleted INTEGER DEFAULT 0,
                FOREIGN KEY (deck_id) REFERENCES decks (id) ON DELETE CASCADE
            );
            CREATE INDEX IF NOT EXISTS idx_notes_sync ON notes (updated_at);

            CREATE TABLE IF NOT EXISTS cards (
                id TEXT PRIMARY KEY NOT NULL,
                note_id TEXT NOT NULL,
                active_cloze_index INTEGER DEFAULT 0,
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
                shared_card_id TEXT DEFAULT NULL,
                FOREIGN KEY (note_id) REFERENCES notes (id) ON DELETE CASCADE
            );
            CREATE INDEX IF NOT EXISTS idx_cards_sync ON cards (updated_at);
            CREATE INDEX IF NOT EXISTS idx_cards_shared_id ON cards (shared_card_id);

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
                review_duration INTEGER DEFAULT 0,
                updated_at INTEGER NOT NULL,
                FOREIGN KEY (card_id) REFERENCES cards (id) ON DELETE CASCADE
            );

            PRAGMA user_version = 8;
        `);
    }

    if (currentVersion > 0 && currentVersion < 8) {
        try {
            await db.execAsync("ALTER TABLE review_logs ADD COLUMN review_duration INTEGER DEFAULT 0;");
        } catch (e) {}

        try {
            await db.execAsync("ALTER TABLE cards ADD COLUMN shared_card_id TEXT DEFAULT NULL;");
        } catch (e) {}
        try {
            await db.execAsync("CREATE INDEX IF NOT EXISTS idx_cards_shared_id ON cards (shared_card_id);");
        } catch (e) {}
        try {
            await db.execAsync("ALTER TABLE decks ADD COLUMN description TEXT DEFAULT '';");
        } catch (e) {}

        await db.execAsync("PRAGMA user_version = 8;");
    }

    const appSettingsCols = [
        "show_course_background INTEGER DEFAULT 1",
        "show_next_repetition_days INTEGER DEFAULT 1",
        "card_sort_order TEXT DEFAULT 'course'",
        "keep_screen_on INTEGER DEFAULT 0",
        "day_cutoff_hours INTEGER DEFAULT 4",
        "auto_sync INTEGER DEFAULT 1",
        "sync_metered INTEGER DEFAULT 0",
        `network_timeout_sec INTEGER DEFAULT ${DEFAULT_SYNC_TIMEOUT_SEC}`,
        "font_scale REAL DEFAULT 1.0",
        "answer_button_size TEXT DEFAULT 'normal'",
        "username TEXT DEFAULT 'Learner'",
        "email TEXT DEFAULT 'user@example.com'",
        "auth_token TEXT DEFAULT ''",
        "has_seen_tutorial INTEGER DEFAULT 0",
        "has_seeded_tutorial_deck INTEGER DEFAULT 0",
        "tutorial_deck_id TEXT DEFAULT ''",
        "has_seen_create_card_tutorial INTEGER DEFAULT 0",
        "has_seen_fsrs_tutorial INTEGER DEFAULT 0"
    ];

    for (const col of appSettingsCols) {
        try {
            await db.execAsync(`ALTER TABLE app_settings ADD COLUMN ${col};`);
        } catch (e) {}
    }

    try {
        await db.execAsync("ALTER TABLE decks ADD COLUMN description TEXT DEFAULT '';");
    } catch (e) {}
    try {
        await db.execAsync("ALTER TABLE cards ADD COLUMN shared_card_id TEXT DEFAULT NULL;");
    } catch (e) {}

    try {
        await db.execAsync("ALTER TABLE decks ADD COLUMN published_deck_id TEXT DEFAULT NULL;");
        await db.execAsync("CREATE INDEX IF NOT EXISTS idx_decks_published ON decks (published_deck_id);");
    } catch (e) {}

    await db.execAsync(`
        CREATE TABLE IF NOT EXISTS sync_state (
            entity TEXT PRIMARY KEY NOT NULL,
            last_pushed_at INTEGER NOT NULL DEFAULT 0,
            last_pulled_at INTEGER NOT NULL DEFAULT 0,
            last_pulled_cursor TEXT DEFAULT NULL,
            last_sync_at INTEGER,
            last_error TEXT
        );

        CREATE TABLE IF NOT EXISTS sync_meta (
            key TEXT PRIMARY KEY NOT NULL,
            value TEXT NOT NULL
        );
    `);

    const dirtyTables = [
        "app_settings",
        "decks",
        "deck_options",
        "notes",
        "cards",
        "review_logs",
        "tags"
    ];

    for (const table of dirtyTables) {
        try {
            await db.execAsync(`ALTER TABLE ${table} ADD COLUMN is_dirty INTEGER DEFAULT 0;`);
        } catch (e) {}
    }

    try {
        await db.execAsync(`
            CREATE INDEX IF NOT EXISTS idx_decks_dirty ON decks (is_dirty) WHERE is_dirty = 1;
            CREATE INDEX IF NOT EXISTS idx_notes_dirty ON notes (is_dirty) WHERE is_dirty = 1;
            CREATE INDEX IF NOT EXISTS idx_cards_dirty ON cards (is_dirty) WHERE is_dirty = 1;
            CREATE INDEX IF NOT EXISTS idx_review_logs_dirty ON review_logs (is_dirty) WHERE is_dirty = 1;
            CREATE INDEX IF NOT EXISTS idx_tags_dirty ON tags (is_dirty) WHERE is_dirty = 1;
        `);
    } catch (e) {}

    try {
        await db.execAsync("INSERT OR IGNORE INTO app_settings (id, updated_at) VALUES (1, 0);");
    } catch (e) {}

    try {
        await db.execAsync(`UPDATE app_settings SET network_timeout_sec = ${DEFAULT_SYNC_TIMEOUT_SEC} WHERE network_timeout_sec IS NULL OR network_timeout_sec < ${MIN_SYNC_TIMEOUT_SEC};`);
    } catch (e) {}

    await db.execAsync("PRAGMA user_version = 10;");
}