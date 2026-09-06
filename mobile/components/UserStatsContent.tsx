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
import Ionicons from "@expo/vector-icons/Ionicons";
import {
    getUserGlobalStatsLocal,
    UserGlobalStats
} from "../db/helpers/user-stats";
import { useAppSettings } from "../db/helpers/app-settings-context";
import { getBadgeData, evaluateBadges, BadgeItem } from "../db/helpers/badges";
import { CalendarHeatmap } from "./charts/CalendarHeatmap";
import { DonutChart } from "./charts/DonutChart";
import { BarChart, BarChartItem } from "./charts/BarChart";
import { HistogramChart } from "./charts/HistogramChart";
import { DailyStreakProgressCard } from "./DailyStreakProgressCard";

interface UserStatsContentProps {
    paddingBottom?: number;
}

export const UserStatsContent: React.FC<UserStatsContentProps> = ({ paddingBottom = 100 }) => {
    const db = useSQLiteContext();
    const { t } = useAppSettings();
    const [stats, setStats] = useState<UserGlobalStats | null>(null);
    const [badges, setBadges] = useState<BadgeItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [forecastRangeDays, setForecastRangeDays] = useState<number>(14);

    const loadStats = useCallback(async () => {
        try {
            const [data, badgeData] = await Promise.all([
                getUserGlobalStatsLocal(db, forecastRangeDays),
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
    }, [db, forecastRangeDays]);

    useEffect(() => {
        loadStats();
    }, [loadStats]);

    const onRefresh = () => {
        setRefreshing(true);
        loadStats();
    };

    if (loading && !refreshing) {
        return (
            <View className="flex-1 justify-center items-center py-16">
                <ActivityIndicator size="large" color="#1e40af" />
                <Text className="text-gray-400 text-sm mt-3 font-semibold">
                    Calculating statistics...
                </Text>
            </View>
        );
    }

    const hourlyBarItems: BarChartItem[] = stats
        ? stats.hourlyStats.map((h) => ({
              label: h.label,
              value: h.totalReviews,
              subText: h.totalReviews > 0 ? `${h.accuracyPct}%` : undefined
          }))
        : [];

    const forecastBarItems: BarChartItem[] = stats
        ? stats.forecastDays.map((f) => ({
              label: f.label,
              value: f.count,
              isHighlight: f.isOverdue
          }))
        : [];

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
                        className="mb-6"
                    />

                    <View className="flex-row gap-3 mb-6">
                        <View className="bg-white dark:bg-gray-900 p-4 rounded-2xl border border-gray-100 dark:border-gray-800 shadow-xs flex-1">
                            <View className="flex-row items-center gap-1.5 mb-1">
                                <Ionicons name="flame" size={18} color="#f97316" />
                                <Text className="text-gray-900 dark:text-white font-black text-lg">
                                    {stats.currentStreak}
                                </Text>
                            </View>
                            <Text className="text-gray-400 dark:text-gray-500 text-[10px] font-bold uppercase">
                                Current Streak
                            </Text>
                        </View>

                        <View className="bg-white dark:bg-gray-900 p-4 rounded-2xl border border-gray-100 dark:border-gray-800 shadow-xs flex-1">
                            <View className="flex-row items-center gap-1.5 mb-1">
                                <Ionicons name="trophy" size={18} color="#eab308" />
                                <Text className="text-gray-900 dark:text-white font-black text-lg">
                                    {stats.longestStreak}
                                </Text>
                            </View>
                            <Text className="text-gray-400 dark:text-gray-500 text-[10px] font-bold uppercase">
                                Best Streak
                            </Text>
                        </View>

                        <View className="bg-white dark:bg-gray-900 p-4 rounded-2xl border border-gray-100 dark:border-gray-800 shadow-xs flex-1">
                            <View className="flex-row items-center gap-1.5 mb-1">
                                <Ionicons name="ribbon-outline" size={18} color="#3b82f6" />
                                <Text className="text-gray-900 dark:text-white font-black text-lg">
                                    {stats.totalRememberedFacts.toLocaleString()}
                                </Text>
                            </View>
                            <Text className="text-gray-400 dark:text-gray-500 text-[10px] font-bold uppercase">
                                Facts Retained
                            </Text>
                        </View>
                    </View>

                    <View className="bg-white dark:bg-gray-900 p-5 rounded-3xl border border-gray-100 dark:border-gray-800 mb-6 shadow-xs">
                        <View className="flex-row justify-between items-center mb-4">
                            <View className="flex-row items-center gap-2">
                                <Ionicons name="trophy" size={20} color="#eab308" />
                                <Text className="text-gray-900 dark:text-white text-base font-black">
                                    {t("notifications.badges")}
                                </Text>
                            </View>
                            <View className="bg-amber-100 dark:bg-amber-950/60 px-2.5 py-1 rounded-full border border-amber-200 dark:border-amber-900">
                                <Text className="text-amber-800 dark:text-amber-300 text-xs font-black">
                                    {badges.filter((b) => b.unlocked).length}/{badges.length}
                                </Text>
                            </View>
                        </View>

                        <View className="gap-3">
                            {badges.map((badge) => {
                                const isStreak = badge.id === "streak_master";
                                const isRetention = badge.id === "retention_legend";

                                const iconBg = badge.unlocked
                                    ? isStreak
                                        ? "bg-orange-100 dark:bg-orange-950/60"
                                        : isRetention
                                            ? "bg-emerald-100 dark:bg-emerald-950/60"
                                            : "bg-blue-100 dark:bg-blue-950/60"
                                    : "bg-gray-100 dark:bg-gray-800";

                                const iconColor = badge.unlocked
                                    ? isStreak
                                        ? "#ea580c"
                                        : isRetention
                                            ? "#059669"
                                            : "#2563eb"
                                    : "#9ca3af";

                                return (
                                    <View
                                        key={badge.id}
                                        className={`p-3.5 rounded-2xl border flex-row items-center justify-between ${
                                            badge.unlocked
                                                ? "bg-emerald-50/30 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/40"
                                                : "bg-gray-50/60 dark:bg-gray-800/40 border-gray-100 dark:border-gray-800 opacity-75"
                                        }`}
                                    >
                                        <View className="flex-row items-center flex-1 mr-3">
                                            <View className={`p-2.5 rounded-xl mr-3 ${iconBg}`}>
                                                <Ionicons
                                                    name={badge.iconName}
                                                    size={20}
                                                    color={iconColor}
                                                />
                                            </View>
                                            <View className="flex-1">
                                                <Text className="text-gray-900 dark:text-white font-bold text-sm">
                                                    {t(badge.titleKey)}
                                                </Text>
                                                <Text className="text-gray-500 dark:text-gray-400 text-xs mt-0.5">
                                                    {t(badge.descKey)}
                                                </Text>
                                                <Text className="text-xs font-semibold text-gray-700 dark:text-gray-300 mt-1">
                                                    {badge.displayProgress}
                                                </Text>
                                            </View>
                                        </View>

                                        <View
                                            className={`px-2.5 py-1 rounded-full ${
                                                badge.unlocked
                                                    ? "bg-emerald-100 dark:bg-emerald-900/50"
                                                    : "bg-gray-200 dark:bg-gray-700"
                                            }`}
                                        >
                                            <Text
                                                className={`text-[10px] font-bold ${
                                                    badge.unlocked
                                                        ? "text-emerald-800 dark:text-emerald-200"
                                                        : "text-gray-600 dark:text-gray-400"
                                                }`}
                                            >
                                                {badge.unlocked
                                                    ? t("notifications.unlocked")
                                                    : t("notifications.locked")}
                                            </Text>
                                        </View>
                                    </View>
                                );
                            })}
                        </View>
                    </View>

                    <CalendarHeatmap
                        days={stats.heatmapDays}
                        currentStreak={stats.currentStreak}
                        longestStreak={stats.longestStreak}
                    />

                    <DonutChart data={stats.cardStateDist} />

                    <View className="flex-row gap-3 mb-6">
                        <View className="bg-white dark:bg-gray-900 p-4 rounded-2xl border border-gray-100 dark:border-gray-800 shadow-xs flex-1">
                            <Text className="text-gray-400 dark:text-gray-500 text-[10px] font-black uppercase tracking-wider mb-2">
                                True Retention
                            </Text>
                            <View className="flex-row items-center gap-2">
                                <Ionicons name="shield-checkmark" size={18} color="#10b981" />
                                <Text className="text-emerald-700 dark:text-emerald-300 text-2xl font-black">
                                    {stats.trueRetentionRate !== null ? `${stats.trueRetentionRate}%` : "N/A"}
                                </Text>
                            </View>
                            <Text className="text-gray-400 dark:text-gray-500 text-[10px] mt-1">
                                First-attempt recall
                            </Text>
                        </View>

                        <View className="bg-white dark:bg-gray-900 p-4 rounded-2xl border border-gray-100 dark:border-gray-800 shadow-xs flex-1">
                            <Text className="text-gray-400 dark:text-gray-500 text-[10px] font-black uppercase tracking-wider mb-2">
                                Leech Cards
                            </Text>
                            <View className="flex-row items-center gap-2">
                                <Ionicons name="bug" size={18} color="#e11d48" />
                                <Text className="text-rose-600 dark:text-rose-400 text-2xl font-black">
                                    {stats.leechCount}
                                </Text>
                            </View>
                            <Text className="text-gray-400 dark:text-gray-500 text-[10px] mt-1">
                                High lapse rate
                            </Text>
                        </View>
                    </View>

                    <View className="bg-white dark:bg-gray-900 p-5 rounded-3xl border border-gray-100 dark:border-gray-800 mb-6 shadow-xs">
                        <Text className="text-gray-900 dark:text-white text-xs font-black uppercase tracking-wider mb-4">
                            Answer Rating Distribution ({stats.ratingDist.totalCount} total)
                        </Text>

                        <View className="flex-row gap-2">
                            <View className="bg-rose-50 dark:bg-rose-950/40 border border-rose-100 dark:border-rose-900/60 p-3 rounded-2xl flex-1 items-center">
                                <Text className="text-rose-700 dark:text-rose-300 font-black text-lg">{stats.ratingDist.againCount}</Text>
                                <Text className="text-rose-600 dark:text-rose-400 text-[10px] font-bold uppercase">Again</Text>
                            </View>
                            <View className="bg-amber-50 dark:bg-amber-950/40 border border-amber-100 dark:border-amber-900/60 p-3 rounded-2xl flex-1 items-center">
                                <Text className="text-amber-700 dark:text-amber-300 font-black text-lg">{stats.ratingDist.hardCount}</Text>
                                <Text className="text-amber-600 dark:text-amber-400 text-[10px] font-bold uppercase">Hard</Text>
                            </View>
                            <View className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-100 dark:border-emerald-900/60 p-3 rounded-2xl flex-1 items-center">
                                <Text className="text-emerald-700 dark:text-emerald-300 font-black text-lg">{stats.ratingDist.goodCount}</Text>
                                <Text className="text-emerald-600 dark:text-emerald-400 text-[10px] font-bold uppercase">Good</Text>
                            </View>
                            <View className="bg-blue-50 dark:bg-blue-950/40 border border-blue-100 dark:border-blue-900/60 p-3 rounded-2xl flex-1 items-center">
                                <Text className="text-blue-700 dark:text-blue-300 font-black text-lg">{stats.ratingDist.easyCount}</Text>
                                <Text className="text-blue-600 dark:text-blue-400 text-[10px] font-bold uppercase">Easy</Text>
                            </View>
                        </View>
                    </View>

                    <View className="bg-white dark:bg-gray-900 p-5 rounded-3xl border border-gray-100 dark:border-gray-800 mb-6 shadow-xs">
                        <Text className="text-gray-900 dark:text-white text-xs font-black uppercase tracking-wider mb-4">
                            Study Time & Speed
                        </Text>

                        <View className="flex-row gap-3">
                            <View className="bg-gray-50 dark:bg-gray-950 border border-gray-100 dark:border-gray-800 p-4 rounded-2xl flex-1">
                                <Text className="text-gray-400 dark:text-gray-500 text-[10px] font-bold uppercase">Total Time</Text>
                                <Text className="text-gray-900 dark:text-white font-black text-lg mt-1">
                                    {stats.totalStudyTimeFormatted}
                                </Text>
                            </View>

                            <View className="bg-gray-50 dark:bg-gray-950 border border-gray-100 dark:border-gray-800 p-4 rounded-2xl flex-1">
                                <Text className="text-gray-400 dark:text-gray-500 text-[10px] font-bold uppercase">Average Speed</Text>
                                <Text className="text-gray-900 dark:text-white font-black text-lg mt-1">
                                    {stats.avgSpeedFormatted}
                                </Text>
                            </View>
                        </View>
                    </View>

                    <BarChart
                        title="24-Hour Review Activity & Accuracy"
                        items={hourlyBarItems}
                        barColor="#3b82f6"
                    />

                    <View className="mb-2 flex-row justify-between items-center">
                        <Text className="text-gray-900 dark:text-white text-xs font-black uppercase tracking-wider pl-1">
                            Review Workload Forecast
                        </Text>

                        <View className="flex-row bg-gray-200/60 dark:bg-gray-800 p-1 rounded-2xl gap-1">
                            {[7, 14, 30].map((days) => (
                                <TouchableOpacity
                                    key={days}
                                    onPress={() => setForecastRangeDays(days)}
                                    className={`px-3 py-1 rounded-xl ${
                                        forecastRangeDays === days ? "bg-white dark:bg-gray-900 shadow-xs" : ""
                                    }`}
                                >
                                    <Text
                                        className={`text-xs font-extrabold ${
                                            forecastRangeDays === days ? "text-blue-900 dark:text-blue-400" : "text-gray-500 dark:text-gray-400"
                                        }`}
                                    >
                                        {days}d
                                    </Text>
                                </TouchableOpacity>
                            ))}
                        </View>
                    </View>

                    <BarChart
                        title={`Upcoming ${forecastRangeDays}-Day Forecast (Red = Overdue / Today)`}
                        items={forecastBarItems}
                        barColor="#3b82f6"
                        highlightColor="#f43f5e"
                    />

                    <HistogramChart
                        title="FSRS Memory Stability (S) Distribution"
                        bins={stats.stabilityBins}
                        barColor="#6366f1"
                    />

                    <HistogramChart
                        title="FSRS Card Difficulty (D) Distribution"
                        bins={stats.difficultyBins}
                        barColor="#ec4899"
                    />
                </>
            )}
        </ScrollView>
    );
};
