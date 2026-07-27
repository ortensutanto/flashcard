import { SQLiteDatabase } from "expo-sqlite";
import { State } from "ts-fsrs";
import { Card } from "../../types";
import { getCardsLocal } from "./cards";
import { getDecksLocal, getDeckOptionsLocal } from "./decks";
import { getCustomStudyCardsFromDbLocal } from "./custom-study";

export interface DeckCounts {
    newCount: number;
    learningCount: number;
    reviewCount: number;
    dueToday: number;
    studiedToday: number;
    estimatedTimeSeconds: number;
}

export function getRolloverTimestamp(now: Date = new Date(), rolloverHour: number = 4): number {
    const d = new Date(now);
    if (d.getHours() < rolloverHour) {
        d.setDate(d.getDate() - 1);
    }
    d.setHours(rolloverHour, 0, 0, 0);
    return d.getTime();
}

export async function getStudiedTodayCountsLocal(
    db: SQLiteDatabase,
    deckId: string,
    rolloverHour: number = 4
): Promise<{ studiedTotal: number; newStudied: number; reviewStudied: number }> {
    const rolloverTs = getRolloverTimestamp(new Date(), rolloverHour);

    const rows = await db.getAllAsync<any>(
        "SELECT rl.state AS review_state FROM review_logs rl " +
        "JOIN cards c ON rl.card_id = c.id " +
        "JOIN notes n ON c.note_id = n.id " +
        "WHERE (n.deck_id = ? OR n.deck_id = (SELECT title FROM decks WHERE id = ?)) " +
        "AND rl.review >= ?",
        [deckId, deckId, rolloverTs]
    );

    let newStudied = 0;
    let reviewStudied = 0;

    for (const r of rows) {
        if (r.review_state === State.New) {
            newStudied++;
        } else if (r.review_state === State.Review) {
            reviewStudied++;
        }
    }

    return {
        studiedTotal: rows.length,
        newStudied,
        reviewStudied
    };
}

export async function getDeckQueueLocal(
    db: SQLiteDatabase,
    deckId: string,
    rolloverHour: number = 4
): Promise<{ queue: Card[]; counts: DeckCounts }> {
    if (deckId === "custom_study_deck") {
        const deckCards = await getCustomStudyCardsFromDbLocal(db);
        let newCount = 0;
        let reviewCount = 0;
        let learningCount = 0;
        for (const c of deckCards) {
            if (c.state === State.New) newCount++;
            else if (c.state === State.Review) reviewCount++;
            else learningCount++;
        }
        return {
            queue: deckCards,
            counts: {
                newCount,
                learningCount,
                reviewCount,
                dueToday: deckCards.length,
                studiedToday: 0,
                estimatedTimeSeconds: deckCards.length * 8
            }
        };
    }

    const allDecks = await getDecksLocal(db);
    const targetDeck = allDecks.find((d) => d.id === deckId || d.title === deckId);
    const resolvedDeckId = targetDeck ? targetDeck.id : deckId;
    const validIds = new Set<string>([resolvedDeckId]);
    if (targetDeck) {
        validIds.add(targetDeck.title);
    }

    const allCards = await getCardsLocal(db);
    const deckCards = allCards.filter((c) => validIds.has(c.deckId));

    const options = await getDeckOptionsLocal(db, resolvedDeckId);
    const studied = await getStudiedTodayCountsLocal(db, resolvedDeckId, rolloverHour);

    const rolloverTs = getRolloverTimestamp(new Date(), rolloverHour);
    const endRolloverTs = rolloverTs + 24 * 60 * 60 * 1000 - 1;

    const learningCards: Card[] = [];
    const reviewCards: Card[] = [];
    const newCards: Card[] = [];

    for (const card of deckCards) {
        if (card.state === State.Learning || card.state === State.Relearning) {
            learningCards.push(card);
        } else if (card.state === State.Review) {
            if ((options.extraReviewToday && options.extraReviewToday > 0) || card.due.getTime() <= endRolloverTs) {
                reviewCards.push(card);
            }
        } else if (card.state === State.New) {
            newCards.push(card);
        }
    }

    reviewCards.sort((a, b) => a.due.getTime() - b.due.getTime());

    const totalReviewsAllowed = options.reviewsPerDay + (options.extraReviewToday || 0);
    const maxReviewsCapacity = Math.max(0, totalReviewsAllowed - studied.reviewStudied);
    const selectedReviews = reviewCards.slice(0, maxReviewsCapacity);

    const baseNewAllowed = options.newCardsIgnoreReviewLimit
        ? options.newCardsPerDay
        : Math.min(options.newCardsPerDay, maxReviewsCapacity);
    const totalNewAllowed = baseNewAllowed + (options.extraNewToday || 0);
    const maxNewCapacity = Math.max(0, totalNewAllowed - studied.newStudied);
    const selectedNew = newCards.slice(0, maxNewCapacity);

    const queue = [...learningCards, ...selectedReviews, ...selectedNew];

    const dueToday = learningCards.length + selectedReviews.length + selectedNew.length;
    const estimatedTimeSeconds = dueToday * 8;

    console.log("[CUSTOM_STUDY_LOG] getDeckQueueLocal summary", {
        deckId,
        resolvedDeckId,
        deckCardsTotal: deckCards.length,
        learningCount: learningCards.length,
        reviewCardsFound: reviewCards.length,
        newCardsFound: newCards.length,
        options,
        studied,
        totalReviewsAllowed,
        maxReviewsCapacity,
        selectedReviewsCount: selectedReviews.length,
        baseNewAllowed,
        totalNewAllowed,
        maxNewCapacity,
        selectedNewCount: selectedNew.length,
        finalQueueLength: queue.length
    });

    return {
        queue,
        counts: {
            newCount: selectedNew.length,
            learningCount: learningCards.length,
            reviewCount: selectedReviews.length,
            dueToday,
            studiedToday: studied.studiedTotal,
            estimatedTimeSeconds
        }
    };
}
