import { SQLiteDatabase } from "expo-sqlite";
import { State } from "ts-fsrs";
import { Card } from "../../types";
import { getCardsLocal } from "./cards";
import { getDecksLocal, getDeckOptionsLocal } from "./decks";
import { getCustomStudyCardsFromDbLocal } from "./custom-study";
import {
    getRolloverTimestamp,
    getDayCutoffHours,
    getCardSortOrder,
    CardSortOrder
} from "./rollover";

export { getRolloverTimestamp, CardSortOrder };

export interface DeckCounts {
    newCount: number;
    learningCount: number;
    reviewCount: number;
    dueToday: number;
    studiedToday: number;
    estimatedTimeSeconds: number;
}

export interface DueSelection {
    learningCards: Card[];
    reviewCards: Card[];
    newCards: Card[];
    learningCount: number;
    reviewCount: number;
    newCount: number;
    dueToday: number;
}

export interface GlobalDueCounts {
    remainingDueToday: number;
    studiedToday: number;
    totalDueToday: number;
}

export interface StudiedToday {
    studiedTotal: number;
    newStudied: number;
    reviewStudied: number;
}

export function selectDueCards(input: {
    cards: Card[];
    newCardsPerDay: number;
    reviewsPerDay: number;
    newCardsIgnoreReviewLimit: boolean;
    extraNewToday: number;
    extraReviewToday: number;
    studied: StudiedToday;
    endRolloverTs: number;
    reviewSort?: (a: Card, b: Card) => number;
}): DueSelection {
    const learningCards: Card[] = [];
    let reviewCandidates: Card[] = [];
    let newCandidates: Card[] = [];

    for (const card of input.cards) {
        if (card.state === State.Learning || card.state === State.Relearning) {
            learningCards.push(card);
        } else if (card.state === State.Review) {
            if ((input.extraReviewToday && input.extraReviewToday > 0) || card.due.getTime() <= input.endRolloverTs) {
                reviewCandidates.push(card);
            }
        } else if (card.state === State.New) {
            newCandidates.push(card);
        }
    }

    if (input.reviewSort) {
        reviewCandidates.sort(input.reviewSort);
    }

    const totalReviewsAllowed = input.reviewsPerDay + (input.extraReviewToday || 0);
    const maxReviewsCapacity = Math.max(0, totalReviewsAllowed - input.studied.reviewStudied);
    const reviewCards = reviewCandidates.slice(0, maxReviewsCapacity);

    const baseNewAllowed = input.newCardsIgnoreReviewLimit
        ? input.newCardsPerDay
        : Math.min(input.newCardsPerDay, maxReviewsCapacity);
    const totalNewAllowed = baseNewAllowed + (input.extraNewToday || 0);
    const maxNewCapacity = Math.max(0, totalNewAllowed - input.studied.newStudied);
    const newCards = newCandidates.slice(0, maxNewCapacity);

    return {
        learningCards,
        reviewCards,
        newCards,
        learningCount: learningCards.length,
        reviewCount: reviewCards.length,
        newCount: newCards.length,
        dueToday: learningCards.length + reviewCards.length + newCards.length
    };
}

export interface QueueOptions {
    dayCutoffHours?: number;
    cardSortOrder?: CardSortOrder;
}

function shuffleArray<T>(items: T[]): T[] {
    const array = [...items];
    for (let i = array.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const temp = array[i];
        array[i] = array[j];
        array[j] = temp;
    }
    return array;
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
    options?: QueueOptions | number
): Promise<{ queue: Card[]; counts: DeckCounts }> {
    let dayCutoffHours: number;
    let cardSortOrder: CardSortOrder;

    if (typeof options === "number") {
        dayCutoffHours = options;
        cardSortOrder = await getCardSortOrder(db);
    } else {
        dayCutoffHours = options?.dayCutoffHours ?? (await getDayCutoffHours(db));
        cardSortOrder = options?.cardSortOrder ?? (await getCardSortOrder(db));
    }

    if (deckId === "custom_study_deck") {
        const deckCards = await getCustomStudyCardsFromDbLocal(db);
        let sortedCards = deckCards;
        if (cardSortOrder === "interval") {
            sortedCards = [...deckCards].sort((a, b) => a.scheduledDays - b.scheduledDays);
        } else if (cardSortOrder === "random") {
            sortedCards = shuffleArray(deckCards);
        }

        let newCount = 0;
        let reviewCount = 0;
        let learningCount = 0;
        for (const c of sortedCards) {
            if (c.state === State.New) newCount++;
            else if (c.state === State.Review) reviewCount++;
            else learningCount++;
        }
        return {
            queue: sortedCards,
            counts: {
                newCount,
                learningCount,
                reviewCount,
                dueToday: sortedCards.length,
                studiedToday: 0,
                estimatedTimeSeconds: sortedCards.length * 8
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

    const deckOptions = await getDeckOptionsLocal(db, resolvedDeckId, dayCutoffHours);
    const studied = await getStudiedTodayCountsLocal(db, resolvedDeckId, dayCutoffHours);

    const rolloverTs = getRolloverTimestamp(new Date(), dayCutoffHours);
    const endRolloverTs = rolloverTs + 24 * 60 * 60 * 1000 - 1;

    const reviewSort = cardSortOrder === "interval"
        ? (a: Card, b: Card) => a.scheduledDays - b.scheduledDays
        : (a: Card, b: Card) => a.due.getTime() - b.due.getTime();

    const selection = selectDueCards({
        cards: deckCards,
        newCardsPerDay: deckOptions.newCardsPerDay,
        reviewsPerDay: deckOptions.reviewsPerDay,
        newCardsIgnoreReviewLimit: deckOptions.newCardsIgnoreReviewLimit,
        extraNewToday: deckOptions.extraNewToday,
        extraReviewToday: deckOptions.extraReviewToday,
        studied,
        endRolloverTs,
        reviewSort
    });

    const learningCards = selection.learningCards;
    const selectedReviews = selection.reviewCards;
    const selectedNew = selection.newCards;

    let queue = [...learningCards, ...selectedReviews, ...selectedNew];
    if (cardSortOrder === "random") {
        queue = shuffleArray(queue);
    }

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

export async function getGlobalDueCountsLocal(
    db: SQLiteDatabase,
    dayCutoffHours?: number
): Promise<GlobalDueCounts> {
    const cutoffHours = dayCutoffHours ?? (await getDayCutoffHours(db));
    const rolloverTs = getRolloverTimestamp(new Date(), cutoffHours);
    const endRolloverTs = rolloverTs + 24 * 60 * 60 * 1000 - 1;

    const deckRows = await db.getAllAsync<{ id: string; title: string }>(
        "SELECT id, title FROM decks WHERE is_deleted = 0"
    );
    const decks = deckRows.map((r) => ({ id: r.id, title: r.title }));

    const allCards = await getCardsLocal(db);
    const cardsByDeck: { [deckId: string]: Card[] } = {};
    for (const deck of decks) {
        cardsByDeck[deck.id] = allCards.filter((c) => c.deckId === deck.id || c.deckId === deck.title);
    }

    const studiedRows = await db.getAllAsync<{ review_state: number; deck_id: string }>(
        "SELECT rl.state AS review_state, n.deck_id AS deck_id " +
        "FROM review_logs rl " +
        "JOIN cards c ON rl.card_id = c.id " +
        "JOIN notes n ON c.note_id = n.id " +
        "WHERE rl.review >= ?",
        [rolloverTs]
    );

    const reviewedRows = await db.getAllAsync<{ card_id: string }>(
        "SELECT DISTINCT rl.card_id " +
        "FROM review_logs rl " +
        "WHERE rl.review >= ?",
        [rolloverTs]
    );
    const reviewedCardIds = new Set<string>(reviewedRows.map((r) => r.card_id));

    const dueCardIds = new Set<string>();

    for (const deck of decks) {
        const deckCards = cardsByDeck[deck.id];
        const deckOptions = await getDeckOptionsLocal(db, deck.id, cutoffHours);

        let newStudied = 0;
        let reviewStudied = 0;
        let studiedTotal = 0;
        for (const row of studiedRows) {
            if (row.deck_id !== deck.id && row.deck_id !== deck.title) {
                continue;
            }
            studiedTotal++;
            if (row.review_state === State.New) {
                newStudied++;
            } else if (row.review_state === State.Review) {
                reviewStudied++;
            }
        }
        const studied: StudiedToday = { studiedTotal, newStudied, reviewStudied };

        const selection = selectDueCards({
            cards: deckCards,
            newCardsPerDay: deckOptions.newCardsPerDay,
            reviewsPerDay: deckOptions.reviewsPerDay,
            newCardsIgnoreReviewLimit: deckOptions.newCardsIgnoreReviewLimit,
            extraNewToday: deckOptions.extraNewToday,
            extraReviewToday: deckOptions.extraReviewToday,
            studied,
            endRolloverTs
        });

        for (const c of selection.learningCards) dueCardIds.add(c.id);
        for (const c of selection.reviewCards) dueCardIds.add(c.id);
        for (const c of selection.newCards) dueCardIds.add(c.id);
    }

    const allTodayCardIds = new Set<string>([...dueCardIds, ...reviewedCardIds]);

    return {
        remainingDueToday: dueCardIds.size,
        studiedToday: reviewedCardIds.size,
        totalDueToday: allTodayCardIds.size
    };
}
