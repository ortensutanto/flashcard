import React, { useEffect, useState, useCallback, useRef } from "react";
import {
    View,
    Text,
    ScrollView,
    TouchableOpacity,
    ActivityIndicator,
    RefreshControl,
    useWindowDimensions
} from "react-native";
import { useSQLiteContext } from "expo-sqlite";
import { useColorScheme } from "nativewind";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import {
    getUserGlobalStatsLocal,
    UserGlobalStats
} from "../db/helpers/user-stats";
import { useAppSettings } from "../db/helpers/app-settings-context";
import { getBadgeData, evaluateBadges, BadgeItem } from "../db/helpers/badges";
import { palette, controlTokens } from "../constants/theme";
import { CalendarHeatmap } from "./charts/CalendarHeatmap";
import { ForecastChart } from "./charts/ForecastChart";
import { DailyStreakProgressCard } from "./DailyStreakProgressCard";

interface UserStatsContentProps {
    paddingBottom?: number;
}

const FORECAST_RANGE_DAYS = 14;

interface StatRowProps {
    label: string;
    value: string;
    valueColor?: string;
}

const StatRow: React.FC<StatRowProps> = ({ label, value, valueColor }) => {
    const { colorScheme } = useColorScheme();
    const tokens = controlTokens(colorScheme === "dark");
    return (
        <View className="flex-row items-center justify-between py-2">
            <Text style={{ color: tokens.secondaryText }} className="text-[15px] flex-1 pr-4">
                {label}
            </Text>
            <Text style={{ color: valueColor ?? tokens.emphasisText }} className="text-[15px] font-bold">
                {value}
            </Text>
        </View>
    );
};

interface KpiItem {
    id: string;
    label: string;
    value: string;
    sub: string;
    extraSub?: string;
}

const STABILITY_UNIT_MAP: Record<string, { d: string; m: string; y: string }> = {
    en: { d: "d", m: "m", y: "y" },
    id: { d: "hr", m: "bln", y: "thn" },
    ja: { d: "日", m: "ヶ月", y: "年" },
    zh: { d: "天", m: "月", y: "年" },
    es: { d: "d", m: "m", y: "a" }
};

function localizeStabilityLabel(label: string, lang: string): string {
    const units = STABILITY_UNIT_MAP[lang] ?? STABILITY_UNIT_MAP.en;
    return label.replace(/([dmy])$/, (u) => units[u as "d" | "m" | "y"] ?? u);
}

export const UserStatsContent: React.FC<UserStatsContentProps> = ({ paddingBottom = 100 }) => {
    const db = useSQLiteContext();
    const { t, settings } = useAppSettings();
    const { colorScheme } = useColorScheme();
    const isDark = colorScheme === "dark";
    const mode = isDark ? "dark" : "light";
    const tokens = controlTokens(isDark);
    const cardSurface = {
        backgroundColor: tokens.controlFill,
        borderRadius: tokens.controlRadius,
        ...tokens.controlShadow.card
    };
    const raisedSurface = {
        backgroundColor: tokens.controlFillRaise,
        borderRadius: tokens.controlRadius,
        ...tokens.controlShadow.chip
    };
    const { width: windowWidth } = useWindowDimensions();
    // Expanded width (tablet, iPad Split View wide half, landscape) reflows the
    // summary band and caps the reading measure. Split View narrow windows fall
    // back to the phone layout automatically.
    const isExpanded = windowWidth >= 700;
    const contentMaxWidth = 840;
    const scrollRef = useRef<ScrollView>(null);

    const [viewMode, setViewMode] = useState<"summary" | "details">("summary");
    const [stats, setStats] = useState<UserGlobalStats | null>(null);
    const [badges, setBadges] = useState<BadgeItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState(false);

    // Selection state for the chart legends
    const [selectedMaturityKey, setSelectedMaturityKey] = useState<string | null>(null);
    const [selectedRatingKey, setSelectedRatingKey] = useState<string | null>(null);
    const [selectedBadgeId, setSelectedBadgeId] = useState<string | null>(null);

    // Memory explorer selection (Details tab)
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
    const primaryIconColor = tokens.highlight;

    if (loading && !refreshing) {
        return (
            <View className="flex-1 justify-center items-center py-16">
                <ActivityIndicator size="large" color={tokens.highlight} />
                <Text style={{ color: tokens.secondaryText }} className="text-[15px] mt-3">
                    {t("stats.calculating")}
                </Text>
            </View>
        );
    }

    if (error && !stats) {
        return (
            <ScrollView
                className="flex-1 px-6 pt-4"
                contentContainerStyle={{ paddingBottom }}
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[tokens.highlight]} />
                }
            >
                <View style={cardSurface} className="p-5">
                    <Text style={{ color: tokens.emphasisText }} className="text-[20px] font-bold">
                        {t("stats.error_title")}
                    </Text>
                    <Text style={{ color: tokens.secondaryText }} className="text-[15px] mt-1 mb-4">
                        {t("stats.error_body")}
                    </Text>
                    <TouchableOpacity
                        onPress={onRefresh}
                        style={{ backgroundColor: tokens.highlight, borderRadius: tokens.controlRadius }}
                        className="min-h-[48px] justify-center items-center"
                        activeOpacity={0.85}
                        accessibilityRole="button"
                        accessibilityLabel={t("stats.retry")}
                    >
                        <Text style={{ color: tokens.highlightInk }} className="text-[15px] font-medium">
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
                    label: t("stats.studied_today"),
                    value: data.todayStudyTimeFormatted,
                    sub: t("stats.total_time_short").replace("{value}", data.totalStudyTimeFormatted)
                },
                {
                    id: "retention",
                    label: t("stats.true_retention"),
                    value: retentionDisplay,
                    sub: t("stats.facts_short").replace("{count}", data.totalRememberedFacts.toLocaleString())
                }
            ],
            [
                {
                    id: "best_streak",
                    label: t("stats.best_streak"),
                    value: t("stats.days_short").replace("{count}", String(data.longestStreak)),
                    sub: t("stats.avg_speed_short").replace("{value}", data.avgSpeedFormatted)
                },
                {
                    id: "total_cards",
                    label: t("stats.total_cards"),
                    value: data.cardStateDist.totalCards.toLocaleString(),
                    sub: t("stats.mature_short").replace("{count}", data.cardStateDist.matureCount.toLocaleString()),
                    extraSub: data.leechCount > 0
                        ? t("stats.leech_short").replace("{count}", String(data.leechCount))
                        : undefined
                }
            ]
        ];

        const allKpis = [...kpiRows[0], ...kpiRows[1]];

        const maturitySegments = [
            {
                key: "new",
                label: t("stats.state_new"),
                count: data.cardStateDist.newCount,
                color: isDark ? palette.maturity.new.dark : palette.maturity.new.light,
            },
            {
                key: "learning",
                label: t("stats.state_learning"),
                count: data.cardStateDist.learningCount,
                color: isDark ? palette.maturity.learning.dark : palette.maturity.learning.light,
            },
            {
                key: "young",
                label: t("stats.state_young"),
                count: data.cardStateDist.youngCount,
                color: isDark ? palette.maturity.young.dark : palette.maturity.young.light,
            },
            {
                key: "mature",
                label: t("stats.state_mature"),
                count: data.cardStateDist.matureCount,
                color: isDark ? palette.maturity.mature.dark : palette.maturity.mature.light,
            }
        ];


        const ratingItems = [
            {
                key: "again",
                label: t("stats.answer_again"),
                count: data.ratingDist.againCount,
                barColor: palette.rating.again[mode],
                textColor: palette.rating.again[mode],
            },
            {
                key: "hard",
                label: t("stats.answer_hard"),
                count: data.ratingDist.hardCount,
                barColor: palette.rating.hard[mode],
                textColor: palette.rating.hard[mode],
            },
            {
                key: "good",
                label: t("stats.answer_good"),
                count: data.ratingDist.goodCount,
                barColor: palette.rating.good[mode],
                textColor: palette.rating.good[mode],
            },
            {
                key: "easy",
                label: t("stats.answer_easy"),
                count: data.ratingDist.easyCount,
                barColor: tokens.highlight,
                textColor: tokens.highlight,
            }
        ];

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

                <View style={cardSurface} className="p-4 mb-3.5">
                    <View className="flex-row flex-wrap">
                        {allKpis.map((item, idx) => {
                            const columns = isExpanded ? 4 : 2;
                            const isRight = idx % columns !== 0;
                            const isBottom = idx >= columns;
                            return (
                                <View
                                    key={item.id}
                                    style={{
                                        width: `${100 / (isExpanded ? 4 : 2)}%`,
                                        paddingLeft: isRight ? 14 : 0,
                                        paddingRight: isRight ? 0 : 14,
                                        paddingTop: isBottom ? 12 : 0,
                                        paddingBottom: isBottom ? 0 : 12,
                                        borderLeftWidth: isRight ? 1 : 0,
                                        borderLeftColor: tokens.hairline,
                                        borderTopWidth: isBottom ? 1 : 0,
                                        borderTopColor: tokens.hairline
                                    }}
                                >
                                    <Text style={{ color: tokens.secondaryText }} className="text-[13px] font-medium" numberOfLines={2}>
                                        {item.label}
                                    </Text>
                                    <Text style={{ color: tokens.emphasisText }} className="text-[20px] font-bold mt-0.5" numberOfLines={1}>
                                        {item.value}
                                    </Text>
                                    <Text style={{ color: tokens.secondaryText }} className="text-[13px] mt-0.5" numberOfLines={2}>
                                        {item.sub}
                                    </Text>
                                    {item.extraSub ? (
                                        <Text style={{ color: palette.rating.again[mode] }} className="text-[13px] font-bold mt-0.5" numberOfLines={1}>
                                            {item.extraSub}
                                        </Text>
                                    ) : null}
                                </View>
                            );
                        })}
                    </View>
                </View>

                {/* Card states */}
                <View style={cardSurface} className="p-4 mb-3.5">
                    <View className="flex-row items-center justify-between mb-3">
                        <Text style={{ color: tokens.emphasisText }} className="text-[15px] font-bold">
                            {t("stats.card_state_distribution")}
                        </Text>
                        <Text style={{ color: tokens.secondaryText }} className="text-[13px] font-bold">
                            {totalCards.toLocaleString()}
                        </Text>
                    </View>

                    <View style={{ backgroundColor: tokens.controlFillRaise, borderRadius: tokens.controlRadius }} className="h-3.5 w-full flex-row overflow-hidden mb-3">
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
                                            style={{
                                                backgroundColor: isSel ? tokens.controlFillSelected : tokens.controlFillRaise,
                                                borderRadius: tokens.controlRadius
                                            }}
                                            className="flex-1 min-h-[44px] flex-row items-center justify-between px-2.5 py-2"
                                        >
                                            <View className="flex-row items-center gap-2 flex-1 pr-1">
                                                <View
                                                    style={{ backgroundColor: seg.color }}
                                                    className="w-2.5 h-2.5 rounded-sm"
                                                />
                                                <Text style={{ color: isSel ? tokens.title : tokens.primaryText }} className="text-[13px] font-medium" numberOfLines={1}>
                                                    {seg.label}
                                                </Text>
                                            </View>
                                            <Text style={{ color: tokens.emphasisText }} className="text-[13px] font-bold">
                                                {seg.count.toLocaleString()} ({pct}%)
                                            </Text>
                                        </TouchableOpacity>
                                    );
                                })}
                            </View>
                        ))}
                    </View>

                </View>

                {/* Ratings */}
                <View style={cardSurface} className="p-4 mb-3.5">
                    <View className="flex-row items-center justify-between mb-3">
                        <Text style={{ color: tokens.emphasisText }} className="text-[15px] font-bold">
                            {t("stats.answer_ratings")}
                        </Text>
                        <Text style={{ color: tokens.secondaryText }} className="text-[13px] font-bold">
                            {t("stats.total_count").replace("{count}", String(totalRatings))}
                        </Text>
                    </View>

                    {totalRatings === 0 ? (
                        <Text style={{ color: tokens.secondaryText }} className="text-[13px]">
                            {t("stats.no_ratings_yet")}
                        </Text>
                    ) : (
                        <>
                            <View style={{ backgroundColor: tokens.controlFillRaise, borderRadius: tokens.controlRadius }} className="h-3.5 w-full flex-row overflow-hidden mb-3">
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
                                            style={{
                                                backgroundColor: r.barColor,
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
                                            style={{
                                                backgroundColor: isSel ? tokens.controlFillSelected : tokens.controlFillRaise,
                                                borderRadius: tokens.controlRadius
                                            }}
                                            className="flex-1 min-h-[44px] items-center justify-center py-2 px-1"
                                        >
                                            <Text style={{ color: r.textColor }} className="text-[13px] font-bold" numberOfLines={1}>
                                                {r.label}
                                            </Text>
                                            <Text style={{ color: tokens.emphasisText }} className="text-[13px] font-bold mt-0.5">
                                                {r.count}
                                            </Text>
                                            <Text style={{ color: tokens.secondaryText }} className="text-[11px]">
                                                {pct}%
                                            </Text>
                                        </TouchableOpacity>
                                    );
                                })}
                            </View>

                        </>
                    )}
                </View>

                {/* Badges */}
                <View style={cardSurface} className="p-4 mb-4">
                    <View className="flex-row items-center justify-between mb-3">
                        <Text style={{ color: tokens.emphasisText }} className="text-[15px] font-bold">
                            {t("stats.badges")}
                        </Text>
                        <Text style={{ color: tokens.highlight }} className="text-[13px] font-bold">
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
                                    style={{
                                        backgroundColor: isSel
                                            ? tokens.controlFillSelected
                                            : badge.unlocked
                                            ? tokens.controlFillRaise
                                            : tokens.controlFill,
                                        borderRadius: tokens.controlRadius
                                    }}
                                    className="min-h-[44px] flex-row items-center gap-1.5 px-3 py-2"
                                >
                                    <MaterialIcons
                                        name={badge.unlocked ? "emoji-events" : "radio-button-unchecked"}
                                        size={14}
                                        color={badge.unlocked ? tokens.highlight : tokens.mutedText}
                                    />
                                    <Text
                                        style={{ color: badge.unlocked ? tokens.title : tokens.secondaryText }}
                                        className="text-[13px] font-bold"
                                    >
                                        {t(badge.titleKey)}
                                    </Text>
                                    {!badge.unlocked ? (
                                        <Text style={{ color: tokens.secondaryText }} className="text-[13px]">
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
                            <View style={{ borderTopWidth: 1, borderTopColor: tokens.hairline }} className="mt-3 pt-3">
                                <View className="flex-row items-center justify-between">
                                    <Text style={{ color: tokens.emphasisText }} className="text-[13px] font-bold">
                                        {t(activeBadge.titleKey)}
                                    </Text>
                                    <Text style={{ color: tokens.highlight }} className="text-[13px] font-bold">
                                        {activeBadge.unlocked
                                            ? t("stats.unlocked")
                                            : `${pct}%`}
                                    </Text>
                                </View>
                                <Text style={{ color: tokens.secondaryText }} className="text-[13px] mt-0.5">
                                    {t(activeBadge.descKey)}
                                </Text>
                                <View style={{ backgroundColor: tokens.controlFillRaise, borderRadius: tokens.controlRadius }} className="h-2 w-full overflow-hidden mt-2">
                                    <View
                                        className="h-full"
                                        style={{
                                            backgroundColor: activeBadge.unlocked ? tokens.highlight : palette.rating.hard[mode],
                                            width: `${activeBadge.unlocked ? 100 : pct}%`
                                        }}
                                    />
                                </View>
                                <Text style={{ color: tokens.secondaryText }} className="text-[11px] mt-1">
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
                    className="self-center min-h-[44px] px-2 flex-row items-center justify-center gap-1.5"
                >
                    <Text style={{ color: tokens.highlight }} className="text-[15px] font-medium">
                        {t("stats.view_full_details")}
                    </Text>
                    <MaterialIcons name="arrow-forward" size={16} color={primaryIconColor} />
                </TouchableOpacity>
            </>
        );
    };

    const renderFsrsExplorerCard = (data: UserGlobalStats) => {
        const tabs: { key: "stability" | "difficulty" | "hourly"; label: string }[] = [
            { key: "stability", label: t("stats.fsrs_tab_stability") },
            { key: "difficulty", label: t("stats.fsrs_tab_difficulty") },
            { key: "hourly", label: t("stats.fsrs_tab_hourly") }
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
                ? data.stabilityBins.map((b) => ({ label: localizeStabilityLabel(b.label, settings.language), count: b.count, extra: undefined }))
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
            <View style={cardSurface} className="p-5 mb-6">
                <Text style={{ color: tokens.emphasisText }} className="font-bold text-[15px] mb-2.5">
                    {t("stats.fsrs_histogram_title")}
                </Text>

                <View style={{ backgroundColor: tokens.controlFillRaise, borderRadius: tokens.controlRadius, ...tokens.controlShadow.chip }} className="flex-row p-1 mb-3 gap-1">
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
                                style={{
                                    backgroundColor: active ? tokens.controlFillSelected : "transparent",
                                    borderRadius: tokens.controlRadius
                                }}
                                className="flex-1 min-h-[44px] items-center justify-center px-2"
                            >
                                <Text
                                    style={{ color: active ? tokens.title : tokens.secondaryText }}
                                    className="text-[13px] font-bold"
                                    numberOfLines={2}
                                >
                                    {tab.label}
                                </Text>
                            </TouchableOpacity>
                        );
                    })}
                </View>

                <Text style={{ color: tokens.secondaryText }} className="text-[13px] mb-3 leading-4">
                    {subtitle}
                </Text>

                {selectedItem && (
                    <View style={raisedSurface} className="px-3.5 py-2 mb-3 flex-row items-center justify-between">
                        <Text style={{ color: tokens.title }} className="text-[13px] font-bold">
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
                                    <Text style={{ color: tokens.highlight }} className="text-[11px] font-bold mb-1" numberOfLines={1}>
                                        {item.count}
                                    </Text>
                                )}
                                <View
                                    style={{
                                        height: h > 0 ? h : isSel ? 6 : 3,
                                        width: "68%",
                                        backgroundColor: h > 0 ? tokens.highlight : tokens.controlFillRaise,
                                        opacity: isSel || h === 0 ? 1 : 0.45,
                                        borderTopLeftRadius: 3,
                                        borderTopRightRadius: 3
                                    }}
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
                                    style={{ color: isSel ? tokens.title : tokens.secondaryText }}
                                    className={`text-[11px] ${isSel ? "font-bold" : ""}`}
                                >
                                    {idx % 3 === 0 || isSel ? item.label : " "}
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

            <View style={cardSurface} className="p-5 mb-6">
                <Text style={{ color: tokens.emphasisText }} className="font-bold text-[15px] mb-3">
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
                    valueColor={data.leechCount > 0 ? palette.rating.again[mode] : undefined}
                />

                <View style={{ borderTopWidth: 1, borderTopColor: tokens.hairline }} className="mt-3 pt-3">
                    <View className="flex-row items-center justify-between mb-1">
                        <Text style={{ color: tokens.emphasisText }} className="font-bold text-[15px]">
                            {t("stats.answer_ratings")}
                        </Text>
                        <Text style={{ color: tokens.secondaryText }} className="text-[13px] font-bold">
                            {t("stats.total_count").replace("{count}", String(data.ratingDist.totalCount))}
                        </Text>
                    </View>
                    <StatRow
                        label={t("stats.answer_again")}
                        value={`${data.ratingDist.againCount}`}
                        valueColor={palette.rating.again[mode]}
                    />
                    <StatRow
                        label={t("stats.answer_hard")}
                        value={`${data.ratingDist.hardCount}`}
                        valueColor={palette.rating.hard[mode]}
                    />
                    <StatRow
                        label={t("stats.answer_good")}
                        value={`${data.ratingDist.goodCount}`}
                        valueColor={palette.rating.good[mode]}
                    />
                    <StatRow
                        label={t("stats.answer_easy")}
                        value={`${data.ratingDist.easyCount}`}
                        valueColor={tokens.highlight}
                    />
                </View>
            </View>

            <View style={cardSurface} className="p-5 mb-6">
                <View className="flex-row items-center justify-between mb-2">
                    <Text style={{ color: tokens.emphasisText }} className="font-bold text-[15px]">
                        {t("stats.badges")}
                    </Text>
                    <Text style={{ color: tokens.secondaryText }} className="text-[13px] font-bold">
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
                            className="py-3"
                        >
                            <View className="flex-row items-center justify-between">
                                <Text style={{ color: tokens.emphasisText }} className="text-[15px] font-bold flex-1 pr-3">
                                    {t(badge.titleKey)}
                                </Text>
                                {badge.unlocked && (
                                    <Text style={{ color: tokens.highlight }} className="text-[13px] font-bold">
                                        {t("stats.unlocked")}
                                    </Text>
                                )}
                            </View>
                            <Text style={{ color: tokens.secondaryText }} className="text-[13px] mt-1">
                                {t(badge.descKey)}
                            </Text>
                            <View style={{ backgroundColor: tokens.controlFillRaise, borderRadius: tokens.controlRadius }} className="h-2 w-full overflow-hidden mt-2.5">
                                <View
                                    className="h-full"
                                    style={{
                                        backgroundColor: badge.unlocked ? tokens.highlight : palette.rating.hard[mode],
                                        width: `${badge.unlocked ? 100 : pct}%`
                                    }}
                                />
                            </View>
                            <Text style={{ color: tokens.secondaryText }} className="text-[13px] mt-1.5">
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
            className="flex-1 px-6 pt-4"
            contentContainerStyle={{ paddingBottom }}
            showsVerticalScrollIndicator={false}
            refreshControl={
                <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[tokens.highlight]} />
            }
        >
            {stats && (
                <View style={{ width: "100%", maxWidth: contentMaxWidth, alignSelf: "center" }}>
                    <View style={{ backgroundColor: tokens.controlFill, borderRadius: tokens.controlRadius, ...tokens.controlShadow.chip }} className="p-1 flex-row mb-4">
                        {(["summary", "details"] as const).map((tabKey) => {
                            const active = viewMode === tabKey;
                            return (
                                <TouchableOpacity
                                    key={tabKey}
                                    activeOpacity={0.8}
                                    onPress={() => switchViewMode(tabKey)}
                                    accessibilityRole="button"
                                    accessibilityState={{ selected: active }}
                                    style={{
                                        backgroundColor: active ? tokens.controlFillSelected : "transparent",
                                        borderRadius: tokens.controlRadius
                                    }}
                                    className="flex-1 min-h-[44px] items-center justify-center"
                                >
                                    <Text
                                        style={{ color: active ? tokens.title : tokens.secondaryText }}
                                        className="text-[15px] font-bold"
                                    >
                                        {t(tabKey === "summary" ? "stats.tab_summary" : "stats.tab_details")}
                                    </Text>
                                </TouchableOpacity>
                            );
                        })}
                    </View>

                    {viewMode === "summary" ? renderSummaryView(stats) : renderDetailsView(stats)}
                </View>
            )}
        </ScrollView>
    );
};
