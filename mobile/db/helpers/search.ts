import * as SQLite from "expo-sqlite";
import { CardMode, CardPayload } from "../../types";

export interface TagWithCount {
    id: string;
    name: string;
    noteCount: number;
}

export interface DeckSearchResult {
    id: string;
    title: string;
}

export interface CardSearchResult {
    id: string;
    noteId: string;
    deckId: string;
    deckTitle: string;
    cardType: CardMode;
    payload: CardPayload;
    tags?: string;
    frontPreview: string;
}

/**
 * All tags ordered by how many (non-deleted) cards use them.
 */
export async function getTopTags(
    db: SQLite.SQLiteDatabase
): Promise<TagWithCount[]> {
    return db.getAllAsync<TagWithCount>(
        `SELECT t.id, t.name, COUNT(nt.note_id) as noteCount
         FROM tags t
         LEFT JOIN note_tags nt ON nt.tag_id = t.id
         LEFT JOIN notes n ON n.id = nt.note_id AND n.is_deleted = 0
         WHERE t.is_deleted = 0
         GROUP BY t.id
         ORDER BY noteCount DESC, t.name ASC;`
    );
}

/**
 * Decks and tags whose name matches the query (simple LIKE search).
 * Swap for FTS5 later if search needs to reach into note payloads.
 */
export async function searchDecksAndTags(
    db: SQLite.SQLiteDatabase,
    query: string
): Promise<{ decks: DeckSearchResult[]; tags: TagWithCount[]; cards: CardSearchResult[] }> {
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

    const cards = await searchCards(db, query);

    return { decks, tags, cards };
}

/**
 * Cards whose note payload or tags contain the query. Payload is stored as
 * JSON text so a LIKE match on it is a substring match (case-insensitive).
 */
export async function searchCards(
    db: SQLite.SQLiteDatabase,
    query: string
): Promise<CardSearchResult[]> {
    const trimmed = query.trim();
    if (!trimmed) return [];
    const like = `%${trimmed}%`;

    const rows = await db.getAllAsync<any>(
        `SELECT c.id, c.note_id, n.deck_id, d.title as deckTitle,
                n.card_type, n.payload, n.tags
         FROM cards c
         JOIN notes n ON c.note_id = n.id
         JOIN decks d ON d.id = n.deck_id
         WHERE c.is_deleted = 0 AND n.is_deleted = 0 AND d.is_deleted = 0
           AND (LOWER(n.payload) LIKE ? OR LOWER(n.tags) LIKE ?)
         ORDER BY n.updated_at DESC;`,
        [like, like]
    );

    return rows.map(mapCardRow);
}

/**
 * Cards that have at least one of the given tags (OR) or all of them (AND).
 * Returns the same CardSearchResult shape used by keyword search.
 */
export async function searchCardsByTags(
    db: SQLite.SQLiteDatabase,
    tagIds: string[],
    matchAll: boolean = false
): Promise<CardSearchResult[]> {
    if (tagIds.length === 0) return [];
    const placeholders = tagIds.map(() => "?").join(",");

    const base = `SELECT c.id, c.note_id, n.deck_id, d.title as deckTitle,
            n.card_type, n.payload, n.tags
     FROM cards c
     JOIN notes n ON c.note_id = n.id
     JOIN decks d ON d.id = n.deck_id
     JOIN note_tags nt ON nt.note_id = n.id
     JOIN tags t ON t.id = nt.tag_id AND t.is_deleted = 0
     WHERE c.is_deleted = 0 AND n.is_deleted = 0 AND d.is_deleted = 0
       AND t.id IN (${placeholders})`;

    let rows: any[];
    if (matchAll) {
        rows = await db.getAllAsync<any>(
            `${base} GROUP BY c.id HAVING COUNT(DISTINCT t.id) = ? ORDER BY n.updated_at DESC;`,
            [...tagIds, tagIds.length]
        );
    } else {
        rows = await db.getAllAsync<any>(
            `${base} GROUP BY c.id ORDER BY n.updated_at DESC;`,
            tagIds
        );
    }

    return rows.map(mapCardRow);
}

function mapCardRow(row: any): CardSearchResult {
    let payload: CardPayload;
    try {
        payload = JSON.parse(row.payload);
    } catch {
        payload = {} as CardPayload;
    }
    return {
        id: row.id,
        noteId: row.note_id,
        deckId: row.deck_id,
        deckTitle: row.deckTitle,
        cardType: row.card_type as CardMode,
        payload,
        tags: row.tags || undefined,
        frontPreview: frontTextFor(row.card_type, payload)
    };
}

function frontTextFor(cardType: string, payload: CardPayload): string {
    const p: any = payload || {};
    if (cardType === "Cloze Deletion") return p.text || "";
    if (cardType === "Image Occlusion") return `Image Occlusion (${(p.boxes?.length || 0)} boxes)`;
    return p.front || "";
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

/**
 * Decks that have at least one card tagged with any (OR) of the given tags,
 * or with all (AND) of them across the deck's cards.
 */
export async function getDecksForTags(
    db: SQLite.SQLiteDatabase,
    tagIds: string[],
    matchAll: boolean = false
): Promise<DeckSearchResult[]> {
    if (tagIds.length === 0) return [];
    const placeholders = tagIds.map(() => "?").join(",");

    if (matchAll) {
        return db.getAllAsync<DeckSearchResult>(
            `SELECT d.id, d.title
             FROM decks d
             JOIN notes n ON n.deck_id = d.id AND n.is_deleted = 0
             JOIN note_tags nt ON nt.note_id = n.id
             JOIN tags t ON t.id = nt.tag_id AND t.is_deleted = 0
             WHERE d.is_deleted = 0 AND t.id IN (${placeholders})
             GROUP BY d.id
             HAVING COUNT(DISTINCT t.id) = ?
             ORDER BY d.title ASC;`,
            [...tagIds, tagIds.length]
        );
    }

    return db.getAllAsync<DeckSearchResult>(
        `SELECT DISTINCT d.id, d.title
         FROM decks d
         JOIN notes n ON n.deck_id = d.id AND n.is_deleted = 0
         JOIN note_tags nt ON nt.note_id = n.id
         JOIN tags t ON t.id = nt.tag_id AND t.is_deleted = 0
         WHERE d.is_deleted = 0 AND t.id IN (${placeholders})
         ORDER BY d.title ASC;`,
        tagIds
    );
}

export interface SearchResultsData {
    decks: DeckSearchResult[];
    tags: TagWithCount[];
    cards: CardSearchResult[];
}

export async function search(
    db: SQLite.SQLiteDatabase,
    query: string,
    tagIds: string[] = [],
    matchAll: boolean = false
): Promise<SearchResultsData> {
    const trimmed = query.trim();
    const hasQuery = trimmed.length > 0;
    const hasTags = tagIds.length > 0;

    if (!hasQuery && !hasTags) {
        return { decks: [], tags: [], cards: [] };
    }

    if (!hasTags) {
        return searchDecksAndTags(db, trimmed);
    }

    const like = `%${trimmed.toLowerCase()}%`;
    const tagPlaceholders = tagIds.map(() => "?").join(",");

    let decks: DeckSearchResult[] = [];
    if (matchAll) {
        decks = await db.getAllAsync<DeckSearchResult>(
            `SELECT d.id, d.title
             FROM decks d
             JOIN notes n ON n.deck_id = d.id AND n.is_deleted = 0
             JOIN note_tags nt ON nt.note_id = n.id
             JOIN tags t ON t.id = nt.tag_id AND t.is_deleted = 0
             WHERE d.is_deleted = 0 AND t.id IN (${tagPlaceholders})
             ${hasQuery ? "AND LOWER(d.title) LIKE ?" : ""}
             GROUP BY d.id
             HAVING COUNT(DISTINCT t.id) = ?
             ORDER BY d.title ASC;`,
            hasQuery ? [...tagIds, like, tagIds.length] : [...tagIds, tagIds.length]
        );
    } else {
        decks = await db.getAllAsync<DeckSearchResult>(
            `SELECT DISTINCT d.id, d.title
             FROM decks d
             JOIN notes n ON n.deck_id = d.id AND n.is_deleted = 0
             JOIN note_tags nt ON nt.note_id = n.id
             JOIN tags t ON t.id = nt.tag_id AND t.is_deleted = 0
             WHERE d.is_deleted = 0 AND t.id IN (${tagPlaceholders})
             ${hasQuery ? "AND LOWER(d.title) LIKE ?" : ""}
             ORDER BY d.title ASC;`,
            hasQuery ? [...tagIds, like] : tagIds
        );
    }

    let cards: CardSearchResult[] = [];
    const cardBase = `SELECT c.id, c.note_id, n.deck_id, d.title as deckTitle,
            n.card_type, n.payload, n.tags
     FROM cards c
     JOIN notes n ON c.note_id = n.id
     JOIN decks d ON d.id = n.deck_id
     JOIN note_tags nt ON nt.note_id = n.id
     JOIN tags t ON t.id = nt.tag_id AND t.is_deleted = 0
     WHERE c.is_deleted = 0 AND n.is_deleted = 0 AND d.is_deleted = 0
       AND t.id IN (${tagPlaceholders})
       ${hasQuery ? "AND (LOWER(n.payload) LIKE ? OR LOWER(n.tags) LIKE ?)" : ""}`;

    let cardRows: any[];
    if (matchAll) {
        cardRows = await db.getAllAsync<any>(
            `${cardBase} GROUP BY c.id HAVING COUNT(DISTINCT t.id) = ? ORDER BY n.updated_at DESC;`,
            hasQuery ? [...tagIds, like, like, tagIds.length] : [...tagIds, tagIds.length]
        );
    } else {
        cardRows = await db.getAllAsync<any>(
            `${cardBase} GROUP BY c.id ORDER BY n.updated_at DESC;`,
            hasQuery ? [...tagIds, like, like] : tagIds
        );
    }
    cards = cardRows.map(mapCardRow);

    const existingDeckIds = new Set(decks.map((d) => d.id));
    for (const card of cards) {
        if (!existingDeckIds.has(card.deckId)) {
            existingDeckIds.add(card.deckId);
            decks.push({ id: card.deckId, title: card.deckTitle });
        }
    }

    let tags: TagWithCount[] = [];
    if (hasQuery) {
        tags = await db.getAllAsync<TagWithCount>(
            `SELECT t.id, t.name, COUNT(nt.note_id) as noteCount
             FROM tags t
             LEFT JOIN note_tags nt ON nt.tag_id = t.id
             WHERE t.is_deleted = 0 AND LOWER(t.name) LIKE ?
             GROUP BY t.id
             ORDER BY noteCount DESC
             LIMIT 6;`,
            [like]
        );
    }

    return { decks, tags, cards };
}

