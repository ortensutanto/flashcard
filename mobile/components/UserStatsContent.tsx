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
import { DonutChart } from "./charts/DonutChart";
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
    const [showOtherBadges, setShowOtherBadges] = useState(false);

    const loadStats = useCallback(async () => {
        try {
            const [data, badgeData] = await Promise.all([
                getUserGlobalStatsLocal(db, FORECAST_RANGE_DAYS),
                getBadgeData(db)
            ]);
            setStats(data);
            setBadges(evaluateBadges(badgeData));
        } catch (e) {
            console.error("Failed to load user stats:", e);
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

    const lockedBadges = badges.filter((b) => !b.unlocked);

    const nextBadge = [...lockedBadges].sort((a, b) => {
        const ra = a.target > 0 ? a.current / a.target : 0;
        const rb = b.target > 0 ? b.current / b.target : 0;
        return rb - ra;
    })[0];

    const nextBadgePct = nextBadge && nextBadge.target > 0
        ? Math.min(100, Math.round((nextBadge.current / nextBadge.target) * 100))
        : 0;

    const nextRemaining = nextBadge ? Math.max(0, nextBadge.target - nextBadge.current) : 0;

    const otherLocked = nextBadge ? lockedBadges.filter((b) => b.id !== nextBadge.id) : lockedBadges;

    if (loading && !refreshing) {
        return (
            <View className="flex-1 justify-center items-center py-16">
                <ActivityIndicator size="large" color="#1e40af" />
                <Text className="text-gray-500 dark:text-gray-400 text-base mt-3">
                    {t("stats.calculating")}
                </Text>
            </View>
        );
    }

    return (
        <ScrollView
            className="flex-1 px-5 pt-4"
            contentContainerStyle={{ paddingBottom }}
            showsVerticalScrollIndicator={false}
            refreshControl={
                <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={["#1e40af"]} />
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
                            value={stats.trueRetentionRate !== null ? `${stats.trueRetentionRate}%` : "N/A"}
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
                        {earnedBadges.length > 0 && (
                            <View className="pb-4">
                                {earnedBadges.map((badge) => (
                                    <View key={badge.id} className="flex-row items-center justify-between py-2">
                                        <Text className="text-gray-700 dark:text-gray-300 text-base font-bold flex-1 pr-3">
                                            {t(badge.titleKey)}
                                        </Text>
                                        <Text className="text-base font-bold text-emerald-700 dark:text-emerald-400">
                                            {t("stats.unlocked")}
                                        </Text>
                                    </View>
                                ))}
                            </View>
                        )}

                        {nextBadge ? (
                            <View className="py-2">
                                <Text className="text-gray-700 dark:text-gray-200 text-lg font-bold">
                                    {t(nextBadge.titleKey)}
                                </Text>
                                <Text className="text-gray-500 dark:text-gray-400 text-base mt-1">
                                    {t(nextBadge.descKey)}
                                </Text>
                                <View className="h-2.5 w-full bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden mt-3">
                                    <View
                                        className="h-full bg-red-600 dark:bg-red-500 rounded-full"
                                        style={{ width: `${nextBadgePct}%` }}
                                    />
                                </View>
                                <Text className="text-gray-500 dark:text-gray-400 text-sm mt-2">
                                    {nextBadge.displayProgress}
                                    {nextRemaining > 0 ? ` · ${t("stats.to_go").replace("{count}", String(nextRemaining))}` : ""}
                                </Text>
                            </View>
                        ) : null}

                        {otherLocked.length > 0 && (
                            <View className="pt-4">
                                <TouchableOpacity
                                    onPress={() => setShowOtherBadges(!showOtherBadges)}
                                    className="py-2"
                                    activeOpacity={0.7}
                                >
                                    <Text className="text-gray-500 dark:text-gray-400 text-base">
                                        {showOtherBadges
                                            ? t("stats.hide_badges")
                                            : otherLocked.length === 1 ? t("stats.more_badge_one") : t("stats.more_badges").replace("{count}", String(otherLocked.length))}
                                    </Text>
                                </TouchableOpacity>
                                {showOtherBadges && (
                                    otherLocked.map((badge) => (
                                        <View key={badge.id} className="flex-row items-center justify-between py-2">
                                            <Text className="text-gray-700 dark:text-gray-300 text-base flex-1 pr-3">
                                                {t(badge.titleKey)}
                                            </Text>
                                            <Text className="text-gray-500 dark:text-gray-400 text-base">
                                                {badge.displayProgress}
                                            </Text>
                                        </View>
                                    ))
                                )}
                            </View>
                        )}
                    </View>

                    <CalendarHeatmap
                        days={stats.heatmapDays}
                        currentStreak={stats.currentStreak}
                        longestStreak={stats.longestStreak}
                    />

                    <DonutChart data={stats.cardStateDist} />

                    <SectionHeader
                        title={t("stats.answer_ratings")}
                        trailing={t("stats.total_count").replace("{count}", String(stats.ratingDist.totalCount))}
                    />
                    <View className="mb-8">
                        <StatRow
                            label="Again"
                            value={`${stats.ratingDist.againCount}`}
                            valueClass="text-rose-600 dark:text-rose-400"
                        />
                        <StatRow
                            label="Hard"
                            value={`${stats.ratingDist.hardCount}`}
                            valueClass="text-amber-600 dark:text-amber-400"
                        />
                        <StatRow
                            label="Good"
                            value={`${stats.ratingDist.goodCount}`}
                            valueClass="text-emerald-700 dark:text-emerald-400"
                        />
                        <StatRow
                            label="Easy"
                            value={`${stats.ratingDist.easyCount}`}
                            valueClass="text-blue-700 dark:text-blue-300"
                        />
                    </View>
                </>
            )}
        </ScrollView>
    );
};