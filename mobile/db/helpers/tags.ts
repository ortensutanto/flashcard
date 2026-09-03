import { SQLiteDatabase } from "expo-sqlite";
import * as Crypto from "expo-crypto";

export interface TagRow {
    id: string;
    name: string;
    updatedAt: Date;
    isDeleted: boolean;
}

export async function createTagLocal(db: SQLiteDatabase, name: string): Promise<TagRow> {
    const cleanName = name.trim();
    const existing = await db.getFirstAsync<any>(
        "SELECT * FROM tags WHERE LOWER(name) = LOWER(?) AND is_deleted = 0",
        [cleanName]
    );

    if (existing) {
        return {
            id: existing.id,
            name: existing.name,
            updatedAt: new Date(existing.updated_at),
            isDeleted: existing.is_deleted === 1
        };
    }

    const id = Crypto.randomUUID();
    const now = Date.now();

    await db.runAsync(
        "INSERT INTO tags (id, name, updated_at, is_deleted, is_dirty) VALUES (?, ?, ?, 0, 1)",
        [id, cleanName, now]
    );

    return {
        id,
        name: cleanName,
        updatedAt: new Date(now),
        isDeleted: false
    };
}

export async function getTagsLocal(db: SQLiteDatabase): Promise<TagRow[]> {
    const rows = await db.getAllAsync<any>(
        "SELECT * FROM tags WHERE is_deleted = 0 ORDER BY name ASC"
    );

    return rows.map((r) => ({
        id: r.id,
        name: r.name,
        updatedAt: new Date(r.updated_at),
        isDeleted: r.is_deleted === 1
    }));
}

export async function setNoteTagsLocal(db: SQLiteDatabase, noteId: string, tagNames: string[]): Promise<void> {
    await db.runAsync("DELETE FROM note_tags WHERE note_id = ?", [noteId]);

    for (const name of tagNames) {
        if (!name.trim()) continue;
        const tag = await createTagLocal(db, name.trim());
        await db.runAsync(
            "INSERT OR IGNORE INTO note_tags (note_id, tag_id) VALUES (?, ?)",
            [noteId, tag.id]
        );
    }
}

export async function getNoteTagsLocal(db: SQLiteDatabase, noteId: string): Promise<TagRow[]> {
    const rows = await db.getAllAsync<any>(
        "SELECT t.* FROM tags t " +
        "JOIN note_tags nt ON t.id = nt.tag_id " +
        "WHERE nt.note_id = ? AND t.is_deleted = 0 " +
        "ORDER BY t.name ASC",
        [noteId]
    );

    return rows.map((r) => ({
        id: r.id,
        name: r.name,
        updatedAt: new Date(r.updated_at),
        isDeleted: r.is_deleted === 1
    }));
}

export async function getNotesByTagsLocal(db: SQLiteDatabase, tagIds: string[], matchAll: boolean = false): Promise<string[]> {
    if (tagIds.length === 0) return [];

    if (matchAll) {
        const placeholders = tagIds.map(() => "?").join(",");
        const rows = await db.getAllAsync<any>(
            `SELECT note_id FROM note_tags WHERE tag_id IN (${placeholders}) GROUP BY note_id HAVING COUNT(DISTINCT tag_id) = ?`,
            [...tagIds, tagIds.length]
        );
        return rows.map((r) => r.note_id);
    } else {
        const placeholders = tagIds.map(() => "?").join(",");
        const rows = await db.getAllAsync<any>(
            `SELECT DISTINCT note_id FROM note_tags WHERE tag_id IN (${placeholders})`,
            tagIds
        );
        return rows.map((r) => r.note_id);
    }
}
