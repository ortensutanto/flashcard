import prisma from "../lib/prisma.js";

export type CardType = 'QNA' | 'CLOZE' | 'IMAGE_OCCLUSION';

export async function createCard(type: CardType, data: { front: string; back?: string; occlusionBoxes?: string[] }) {
    if (type === 'IMAGE_OCCLUSION') {
        return prisma.card.create({
            data: {
                type,
                front: data.front,
                occlusionBoxes: {
                    create: (data.occlusionBoxes || []).map((points) => ({ points }))
                }
            },
            include: { occlusionBoxes: true }
        });
    }

    return prisma.card.create({
        data: {
            type,
            front: data.front,
            back: data.back ?? null,
        }
    });
}
