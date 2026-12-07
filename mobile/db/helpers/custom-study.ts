import { SQLiteDatabase } from "expo-sqlite";
import { State } from "ts-fsrs";
import { Card } from "../../types";
import { getCardsLocal } from "./cards";
import { getDecksLocal } from "./decks";

export type CustomStudyFilterMode =
    | "new"
    | "due"
    | "review"
    | "all_no_reschedule";

export async function getMatchingCardsForCustomStudyLocal(
    db: SQLiteDatabase,
    deckId: string,
    filterMode: CustomStudyFilterMode
): Promise<{ matchingCards: Card[]; availableTags: string[] }> {
    const allDecks = await getDecksLocal(db);
    const targetDeck = allDecks.find((d) => d.id === deckId || d.title === deckId);
    const validIds = new Set<string>();
    if (targetDeck) {
        validIds.add(targetDeck.id);
        validIds.add(targetDeck.title);
    } else if (deckId) {
        validIds.add(deckId);
    }

    const allCards = await getCardsLocal(db);
    const deckCards = allCards.filter((c) => validIds.has(c.deckId));
    const now = Date.now();

    let filteredCards: Card[] = [];

    if (filterMode === "new") {
        filteredCards = deckCards.filter((c) => c.state === State.New);
    } else if (filterMode === "due") {
        filteredCards = deckCards.filter((c) => c.due.getTime() <= now);
    } else if (filterMode === "review") {
        filteredCards = deckCards.filter((c) => c.state === State.Review);
    } else if (filterMode === "all_no_reschedule") {
        filteredCards = [...deckCards];
    }

    const tagsSet = new Set<string>();

    for (const c of filteredCards) {
        if (c.tags) {
            c.tags.split(",").forEach((t) => {
                const clean = t.trim();
                if (clean) tagsSet.add(clean);
            });
        }
    }

    const noteIds = new Set(filteredCards.map((c) => c.noteId));
    if (noteIds.size > 0) {
        const placeholders = Array.from(noteIds).map(() => "?").join(",");
        const rows = await db.getAllAsync<any>(
            `SELECT DISTINCT t.name FROM tags t ` +
            `JOIN note_tags nt ON t.id = nt.tag_id ` +
            `WHERE nt.note_id IN (${placeholders}) AND t.is_deleted = 0`,
            Array.from(noteIds)
        );
        for (const r of rows) {
            if (r.name) tagsSet.add(r.name);
        }
    }

    return {
        matchingCards: filteredCards,
        availableTags: Array.from(tagsSet).sort()
    };
}

export async function createCustomStudyFromCardIdsLocal(
    db: SQLiteDatabase,
    cardIds: string[]
): Promise<string> {
    const customDeckId = "custom_study_deck";

    await db.execAsync(
        "CREATE TABLE IF NOT EXISTS custom_study_cards (card_id TEXT PRIMARY KEY NOT NULL);"
    );

    await db.runAsync("DELETE FROM custom_study_cards");

    for (const id of cardIds) {
        await db.runAsync(
            "INSERT OR IGNORE INTO custom_study_cards (card_id) VALUES (?)",
            [id]
        );
    }

    return customDeckId;
}

export async function createCustomStudyDeckLocal(
    db: SQLiteDatabase,
    deckId: string,
    limit: number,
    filterMode: CustomStudyFilterMode,
    selectedTags: string[]
): Promise<string> {
    const customDeckId = "custom_study_deck";

    await db.execAsync(
        "CREATE TABLE IF NOT EXISTS custom_study_cards (card_id TEXT PRIMARY KEY NOT NULL);"
    );

    await db.runAsync("DELETE FROM custom_study_cards");

    const { matchingCards } = await getMatchingCardsForCustomStudyLocal(db, deckId, filterMode);

    let finalCards = matchingCards;

    if (selectedTags.length > 0) {
        const selectedSet = new Set(selectedTags);
        const noteTagMap = new Map<string, Set<string>>();
        const noteIds = Array.from(new Set(finalCards.map((c) => c.noteId)));
        if (noteIds.length > 0) {
            const placeholders = noteIds.map(() => "?").join(",");
            const rows = await db.getAllAsync<{ note_id: string; name: string }>(
                `SELECT nt.note_id, t.name FROM tags t ` +
                `JOIN note_tags nt ON t.id = nt.tag_id ` +
                `WHERE nt.note_id IN (${placeholders}) AND t.is_deleted = 0`,
                noteIds
            );
            for (const r of rows) {
                if (!r.name) continue;
                let tagSet = noteTagMap.get(r.note_id);
                if (!tagSet) {
                    tagSet = new Set<string>();
                    noteTagMap.set(r.note_id, tagSet);
                }
                tagSet.add(r.name);
            }
        }

        finalCards = finalCards.filter((c) => {
            const csvTags = c.tags ? c.tags.split(",").map((t) => t.trim()).filter(Boolean) : [];
            if (csvTags.some((t) => selectedSet.has(t))) {
                return true;
            }
            const relationalTags = noteTagMap.get(c.noteId);
            return relationalTags ? Array.from(relationalTags).some((t) => selectedSet.has(t)) : false;
        });
    }

    if (limit > 0) {
        finalCards = finalCards.slice(0, limit);
    }

    for (const c of finalCards) {
        await db.runAsync(
            "INSERT OR IGNORE INTO custom_study_cards (card_id) VALUES (?)",
            [c.id]
        );
    }

    return customDeckId;
}

export async function getCustomStudyCardsFromDbLocal(db: SQLiteDatabase): Promise<Card[]> {
    await db.execAsync(
        "CREATE TABLE IF NOT EXISTS custom_study_cards (card_id TEXT PRIMARY KEY NOT NULL);"
    );
    const rows = await db.getAllAsync<any>("SELECT card_id FROM custom_study_cards");
    const cardIds = new Set(rows.map((r) => r.card_id));

    const allCards = await getCardsLocal(db);
    return allCards.filter((c) => cardIds.has(c.id));
}

export async function getForgottenCardsForCustomStudyLocal(
    db: SQLiteDatabase,
    deckId: string,
    days: number
): Promise<string> {
    const customDeckId = "custom_study_deck";
    await db.execAsync(
        "CREATE TABLE IF NOT EXISTS custom_study_cards (card_id TEXT PRIMARY KEY NOT NULL);"
    );
    await db.runAsync("DELETE FROM custom_study_cards");

    const cutoffTs = Date.now() - (days * 24 * 60 * 60 * 1000);

    const rows = await db.getAllAsync<any>(
        "SELECT DISTINCT c.id FROM cards c " +
        "JOIN notes n ON c.note_id = n.id " +
        "JOIN review_logs rl ON c.id = rl.card_id " +
        "WHERE (n.deck_id = ? OR n.deck_id = (SELECT title FROM decks WHERE id = ?)) " +
        "AND rl.rating = 1 AND rl.review >= ? " +
        "AND c.is_deleted = 0 AND n.is_deleted = 0",
        [deckId, deckId, cutoffTs]
    );

    for (const r of rows) {
        await db.runAsync("INSERT OR IGNORE INTO custom_study_cards (card_id) VALUES (?)", [r.id]);
    }

    return customDeckId;
}

export async function getReviewAheadCardsForCustomStudyLocal(
    db: SQLiteDatabase,
    deckId: string,
    days: number
): Promise<string> {
    const customDeckId = "custom_study_deck";
    await db.execAsync(
        "CREATE TABLE IF NOT EXISTS custom_study_cards (card_id TEXT PRIMARY KEY NOT NULL);"
    );
    await db.runAsync("DELETE FROM custom_study_cards");

    const futureCutoffTs = Date.now() + (days * 24 * 60 * 60 * 1000);

    const allDecks = await getDecksLocal(db);
    const targetDeck = allDecks.find((d) => d.id === deckId || d.title === deckId);
    const validIds = new Set<string>();
    if (targetDeck) {
        validIds.add(targetDeck.id);
        validIds.add(targetDeck.title);
    } else if (deckId) {
        validIds.add(deckId);
    }

    const allCards = await getCardsLocal(db);
    const aheadCards = allCards.filter(
        (c) => validIds.has(c.deckId) && c.state === State.Review && c.due.getTime() <= futureCutoffTs
    );

    for (const c of aheadCards) {
        await db.runAsync("INSERT OR IGNORE INTO custom_study_cards (card_id) VALUES (?)", [c.id]);
    }

    return customDeckId;
}

export async function getPreviewNewCardsForCustomStudyLocal(
    db: SQLiteDatabase,
    deckId: string,
    limit: number
): Promise<string> {
    const customDeckId = "custom_study_deck";
    await db.execAsync(
        "CREATE TABLE IF NOT EXISTS custom_study_cards (card_id TEXT PRIMARY KEY NOT NULL);"
    );
    await db.runAsync("DELETE FROM custom_study_cards");

    const allDecks = await getDecksLocal(db);
    const targetDeck = allDecks.find((d) => d.id === deckId || d.title === deckId);
    const validIds = new Set<string>();
    if (targetDeck) {
        validIds.add(targetDeck.id);
        validIds.add(targetDeck.title);
    } else if (deckId) {
        validIds.add(deckId);
    }

    const allCards = await getCardsLocal(db);
    const newCards = allCards
        .filter((c) => validIds.has(c.deckId) && c.state === State.New)
        .slice(0, limit);

    for (const c of newCards) {
        await db.runAsync("INSERT OR IGNORE INTO custom_study_cards (card_id) VALUES (?)", [c.id]);
    }

    return customDeckId;
}
