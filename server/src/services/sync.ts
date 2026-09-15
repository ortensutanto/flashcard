import prisma from "../lib/prisma.js";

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
            for (const d of payload.decks) {
                const existing = await tx.syncUserDeck.findUnique({
                    where: { id_userId: { id: d.id, userId } }
                });

                if (!existing || BigInt(d.updatedAt) >= existing.updatedAt) {
                    await tx.syncUserDeck.upsert({
                        where: { id_userId: { id: d.id, userId } },
                        create: {
                            id: d.id,
                            userId,
                            title: d.title,
                            description: d.description ?? null,
                            updatedAt: BigInt(d.updatedAt || serverTime),
                            isDeleted: Boolean(d.isDeleted)
                        },
                        update: {
                            title: d.title,
                            description: d.description ?? null,
                            updatedAt: BigInt(d.updatedAt || serverTime),
                            isDeleted: Boolean(d.isDeleted)
                        }
                    });
                }
            }
        }

        if (payload.deckOptions && payload.deckOptions.length > 0) {
            for (const opt of payload.deckOptions) {
                const existing = await tx.syncUserDeckOptions.findUnique({
                    where: { deckId_userId: { deckId: opt.deckId, userId } }
                });

                if (!existing) {
                    const deckExists = await tx.syncUserDeck.findUnique({
                        where: { id_userId: { id: opt.deckId, userId } }
                    });
                    if (!deckExists) continue;
                }

                if (!existing || BigInt(opt.updatedAt) >= existing.updatedAt) {
                    await tx.syncUserDeckOptions.upsert({
                        where: { deckId_userId: { deckId: opt.deckId, userId } },
                        create: {
                            deckId: opt.deckId,
                            userId,
                            newCardsPerDay: opt.newCardsPerDay ?? 20,
                            reviewsPerDay: opt.reviewsPerDay ?? 200,
                            newCardsIgnoreReviewLimit: Boolean(opt.newCardsIgnoreReviewLimit),
                            updatedAt: BigInt(opt.updatedAt || serverTime),
                            isDeleted: Boolean(opt.isDeleted)
                        },
                        update: {
                            newCardsPerDay: opt.newCardsPerDay,
                            reviewsPerDay: opt.reviewsPerDay,
                            newCardsIgnoreReviewLimit: Boolean(opt.newCardsIgnoreReviewLimit),
                            updatedAt: BigInt(opt.updatedAt || serverTime),
                            isDeleted: Boolean(opt.isDeleted)
                        }
                    });
                }
            }
        }

        if (payload.tags && payload.tags.length > 0) {
            for (const t of payload.tags) {
                const existingByName = await tx.syncUserTag.findUnique({
                    where: { userId_name: { userId, name: t.name } }
                });

                if (existingByName) {
                    tagMap[t.id] = existingByName.id;
                    if (BigInt(t.updatedAt) >= existingByName.updatedAt) {
                        await tx.syncUserTag.update({
                            where: { id_userId: { id: existingByName.id, userId } },
                            data: {
                                isDeleted: Boolean(t.isDeleted),
                                updatedAt: BigInt(t.updatedAt || serverTime)
                            }
                        });
                    }
                } else {
                    tagMap[t.id] = t.id;
                    await tx.syncUserTag.upsert({
                        where: { id_userId: { id: t.id, userId } },
                        create: {
                            id: t.id,
                            userId,
                            name: t.name,
                            updatedAt: BigInt(t.updatedAt || serverTime),
                            isDeleted: Boolean(t.isDeleted)
                        },
                        update: {
                            name: t.name,
                            updatedAt: BigInt(t.updatedAt || serverTime),
                            isDeleted: Boolean(t.isDeleted)
                        }
                    });
                }
            }
        }

        if (payload.notes && payload.notes.length > 0) {
            for (const n of payload.notes) {
                const existing = await tx.syncUserNote.findUnique({
                    where: { id_userId: { id: n.id, userId } }
                });

                if (!existing || (n.deckId && n.deckId !== existing.deckId)) {
                    const deckExists = await tx.syncUserDeck.findUnique({
                        where: { id_userId: { id: n.deckId, userId } }
                    });
                    if (!deckExists) continue;
                }

                if (!existing || BigInt(n.updatedAt) >= existing.updatedAt) {
                    const parsedPayload = typeof n.payload === "string" ? JSON.parse(n.payload) : n.payload;
                    await tx.syncUserNote.upsert({
                        where: { id_userId: { id: n.id, userId } },
                        create: {
                            id: n.id,
                            userId,
                            deckId: n.deckId,
                            cardType: n.cardType,
                            payload: parsedPayload,
                            tags: n.tags ?? "",
                            updatedAt: BigInt(n.updatedAt || serverTime),
                            isDeleted: Boolean(n.isDeleted)
                        },
                        update: {
                            deckId: n.deckId,
                            cardType: n.cardType,
                            payload: parsedPayload,
                            tags: n.tags ?? "",
                            updatedAt: BigInt(n.updatedAt || serverTime),
                            isDeleted: Boolean(n.isDeleted)
                        }
                    });

                    if (Array.isArray(n.tagIds)) {
                        await tx.syncNoteTag.deleteMany({
                            where: { noteId: n.id, userId }
                        });

                        for (const clientTagId of n.tagIds) {
                            const actualTagId = tagMap[clientTagId] || clientTagId;
                            try {
                                await tx.syncNoteTag.create({
                                    data: {
                                        noteId: n.id,
                                        tagId: actualTagId,
                                        userId
                                    }
                                });
                            } catch (e) {}
                        }
                    }
                }
            }
        }

        if (payload.cards && payload.cards.length > 0) {
            for (const c of payload.cards) {
                const existing = await tx.syncUserCard.findUnique({
                    where: { id_userId: { id: c.id, userId } }
                });

                if (!existing || (c.noteId && c.noteId !== existing.noteId)) {
                    const noteExists = await tx.syncUserNote.findUnique({
                        where: { id_userId: { id: c.noteId, userId } }
                    });
                    if (!noteExists) continue;
                }

                if (!existing || BigInt(c.updatedAt) >= existing.updatedAt) {
                    const dueVal = typeof c.due === "number" ? new Date(c.due) : new Date(c.due || Date.now());
                    const lastReviewVal = c.lastReview ? (typeof c.lastReview === "number" ? new Date(c.lastReview) : new Date(c.lastReview)) : null;

                    await tx.syncUserCard.upsert({
                        where: { id_userId: { id: c.id, userId } },
                        create: {
                            id: c.id,
                            userId,
                            noteId: c.noteId,
                            activeClozeIndex: c.activeClozeIndex ?? 0,
                            due: dueVal,
                            stability: c.stability ?? 0.0,
                            difficulty: c.difficulty ?? 0.0,
                            elapsedDays: c.elapsedDays ?? 0,
                            scheduledDays: c.scheduledDays ?? 0,
                            reps: c.reps ?? 0,
                            lapses: c.lapses ?? 0,
                            state: c.state ?? 0,
                            lastReview: lastReviewVal,
                            updatedAt: BigInt(c.updatedAt || serverTime),
                            isDeleted: Boolean(c.isDeleted)
                        },
                        update: {
                            noteId: c.noteId,
                            activeClozeIndex: c.activeClozeIndex,
                            due: dueVal,
                            stability: c.stability,
                            difficulty: c.difficulty,
                            elapsedDays: c.elapsedDays,
                            scheduledDays: c.scheduledDays,
                            reps: c.reps,
                            lapses: c.lapses,
                            state: c.state,
                            lastReview: lastReviewVal,
                            updatedAt: BigInt(c.updatedAt || serverTime),
                            isDeleted: Boolean(c.isDeleted)
                        }
                    });
                }
            }
        }

        if (payload.reviewLogs && payload.reviewLogs.length > 0) {
            for (const rl of payload.reviewLogs) {
                const existing = await tx.syncUserReviewLog.findUnique({
                    where: { id_userId: { id: rl.id, userId } }
                });

                if (!existing) {
                    const cardExists = await tx.syncUserCard.findUnique({
                        where: { id_userId: { id: rl.cardId, userId } }
                    });
                    if (!cardExists) continue;

                    const dueVal = typeof rl.due === "number" ? new Date(rl.due) : new Date(rl.due || Date.now());
                    const reviewVal = typeof rl.review === "number" ? new Date(rl.review) : new Date(rl.review || Date.now());

                    await tx.syncUserReviewLog.create({
                        data: {
                            id: rl.id,
                            userId,
                            cardId: rl.cardId,
                            rating: rl.rating,
                            state: rl.state,
                            due: dueVal,
                            stability: rl.stability,
                            difficulty: rl.difficulty,
                            elapsedDays: rl.elapsedDays,
                            lastElapsedDays: rl.lastElapsedDays ?? 0,
                            scheduledDays: rl.scheduledDays,
                            learningSteps: rl.learningSteps ?? 0,
                            review: reviewVal,
                            reviewDuration: rl.reviewDuration ?? 0,
                            updatedAt: BigInt(rl.updatedAt || serverTime)
                        }
                    });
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
