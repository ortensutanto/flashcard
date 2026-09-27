import prisma from "../lib/prisma.js";
import type { Prisma } from "@prisma/client";

const UPSERT_CHUNK_SIZE = 200;

async function upsertBatch(
    tx: Prisma.TransactionClient,
    table: string,
    columns: string[],
    conflict: string,
    rows: unknown[][]
) {
    for (let i = 0; i < rows.length; i += UPSERT_CHUNK_SIZE) {
        const chunk = rows.slice(i, i + UPSERT_CHUNK_SIZE);
        const params: unknown[] = [];
        const valueClauses: string[] = [];
        let paramIndex = 1;
        for (const row of chunk) {
            const placeholders: string[] = [];
            for (const val of row) {
                params.push(val);
                placeholders.push(`$${paramIndex++}`);
            }
            valueClauses.push("(" + placeholders.join(", ") + ")");
        }
        const setClause = columns.map((c) => `"${c}" = EXCLUDED."${c}"`).join(", ");
        const colList = columns.map((c) => `"${c}"`).join(", ");
        const sql =
            `INSERT INTO "${table}" (${colList}) VALUES ${valueClauses.join(", ")} ` +
            `ON CONFLICT (${conflict}) DO UPDATE SET ${setClause} ` +
            `WHERE "${table}".updated_at <= EXCLUDED.updated_at`;
        await tx.$executeRawUnsafe(sql, ...params);
    }
}

async function insertBatch(
    tx: Prisma.TransactionClient,
    table: string,
    columns: string[],
    conflict: string,
    rows: unknown[][]
) {
    for (let i = 0; i < rows.length; i += UPSERT_CHUNK_SIZE) {
        const chunk = rows.slice(i, i + UPSERT_CHUNK_SIZE);
        const params: unknown[] = [];
        const valueClauses: string[] = [];
        let paramIndex = 1;
        for (const row of chunk) {
            const placeholders: string[] = [];
            for (const val of row) {
                params.push(val);
                placeholders.push(`$${paramIndex++}`);
            }
            valueClauses.push("(" + placeholders.join(", ") + ")");
        }
        const colList = columns.map((c) => `"${c}"`).join(", ");
        const sql =
            `INSERT INTO "${table}" (${colList}) VALUES ${valueClauses.join(", ")} ` +
            `ON CONFLICT (${conflict}) DO NOTHING`;
        await tx.$executeRawUnsafe(sql, ...params);
    }
}

export interface SyncPushPayload {
    settings?: any;
    decks?: any[];
    deckOptions?: any[];
    tags?: any[];
    notes?: any[];
    cards?: any[];
    reviewLogs?: any[];
}

export async function getSyncStatus(userId: string) {
    const serverTime = Date.now();

    const [
        cardsCount,
        cardsLatest,
        reviewLogsCount,
        reviewLogsLatest,
        decksCount,
        decksLatest,
        notesCount,
        notesLatest,
        deckOptionsCount,
        deckOptionsLatest,
        settingsRow,
        tagsCount,
        tagsLatest
    ] = await Promise.all([
        prisma.syncUserCard.count({ where: { userId, isDeleted: false } }),
        prisma.syncUserCard.findFirst({
            where: { userId },
            orderBy: { updatedAt: "desc" },
            select: { updatedAt: true }
        }),
        prisma.syncUserReviewLog.count({ where: { userId } }),
        prisma.syncUserReviewLog.findFirst({
            where: { userId },
            orderBy: { updatedAt: "desc" },
            select: { updatedAt: true }
        }),
        prisma.syncUserDeck.count({ where: { userId, isDeleted: false } }),
        prisma.syncUserDeck.findFirst({
            where: { userId },
            orderBy: { updatedAt: "desc" },
            select: { updatedAt: true }
        }),
        prisma.syncUserNote.count({ where: { userId, isDeleted: false } }),
        prisma.syncUserNote.findFirst({
            where: { userId },
            orderBy: { updatedAt: "desc" },
            select: { updatedAt: true }
        }),
        prisma.syncUserDeckOptions.count({ where: { userId, isDeleted: false } }),
        prisma.syncUserDeckOptions.findFirst({
            where: { userId },
            orderBy: { updatedAt: "desc" },
            select: { updatedAt: true }
        }),
        prisma.syncUserSettings.findUnique({
            where: { userId },
            select: { updatedAt: true }
        }),
        prisma.syncUserTag.count({ where: { userId, isDeleted: false } }),
        prisma.syncUserTag.findFirst({
            where: { userId },
            orderBy: { updatedAt: "desc" },
            select: { updatedAt: true }
        })
    ]);

    return {
        serverTime,
        entities: {
            cards: {
                cloudCount: cardsCount,
                cloudLatestUpdatedAt: cardsLatest ? Number(cardsLatest.updatedAt) : 0
            },
            reviewLogs: {
                cloudCount: reviewLogsCount,
                cloudLatestUpdatedAt: reviewLogsLatest ? Number(reviewLogsLatest.updatedAt) : 0
            },
            decks: {
                cloudCount: decksCount,
                cloudLatestUpdatedAt: decksLatest ? Number(decksLatest.updatedAt) : 0
            },
            notes: {
                cloudCount: notesCount,
                cloudLatestUpdatedAt: notesLatest ? Number(notesLatest.updatedAt) : 0
            },
            deckOptions: {
                cloudCount: deckOptionsCount,
                cloudLatestUpdatedAt: deckOptionsLatest ? Number(deckOptionsLatest.updatedAt) : 0
            },
            settings: {
                cloudCount: settingsRow ? 1 : 0,
                cloudLatestUpdatedAt: settingsRow ? Number(settingsRow.updatedAt) : 0
            },
            tags: {
                cloudCount: tagsCount,
                cloudLatestUpdatedAt: tagsLatest ? Number(tagsLatest.updatedAt) : 0
            }
        }
    };
}

export async function processSyncPush(userId: string, payload: SyncPushPayload) {
    const serverTime = Date.now();
    const tagMap: Record<string, string> = {};

    await prisma.$transaction(async (tx) => {
        if (payload.settings) {
            const incoming = payload.settings;
            const existing = await tx.syncUserSettings.findUnique({
                where: { userId }
            });

            if (!existing || BigInt(incoming.updatedAt) >= existing.updatedAt) {
                await tx.syncUserSettings.upsert({
                    where: { userId },
                    create: {
                        userId,
                        interfaceLanguage: incoming.interfaceLanguage ?? "en",
                        aiAssistantEnabled: incoming.aiAssistantEnabled ?? true,
                        studyReminderEnabled: incoming.studyReminderEnabled ?? false,
                        studyReminderTime: incoming.studyReminderTime ?? "20:00",
                        dailyGoalCards: incoming.dailyGoalCards ?? 50,
                        achievementBadges: incoming.achievementBadges ?? null,
                        theme: incoming.theme ?? "system",
                        textSize: incoming.textSize ?? "medium",
                        updatedAt: BigInt(incoming.updatedAt || serverTime)
                    },
                    update: {
                        interfaceLanguage: incoming.interfaceLanguage,
                        aiAssistantEnabled: incoming.aiAssistantEnabled,
                        studyReminderEnabled: incoming.studyReminderEnabled,
                        studyReminderTime: incoming.studyReminderTime,
                        dailyGoalCards: incoming.dailyGoalCards,
                        achievementBadges: incoming.achievementBadges,
                        theme: incoming.theme,
                        textSize: incoming.textSize,
                        updatedAt: BigInt(incoming.updatedAt || serverTime)
                    }
                });
            }
        }

        if (payload.decks && payload.decks.length > 0) {
            const deckIds = payload.decks.map((d) => d.id);
            const existingRows = await tx.syncUserDeck.findMany({
                where: { userId, id: { in: deckIds } },
                select: { id: true, updatedAt: true }
            });
            const existingMap = new Map(existingRows.map((r) => [r.id, r.updatedAt]));

            const upsertRows = payload.decks
                .filter((d) => !existingMap.has(d.id) || BigInt(d.updatedAt) >= existingMap.get(d.id)!)
                .map((d) => [
                    d.id,
                    userId,
                    d.title,
                    d.description ?? null,
                    Number(d.updatedAt || serverTime),
                    d.isDeleted ? true : false
                ]);

            if (upsertRows.length > 0) {
                await upsertBatch(
                    tx,
                    "sync_user_decks",
                    ["id", "user_id", "title", "description", "updated_at", "is_deleted"],
                    "id, user_id",
                    upsertRows
                );
            }
        }

        if (payload.deckOptions && payload.deckOptions.length > 0) {
            const optionDeckIds = payload.deckOptions.map((o) => o.deckId);
            const existingOptions = await tx.syncUserDeckOptions.findMany({
                where: { userId, deckId: { in: optionDeckIds } },
                select: { deckId: true, updatedAt: true }
            });
            const optionMap = new Map(existingOptions.map((r) => [r.deckId, r.updatedAt]));
            const existingDecks = await tx.syncUserDeck.findMany({
                where: { userId, id: { in: optionDeckIds } },
                select: { id: true }
            });
            const deckIdSet = new Set(existingDecks.map((d) => d.id));

            const upsertRows = payload.deckOptions
                .filter((o) => deckIdSet.has(o.deckId))
                .filter((o) => !optionMap.has(o.deckId) || BigInt(o.updatedAt) >= optionMap.get(o.deckId)!)
                .map((o) => [
                    o.deckId,
                    userId,
                    o.newCardsPerDay ?? 20,
                    o.reviewsPerDay ?? 200,
                    o.newCardsIgnoreReviewLimit ? true : false,
                    Number(o.updatedAt || serverTime),
                    o.isDeleted ? true : false
                ]);

            if (upsertRows.length > 0) {
                await upsertBatch(
                    tx,
                    "sync_user_deck_options",
                    ["deck_id", "user_id", "new_cards_per_day", "reviews_per_day", "new_cards_ignore_review_limit", "updated_at", "is_deleted"],
                    "deck_id, user_id",
                    upsertRows
                );
            }
        }

        if (payload.tags && payload.tags.length > 0) {
            const tagIds = payload.tags.map((t) => t.id);
            const existingById = await tx.syncUserTag.findMany({
                where: { userId, id: { in: tagIds } },
                select: { id: true, updatedAt: true }
            });
            const tagIdMap = new Map(existingById.map((r) => [r.id, r.updatedAt]));
            const existingByName = await tx.syncUserTag.findMany({
                where: { userId, name: { in: payload.tags.map((t) => t.name) } },
                select: { id: true, name: true, updatedAt: true }
            });
            const nameToTag = new Map(existingByName.map((r) => [r.name, r]));

            const tagRows: unknown[][] = [];
            for (const t of payload.tags) {
                const nameMatch = nameToTag.get(t.name);
                if (nameMatch) {
                    tagMap[t.id] = nameMatch.id;
                    if (BigInt(t.updatedAt) >= nameMatch.updatedAt) {
                        tagRows.push([nameMatch.id, userId, t.name, Number(t.updatedAt || serverTime), t.isDeleted ? true : false]);
                    }
                } else {
                    tagMap[t.id] = t.id;
                    tagRows.push([t.id, userId, t.name, Number(t.updatedAt || serverTime), t.isDeleted ? true : false]);
                }
            }

            const dedupedTagRows = new Map<string, unknown[]>();
            for (const row of tagRows) {
                dedupedTagRows.set(row[0] as string, row);
            }

            if (dedupedTagRows.size > 0) {
                await upsertBatch(
                    tx,
                    "sync_user_tags",
                    ["id", "user_id", "name", "updated_at", "is_deleted"],
                    "id, user_id",
                    Array.from(dedupedTagRows.values())
                );
            }
        }

        const noteUpsertedIds = new Set<string>();
        if (payload.notes && payload.notes.length > 0) {
            const noteIds = payload.notes.map((n) => n.id);
            const existingNotes = await tx.syncUserNote.findMany({
                where: { userId, id: { in: noteIds } },
                select: { id: true, updatedAt: true, deckId: true }
            });
            const noteMap = new Map(existingNotes.map((r) => [r.id, r]));

            const deckCheckNotes = payload.notes.filter((n) => {
                const existing = noteMap.get(n.id);
                return !existing || Boolean(n.deckId && n.deckId !== existing.deckId);
            });

            let deckIdSet = new Set<string>();
            if (deckCheckNotes.length > 0) {
                const existingDecks = await tx.syncUserDeck.findMany({
                    where: {
                        userId,
                        id: { in: deckCheckNotes.map((n) => n.deckId).filter((id: any) => Boolean(id)) }
                    },
                    select: { id: true }
                });
                deckIdSet = new Set(existingDecks.map((d) => d.id));
            }

            const validNotes = payload.notes.filter((n) => {
                const existing = noteMap.get(n.id);
                if (!existing || Boolean(n.deckId && n.deckId !== existing.deckId)) {
                    return Boolean(n.deckId) && deckIdSet.has(n.deckId);
                }
                return true;
            });

            const noteRows: unknown[][] = [];
            for (const n of validNotes) {
                const existing = noteMap.get(n.id);
                if (existing && BigInt(n.updatedAt) < existing.updatedAt) continue;
                noteUpsertedIds.add(n.id);
                const parsedPayload = typeof n.payload === "string" ? JSON.parse(n.payload) : n.payload;
                noteRows.push([
                    n.id,
                    userId,
                    n.deckId,
                    n.cardType,
                    JSON.stringify(parsedPayload),
                    n.tags ?? "",
                    Number(n.updatedAt || serverTime),
                    n.isDeleted ? true : false
                ]);
            }

            if (noteRows.length > 0) {
                await upsertBatch(
                    tx,
                    "sync_user_notes",
                    ["id", "user_id", "deck_id", "card_type", "payload", "tags", "updated_at", "is_deleted"],
                    "id, user_id",
                    noteRows
                );
            }

            const pendingPairs: Array<[string, string]> = [];
            for (const n of payload.notes) {
                if (!noteUpsertedIds.has(n.id) || !Array.isArray(n.tagIds)) continue;
                for (const clientTagId of n.tagIds) {
                    const serverTagId = tagMap[clientTagId] || clientTagId;
                    pendingPairs.push([n.id, serverTagId]);
                }
            }

            if (pendingPairs.length > 0) {
                const knownTagIds = new Set<string>(Object.values(tagMap));
                const candidateTagIds = new Set<string>();
                for (const pair of pendingPairs) {
                    if (!knownTagIds.has(pair[1])) {
                        candidateTagIds.add(pair[1]);
                    }
                }

                if (candidateTagIds.size > 0) {
                    const foundTags = await tx.syncUserTag.findMany({
                        where: { userId, id: { in: Array.from(candidateTagIds) } },
                        select: { id: true }
                    });
                    for (const tag of foundTags) {
                        knownTagIds.add(tag.id);
                    }
                }

                const pairSet = new Set<string>();
                const noteTagRows: unknown[][] = [];
                for (const pair of pendingPairs) {
                    if (!knownTagIds.has(pair[1])) continue;
                    const key = pair[0] + "|" + pair[1];
                    if (pairSet.has(key)) continue;
                    pairSet.add(key);
                    noteTagRows.push([pair[0], pair[1], userId]);
                }

                if (noteTagRows.length > 0) {
                    await tx.syncNoteTag.deleteMany({
                        where: { userId, noteId: { in: Array.from(noteUpsertedIds) } }
                    });
                    await insertBatch(
                        tx,
                        "sync_note_tags",
                        ["note_id", "tag_id", "user_id"],
                        "note_id, tag_id, user_id",
                        noteTagRows
                    );
                }
            }
        }

        if (payload.cards && payload.cards.length > 0) {
            const cardIds = payload.cards.map((c) => c.id);
            const existingCards = await tx.syncUserCard.findMany({
                where: { userId, id: { in: cardIds } },
                select: { id: true, updatedAt: true, noteId: true }
            });
            const cardMap = new Map(existingCards.map((r) => [r.id, r]));

            const noteCheckCards = payload.cards.filter((c) => {
                const existing = cardMap.get(c.id);
                return !existing || Boolean(c.noteId && c.noteId !== existing.noteId);
            });

            let noteIdSet = new Set<string>();
            if (noteCheckCards.length > 0) {
                const existingNotes = await tx.syncUserNote.findMany({
                    where: {
                        userId,
                        id: { in: noteCheckCards.map((c) => c.noteId).filter((id: any) => Boolean(id)) }
                    },
                    select: { id: true }
                });
                noteIdSet = new Set(existingNotes.map((n) => n.id));
            }

            const validCards = payload.cards.filter((c) => {
                const existing = cardMap.get(c.id);
                if (!existing || Boolean(c.noteId && c.noteId !== existing.noteId)) {
                    return Boolean(c.noteId) && noteIdSet.has(c.noteId);
                }
                return true;
            });

            const cardRows: unknown[][] = [];
            for (const c of validCards) {
                const existing = cardMap.get(c.id);
                if (existing && BigInt(c.updatedAt) < existing.updatedAt) continue;
                const dueVal = typeof c.due === "number" ? new Date(c.due) : new Date(c.due || Date.now());
                const lastReviewVal = c.lastReview ? (typeof c.lastReview === "number" ? new Date(c.lastReview) : new Date(c.lastReview)) : null;
                cardRows.push([
                    c.id,
                    userId,
                    c.noteId,
                    c.activeClozeIndex ?? 0,
                    dueVal.toISOString(),
                    c.stability ?? 0.0,
                    c.difficulty ?? 0.0,
                    c.elapsedDays ?? 0,
                    c.scheduledDays ?? 0,
                    c.reps ?? 0,
                    c.lapses ?? 0,
                    c.state ?? 0,
                    lastReviewVal ? lastReviewVal.toISOString() : null,
                    Number(c.updatedAt || serverTime),
                    c.isDeleted ? true : false
                ]);
            }

            if (cardRows.length > 0) {
                await upsertBatch(
                    tx,
                    "sync_user_cards",
                    ["id", "user_id", "note_id", "active_cloze_index", "due", "stability", "difficulty", "elapsed_days", "scheduled_days", "reps", "lapses", "state", "last_review", "updated_at", "is_deleted"],
                    "id, user_id",
                    cardRows
                );
            }
        }

        if (payload.reviewLogs && payload.reviewLogs.length > 0) {
            const logById = new Map<string, any>();
            for (const rl of payload.reviewLogs) {
                logById.set(rl.id, rl);
            }

            const existingLogs = await tx.syncUserReviewLog.findMany({
                where: { userId, id: { in: Array.from(logById.keys()) } },
                select: { id: true }
            });
            const existingLogSet = new Set(existingLogs.map((r) => r.id));
            const newLogs = Array.from(logById.values()).filter((rl) => !existingLogSet.has(rl.id));

            if (newLogs.length > 0) {
                const cardIds = Array.from(new Set(newLogs.map((rl) => rl.cardId)));
                const existingCards = await tx.syncUserCard.findMany({
                    where: { userId, id: { in: cardIds } },
                    select: { id: true }
                });
                const cardIdSet = new Set(existingCards.map((c) => c.id));
                const validLogs = newLogs.filter((rl) => cardIdSet.has(rl.cardId));

                const logRows = validLogs.map((rl) => {
                    const dueVal = typeof rl.due === "number" ? new Date(rl.due) : new Date(rl.due || Date.now());
                    const reviewVal = typeof rl.review === "number" ? new Date(rl.review) : new Date(rl.review || Date.now());
                    return [
                        rl.id,
                        userId,
                        rl.cardId,
                        rl.rating,
                        rl.state,
                        dueVal.toISOString(),
                        rl.stability,
                        rl.difficulty,
                        rl.elapsedDays,
                        rl.lastElapsedDays ?? 0,
                        rl.scheduledDays,
                        rl.learningSteps ?? 0,
                        reviewVal.toISOString(),
                        rl.reviewDuration ?? 0,
                        Number(rl.updatedAt || serverTime)
                    ];
                });

                if (logRows.length > 0) {
                    await insertBatch(
                        tx,
                        "sync_user_review_logs",
                        ["id", "user_id", "card_id", "rating", "state", "due", "stability", "difficulty", "elapsed_days", "last_elapsed_days", "scheduled_days", "learning_steps", "review", "review_duration", "updated_at"],
                        "id, user_id",
                        logRows
                    );
                }
            }
        }
    }, {
        maxWait: 60000,
        timeout: 600000
    });

    return {
        serverTime,
        tagMap
    };
}

export async function processSyncPull(userId: string, entity: string, cursor?: string, limit: number = 500) {
    const serverTime = Date.now();
    let cursorUpdatedAt: bigint = BigInt(0);
    let cursorId: string = "";

    if (cursor && cursor.includes("_")) {
        const parts = cursor.split("_");
        if (parts[0]) {
            cursorUpdatedAt = BigInt(parts[0]);
        }
        cursorId = parts.slice(1).join("_");
    }

    const whereBase: any = {
        userId,
        OR: cursorId
            ? [
                { updatedAt: { gt: cursorUpdatedAt } },
                {
                    updatedAt: cursorUpdatedAt,
                    id: { gt: cursorId }
                }
            ]
            : [{ updatedAt: { gt: cursorUpdatedAt } }]
    };

    const takeLimit = limit + 1;
    let fetchedRows: any[] = [];

    switch (entity) {
        case "settings": {
            const row = await prisma.syncUserSettings.findUnique({
                where: { userId }
            });
            if (row && (!cursor || row.updatedAt > cursorUpdatedAt)) {
                fetchedRows = [{
                    userId: row.userId,
                    interfaceLanguage: row.interfaceLanguage,
                    aiAssistantEnabled: row.aiAssistantEnabled,
                    studyReminderEnabled: row.studyReminderEnabled,
                    studyReminderTime: row.studyReminderTime,
                    dailyGoalCards: row.dailyGoalCards,
                    achievementBadges: row.achievementBadges,
                    theme: row.theme,
                    textSize: row.textSize,
                    updatedAt: Number(row.updatedAt)
                }];
            }
            return {
                serverTime,
                nextCursor: row ? `${row.updatedAt}_${row.userId}` : cursor || "",
                done: true,
                rows: fetchedRows
            };
        }
        case "decks": {
            fetchedRows = await prisma.syncUserDeck.findMany({
                where: whereBase,
                orderBy: [{ updatedAt: "asc" }, { id: "asc" }],
                take: takeLimit
            });
            break;
        }
        case "deckOptions": {
            const optionsWhere: any = {
                userId,
                OR: cursorId
                    ? [
                        { updatedAt: { gt: cursorUpdatedAt } },
                        {
                            updatedAt: cursorUpdatedAt,
                            deckId: { gt: cursorId }
                        }
                    ]
                    : [{ updatedAt: { gt: cursorUpdatedAt } }]
            };
            fetchedRows = await prisma.syncUserDeckOptions.findMany({
                where: optionsWhere,
                orderBy: [{ updatedAt: "asc" }, { deckId: "asc" }],
                take: takeLimit
            });
            break;
        }
        case "tags": {
            fetchedRows = await prisma.syncUserTag.findMany({
                where: whereBase,
                orderBy: [{ updatedAt: "asc" }, { id: "asc" }],
                take: takeLimit
            });
            break;
        }
        case "notes": {
            fetchedRows = await prisma.syncUserNote.findMany({
                where: whereBase,
                orderBy: [{ updatedAt: "asc" }, { id: "asc" }],
                include: {
                    syncNoteTags: {
                        select: { tagId: true }
                    }
                },
                take: takeLimit
            });
            break;
        }
        case "cards": {
            fetchedRows = await prisma.syncUserCard.findMany({
                where: whereBase,
                orderBy: [{ updatedAt: "asc" }, { id: "asc" }],
                take: takeLimit
            });
            break;
        }
        case "reviewLogs": {
            fetchedRows = await prisma.syncUserReviewLog.findMany({
                where: whereBase,
                orderBy: [{ updatedAt: "asc" }, { id: "asc" }],
                take: takeLimit
            });
            break;
        }
        default:
            throw new Error(`Unsupported entity: ${entity}`);
    }

    const hasMore = fetchedRows.length > limit;
    if (hasMore) {
        fetchedRows.pop();
    }

    const lastItem = fetchedRows.length > 0 ? fetchedRows[fetchedRows.length - 1] : null;
    const nextKeyId = lastItem ? (lastItem.id || lastItem.deckId || "") : "";
    const nextCursor = lastItem ? `${lastItem.updatedAt}_${nextKeyId}` : cursor || "";

    const rows = fetchedRows.map((r) => {
        const item: any = { ...r };
        item.updatedAt = Number(item.updatedAt);
        if (item.due instanceof Date) item.due = item.due.getTime();
        if (item.review instanceof Date) item.review = item.review.getTime();
        if (item.lastReview instanceof Date) item.lastReview = item.lastReview.getTime();
        if (item.syncNoteTags) {
            item.tagIds = item.syncNoteTags.map((t: any) => t.tagId);
            delete item.syncNoteTags;
        }
        return item;
    });

    return {
        serverTime,
        nextCursor,
        done: !hasMore,
        rows
    };
}