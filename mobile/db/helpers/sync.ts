import { SQLiteDatabase } from "expo-sqlite";
import {
    fetchSyncStatus,
    pushSyncBatch,
    pullSyncEntity,
    SyncStatusResponse
} from "../../services/sync";

export interface PendingUploadCounts {
    cards: number;
    reviewLogs: number;
    decks: number;
    notes: number;
    total: number;
}

function textSizeToNum(value: string): number {
    switch (value) {
        case "small":
            return 1;
        case "large":
            return 3;
        default:
            return 2;
    }
}

export async function getPendingUploadCounts(db: SQLiteDatabase): Promise<PendingUploadCounts> {
    try {
        const [cardsRow, logsRow, decksRow, notesRow] = await Promise.all([
            db.getFirstAsync<{ count: number }>("SELECT COUNT(*) as count FROM cards WHERE is_dirty = 1;"),
            db.getFirstAsync<{ count: number }>("SELECT COUNT(*) as count FROM review_logs WHERE is_dirty = 1;"),
            db.getFirstAsync<{ count: number }>("SELECT COUNT(*) as count FROM decks WHERE is_dirty = 1;"),
            db.getFirstAsync<{ count: number }>("SELECT COUNT(*) as count FROM notes WHERE is_dirty = 1;")
        ]);

        const cards = cardsRow?.count ?? 0;
        const reviewLogs = logsRow?.count ?? 0;
        const decks = decksRow?.count ?? 0;
        const notes = notesRow?.count ?? 0;

        return {
            cards,
            reviewLogs,
            decks,
            notes,
            total: cards + reviewLogs + decks + notes
        };
    } catch (e) {
        return { cards: 0, reviewLogs: 0, decks: 0, notes: 0, total: 0 };
    }
}

export async function getCloudUpdatesCount(db: SQLiteDatabase, status: SyncStatusResponse): Promise<number> {
    try {
        let total = 0;
        const entities = Object.keys(status.entities) as Array<keyof typeof status.entities>;

        for (const entity of entities) {
            const row = await db.getFirstAsync<{ last_pulled_at: number }>(
                "SELECT last_pulled_at FROM sync_state WHERE entity = ?",
                [entity]
            );
            const lastPulledAt = row?.last_pulled_at ?? 0;
            const cloudLatest = status.entities[entity].cloudLatestUpdatedAt;
            if (cloudLatest > lastPulledAt) {
                total += 1;
            }
        }
        return total;
    } catch (e) {
        return 0;
    }
}

export async function runSyncPush(db: SQLiteDatabase, token: string, timeoutSec: number = 15) {
    const [
        settingsRow,
        dirtyDecks,
        dirtyOptions,
        dirtyTags,
        dirtyNotes,
        dirtyCards,
        dirtyLogs
    ] = await Promise.all([
        db.getFirstAsync<any>("SELECT * FROM app_settings WHERE is_dirty = 1 AND id = 1;"),
        db.getAllAsync<any>("SELECT * FROM decks WHERE is_dirty = 1;"),
        db.getAllAsync<any>("SELECT * FROM deck_options WHERE is_dirty = 1;"),
        db.getAllAsync<any>("SELECT * FROM tags WHERE is_dirty = 1;"),
        db.getAllAsync<any>("SELECT * FROM notes WHERE is_dirty = 1;"),
        db.getAllAsync<any>("SELECT * FROM cards WHERE is_dirty = 1;"),
        db.getAllAsync<any>("SELECT * FROM review_logs WHERE is_dirty = 1;")
    ]);

    const hasDirty = Boolean(
        settingsRow ||
        dirtyDecks.length > 0 ||
        dirtyOptions.length > 0 ||
        dirtyTags.length > 0 ||
        dirtyNotes.length > 0 ||
        dirtyCards.length > 0 ||
        dirtyLogs.length > 0
    );

    if (!hasDirty) {
        return;
    }

    const mergeById = (rowsA: any[], rowsB: any[]) => {
        const merged = new Map<string, any>();
        for (const r of [...rowsA, ...rowsB]) {
            merged.set(r.id, r);
        }
        return Array.from(merged.values());
    };

    const needCardIds = new Set<string>();
    const needNoteIds = new Set<string>();
    const needDeckIds = new Set<string>();

    for (const c of dirtyCards) {
        if (c.note_id) needNoteIds.add(c.note_id);
    }
    for (const l of dirtyLogs) {
        if (l.card_id) needCardIds.add(l.card_id);
    }
    for (const n of dirtyNotes) {
        if (n.deck_id) needDeckIds.add(n.deck_id);
    }
    for (const o of dirtyOptions) {
        needDeckIds.add(o.deck_id);
    }

    let extraCards: any[] = [];
    if (needCardIds.size > 0) {
        const ids = Array.from(needCardIds);
        const placeholders = ids.map(() => "?").join(",");
        const rows = await db.getAllAsync<any>(
            `SELECT * FROM cards WHERE is_deleted = 0 AND id IN (${placeholders});`,
            ids
        );
        for (const r of rows) {
            if (r.note_id) needNoteIds.add(r.note_id);
        }
        extraCards = rows;
    }

    let extraNotes: any[] = [];
    if (needNoteIds.size > 0) {
        const ids = Array.from(needNoteIds);
        const placeholders = ids.map(() => "?").join(",");
        const rows = await db.getAllAsync<any>(
            `SELECT * FROM notes WHERE id IN (${placeholders});`,
            ids
        );
        for (const r of rows) {
            if (r.deck_id) needDeckIds.add(r.deck_id);
        }
        extraNotes = rows;
    }

    let extraDecks: any[] = [];
    if (needDeckIds.size > 0) {
        const ids = Array.from(needDeckIds);
        const placeholders = ids.map(() => "?").join(",");
        extraDecks = await db.getAllAsync<any>(
            `SELECT * FROM decks WHERE id IN (${placeholders});`,
            ids
        );
    }

    const pushedDecks = mergeById(dirtyDecks, extraDecks);
    const pushedNotes = mergeById(dirtyNotes, extraNotes);
    const pushedCards = mergeById(dirtyCards, extraCards);

    const payload: any = {};

    if (settingsRow) {
        payload.settings = {
            interfaceLanguage: settingsRow.interface_language,
            aiAssistantEnabled: Boolean(settingsRow.ai_assistant_enabled),
            studyReminderEnabled: Boolean(settingsRow.study_reminder_enabled),
            studyReminderTime: settingsRow.study_reminder_time,
            dailyGoalCards: settingsRow.daily_goal_cards,
            achievementBadges: (() => {
                try {
                    return settingsRow.achievement_badges ? JSON.parse(settingsRow.achievement_badges) : null;
                } catch {
                    return null;
                }
            })(),
            theme: settingsRow.theme,
            textSize: settingsRow.text_size === 1 ? "small" : settingsRow.text_size === 2 ? "medium" : "large",
            updatedAt: settingsRow.updated_at
        };
    }

    if (pushedDecks.length > 0) {
        payload.decks = pushedDecks.map((d) => ({
            id: d.id,
            title: d.title,
            description: d.description || "",
            updatedAt: d.updated_at,
            isDeleted: Boolean(d.is_deleted)
        }));
    }

    if (dirtyOptions.length > 0) {
        payload.deckOptions = dirtyOptions.map((o) => ({
            deckId: o.deck_id,
            newCardsPerDay: o.new_cards_per_day,
            reviewsPerDay: o.reviews_per_day,
            newCardsIgnoreReviewLimit: Boolean(o.new_cards_ignore_review_limit),
            updatedAt: o.updated_at,
            isDeleted: Boolean(o.is_deleted)
        }));
    }

    if (dirtyTags.length > 0 && pushedNotes.length === 0) {
        payload.tags = dirtyTags.map((t) => ({
            id: t.id,
            name: t.name,
            updatedAt: t.updated_at,
            isDeleted: Boolean(t.is_deleted)
        }));
    }

    if (pushedNotes.length > 0) {
        const noteIds = pushedNotes.map((n) => n.id);
        const placeholders = noteIds.map(() => "?").join(",");
        const noteTagRows = await db.getAllAsync<any>(
            `SELECT note_id, tag_id FROM note_tags WHERE note_id IN (${placeholders})`,
            noteIds
        );
        const noteTagsMap: Record<string, string[]> = {};
        const referencedTagIds = new Set<string>();
        for (const nt of noteTagRows) {
            referencedTagIds.add(nt.tag_id);
            if (!noteTagsMap[nt.note_id]) noteTagsMap[nt.note_id] = [];
            noteTagsMap[nt.note_id].push(nt.tag_id);
        }

        let extraTags: any[] = [];
        if (referencedTagIds.size > 0) {
            const tagIds = Array.from(referencedTagIds);
            const tagPlaceholders = tagIds.map(() => "?").join(",");
            extraTags = await db.getAllAsync<any>(
                `SELECT * FROM tags WHERE is_deleted = 0 AND id IN (${tagPlaceholders});`,
                tagIds
            );
        }
        const pushedTags = mergeById(dirtyTags, extraTags);
        if (pushedTags.length > 0) {
            payload.tags = pushedTags.map((t) => ({
                id: t.id,
                name: t.name,
                updatedAt: t.updated_at,
                isDeleted: Boolean(t.is_deleted)
            }));
        }

        payload.notes = pushedNotes.map((n) => ({
            id: n.id,
            deckId: n.deck_id,
            cardType: n.card_type,
            payload: n.payload,
            tags: n.tags || "",
            tagIds: noteTagsMap[n.id] || [],
            updatedAt: n.updated_at,
            isDeleted: Boolean(n.is_deleted)
        }));
    }

    if (pushedCards.length > 0) {
        payload.cards = pushedCards.map((c) => ({
            id: c.id,
            noteId: c.note_id,
            activeClozeIndex: c.active_cloze_index,
            due: c.due,
            stability: c.stability,
            difficulty: c.difficulty,
            elapsedDays: c.elapsed_days,
            scheduledDays: c.scheduled_days,
            reps: c.reps,
            lapses: c.lapses,
            state: c.state,
            lastReview: c.last_review,
            updatedAt: c.updated_at,
            isDeleted: Boolean(c.is_deleted)
        }));
    }

    if (dirtyLogs.length > 0) {
        payload.reviewLogs = dirtyLogs.map((rl) => ({
            id: rl.id,
            cardId: rl.card_id,
            rating: rl.rating,
            state: rl.state,
            due: rl.due,
            stability: rl.stability,
            difficulty: rl.difficulty,
            elapsedDays: rl.elapsed_days,
            lastElapsedDays: rl.last_elapsed_days,
            scheduledDays: rl.scheduled_days,
            learningSteps: rl.learning_steps,
            review: rl.review,
            reviewDuration: rl.review_duration,
            updatedAt: rl.updated_at
        }));
    }

    const pushRes = await pushSyncBatch(token, payload, timeoutSec);

    await db.withTransactionAsync(async () => {
        if (settingsRow) {
            await db.runAsync("UPDATE app_settings SET is_dirty = 0 WHERE id = 1;");
        }

        if (pushedDecks.length > 0) {
            const ids = pushedDecks.map((d) => d.id);
            const q = ids.map(() => "?").join(",");
            await db.runAsync(`UPDATE decks SET is_dirty = 0 WHERE id IN (${q});`, ids);
        }

        if (dirtyOptions.length > 0) {
            const ids = dirtyOptions.map((o) => o.deck_id);
            const q = ids.map(() => "?").join(",");
            await db.runAsync(`UPDATE deck_options SET is_dirty = 0 WHERE deck_id IN (${q});`, ids);
        }

        if (dirtyTags.length > 0) {
            const ids = dirtyTags.map((t) => t.id);
            const q = ids.map(() => "?").join(",");
            await db.runAsync(`UPDATE tags SET is_dirty = 0 WHERE id IN (${q});`, ids);

            if (pushRes.tagMap) {
                for (const [clientTagId, serverTagId] of Object.entries(pushRes.tagMap)) {
                    if (clientTagId !== serverTagId) {
                        await db.runAsync(
                            "UPDATE note_tags SET tag_id = ? WHERE tag_id = ?",
                            [serverTagId, clientTagId]
                        );
                        await db.runAsync(
                            "DELETE FROM tags WHERE id = ?",
                            [clientTagId]
                        );
                    }
                }
            }
        }

        if (pushedNotes.length > 0) {
            const ids = pushedNotes.map((n) => n.id);
            const q = ids.map(() => "?").join(",");
            await db.runAsync(`UPDATE notes SET is_dirty = 0 WHERE id IN (${q});`, ids);
        }

        if (pushedCards.length > 0) {
            const ids = pushedCards.map((c) => c.id);
            const q = ids.map(() => "?").join(",");
            await db.runAsync(`UPDATE cards SET is_dirty = 0 WHERE id IN (${q});`, ids);
        }

        if (dirtyLogs.length > 0) {
            const ids = dirtyLogs.map((l) => l.id);
            const q = ids.map(() => "?").join(",");
            await db.runAsync(`UPDATE review_logs SET is_dirty = 0 WHERE id IN (${q});`, ids);
        }

        const entities = ["settings", "decks", "deckOptions", "tags", "notes", "cards", "reviewLogs"];
        for (const e of entities) {
            await db.runAsync(
                "INSERT INTO sync_state (entity, last_pushed_at) VALUES (?, ?) " +
                "ON CONFLICT(entity) DO UPDATE SET last_pushed_at = excluded.last_pushed_at;",
                [e, pushRes.serverTime]
            );
        }
    });
}

export async function runSyncPull(db: SQLiteDatabase, token: string, timeoutSec: number = 15) {
    const topologicalEntities = [
        "settings",
        "decks",
        "deckOptions",
        "tags",
        "notes",
        "cards",
        "reviewLogs"
    ];

    for (const entity of topologicalEntities) {
        let done = false;

        while (!done) {
            const stateRow = await db.getFirstAsync<{ last_pulled_cursor: string }>(
                "SELECT last_pulled_cursor FROM sync_state WHERE entity = ?",
                [entity]
            );
            const cursor = stateRow?.last_pulled_cursor || undefined;

            const pullRes = await pullSyncEntity(token, entity, cursor, 500, timeoutSec);

            if (pullRes.rows.length > 0) {
                await db.withTransactionAsync(async () => {
                    await db.execAsync("PRAGMA defer_foreign_keys = ON;");

                    for (const r of pullRes.rows) {
                        switch (entity) {
                            case "settings": {
                                const current = await db.getFirstAsync<any>("SELECT updated_at FROM app_settings WHERE id = 1");
                                if (!current || r.updatedAt >= current.updated_at) {
                                    await db.runAsync(
                                        "UPDATE app_settings SET " +
                                        "interface_language = ?, " +
                                        "ai_assistant_enabled = ?, " +
                                        "study_reminder_enabled = ?, " +
                                        "study_reminder_time = ?, " +
                                        "daily_goal_cards = ?, " +
                                        "achievement_badges = ?, " +
                                        "theme = ?, " +
                                        "text_size = ?, " +
                                        "updated_at = ?, " +
                                        "is_dirty = 0 " +
                                        "WHERE id = 1",
                                        [
                                            r.interfaceLanguage,
                                            r.aiAssistantEnabled ? 1 : 0,
                                            r.studyReminderEnabled ? 1 : 0,
                                            r.studyReminderTime,
                                            r.dailyGoalCards,
                                            r.achievementBadges ? JSON.stringify(r.achievementBadges) : null,
                                            r.theme,
                                            textSizeToNum(r.textSize || "medium"),
                                            r.updatedAt
                                        ]
                                    );
                                }
                                break;
                            }
                            case "decks": {
                                const current = await db.getFirstAsync<any>("SELECT updated_at FROM decks WHERE id = ?", [r.id]);
                                if (!current || r.updatedAt >= current.updated_at) {
                                    await db.runAsync(
                                        "INSERT INTO decks (id, title, description, updated_at, is_deleted, is_dirty) " +
                                        "VALUES (?, ?, ?, ?, ?, 0) " +
                                        "ON CONFLICT(id) DO UPDATE SET " +
                                        "title = excluded.title, " +
                                        "description = excluded.description, " +
                                        "updated_at = excluded.updated_at, " +
                                        "is_deleted = excluded.is_deleted, " +
                                        "is_dirty = 0;",
                                        [r.id, r.title, r.description || "", r.updatedAt, r.isDeleted ? 1 : 0]
                                    );
                                }
                                break;
                            }
                            case "deckOptions": {
                                const current = await db.getFirstAsync<any>("SELECT updated_at FROM deck_options WHERE deck_id = ?", [r.deckId]);
                                if (!current || r.updatedAt >= current.updated_at) {
                                    await db.runAsync(
                                        "INSERT INTO deck_options (deck_id, new_cards_per_day, reviews_per_day, new_cards_ignore_review_limit, updated_at, is_deleted, is_dirty) " +
                                        "VALUES (?, ?, ?, ?, ?, ?, 0) " +
                                        "ON CONFLICT(deck_id) DO UPDATE SET " +
                                        "new_cards_per_day = excluded.new_cards_per_day, " +
                                        "reviews_per_day = excluded.reviews_per_day, " +
                                        "new_cards_ignore_review_limit = excluded.new_cards_ignore_review_limit, " +
                                        "updated_at = excluded.updated_at, " +
                                        "is_deleted = excluded.is_deleted, " +
                                        "is_dirty = 0;",
                                        [r.deckId, r.newCardsPerDay, r.reviewsPerDay, r.newCardsIgnoreReviewLimit ? 1 : 0, r.updatedAt, r.isDeleted ? 1 : 0]
                                    );
                                }
                                break;
                            }
                            case "tags": {
                                const current = await db.getFirstAsync<any>("SELECT updated_at FROM tags WHERE id = ?", [r.id]);
                                if (!current || r.updatedAt >= current.updated_at) {
                                    await db.runAsync(
                                        "INSERT INTO tags (id, name, updated_at, is_deleted, is_dirty) " +
                                        "VALUES (?, ?, ?, ?, 0) " +
                                        "ON CONFLICT(id) DO UPDATE SET " +
                                        "name = excluded.name, " +
                                        "updated_at = excluded.updated_at, " +
                                        "is_deleted = excluded.is_deleted, " +
                                        "is_dirty = 0;",
                                        [r.id, r.name, r.updatedAt, r.isDeleted ? 1 : 0]
                                    );
                                }
                                break;
                            }
                            case "notes": {
                                const current = await db.getFirstAsync<any>("SELECT updated_at FROM notes WHERE id = ?", [r.id]);
                                if (!current || r.updatedAt >= current.updated_at) {
                                    const payloadStr = typeof r.payload === "string" ? r.payload : JSON.stringify(r.payload);
                                    await db.runAsync(
                                        "INSERT INTO notes (id, deck_id, card_type, payload, tags, updated_at, is_deleted, is_dirty) " +
                                        "VALUES (?, ?, ?, ?, ?, ?, ?, 0) " +
                                        "ON CONFLICT(id) DO UPDATE SET " +
                                        "deck_id = excluded.deck_id, " +
                                        "card_type = excluded.card_type, " +
                                        "payload = excluded.payload, " +
                                        "tags = excluded.tags, " +
                                        "updated_at = excluded.updated_at, " +
                                        "is_deleted = excluded.is_deleted, " +
                                        "is_dirty = 0;",
                                        [r.id, r.deckId, r.cardType, payloadStr, r.tags || "", r.updatedAt, r.isDeleted ? 1 : 0]
                                    );

                                    if (Array.isArray(r.tagIds)) {
                                        await db.runAsync("DELETE FROM note_tags WHERE note_id = ?", [r.id]);
                                        for (const tid of r.tagIds) {
                                            await db.runAsync(
                                                "INSERT OR IGNORE INTO note_tags (note_id, tag_id) VALUES (?, ?)",
                                                [r.id, tid]
                                            );
                                        }
                                    }
                                }
                                break;
                            }
                            case "cards": {
                                const current = await db.getFirstAsync<any>("SELECT updated_at FROM cards WHERE id = ?", [r.id]);
                                if (!current || r.updatedAt >= current.updated_at) {
                                    await db.runAsync(
                                        "INSERT INTO cards (id, note_id, active_cloze_index, due, stability, difficulty, elapsed_days, scheduled_days, reps, lapses, state, last_review, updated_at, is_deleted, is_dirty) " +
                                        "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0) " +
                                        "ON CONFLICT(id) DO UPDATE SET " +
                                        "note_id = excluded.note_id, " +
                                        "active_cloze_index = excluded.active_cloze_index, " +
                                        "due = excluded.due, " +
                                        "stability = excluded.stability, " +
                                        "difficulty = excluded.difficulty, " +
                                        "elapsed_days = excluded.elapsed_days, " +
                                        "scheduled_days = excluded.scheduled_days, " +
                                        "reps = excluded.reps, " +
                                        "lapses = excluded.lapses, " +
                                        "state = excluded.state, " +
                                        "last_review = excluded.last_review, " +
                                        "updated_at = excluded.updated_at, " +
                                        "is_deleted = excluded.is_deleted, " +
                                        "is_dirty = 0;",
                                        [
                                            r.id,
                                            r.noteId,
                                            r.activeClozeIndex,
                                            r.due,
                                            r.stability,
                                            r.difficulty,
                                            r.elapsedDays,
                                            r.scheduledDays,
                                            r.reps,
                                            r.lapses,
                                            r.state,
                                            r.lastReview,
                                            r.updatedAt,
                                            r.isDeleted ? 1 : 0
                                        ]
                                    );
                                }
                                break;
                            }
                            case "reviewLogs": {
                                await db.runAsync(
                                    "INSERT OR IGNORE INTO review_logs (id, card_id, rating, state, due, stability, difficulty, elapsed_days, last_elapsed_days, scheduled_days, learning_steps, review, review_duration, updated_at, is_dirty) " +
                                    "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0);",
                                    [
                                        r.id,
                                        r.cardId,
                                        r.rating,
                                        r.state,
                                        r.due,
                                        r.stability,
                                        r.difficulty,
                                        r.elapsedDays,
                                        r.lastElapsedDays,
                                        r.scheduledDays,
                                        r.learningSteps,
                                        r.review,
                                        r.reviewDuration,
                                        r.updatedAt
                                    ]
                                );
                                break;
                            }
                        }
                    }
                });
            }

            await db.runAsync(
                "INSERT INTO sync_state (entity, last_pulled_cursor, last_pulled_at) VALUES (?, ?, ?) " +
                "ON CONFLICT(entity) DO UPDATE SET " +
                "last_pulled_cursor = excluded.last_pulled_cursor, " +
                "last_pulled_at = excluded.last_pulled_at;",
                [entity, pullRes.nextCursor, pullRes.serverTime]
            );

            done = pullRes.done;
        }
    }

    const now = Date.now();
    await db.runAsync(
        "UPDATE sync_state SET last_sync_at = ?, last_error = NULL;",
        [now]
    );
}

export async function executeFullSync(db: SQLiteDatabase, token: string, timeoutSec: number = 15) {
    try {
        await runSyncPush(db, token, timeoutSec);
        await runSyncPull(db, token, timeoutSec);
    } catch (error: any) {
        await db.runAsync(
            "UPDATE sync_state SET last_error = ?;",
            [error.message || "Sync failed"]
        );
        throw error;
    }
}
