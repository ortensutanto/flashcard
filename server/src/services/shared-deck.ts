import prisma from "../lib/prisma.js";

export interface SharedDeckCreateInput {
    title: string;
    description?: string;
    cards: Array<{
        cardType?: string;
        payload: any;
    }>;
    authorId?: string;
}

export const DECK_TITLE_MAX_LENGTH = 255;
export const DECK_DESCRIPTION_MAX_LENGTH = 5000;

export class SharedDeckRequestError extends Error {
    status: number;

    constructor(message: string, status: number) {
        super(message);
        this.status = status;
    }
}

export function normalizeDeckTitle(title: unknown): string {
    if (typeof title !== "string") {
        throw new SharedDeckRequestError("Title is required", 400);
    }

    const trimmed = title.trim();
    if (trimmed.length === 0) {
        throw new SharedDeckRequestError("Title cannot be empty", 400);
    }
    if (trimmed.length > DECK_TITLE_MAX_LENGTH) {
        throw new SharedDeckRequestError(`Title cannot exceed ${DECK_TITLE_MAX_LENGTH} characters`, 400);
    }

    return trimmed;
}

export function normalizeDeckDescription(description: unknown): string {
    if (description === undefined || description === null) {
        return "";
    }
    if (typeof description !== "string") {
        throw new SharedDeckRequestError("Description must be a string", 400);
    }

    const trimmed = description.trim();
    if (trimmed.length > DECK_DESCRIPTION_MAX_LENGTH) {
        throw new SharedDeckRequestError(`Description cannot exceed ${DECK_DESCRIPTION_MAX_LENGTH} characters`, 400);
    }

    return trimmed;
}

export async function findAuthorDeckByTitle(authorId: string, title: string) {
    return prisma.publicDeck.findFirst({
        where: {
            authorId,
            title: { equals: title, mode: "insensitive" }
        },
        orderBy: { createdAt: "desc" }
    });
}

export async function updatePublicDeckMetadata(id: string, userId: string, title: unknown, description: unknown) {
    const normalizedTitle = normalizeDeckTitle(title);
    const normalizedDescription = normalizeDeckDescription(description);

    const deck = await prisma.publicDeck.findUnique({ where: { id } });

    if (!deck) {
        throw new SharedDeckRequestError("Shared deck not found", 404);
    }
    if (!deck.authorId) {
        throw new SharedDeckRequestError("Only the author can edit this shared deck", 403);
    }
    if (deck.authorId !== userId) {
        throw new SharedDeckRequestError("Only the author can edit this shared deck", 403);
    }

    const updated = await prisma.publicDeck.update({
        where: { id },
        data: {
            title: normalizedTitle,
            description: normalizedDescription
        },
        include: {
            _count: { select: { publicCards: true } }
        }
    });

    return {
        id: updated.id,
        title: updated.title,
        description: updated.description || "",
        downloadsCount: updated.downloadsCount,
        cardCount: updated._count.publicCards
    };
}

export async function searchPublicDecks(query: string = "", page: number = 1, limit: number = 20) {
    const skip = (page - 1) * limit;

    const whereCondition = query.trim()
        ? {
              OR: [
                  { title: { contains: query, mode: "insensitive" as const } },
                  { description: { contains: query, mode: "insensitive" as const } }
              ]
          }
        : {};

    const [decks, total] = await Promise.all([
        prisma.publicDeck.findMany({
            where: whereCondition,
            include: {
                _count: {
                    select: { publicCards: true }
                }
            },
            orderBy: { createdAt: "desc" },
            skip,
            take: limit
        }),
        prisma.publicDeck.count({ where: whereCondition })
    ]);

    return {
        total,
        page,
        limit,
        decks: decks.map((d) => ({
            id: d.id,
            title: d.title,
            description: d.description || "",
            downloadCount: d.downloadsCount,
            likes: d.likesCount,
            dislikes: d.dislikesCount,
            fileSizeMb: d.fileSizeMb,
            cardCount: d._count.publicCards,
            createdAt: d.createdAt
        }))
    };
}

export async function getPublicDeckById(id: string, userId?: string) {
    const deck = await prisma.publicDeck.findUnique({
        where: { id },
        include: {
            publicCards: {
                select: {
                    id: true,
                    cardType: true,
                    payload: true
                }
            },
            author: {
                select: {
                    id: true,
                    displayName: true,
                    email: true
                }
            }
        }
    });

    if (!deck) return null;

    let userReaction: "like" | "dislike" | null = null;
    if (userId) {
        const reaction = await prisma.publicDeckReaction.findFirst({
            where: {
                publicDeckId: id,
                userId
            }
        });
        if (reaction) {
            userReaction = reaction.reactionType as "like" | "dislike";
        }
    }

    return {
        id: deck.id,
        title: deck.title,
        description: deck.description || "",
        author: deck.author?.displayName || deck.author?.email || "Anonymous",
        downloadCount: deck.downloadsCount,
        likes: deck.likesCount,
        dislikes: deck.dislikesCount,
        fileSizeMb: deck.fileSizeMb,
        cardCount: deck.publicCards.length,
        sampleCards: deck.publicCards.map((c) => ({
            id: c.id,
            cardType: c.cardType,
            payload: c.payload
        })),
        userReaction,
        createdAt: deck.createdAt
    };
}

export async function createPublicDeck(input: SharedDeckCreateInput) {
    const payloadSize = JSON.stringify(input.cards).length;
    const fileSizeMb = parseFloat((payloadSize / (1024 * 1024)).toFixed(2));

    const newDeck = await prisma.publicDeck.create({
        data: {
            title: input.title,
            description: input.description || "",
            authorId: input.authorId || null,
            fileSizeMb,
            publicCards: {
                create: input.cards.map((c) => ({
                    cardType: c.cardType || "qna",
                    payload: c.payload
                }))
            }
        },
        include: {
            publicCards: true
        }
    });

    return {
        id: newDeck.id,
        title: newDeck.title,
        description: newDeck.description,
        downloadCount: newDeck.downloadsCount,
        cardCount: newDeck.publicCards.length,
        fileSizeMb: newDeck.fileSizeMb
    };
}

export async function incrementDownloadCount(id: string) {
    const updated = await prisma.publicDeck.update({
        where: { id },
        data: {
            downloadsCount: { increment: 1 }
        }
    });
    return updated.downloadsCount;
}

export async function recordDeckReaction(id: string, reactionType: "like" | "dislike", userId: string) {
    if (!userId) {
        throw new Error("Authentication required to rate shared decks");
    }

    // Explicit maxWait/timeout: without options Prisma uses its default interactive
    // transaction timeout (5000 ms), which surfaces as "Transaction API error: A ...
    // cannot be executed on an expired transaction".
    return await prisma.$transaction(async (tx) => {
        const deck = await tx.publicDeck.findUnique({
            where: { id }
        });

        if (!deck) {
            throw new Error("Shared deck not found");
        }

        const existingReaction = await tx.publicDeckReaction.findFirst({
            where: {
                publicDeckId: id,
                userId
            }
        });

        if (existingReaction) {
            if (existingReaction.reactionType === reactionType) {
                await tx.publicDeckReaction.delete({
                    where: { id: existingReaction.id }
                });

                const updateData = reactionType === "like"
                    ? { likesCount: Math.max(0, deck.likesCount - 1) }
                    : { dislikesCount: Math.max(0, deck.dislikesCount - 1) };

                const updatedDeck = await tx.publicDeck.update({
                    where: { id },
                    data: updateData
                });

                return { userReaction: null, likes: updatedDeck.likesCount, dislikes: updatedDeck.dislikesCount };
            } else {
                await tx.publicDeckReaction.update({
                    where: { id: existingReaction.id },
                    data: { reactionType }
                });

                const updateData = reactionType === "like"
                    ? { likesCount: deck.likesCount + 1, dislikesCount: Math.max(0, deck.dislikesCount - 1) }
                    : { likesCount: Math.max(0, deck.likesCount - 1), dislikesCount: deck.dislikesCount + 1 };

                const updatedDeck = await tx.publicDeck.update({
                    where: { id },
                    data: updateData
                });

                return { userReaction: reactionType, likes: updatedDeck.likesCount, dislikes: updatedDeck.dislikesCount };
            }
        } else {
            await tx.publicDeckReaction.create({
                data: {
                    publicDeckId: id,
                    reactionType,
                    userId
                }
            });

            const updateData = reactionType === "like"
                ? { likesCount: deck.likesCount + 1 }
                : { dislikesCount: deck.dislikesCount + 1 };

            const updatedDeck = await tx.publicDeck.update({
                where: { id },
                data: updateData
            });

            return { userReaction: reactionType, likes: updatedDeck.likesCount, dislikes: updatedDeck.dislikesCount };
        }
    }, {
        maxWait: 5000,
        timeout: 10000
    });
}
