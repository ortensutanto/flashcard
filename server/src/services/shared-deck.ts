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

export async function getPublicDeckById(id: string) {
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

export async function recordDeckReaction(id: string, reactionType: "like" | "dislike", ipAddress?: string) {
    if (reactionType === "like") {
        await prisma.publicDeck.update({
            where: { id },
            data: { likesCount: { increment: 1 } }
        });
    } else {
        await prisma.publicDeck.update({
            where: { id },
            data: { dislikesCount: { increment: 1 } }
        });
    }

    if (ipAddress) {
        await prisma.publicDeckReaction.create({
            data: {
                publicDeckId: id,
                reactionType,
                ipAddress
            }
        });
    }
}
