import { SQLiteDatabase } from "expo-sqlite";
import { getUserGlobalStatsLocal } from "./user-stats";

export interface BadgeData {
    currentStreak: number;
    longestStreak: number;
    trueRetentionRate: number | null;
    totalReviews: number;
    todayReviewsCount: number;
    dailyGoalCards: number;
    deckCount: number;
}

export interface BadgeItem {
    id: "streak_master" | "retention_legend" | "deck_builder";
    titleKey: string;
    descKey: string;
    iconName: "local-fire-department" | "emoji-events" | "layers";
    unlocked: boolean;
    current: number;
    target: number;
    displayProgress: string;
}

export async function getBadgeData(db: SQLiteDatabase): Promise<BadgeData> {
    const stats = await getUserGlobalStatsLocal(db, 1);
    const reviewsRow = await db.getFirstAsync<{ count: number }>(
        "SELECT COUNT(*) AS count FROM review_logs"
    );
    const decksRow = await db.getFirstAsync<{ count: number }>(
        "SELECT COUNT(*) AS count FROM decks WHERE is_deleted = 0"
    );

    return {
        currentStreak: stats.currentStreak,
        longestStreak: stats.longestStreak,
        trueRetentionRate: stats.trueRetentionRate,
        totalReviews: reviewsRow?.count ?? 0,
        todayReviewsCount: stats.todayReviewsCount,
        dailyGoalCards: stats.dailyGoalCards,
        deckCount: decksRow?.count ?? 0
    };
}

export function evaluateBadges(data: BadgeData): BadgeItem[] {
    const streakUnlocked = data.longestStreak >= 7;
    const retentionRate = Math.round(data.trueRetentionRate ?? 0);
    const retentionUnlocked = data.totalReviews >= 20 && retentionRate >= 90;
    const deckUnlocked = data.deckCount >= 3;

    return [
        {
            id: "streak_master",
            titleKey: "notifications.streak_master",
            descKey: "notifications.streak_master_desc",
            iconName: "local-fire-department",
            unlocked: streakUnlocked,
            current: Math.min(data.longestStreak, 7),
            target: 7,
            displayProgress: `${Math.min(data.longestStreak, 7)}/7`
        },
        {
            id: "retention_legend",
            titleKey: "notifications.retention_legend",
            descKey: "notifications.retention_legend_desc",
            iconName: "emoji-events",
            unlocked: retentionUnlocked,
            current: data.totalReviews < 20 ? data.totalReviews : Math.min(retentionRate, 90),
            target: data.totalReviews < 20 ? 20 : 90,
            displayProgress: data.totalReviews < 20 ? `${data.totalReviews}/20` : `${retentionRate}%`
        },
        {
            id: "deck_builder",
            titleKey: "notifications.deck_builder",
            descKey: "notifications.deck_builder_desc",
            iconName: "layers",
            unlocked: deckUnlocked,
            current: Math.min(data.deckCount, 3),
            target: 3,
            displayProgress: `${Math.min(data.deckCount, 3)}/3`
        }
    ];
}
