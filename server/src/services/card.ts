import prisma from "../lib/prisma.js";
import crypto from "crypto";

export type CardType = "QNA" | "CLOZE" | "IMAGE_OCCLUSION";

export async function createCard(type: CardType, data: { 
    id?: string;
    userId?: string;
    deckId?: string;
    front: string; 
    back?: string; 
    occlusionBoxes?: any[];
    tags?: string;
}) {
    const id = data.id ?? crypto.randomUUID();
    const userId = data.userId ?? "00000000-0000-0000-0000-000000000000";
    const deckId = data.deckId ?? "00000000-0000-0000-0000-000000000001";

    await prisma.syncUserDeck.upsert({
        where: {
            id_userId: { id: deckId, userId }
        },
        create: {
            id: deckId,
            userId,
            title: "Default Deck",
            updatedAt: BigInt(Date.now()),
            isDeleted: false
        },
        update: {}
    });

    let payload: any = {};
    if (type === "QNA") {
        payload = { front: data.front, back: data.back ?? "" };
    } else if (type === "CLOZE") {
        payload = { text: data.front };
    } else if (type === "IMAGE_OCCLUSION") {
        payload = { 
            imageUri: data.front, 
            imageWidth: 800, 
            imageHeight: 600, 
            boxes: data.occlusionBoxes ?? [] 
        };
    }

    const noteId = crypto.randomUUID();
    await prisma.syncUserNote.create({
        data: {
            id: noteId,
            userId,
            deckId,
            cardType: type,
            payload,
            tags: data.tags ?? "",
            updatedAt: BigInt(Date.now()),
            isDeleted: false
        }
    });

    const card = await prisma.syncUserCard.create({
        data: {
            id,
            userId,
            noteId,
            activeClozeIndex: 0,
            due: new Date(),
            stability: 1.0,
            difficulty: 1.0,
            elapsedDays: 0,
            scheduledDays: 0,
            reps: 0,
            lapses: 0,
            state: 0,
            lastReview: null,
            updatedAt: BigInt(Date.now()),
            isDeleted: false
        }
    });

    return {
        ...card,
        updatedAt: Number(card.updatedAt)
    };
}
