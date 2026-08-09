import { SQLiteDatabase } from "expo-sqlite";

export interface CardReviewLogDetail {
    id: string;
    cardId: string;
    rating: number;
    state: number;
    due: number;
    stability: number;
    difficulty: number;
    elapsedDays: number;
    scheduledDays: number;
    reviewTime: number;
    reviewDuration: number;
}

export interface CardDetailedStats {
    cardId: string;
    noteId: string;
    state: number;
    stateName: string;
    dueTimestamp: number;
    dueFormatted: string;
    scheduledDays: number;
    intervalFormatted: string;
    stability: number;
    difficulty: number;
    retrievabilityPercent: number | null;
    queuePosition: number | null;
    totalNewCards: number;
    totalReps: number;
    totalLapses: number;
    totalTimeSeconds: number;
    totalTimeFormatted: string;
    avgTimeSeconds: number;
    avgTimeFormatted: string;
    logs: CardReviewLogDetail[];
}

export function getStateName(state: number): string {
    switch (state) {
        case 0: return "New";
        case 1: return "Learning";
        case 2: return "Review";
        case 3: return "Relearning";
        case 4: return "Suspended";
        case 5: return "Buried";
        default: return "Unknown";
    }
}

export function formatInterval(days: number): string {
    if (days <= 0) return "0d";
    if (days < 30) return `${Math.round(days)}d`;
    if (days < 365) return `${(days / 30).toFixed(1)}mo`;
    return `${(days / 365).toFixed(1)}y`;
}

export function formatSeconds(totalSeconds: number): string {
    const s = Math.round(totalSeconds);
    if (s < 60) return `${s}s`;
    const mins = Math.floor(s / 60);
    const remSeconds = s % 60;
    if (mins < 60) return `${mins}m ${remSeconds}s`;
    const hours = Math.floor(mins / 60);
    const remMins = mins % 60;
    return `${hours}h ${remMins}m`;
}

export function formatDueTimestamp(due: number): string {
    const now = Date.now();
    const diffMs = due - now;
    if (diffMs <= 0) return "Due Now";

    const diffMins = Math.round(diffMs / 60000);
    if (diffMins < 60) return `In ${diffMins}m`;

    const diffHours = Math.round(diffMins / 60);
    if (diffHours < 24) return `In ${diffHours}h`;

    const dueDate = new Date(due);
    const today = new Date();
    const isTomorrow = dueDate.getDate() === today.getDate() + 1 &&
                       dueDate.getMonth() === today.getMonth() &&
                       dueDate.getFullYear() === today.getFullYear();

    const timeStr = dueDate.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    if (isTomorrow) return `Tomorrow at ${timeStr}`;

    return `${dueDate.toLocaleDateString([], { month: "short", day: "numeric" })} at ${timeStr}`;
}

export async function getCardDetailedStatsLocal(
    db: SQLiteDatabase,
    cardId: string
): Promise<CardDetailedStats | null> {
    const cardRow = await db.getFirstAsync<any>(
        "SELECT * FROM cards WHERE id = ? AND is_deleted = 0",
        [cardId]
    );

    if (!cardRow) return null;

    let retrievabilityPercent: number | null = null;
    if (cardRow.state !== 0 && cardRow.last_review && cardRow.stability > 0) {
        const elapsedDays = (Date.now() - cardRow.last_review) / 86400000.0;
        const R = Math.pow(1 + elapsedDays / (9.0 * cardRow.stability), -1);
        retrievabilityPercent = Math.min(Math.max(R, 0), 1) * 100;
    }

    let queuePosition: number | null = null;
    let totalNewCards: number = 0;

    if (cardRow.state === 0) {
        const posRow = await db.getFirstAsync<{ queue_position: number }>(
            "WITH ranked_new_cards AS (" +
            "  SELECT id, ROW_NUMBER() OVER (ORDER BY updated_at ASC, id ASC) AS queue_position " +
            "  FROM cards " +
            "  WHERE state = 0 AND is_deleted = 0" +
            ") " +
            "SELECT queue_position FROM ranked_new_cards WHERE id = ?",
            [cardId]
        );
        if (posRow) {
            queuePosition = posRow.queue_position;
        }

        const totalNewRow = await db.getFirstAsync<{ cnt: number }>(
            "SELECT COUNT(*) as cnt FROM cards WHERE state = 0 AND is_deleted = 0"
        );
        if (totalNewRow) {
            totalNewCards = totalNewRow.cnt;
        }
    }

    const logRows = await db.getAllAsync<any>(
        "SELECT * FROM review_logs WHERE card_id = ? ORDER BY review DESC",
        [cardId]
    );

    const logs: CardReviewLogDetail[] = logRows.map((r) => ({
        id: r.id,
        cardId: r.card_id,
        rating: r.rating,
        state: r.state,
        due: r.due,
        stability: r.stability,
        difficulty: r.difficulty,
        elapsedDays: r.elapsed_days,
        scheduledDays: r.scheduled_days,
        reviewTime: r.review,
        reviewDuration: r.review_duration || 0
    }));

    const totalDurationMs = logs.reduce((sum, l) => sum + (l.reviewDuration || 0), 0);
    const totalTimeSeconds = totalDurationMs / 1000;
    const totalReps = cardRow.reps || logs.length;
    const avgTimeSeconds = totalReps > 0 ? totalTimeSeconds / totalReps : 0;

    return {
        cardId: cardRow.id,
        noteId: cardRow.note_id,
        state: cardRow.state,
        stateName: getStateName(cardRow.state),
        dueTimestamp: cardRow.due,
        dueFormatted: formatDueTimestamp(cardRow.due),
        scheduledDays: cardRow.scheduled_days,
        intervalFormatted: formatInterval(cardRow.scheduled_days),
        stability: cardRow.stability,
        difficulty: cardRow.difficulty,
        retrievabilityPercent,
        queuePosition,
        totalNewCards,
        totalReps,
        totalLapses: cardRow.lapses || 0,
        totalTimeSeconds,
        totalTimeFormatted: formatSeconds(totalTimeSeconds),
        avgTimeSeconds,
        avgTimeFormatted: `${avgTimeSeconds.toFixed(1)}s`,
        logs
    };
}
