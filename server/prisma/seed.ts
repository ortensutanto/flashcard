import prisma from "../src/lib/prisma.js";

async function main() {
    console.log("Seeding shared decks...");

    const existingCount = await prisma.publicDeck.count();
    if (existingCount > 0) {
        console.log("Database already contains shared decks. Skipping seed.");
        return;
    }

    await prisma.publicDeck.create({
        data: {
            title: "Spanish Basic Vocabulary",
            description: "Essential Spanish words and basic phrases for beginners covering everyday objects, greetings, and common expressions.",
            downloadsCount: 1420,
            likesCount: 184,
            dislikesCount: 12,
            fileSizeMb: 1.25,
            tags: ["spanish", "languages", "vocabulary"],
            publicCards: {
                create: [
                    {
                        cardType: "qna",
                        payload: { front: "Hello", back: "Hola" }
                    },
                    {
                        cardType: "qna",
                        payload: { front: "Goodbye", back: "Adiós" }
                    },
                    {
                        cardType: "qna",
                        payload: { front: "Thank you very much", back: "Muchas gracias" }
                    },
                    {
                        cardType: "qna",
                        payload: { front: "Please", back: "Por favor" }
                    },
                    {
                        cardType: "qna",
                        payload: { front: "Where is the bathroom?", back: "¿Dónde está el baño?" }
                    }
                ]
            }
        }
    });

    await prisma.publicDeck.create({
        data: {
            title: "Japanese N5 Kanji Master",
            description: "Complete list of 100 essential N5 level Japanese Kanji with kunyomi, onyomi, and stroke order practice cards.",
            downloadsCount: 890,
            likesCount: 95,
            dislikesCount: 5,
            fileSizeMb: 3.40,
            tags: ["japanese", "kanji", "jlpt-n5"],
            publicCards: {
                create: [
                    {
                        cardType: "qna",
                        payload: { front: "日 (Kunyomi / Onyomi)", back: "ひ / にち (Sun / Day)" }
                    },
                    {
                        cardType: "qna",
                        payload: { front: "月 (Kunyomi / Onyomi)", back: "つき / げつ (Moon / Month)" }
                    },
                    {
                        cardType: "qna",
                        payload: { front: "水 (Kunyomi / Onyomi)", back: "みず / すい (Water)" }
                    },
                    {
                        cardType: "qna",
                        payload: { front: "火 (Kunyomi / Onyomi)", back: "ひ / か (Fire)" }
                    }
                ]
            }
        }
    });

    await prisma.publicDeck.create({
        data: {
            title: "Human Anatomy - Skeletal System",
            description: "Comprehensive medical deck covering 206 bones in the human body, key anatomical terminology, and joint classifications.",
            downloadsCount: 540,
            likesCount: 68,
            dislikesCount: 3,
            fileSizeMb: 5.10,
            tags: ["biology", "anatomy", "medical"],
            publicCards: {
                create: [
                    {
                        cardType: "qna",
                        payload: { front: "What is the longest bone in the human body?", back: "Femur (Thigh bone)" }
                    },
                    {
                        cardType: "qna",
                        payload: { front: "How many vertebrae compose the cervical spine?", back: "7 vertebrae (C1-C7)" }
                    },
                    {
                        cardType: "qna",
                        payload: { front: "What type of joint is the shoulder joint?", back: "Ball-and-socket joint (Glenohumeral joint)" }
                    }
                ]
            }
        }
    });

    console.log("Seeding completed successfully!");
}

main()
    .catch((e) => {
        console.error("Seeding error:", e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
