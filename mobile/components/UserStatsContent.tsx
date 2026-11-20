import React, { useEffect, useState, useCallback, useRef } from "react";
import {
    View,
    Text,
    ScrollView,
    TouchableOpacity,
    ActivityIndicator,
    RefreshControl
} from "react-native";
import { useSQLiteContext } from "expo-sqlite";
import { useColorScheme } from "nativewind";
import Ionicons from "@expo/vector-icons/Ionicons";
import {
    getUserGlobalStatsLocal,
    UserGlobalStats
} from "../db/helpers/user-stats";
import { useAppSettings } from "../db/helpers/app-settings-context";
import { getBadgeData, evaluateBadges, BadgeItem } from "../db/helpers/badges";
import { palette } from "../constants/theme";
import { CalendarHeatmap } from "./charts/CalendarHeatmap";
import { CardStateBar } from "./charts/CardStateBar";
import { ForecastChart } from "./charts/ForecastChart";
import { DailyStreakProgressCard } from "./DailyStreakProgressCard";

interface UserStatsContentProps {
    paddingBottom?: number;
}

const FORECAST_RANGE_DAYS = 14;

type IoniconName = React.ComponentProps<typeof Ionicons>["name"];

interface StatRowProps {
    label: string;
    value: string;
    valueClass?: string;
}

const StatRow: React.FC<StatRowProps> = ({ label, value, valueClass }) => (
    <View className="flex-row items-center justify-between py-2">
        <Text className="text-gray-500 dark:text-gray-400 text-sm flex-1 pr-4">
            {label}
        </Text>
        <Text className={`text-sm font-bold ${valueClass || "text-gray-800 dark:text-gray-200"}`}>
            {value}
        </Text>
    </View>
);

interface KpiItem {
    id: string;
    icon: IoniconName;
    label: string;
    value: string;
    sub: string;
    extraSub?: string;
    explanation: string;
}

const KpiCard: React.FC<{
    item: KpiItem;
    iconColor: string;
    isSelected: boolean;
    onPress: () => void;
}> = ({ item, iconColor, isSelected, onPress }) => (
    <TouchableOpacity
        activeOpacity={0.8}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityState={{ selected: isSelected }}
        className={`flex-1 bg-white dark:bg-gray-900 p-3.5 rounded-xl border ${
            isSelected
                ? "border-primary-600 dark:border-primary-400 bg-primary-50/40 dark:bg-primary-950/30"
                : "border-gray-200 dark:border-gray-700"
        }`}
    >
        <View className="flex-row items-center gap-1.5 mb-1.5">
            <Ionicons name={item.icon} size={16} color={iconColor} />
            <Text className="text-xs font-medium text-gray-500 dark:text-gray-400 flex-1" numberOfLines={1}>
                {item.label}
            </Text>
            <Ionicons
                name={isSelected ? "chevron-up" : "information-circle-outline"}
                size={14}
                color={iconColor}
            />
        </View>
        <Text className="text-xl font-bold text-gray-900 dark:text-gray-100" numberOfLines={1}>
            {item.value}
        </Text>
        <Text className="text-xs text-gray-500 dark:text-gray-400 mt-0.5" numberOfLines={1}>
            {item.sub}
        </Text>
        {item.extraSub ? (
            <Text className="text-xs font-bold text-rose-600 dark:text-rose-400 mt-0.5" numberOfLines={1}>
                {item.extraSub}
            </Text>
        ) : null}
    </TouchableOpacity>
);

export const UserStatsContent: React.FC<UserStatsContentProps> = ({ paddingBottom = 100 }) => {
    const db = useSQLiteContext();
    const { t } = useAppSettings();
    const { colorScheme } = useColorScheme();
    const isDark = colorScheme === "dark";
    const scrollRef = useRef<ScrollView>(null);

    const [viewMode, setViewMode] = useState<"summary" | "details">("summary");
    const [stats, setStats] = useState<UserGlobalStats | null>(null);
    const [badges, setBadges] = useState<BadgeItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState(false);

    // Interactive selection states
    const [selectedKpiId, setSelectedKpiId] = useState<string | null>(null);
    const [selectedMaturityKey, setSelectedMaturityKey] = useState<string | null>(null);
    const [selectedRatingKey, setSelectedRatingKey] = useState<string | null>(null);
    const [selectedBadgeId, setSelectedBadgeId] = useState<string | null>(null);

    // Interactive FSRS Memory Explorer state in Details tab
    const [fsrsExplorerTab, setFsrsExplorerTab] = useState<"stability" | "difficulty" | "hourly">("stability");
    const [selectedBinIdx, setSelectedBinIdx] = useState<number>(0);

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

    const switchViewMode = (mode: "summary" | "details") => {
        setViewMode(mode);
        scrollRef.current?.scrollTo({ y: 0, animated: false });
    };

    const earnedBadges = badges.filter((b) => b.unlocked);
    const primaryIconColor = isDark ? "#B7A8C6" : "#5F4F73";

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

    const renderSummaryView = (data: UserGlobalStats) => {
        const retentionDisplay = data.trueRetentionRate !== null ? `${data.trueRetentionRate}%` : "—";
        const kpiRows: KpiItem[][] = [
            [
                {
                    id: "studied_today",
                    icon: "time-outline",
                    label: t("stats.studied_today"),
                    value: data.todayStudyTimeFormatted,
                    sub: t("stats.total_time_short").replace("{value}", data.totalStudyTimeFormatted),
                    explanation: t("stats.kpi_studied_today_explain")
                        .replace("{today}", data.todayStudyTimeFormatted)
                        .replace("{total}", data.totalStudyTimeFormatted)
                        .replace("{reviews}", String(data.todayReviewsCount))
                },
                {
                    id: "retention",
                    icon: "checkmark-circle-outline",
                    label: t("stats.true_retention"),
                    value: retentionDisplay,
                    sub: t("stats.facts_short").replace("{count}", data.totalRememberedFacts.toLocaleString()),
                    explanation: t("stats.kpi_retention_explain")
                        .replace("{rate}", retentionDisplay)
                        .replace("{facts}", data.totalRememberedFacts.toLocaleString())
                }
            ],
            [
                {
                    id: "best_streak",
                    icon: "flame-outline",
                    label: t("stats.best_streak"),
                    value: t("stats.days_short").replace("{count}", String(data.longestStreak)),
                    sub: t("stats.avg_speed_short").replace("{value}", data.avgSpeedFormatted),
                    explanation: t("stats.kpi_streak_explain")
                        .replace("{best}", String(data.longestStreak))
                        .replace("{current}", String(data.currentStreak))
                        .replace("{speed}", data.avgSpeedFormatted)
                },
                {
                    id: "total_cards",
                    icon: "layers-outline",
                    label: t("stats.total_cards"),
                    value: data.cardStateDist.totalCards.toLocaleString(),
                    sub: t("stats.mature_short").replace("{count}", data.cardStateDist.matureCount.toLocaleString()),
                    extraSub: data.leechCount > 0
                        ? t("stats.leech_short").replace("{count}", String(data.leechCount))
                        : undefined,
                    explanation: t("stats.kpi_cards_explain")
                        .replace("{total}", data.cardStateDist.totalCards.toLocaleString())
                        .replace("{new}", data.cardStateDist.newCount.toLocaleString())
                        .replace("{learning}", data.cardStateDist.learningCount.toLocaleString())
                        .replace("{young}", data.cardStateDist.youngCount.toLocaleString())
                        .replace("{mature}", data.cardStateDist.matureCount.toLocaleString())
                }
            ]
        ];

        const allKpis = [...kpiRows[0], ...kpiRows[1]];
        const activeKpi = allKpis.find((k) => k.id === selectedKpiId) ?? null;

        const maturitySegments = [
            {
                key: "new",
                label: t("stats.state_new"),
                count: data.cardStateDist.newCount,
                color: isDark ? palette.maturity.new.dark : palette.maturity.new.light,
                explain: t("stats.state_new_explain")
            },
            {
                key: "learning",
                label: t("stats.state_learning"),
                count: data.cardStateDist.learningCount,
                color: isDark ? palette.maturity.learning.dark : palette.maturity.learning.light,
                explain: t("stats.state_learning_explain")
            },
            {
                key: "young",
                label: t("stats.state_young"),
                count: data.cardStateDist.youngCount,
                color: isDark ? palette.maturity.young.dark : palette.maturity.young.light,
                explain: t("stats.state_young_explain")
            },
            {
                key: "mature",
                label: t("stats.state_mature"),
                count: data.cardStateDist.matureCount,
                color: isDark ? palette.maturity.mature.dark : palette.maturity.mature.light,
                explain: t("stats.state_mature_explain")
            }
        ];

        const activeMaturity = maturitySegments.find((m) => m.key === selectedMaturityKey) ?? null;

        const ratingItems = [
            {
                key: "again",
                label: t("stats.answer_again"),
                count: data.ratingDist.againCount,
                barClass: "bg-rose-500",
                textClass: "text-rose-600 dark:text-rose-400",
                explain: t("stats.rating_again_explain")
            },
            {
                key: "hard",
                label: t("stats.answer_hard"),
                count: data.ratingDist.hardCount,
                barClass: "bg-amber-500",
                textClass: "text-amber-600 dark:text-amber-400",
                explain: t("stats.rating_hard_explain")
            },
            {
                key: "good",
                label: t("stats.answer_good"),
                count: data.ratingDist.goodCount,
                barClass: "bg-grade-good dark:bg-grade-good-dark",
                textClass: "text-grade-goodText dark:text-grade-goodText-dark",
                explain: t("stats.rating_good_explain")
            },
            {
                key: "easy",
                label: t("stats.answer_easy"),
                count: data.ratingDist.easyCount,
                barClass: "bg-primary-600",
                textClass: "text-primary-700 dark:text-primary-300",
                explain: t("stats.rating_easy_explain")
            }
        ];

        const activeRating = ratingItems.find((r) => r.key === selectedRatingKey) ?? null;
        const activeBadge = badges.find((b) => b.id === selectedBadgeId) ?? null;

        const totalCards = data.cardStateDist.totalCards;
        const totalRatings = data.ratingDist.totalCount;

        return (
            <>
                <DailyStreakProgressCard
                    currentStreak={data.currentStreak}
                    todayReviewsCount={data.todayReviewsCount}
                    dueTodayCards={data.dueTodayCards}
                    onPress={() => switchViewMode("details")}
                    className="mb-3"
                />

                <View className="flex-row items-center gap-1.5 mb-2.5 px-1">
                    <Ionicons name="hand-left-outline" size={13} color={primaryIconColor} />
                    <Text className="text-xs text-gray-500 dark:text-gray-400 flex-1">
                        {t("stats.interactive_hint")}
                    </Text>
                </View>

                <View className="gap-3 mb-3.5">
                    {kpiRows.map((row, rowIdx) => (
                        <View key={rowIdx} className="flex-row gap-3">
                            {row.map((item) => (
                                <KpiCard
                                    key={item.id}
                                    item={item}
                                    iconColor={primaryIconColor}
                                    isSelected={selectedKpiId === item.id}
                                    onPress={() =>
                                        setSelectedKpiId((prev) => (prev === item.id ? null : item.id))
                                    }
                                />
                            ))}
                        </View>
                    ))}

                    {activeKpi && (
                        <View className="bg-primary-50 dark:bg-primary-950/60 border border-primary-200 dark:border-primary-900 rounded-xl p-3.5 flex-row items-start gap-2.5">
                            <Ionicons name={activeKpi.icon} size={18} color={primaryIconColor} style={{ marginTop: 1 }} />
                            <View className="flex-1">
                                <Text className="text-xs font-bold text-primary-900 dark:text-primary-200">
                                    {activeKpi.label} · {activeKpi.value}
                                </Text>
                                <Text className="text-xs text-primary-900/85 dark:text-primary-200/85 mt-1 leading-5">
                                    {activeKpi.explanation}
                                </Text>
                            </View>
                            <TouchableOpacity
                                hitSlop={8}
                                onPress={() => setSelectedKpiId(null)}
                                accessibilityRole="button"
                            >
                                <Ionicons name="close" size={16} color={primaryIconColor} />
                            </TouchableOpacity>
                        </View>
                    )}
                </View>

                {/* Interactive Card State Distribution */}
                <View className="bg-white dark:bg-gray-900 p-4 rounded-xl border border-gray-200 dark:border-gray-700 mb-3.5">
                    <View className="flex-row items-center justify-between mb-3">
                        <Text className="text-sm font-bold text-gray-800 dark:text-gray-100">
                            {t("stats.card_state_distribution")}
                        </Text>
                        <Text className="text-xs font-bold text-gray-500 dark:text-gray-400">
                            {totalCards.toLocaleString()}
                        </Text>
                    </View>

                    <View className="h-3.5 w-full flex-row overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800 mb-3">
                        {totalCards > 0 &&
                            maturitySegments.map((seg, idx) =>
                                seg.count > 0 ? (
                                    <TouchableOpacity
                                        key={seg.key}
                                        activeOpacity={0.8}
                                        onPress={() =>
                                            setSelectedMaturityKey((prev) =>
                                                prev === seg.key ? null : seg.key
                                            )
                                        }
                                        style={{
                                            backgroundColor: seg.color,
                                            flexGrow: seg.count,
                                            opacity:
                                                selectedMaturityKey && selectedMaturityKey !== seg.key
                                                    ? 0.45
                                                    : 1,
                                            marginRight: idx === maturitySegments.length - 1 ? 0 : 2
                                        }}
                                    />
                                ) : null
                            )}
                    </View>

                    <View className="gap-2">
                        {[maturitySegments.slice(0, 2), maturitySegments.slice(2, 4)].map((pair, pairIdx) => (
                            <View key={pairIdx} className="flex-row gap-2.5">
                                {pair.map((seg) => {
                                    const isSel = selectedMaturityKey === seg.key;
                                    const pct = totalCards > 0 ? Math.round((seg.count / totalCards) * 100) : 0;
                                    return (
                                        <TouchableOpacity
                                            key={seg.key}
                                            activeOpacity={0.75}
                                            onPress={() =>
                                                setSelectedMaturityKey((prev) =>
                                                    prev === seg.key ? null : seg.key
                                                )
                                            }
                                            className={`flex-1 flex-row items-center justify-between px-2.5 py-2 rounded-lg border ${
                                                isSel
                                                    ? "bg-primary-50/70 dark:bg-primary-950/50 border-primary-300 dark:border-primary-800"
                                                    : "bg-gray-50 dark:bg-gray-800/60 border-gray-200 dark:border-gray-700"
                                            }`}
                                        >
                                            <View className="flex-row items-center gap-2 flex-1 pr-1">
                                                <View
                                                    style={{ backgroundColor: seg.color }}
                                                    className="w-2.5 h-2.5 rounded-sm"
                                                />
                                                <Text className="text-xs font-medium text-gray-700 dark:text-gray-300" numberOfLines={1}>
                                                    {seg.label}
                                                </Text>
                                            </View>
                                            <Text className="text-xs font-bold text-gray-800 dark:text-gray-200">
                                                {seg.count.toLocaleString()} ({pct}%)
                                            </Text>
                                        </TouchableOpacity>
                                    );
                                })}
                            </View>
                        ))}
                    </View>

                    {activeMaturity && (
                        <View className="mt-3 pt-2.5 border-t border-gray-200 dark:border-gray-700 flex-row items-start gap-2">
                            <View
                                style={{ backgroundColor: activeMaturity.color }}
                                className="w-3 h-3 rounded-sm mt-1"
                            />
                            <View className="flex-1">
                                <Text className="text-xs font-bold text-gray-800 dark:text-gray-100">
                                    {activeMaturity.label}: {activeMaturity.count.toLocaleString()}{" "}
                                    ({totalCards > 0 ? Math.round((activeMaturity.count / totalCards) * 100) : 0}%)
                                </Text>
                                <Text className="text-xs text-gray-600 dark:text-gray-400 mt-0.5 leading-4">
                                    {activeMaturity.explain}
                                </Text>
                            </View>
                        </View>
                    )}
                </View>

                {/* Interactive Answer Ratings */}
                <View className="bg-white dark:bg-gray-900 p-4 rounded-xl border border-gray-200 dark:border-gray-700 mb-3.5">
                    <View className="flex-row items-center justify-between mb-3">
                        <Text className="text-sm font-bold text-gray-800 dark:text-gray-100">
                            {t("stats.answer_ratings")}
                        </Text>
                        <Text className="text-xs font-bold text-gray-500 dark:text-gray-400">
                            {t("stats.total_count").replace("{count}", String(totalRatings))}
                        </Text>
                    </View>

                    {totalRatings === 0 ? (
                        <Text className="text-xs text-gray-500 dark:text-gray-400">
                            {t("stats.no_ratings_yet")}
                        </Text>
                    ) : (
                        <>
                            <View className="h-3.5 w-full flex-row overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800 mb-3">
                                {ratingItems.map((r, idx) =>
                                    r.count > 0 ? (
                                        <TouchableOpacity
                                            key={r.key}
                                            activeOpacity={0.8}
                                            onPress={() =>
                                                setSelectedRatingKey((prev) =>
                                                    prev === r.key ? null : r.key
                                                )
                                            }
                                            className={r.barClass}
                                            style={{
                                                flexGrow: r.count,
                                                opacity:
                                                    selectedRatingKey && selectedRatingKey !== r.key
                                                        ? 0.45
                                                        : 1,
                                                marginRight: idx === ratingItems.length - 1 ? 0 : 2
                                            }}
                                        />
                                    ) : null
                                )}
                            </View>

                            <View className="flex-row gap-2">
                                {ratingItems.map((r) => {
                                    const pct = Math.round((r.count / totalRatings) * 100);
                                    const isSel = selectedRatingKey === r.key;
                                    return (
                                        <TouchableOpacity
                                            key={r.key}
                                            activeOpacity={0.75}
                                            onPress={() =>
                                                setSelectedRatingKey((prev) =>
                                                    prev === r.key ? null : r.key
                                                )
                                            }
                                            className={`flex-1 items-center py-2 px-1 rounded-xl border ${
                                                isSel
                                                    ? "bg-primary-50/70 dark:bg-primary-950/50 border-primary-300 dark:border-primary-800"
                                                    : "bg-gray-50 dark:bg-gray-800/60 border-gray-200 dark:border-gray-700"
                                            }`}
                                        >
                                            <Text className={`text-xs font-bold ${r.textClass}`} numberOfLines={1}>
                                                {r.label}
                                            </Text>
                                            <Text className="text-xs font-bold text-gray-800 dark:text-gray-200 mt-0.5">
                                                {r.count}
                                            </Text>
                                            <Text className="text-[11px] text-gray-500 dark:text-gray-400">
                                                {pct}%
                                            </Text>
                                        </TouchableOpacity>
                                    );
                                })}
                            </View>

                            {activeRating && (
                                <View className="mt-3 pt-2.5 border-t border-gray-200 dark:border-gray-700">
                                    <Text className={`text-xs font-bold ${activeRating.textClass}`}>
                                        {activeRating.label}: {activeRating.count.toLocaleString()} (
                                        {Math.round((activeRating.count / totalRatings) * 100)}%)
                                    </Text>
                                    <Text className="text-xs text-gray-600 dark:text-gray-400 mt-0.5 leading-4">
                                        {activeRating.explain}
                                    </Text>
                                </View>
                            )}
                        </>
                    )}
                </View>

                {/* Interactive Achievement Badges */}
                <View className="bg-white dark:bg-gray-900 p-4 rounded-xl border border-gray-200 dark:border-gray-700 mb-4">
                    <View className="flex-row items-center justify-between mb-3">
                        <Text className="text-sm font-bold text-gray-800 dark:text-gray-100">
                            {t("stats.badges")}
                        </Text>
                        <Text className="text-xs font-bold text-primary-700 dark:text-primary-300">
                            {t("stats.badges_summary_sub")
                                .replace("{earned}", String(earnedBadges.length))
                                .replace("{total}", String(badges.length))}
                        </Text>
                    </View>

                    <View className="flex-row flex-wrap gap-2">
                        {badges.map((badge) => {
                            const isSel = selectedBadgeId === badge.id;
                            return (
                                <TouchableOpacity
                                    key={badge.id}
                                    activeOpacity={0.75}
                                    onPress={() =>
                                        setSelectedBadgeId((prev) =>
                                            prev === badge.id ? null : badge.id
                                        )
                                    }
                                    className={`flex-row items-center gap-1.5 px-3 py-2 rounded-lg border ${
                                        isSel
                                            ? "bg-primary-100 dark:bg-primary-900/70 border-primary-500 dark:border-primary-400"
                                            : badge.unlocked
                                            ? "bg-primary-50 dark:bg-primary-950/60 border-primary-200 dark:border-primary-900"
                                            : "bg-gray-50 dark:bg-gray-800 border-gray-200 dark:border-gray-700"
                                    }`}
                                >
                                    <Ionicons
                                        name={badge.unlocked ? "trophy" : "ellipse-outline"}
                                        size={14}
                                        color={badge.unlocked ? primaryIconColor : isDark ? "#8E8496" : "#9A90A8"}
                                    />
                                    <Text
                                        className={`text-xs font-bold ${
                                            badge.unlocked
                                                ? "text-primary-800 dark:text-primary-300"
                                                : "text-gray-600 dark:text-gray-300"
                                        }`}
                                    >
                                        {t(badge.titleKey)}
                                    </Text>
                                    {!badge.unlocked ? (
                                        <Text className="text-xs text-gray-500 dark:text-gray-400">
                                            ({badge.displayProgress.endsWith("%")
                                                ? badge.displayProgress
                                                : `${badge.current}/${badge.target}`})
                                        </Text>
                                    ) : null}
                                </TouchableOpacity>
                            );
                        })}
                    </View>

                    {activeBadge && (() => {
                        const pct =
                            activeBadge.target > 0
                                ? Math.min(100, Math.round((activeBadge.current / activeBadge.target) * 100))
                                : 0;
                        const remaining = Math.max(0, activeBadge.target - activeBadge.current);
                        return (
                            <View className="mt-3 pt-3 border-t border-gray-200 dark:border-gray-700">
                                <View className="flex-row items-center justify-between">
                                    <Text className="text-xs font-bold text-gray-800 dark:text-gray-100">
                                        {t(activeBadge.titleKey)}
                                    </Text>
                                    <Text className="text-xs font-bold text-primary-700 dark:text-primary-300">
                                        {activeBadge.unlocked
                                            ? t("stats.unlocked")
                                            : `${pct}%`}
                                    </Text>
                                </View>
                                <Text className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                                    {t(activeBadge.descKey)}
                                </Text>
                                <View className="h-2 w-full bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden mt-2">
                                    <View
                                        className={`h-full rounded-full ${
                                            activeBadge.unlocked
                                                ? "bg-primary-600 dark:bg-primary-500"
                                                : "bg-amber-500"
                                        }`}
                                        style={{ width: `${activeBadge.unlocked ? 100 : pct}%` }}
                                    />
                                </View>
                                <Text className="text-[11px] text-gray-500 dark:text-gray-400 mt-1">
                                    {activeBadge.displayProgress.endsWith("%") && !activeBadge.unlocked
                                        ? `${activeBadge.displayProgress} / ${activeBadge.target}%`
                                        : `${activeBadge.displayProgress}${
                                              !activeBadge.unlocked && remaining > 0
                                                  ? ` · ${t("stats.to_go").replace("{count}", String(remaining))}`
                                                  : ""
                                          }`}
                                </Text>
                            </View>
                        );
                    })()}
                </View>

                <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => switchViewMode("details")}
                    accessibilityRole="button"
                    className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 py-3.5 px-4 rounded-xl flex-row items-center justify-center gap-2"
                >
                    <Text className="text-sm font-bold text-primary-800 dark:text-primary-300">
                        {t("stats.view_full_details")}
                    </Text>
                    <Ionicons name="arrow-forward" size={16} color={primaryIconColor} />
                </TouchableOpacity>
            </>
        );
    };

    const renderFsrsExplorerCard = (data: UserGlobalStats) => {
        const tabs: { key: "stability" | "difficulty" | "hourly"; label: string; icon: IoniconName }[] = [
            { key: "stability", label: t("stats.fsrs_tab_stability"), icon: "shield-checkmark-outline" },
            { key: "difficulty", label: t("stats.fsrs_tab_difficulty"), icon: "speedometer-outline" },
            { key: "hourly", label: t("stats.fsrs_tab_hourly"), icon: "time-outline" }
        ];

        const hourlyBuckets: { label: string; detailLabel: string; count: number; extra: number }[] = [];
        for (let i = 0; i < 12; i++) {
            const even = data.hourlyStats[i * 2];
            const odd = data.hourlyStats[i * 2 + 1];
            const evenCount = even?.totalReviews ?? 0;
            const oddCount = odd?.totalReviews ?? 0;
            const totalCount = evenCount + oddCount;
            const weightedAcc =
                totalCount > 0
                    ? Math.round(
                          (((even?.accuracyPct ?? 0) * evenCount +
                              (odd?.accuracyPct ?? 0) * oddCount) /
                              totalCount) *
                              10
                      ) / 10
                    : 0;
            const startLabel = even?.label ?? `${i * 2}`;
            const nextEvenLabel = data.hourlyStats[(i * 2 + 2) % 24]?.label ?? "12AM";
            hourlyBuckets.push({
                label: startLabel,
                detailLabel: `${startLabel}–${nextEvenLabel}`,
                count: totalCount,
                extra: weightedAcc
            });
        }

        const items: { label: string; detailLabel?: string; count: number; extra?: number }[] =
            fsrsExplorerTab === "stability"
                ? data.stabilityBins.map((b) => ({ label: b.label, count: b.count, extra: undefined }))
                : fsrsExplorerTab === "difficulty"
                ? data.difficultyBins.map((b) => ({ label: b.label, count: b.count, extra: undefined }))
                : hourlyBuckets;

        const maxVal = Math.max(1, ...items.map((i) => i.count));
        const totalVal = items.reduce((s, i) => s + i.count, 0);
        const safeIdx = selectedBinIdx < items.length ? selectedBinIdx : 0;
        const selectedItem = items[safeIdx] ?? items[0];
        const selectedPct = totalVal > 0 && selectedItem ? Math.round((selectedItem.count / totalVal) * 100) : 0;

        const subtitle =
            fsrsExplorerTab === "stability"
                ? t("stats.fsrs_stability_sub")
                : fsrsExplorerTab === "difficulty"
                ? t("stats.fsrs_difficulty_sub")
                : t("stats.fsrs_hourly_sub");

        return (
            <View className="bg-white dark:bg-gray-900 p-5 rounded-xl border border-gray-200 dark:border-gray-600 mb-6">
                <Text className="text-gray-800 dark:text-gray-100 font-bold text-sm mb-2.5">
                    {t("stats.fsrs_histogram_title")}
                </Text>

                <View className="flex-row bg-gray-100 dark:bg-gray-800 p-1 rounded-xl border border-gray-200 dark:border-gray-700 mb-3 gap-1">
                    {tabs.map((tab) => {
                        const active = fsrsExplorerTab === tab.key;
                        return (
                            <TouchableOpacity
                                key={tab.key}
                                activeOpacity={0.75}
                                onPress={() => {
                                    setFsrsExplorerTab(tab.key);
                                    setSelectedBinIdx(0);
                                }}
                                accessibilityRole="tab"
                                accessibilityState={{ selected: active }}
                                className={`flex-1 flex-row items-center justify-center py-2 px-1.5 rounded-lg gap-1 ${
                                    active
                                        ? "bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700"
                                        : "border border-transparent"
                                }`}
                            >
                                <Ionicons
                                    name={tab.icon}
                                    size={13}
                                    color={active ? primaryIconColor : isDark ? "#8E8496" : "#655C74"}
                                />
                                <Text
                                    className={`text-xs font-bold ${
                                        active
                                            ? "text-primary-800 dark:text-primary-300"
                                            : "text-gray-500 dark:text-gray-400"
                                    }`}
                                    numberOfLines={1}
                                >
                                    {tab.label}
                                </Text>
                            </TouchableOpacity>
                        );
                    })}
                </View>

                <Text className="text-xs text-gray-500 dark:text-gray-400 mb-3 leading-4">
                    {subtitle}
                </Text>

                {selectedItem && (
                    <View className="bg-primary-50 dark:bg-primary-950/60 border border-primary-200 dark:border-primary-900 rounded-xl px-3.5 py-2 mb-3 flex-row items-center justify-between">
                        <Text className="text-xs font-bold text-primary-900 dark:text-primary-200">
                            {fsrsExplorerTab === "hourly"
                                ? t("stats.fsrs_hour_detail")
                                      .replace("{label}", selectedItem.detailLabel ?? selectedItem.label)
                                      .replace("{count}", selectedItem.count.toLocaleString())
                                      .replace("{acc}", String(selectedItem.extra ?? 0))
                                : `${selectedItem.label}: ${t("stats.fsrs_bin_cards")
                                      .replace("{count}", selectedItem.count.toLocaleString())
                                      .replace("{pct}", String(selectedPct))}`}
                        </Text>
                    </View>
                )}

                <View className="flex-row items-end" style={{ height: 110 }}>
                    {items.map((item, idx) => {
                        const isSel = idx === safeIdx;
                        const h =
                            item.count > 0
                                ? Math.max(10, Math.round((item.count / maxVal) * 90))
                                : 0;
                        return (
                            <TouchableOpacity
                                key={`${item.label}-${idx}`}
                                activeOpacity={0.75}
                                onPress={() => setSelectedBinIdx(idx)}
                                className="flex-1 items-center justify-end h-full"
                            >
                                {item.count > 0 && isSel && (
                                    <Text className="text-[10px] font-bold text-primary-800 dark:text-primary-300 mb-1" numberOfLines={1}>
                                        {item.count}
                                    </Text>
                                )}
                                <View
                                    style={{
                                        height: h > 0 ? h : isSel ? 6 : 3,
                                        width: "68%",
                                        backgroundColor: isSel
                                            ? primaryIconColor
                                            : h > 0
                                            ? isDark
                                                ? "#5F5468"
                                                : "#CBC5EA"
                                            : isDark
                                            ? "#332E36"
                                            : "#EDE9F4"
                                    }}
                                    className="rounded-t-md"
                                />
                            </TouchableOpacity>
                        );
                    })}
                </View>

                <View className="flex-row mt-1.5 -mx-1">
                    {items.map((item, idx) => {
                        const isSel = idx === safeIdx;
                        return (
                            <TouchableOpacity
                                key={`lbl-${item.label}-${idx}`}
                                activeOpacity={0.75}
                                onPress={() => setSelectedBinIdx(idx)}
                                className="flex-1 items-center py-0.5"
                            >
                                <Text
                                    numberOfLines={1}
                                    className={`text-[9px] ${
                                        isSel
                                            ? "font-bold text-primary-800 dark:text-primary-300"
                                            : "text-gray-500 dark:text-gray-400"
                                    }`}
                                >
                                    {item.label}
                                </Text>
                            </TouchableOpacity>
                        );
                    })}
                </View>
            </View>
        );
    };

    const renderDetailsView = (data: UserGlobalStats) => (
        <>
            <ForecastChart days={data.forecastDays} />

            <CalendarHeatmap
                days={data.heatmapDays}
                currentStreak={data.currentStreak}
                longestStreak={data.longestStreak}
            />

            {renderFsrsExplorerCard(data)}

            <CardStateBar data={data.cardStateDist} />

            <View className="bg-white dark:bg-gray-900 p-5 rounded-xl border border-gray-200 dark:border-gray-600 mb-6">
                <Text className="text-gray-800 dark:text-gray-100 font-bold text-sm mb-3">
                    {t("stats.study_time_and_metrics")}
                </Text>

                <StatRow label={t("stats.time_reviewed")} value={data.todayStudyTimeFormatted} />
                <StatRow label={t("stats.total")} value={data.totalStudyTimeFormatted} />
                <StatRow label={t("stats.average_per_review")} value={data.avgSpeedFormatted} />
                <StatRow label={t("stats.current_streak")} value={`${data.currentStreak}`} />
                <StatRow label={t("stats.best_streak")} value={`${data.longestStreak}`} />
                <StatRow
                    label={t("stats.facts_retained")}
                    value={data.totalRememberedFacts.toLocaleString()}
                />
                <StatRow
                    label={t("stats.true_retention")}
                    value={data.trueRetentionRate !== null ? `${data.trueRetentionRate}%` : t("stats.not_available")}
                />
                <StatRow
                    label={t("stats.leech_cards")}
                    value={`${data.leechCount}`}
                    valueClass={data.leechCount > 0 ? "text-rose-600 dark:text-rose-400" : undefined}
                />

                <View className="border-t border-gray-200 dark:border-gray-700 mt-3 pt-3">
                    <View className="flex-row items-center justify-between mb-1">
                        <Text className="text-gray-800 dark:text-gray-100 font-bold text-sm">
                            {t("stats.answer_ratings")}
                        </Text>
                        <Text className="text-xs font-bold text-gray-500 dark:text-gray-400">
                            {t("stats.total_count").replace("{count}", String(data.ratingDist.totalCount))}
                        </Text>
                    </View>
                    <StatRow
                        label={t("stats.answer_again")}
                        value={`${data.ratingDist.againCount}`}
                        valueClass="text-rose-600 dark:text-rose-400"
                    />
                    <StatRow
                        label={t("stats.answer_hard")}
                        value={`${data.ratingDist.hardCount}`}
                        valueClass="text-amber-600 dark:text-amber-400"
                    />
                    <StatRow
                        label={t("stats.answer_good")}
                        value={`${data.ratingDist.goodCount}`}
                        valueClass="text-grade-goodText dark:text-grade-goodText-dark"
                    />
                    <StatRow
                        label={t("stats.answer_easy")}
                        value={`${data.ratingDist.easyCount}`}
                        valueClass="text-primary-700 dark:text-primary-300"
                    />
                </View>
            </View>

            <View className="bg-white dark:bg-gray-900 p-5 rounded-xl border border-gray-200 dark:border-gray-600 mb-6">
                <View className="flex-row items-center justify-between mb-2">
                    <Text className="text-gray-800 dark:text-gray-100 font-bold text-sm">
                        {t("stats.badges")}
                    </Text>
                    <Text className="text-xs font-bold text-gray-500 dark:text-gray-400">
                        {`${earnedBadges.length}/${badges.length}`}
                    </Text>
                </View>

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
                                <Text className="text-gray-700 dark:text-gray-200 text-base font-bold flex-1 pr-3">
                                    {t(badge.titleKey)}
                                </Text>
                                {badge.unlocked && (
                                    <Text className="text-xs font-bold text-primary-700 dark:text-primary-400">
                                        {t("stats.unlocked")}
                                    </Text>
                                )}
                            </View>
                            <Text className="text-gray-500 dark:text-gray-400 text-xs mt-1">
                                {t(badge.descKey)}
                            </Text>
                            <View className="h-2 w-full bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden mt-2.5">
                                <View
                                    className={`h-full rounded-full ${
                                        badge.unlocked
                                            ? "bg-primary-600 dark:bg-primary-500"
                                            : "bg-red-600 dark:bg-red-500"
                                    }`}
                                    style={{ width: `${badge.unlocked ? 100 : pct}%` }}
                                />
                            </View>
                            <Text className="text-gray-500 dark:text-gray-400 text-xs mt-1.5">
                                {badge.displayProgress.endsWith("%") && !badge.unlocked
                                    ? `${badge.displayProgress} / ${badge.target}%`
                                    : `${badge.displayProgress}${
                                          !badge.unlocked && remaining > 0
                                              ? ` · ${t("stats.to_go").replace("{count}", String(remaining))}`
                                              : ""
                                      }`}
                            </Text>
                        </View>
                    );
                })}
            </View>
        </>
    );

    return (
        <ScrollView
            ref={scrollRef}
            className="flex-1 px-5 pt-4"
            contentContainerStyle={{ paddingBottom }}
            showsVerticalScrollIndicator={false}
            refreshControl={
                <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={["#5F4F73"]} />
            }
        >
            {stats && (
                <>
                    <View className="bg-gray-100 dark:bg-gray-800 p-1 rounded-xl flex-row border border-gray-200 dark:border-gray-700 mb-4">
                        {(["summary", "details"] as const).map((tabKey) => {
                            const active = viewMode === tabKey;
                            return (
                                <TouchableOpacity
                                    key={tabKey}
                                    activeOpacity={0.8}
                                    onPress={() => switchViewMode(tabKey)}
                                    accessibilityRole="button"
                                    accessibilityState={{ selected: active }}
                                    className={`flex-1 py-2.5 rounded-lg items-center justify-center ${
                                        active
                                            ? "bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700"
                                            : "border border-transparent"
                                    }`}
                                >
                                    <Text
                                        className={`text-sm font-bold ${
                                            active
                                                ? "text-primary-800 dark:text-primary-300"
                                                : "text-gray-500 dark:text-gray-400"
                                        }`}
                                    >
                                        {t(tabKey === "summary" ? "stats.tab_summary" : "stats.tab_details")}
                                    </Text>
                                </TouchableOpacity>
                            );
                        })}
                    </View>

                    {viewMode === "summary" ? renderSummaryView(stats) : renderDetailsView(stats)}
                </>
            )}
        </ScrollView>
    );
};
