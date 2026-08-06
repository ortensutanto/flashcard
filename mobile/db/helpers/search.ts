import * as SQLite from "expo-sqlite";

export interface TagWithCount {
    id: string;
    name: string;
    noteCount: number;
}

export interface DeckSearchResult {
    id: string;
    title: string;
}

/**
 * Top tags ordered by how many (non-deleted) notes use them.
 * Used to populate the category grid on the Browse screen.
 */
export async function getTopTags(
    db: SQLite.SQLiteDatabase,
    limit = 6
): Promise<TagWithCount[]> {
    return db.getAllAsync<TagWithCount>(
        `SELECT t.id, t.name, COUNT(nt.note_id) as noteCount
         FROM tags t
         LEFT JOIN note_tags nt ON nt.tag_id = t.id
         LEFT JOIN notes n ON n.id = nt.note_id AND n.is_deleted = 0
         WHERE t.is_deleted = 0
         GROUP BY t.id
         ORDER BY noteCount DESC, t.name ASC
         LIMIT ?;`,
        [limit]
    );
}

/**
 * Decks and tags whose name matches the query (simple LIKE search).
 * Swap for FTS5 later if search needs to reach into note payloads.
 */
export async function searchDecksAndTags(
    db: SQLite.SQLiteDatabase,
    query: string
): Promise<{ decks: DeckSearchResult[]; tags: TagWithCount[] }> {
    const like = `%${query.trim()}%`;

    const decks = await db.getAllAsync<DeckSearchResult>(
        `SELECT id, title FROM decks
         WHERE is_deleted = 0 AND title LIKE ?
         ORDER BY title ASC
         LIMIT 6;`,
        [like]
    );

    const tags = await db.getAllAsync<TagWithCount>(
        `SELECT t.id, t.name, COUNT(nt.note_id) as noteCount
         FROM tags t
         LEFT JOIN note_tags nt ON nt.tag_id = t.id
         WHERE t.is_deleted = 0 AND t.name LIKE ?
         GROUP BY t.id
         ORDER BY noteCount DESC
         LIMIT 6;`,
        [like]
    );

    return { decks, tags };
}

/**
 * Decks that contain at least one note tagged with the given tag.
 * Used when the user taps a category card.
 */
export async function getDecksForTag(
    db: SQLite.SQLiteDatabase,
    tagId: string
): Promise<DeckSearchResult[]> {
    return db.getAllAsync<DeckSearchResult>(
        `SELECT DISTINCT d.id, d.title
         FROM decks d
         JOIN notes n ON n.deck_id = d.id AND n.is_deleted = 0
         JOIN note_tags nt ON nt.note_id = n.id
         WHERE nt.tag_id = ? AND d.is_deleted = 0
         ORDER BY d.title ASC;`,
        [tagId]
    );
}
