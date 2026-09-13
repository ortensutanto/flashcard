import { SQLiteDatabase } from "expo-sqlite";

export async function clearLocalUserData(db: SQLiteDatabase): Promise<void> {
    await db.withTransactionAsync(async () => {
        await db.runAsync("DELETE FROM review_logs;");
        await db.runAsync("DELETE FROM note_tags;");
        await db.runAsync("DELETE FROM cards;");
        await db.runAsync("DELETE FROM notes;");
        await db.runAsync("DELETE FROM deck_options;");
        await db.runAsync("DELETE FROM decks;");
        await db.runAsync("DELETE FROM tags;");
        await db.runAsync("DELETE FROM sync_state;");
    });
}
