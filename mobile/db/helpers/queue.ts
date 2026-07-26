import { SQLiteDatabase } from "expo-sqlite";
import { State } from "ts-fsrs";
import { Card } from "../../types";
import { getCardsLocal } from "./cards";
import { getDecksLocal, getDeckOptionsLocal } from "./decks";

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

    const options = await getDeckOptionsLocal(db, deckId);
    const studied = await getStudiedTodayCountsLocal(db, deckId, rolloverHour);

    const rolloverTs = getRolloverTimestamp(new Date(), rolloverHour);
    const endRolloverTs = rolloverTs + 24 * 60 * 60 * 1000 - 1;
    const now = Date.now();

    const learningCards: Card[] = [];
    const reviewCards: Card[] = [];
    const newCards: Card[] = [];

    for (const card of deckCards) {
        if (card.state === State.Learning || card.state === State.Relearning) {
            learningCards.push(card);
        } else if (card.state === State.Review) {
            if (card.due.getTime() <= endRolloverTs) {
                reviewCards.push(card);
            }
        } else if (card.state === State.New) {
            newCards.push(card);
        }
    }

    reviewCards.sort((a, b) => a.due.getTime() - b.due.getTime());

    const maxReviewsCapacity = Math.max(0, options.reviewsPerDay - studied.reviewStudied);
    const selectedReviews = reviewCards.slice(0, maxReviewsCapacity);

    let maxNewAllowed = options.newCardsPerDay;
    if (!options.newCardsIgnoreReviewLimit) {
        maxNewAllowed = Math.min(options.newCardsPerDay, maxReviewsCapacity);
    }
    const maxNewCapacity = Math.max(0, maxNewAllowed - studied.newStudied);
    const selectedNew = newCards.slice(0, maxNewCapacity);

    const queue = [...learningCards, ...selectedReviews, ...selectedNew];

    const dueToday = learningCards.length + selectedReviews.length + selectedNew.length;
    const estimatedTimeSeconds = dueToday * 8;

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
