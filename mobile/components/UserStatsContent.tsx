import React, { useEffect, useState, useCallback } from "react";
import {
    View,
    Text,
    ScrollView,
    TouchableOpacity,
    ActivityIndicator,
    RefreshControl
} from "react-native";
import { useSQLiteContext } from "expo-sqlite";
import {
    getUserGlobalStatsLocal,
    UserGlobalStats
} from "../db/helpers/user-stats";
import { useAppSettings } from "../db/helpers/app-settings-context";
import { getBadgeData, evaluateBadges, BadgeItem } from "../db/helpers/badges";
import { CalendarHeatmap } from "./charts/CalendarHeatmap";
import { CardStateBar } from "./charts/CardStateBar";
import { ForecastChart } from "./charts/ForecastChart";
import { DailyStreakProgressCard } from "./DailyStreakProgressCard";

interface UserStatsContentProps {
    paddingBottom?: number;
}

const FORECAST_RANGE_DAYS = 14;

interface StatRowProps {
    label: string;
    value: string;
    valueClass?: string;
}

const StatRow: React.FC<StatRowProps> = ({ label, value, valueClass }) => (
    <View className="flex-row items-center justify-between py-2.5">
        <Text className="text-gray-500 dark:text-gray-400 text-base flex-1 pr-4">
            {label}
        </Text>
        <Text className={`text-base font-bold ${valueClass || "text-gray-700 dark:text-gray-300"}`}>
            {value}
        </Text>
    </View>
);

const SectionHeader: React.FC<{ title: string; trailing?: string }> = ({ title, trailing }) => (
    <View className="flex-row items-center justify-between mb-2">
        <Text className="text-gray-700 dark:text-gray-200 text-xl font-bold">
            {title}
        </Text>
        {trailing ? (
            <Text className="text-gray-500 dark:text-gray-400 text-base">{trailing}</Text>
        ) : null}
    </View>
);

export const UserStatsContent: React.FC<UserStatsContentProps> = ({ paddingBottom = 100 }) => {
    const db = useSQLiteContext();
    const { t } = useAppSettings();
    const [stats, setStats] = useState<UserGlobalStats | null>(null);
    const [badges, setBadges] = useState<BadgeItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState(false);

const loadStats = useCallback(async () => {
        try {
            const [data, badgeData] = await Promise.all([
                getUserGlobalStatsLocal(db, FORECAST_RANGE_DAYS),
                getBadgeData(db)
            ]);
            setStats(data);
            setBadges(evaluateBadges(badgeData));
            setError(false);
        } catch (e) {
            console.error("Failed to load user stats:", e);
            setError(true);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [db]);

useEffect(() => {
        loadStats();
    }, [loadStats]);

const onRefresh = () => {
        setRefreshing(true);
        loadStats();
    };

const earnedBadges = badges.filter((b) => b.unlocked);

if (loading && !refreshing) {
        return (
            <View className="flex-1 justify-center items-center py-16">
                <ActivityIndicator size="large" color="#5F4F73" />
                <Text className="text-gray-500 dark:text-gray-400 text-base mt-3">
                    {t("stats.calculating")}
                </Text>
            </View>
        );
    }

if (error && !stats) {
        return (
            <ScrollView
                className="flex-1 px-5 pt-4"
                contentContainerStyle={{ paddingBottom }}
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={["#5F4F73"]} />
                }
            >
                <View className="bg-white dark:bg-gray-900 p-5 rounded-xl border border-gray-200 dark:border-gray-600">
                    <Text className="text-gray-700 dark:text-gray-300 text-lg font-bold">
                        {t("stats.error_title")}
                    </Text>
                    <Text className="text-gray-500 dark:text-gray-400 text-base mt-1 mb-4">
                        {t("stats.error_body")}
                    </Text>
                    <TouchableOpacity
                        onPress={onRefresh}
                        className="h-12 justify-center items-center bg-gray-100 dark:bg-gray-800 rounded-xl"
                        activeOpacity={0.85}
                        accessibilityRole="button"
                        accessibilityLabel={t("stats.retry")}
                    >
                        <Text className="text-base font-bold text-gray-700 dark:text-gray-300">
                            {t("stats.retry")}
                        </Text>
                    </TouchableOpacity>
                </View>
            </ScrollView>
        );
    }

return (
        <ScrollView
            className="flex-1 px-5 pt-4"
            contentContainerStyle={{ paddingBottom }}
            showsVerticalScrollIndicator={false}
            refreshControl={
                <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={["#5F4F73"]} />
            }
        >
            {stats && (
                <>
                    <DailyStreakProgressCard
                        currentStreak={stats.currentStreak}
                        todayReviewsCount={stats.todayReviewsCount}
                        dueTodayCards={stats.dueTodayCards}
                        className="mb-8"
                    />

<SectionHeader title={t("stats.time_studied_today")} />
                    <View className="mb-8">
                        <StatRow label={t("stats.time_reviewed")} value={stats.todayStudyTimeFormatted} />
                        <StatRow label={t("stats.total")} value={stats.totalStudyTimeFormatted} />
                        <StatRow label={t("stats.average_per_review")} value={stats.avgSpeedFormatted} />
                    </View>

<SectionHeader title={t("stats.overview")} />
                    <View className="mb-8">
                        <StatRow label={t("stats.current_streak")} value={`${stats.currentStreak}`} />
                        <StatRow label={t("stats.best_streak")} value={`${stats.longestStreak}`} />
                        <StatRow
                            label={t("stats.facts_retained")}
                            value={stats.totalRememberedFacts.toLocaleString()}
                        />
                        <StatRow
                            label={t("stats.true_retention")}
                            value={stats.trueRetentionRate !== null ? `${stats.trueRetentionRate}%` : t("stats.not_available")}
                        />
                        <StatRow
                            label={t("stats.leech_cards")}
                            value={`${stats.leechCount}`}
                            valueClass={stats.leechCount > 0 ? "text-rose-600 dark:text-rose-400" : undefined}
                        />
                    </View>

<SectionHeader
                        title={t("stats.badges")}
                        trailing={`${earnedBadges.length}/${badges.length}`}
                    />
                    <View className="mb-8">
                        {badges.map((badge) => {
                            const pct = badge.target > 0
                                ? Math.min(100, Math.round((badge.current / badge.target) * 100))
                                : 0;
                            const remaining = Math.max(0, badge.target - badge.current);
                            return (
                                <View
                                    key={badge.id}
                                    className="py-3 border-b border-gray-100 dark:border-gray-800 last:border-b-0"
                                >
                                    <View className="flex-row items-center justify-between">
                                        <Text className="text-gray-700 dark:text-gray-200 text-lg font-bold flex-1 pr-3">
                                            {t(badge.titleKey)}
                                        </Text>
                                        {badge.unlocked && (
                                            <Text className="text-base font-bold text-primary-700 dark:text-primary-400">
                                                {t("stats.unlocked")}
                                            </Text>
                                        )}
                                    </View>
                                    <Text className="text-gray-500 dark:text-gray-400 text-base mt-1">
                                        {t(badge.descKey)}
                                    </Text>
                                    <View className="h-2.5 w-full bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden mt-3">
                                        <View
                                            className={`h-full rounded-full ${
                                                badge.unlocked
                                                    ? "bg-primary-600 dark:bg-primary-500"
                                                    : "bg-red-600 dark:bg-red-500"
                                            }`}
                                            style={{ width: `${badge.unlocked ? 100 : pct}%` }}
                                        />
                                    </View>
                                    <Text className="text-gray-500 dark:text-gray-400 text-sm mt-2">
                                        {badge.displayProgress}
                                        {!badge.unlocked && remaining > 0
                                            ? ` · ${t("stats.to_go").replace("{count}", String(remaining))}`
                                            : ""}
                                    </Text>
                                </View>
                            );
                        })}
                    </View>

<ForecastChart days={stats.forecastDays} />

<CalendarHeatmap
                        days={stats.heatmapDays}
                        currentStreak={stats.currentStreak}
                        longestStreak={stats.longestStreak}
                    />

<CardStateBar data={stats.cardStateDist} />

<SectionHeader
                        title={t("stats.answer_ratings")}
                        trailing={t("stats.total_count").replace("{count}", String(stats.ratingDist.totalCount))}
                    />
                    <View className="mb-8">
                        <StatRow
                            label={t("stats.answer_again")}
                            value={`${stats.ratingDist.againCount}`}
                            valueClass="text-anki-again-text dark:text-anki-again-text-dark"
                        />
                        <StatRow
                            label={t("stats.answer_hard")}
                            value={`${stats.ratingDist.hardCount}`}
                            valueClass="text-anki-hard-text dark:text-anki-hard-text-dark"
                        />
                        <StatRow
                            label={t("stats.answer_good")}
                            value={`${stats.ratingDist.goodCount}`}
                            valueClass="text-anki-good-text dark:text-anki-good-text-dark"
                        />
                        <StatRow
                            label={t("stats.answer_easy")}
                            value={`${stats.ratingDist.easyCount}`}
                            valueClass="text-anki-easy-text dark:text-anki-easy-text-dark"
                        />
                    </View>
                </>
            )}
        </ScrollView>
    );
};