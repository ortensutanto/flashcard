import React, { useRef, useState } from "react";
import { View, Text, ScrollView, TouchableOpacity } from "react-native";
import Svg, { Rect, Text as SvgText, G } from "react-native-svg";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { useColorScheme } from "nativewind";
import { palette } from "../../constants/theme";
import { HeatmapDay } from "../../db/helpers/user-stats";
import { useAppSettings } from "../../db/helpers/app-settings-context";

interface CalendarHeatmapProps {
    days: HeatmapDay[];
    currentStreak?: number;
    longestStreak?: number;
}

const SUNDAY_ANCHOR = new Date(2024, 0, 7);

export const CalendarHeatmap: React.FC<CalendarHeatmapProps> = ({
    days,
    currentStreak = 0,
    longestStreak = 0
}) => {
    const { colorScheme } = useColorScheme();
    const { t, settings } = useAppSettings();
    const isDark = colorScheme === "dark";
    const localeMap: Record<string, string> = {
        id: "id-ID",
        en: "en-US",
        ja: "ja-JP",
        zh: "zh-CN",
        es: "es-ES"
    };
    const localeTag = localeMap[settings.language] || "en-US";
    const tiers = isDark ? palette.heatmap.dark : palette.heatmap.light;
    const [selectedDateStr, setSelectedDateStr] = useState<string | null>(
        () => (days.length > 0 ? days[days.length - 1].dateStr : null)
    );
    const [hasClearedSelection, setHasClearedSelection] = useState(false);

    const effectiveDateStr =
        selectedDateStr ?? (!hasClearedSelection && days.length > 0 ? days[days.length - 1].dateStr : null);
    const selectedDay = effectiveDateStr ? days.find((d) => d.dateStr === effectiveDateStr) ?? null : null;
    const scrollRef = useRef<ScrollView>(null);
    const [viewportWidth, setViewportWidth] = useState(0);

    const cellSize = 14;
    const cellGap = 4;
    const labelOffsetX = 30;
    const labelOffsetY = 18;
    const labelColor = isDark ? palette.text.muted.dark : palette.text.muted.light;
    const weekCount = 53;

    const gridWidth = labelOffsetX + weekCount * (cellSize + cellGap);
    const gridHeight = labelOffsetY + 7 * (cellSize + cellGap);

    const weeks: HeatmapDay[][] = [];
    for (let w = 0; w < weekCount; w++) {
        weeks.push([]);
    }

    let activeDaysCount = 0;
    let totalReviews = 0;

    const monthHeaders: { label: string; x: number }[] = [];
    let lastMonth = -1;

    for (let i = 0; i < days.length; i++) {
        const day = days[i];
        const weekIdx = Math.floor(i / 7);

        if (day.count > 0) {
            activeDaysCount++;
            totalReviews += day.count;
        }

        if (weekIdx < weekCount) {
            weeks[weekIdx].push(day);
        }

        const [, m] = day.dateStr.split("-").map(Number);
        if (m !== lastMonth) {
            lastMonth = m;
            const posX = labelOffsetX + weekIdx * (cellSize + cellGap);
            monthHeaders.push({
                label: new Date(2000, m - 1, 1).toLocaleDateString(localeTag, { month: "short" }),
                x: posX
            });
        }
    }

    const pctActive = ((activeDaysCount / 365) * 100).toFixed(1);
    const dailyAvg = (totalReviews / 365).toFixed(1);

    const weekdayLabel = (row: number) =>
        new Date(SUNDAY_ANCHOR.getTime() + row * 86400000)
            .toLocaleDateString(localeTag, { weekday: "short" });

    const dayLabel = (day: HeatmapDay) =>
        new Date(
            Number(day.dateStr.slice(0, 4)),
            Number(day.dateStr.slice(5, 7)) - 1,
            Number(day.dateStr.slice(8, 10))
        ).toLocaleDateString(localeTag, { day: "numeric", month: "long" });

    const canScroll = viewportWidth > 0 && gridWidth > viewportWidth;

    const scrollToNow = () => {
        scrollRef.current?.scrollTo({ x: gridWidth, animated: false });
    };

    return (
        <View className="bg-white dark:bg-gray-900 p-5 rounded-xl border border-gray-200 dark:border-gray-600 mb-6">
            <View className="flex-row justify-between items-center mb-3">
                <Text className="text-gray-700 dark:text-gray-300 font-bold text-sm">
                    {t("stats.review_heatmap")}
                </Text>
                <Text className="text-gray-500 dark:text-gray-400 text-sm font-bold">
                    {activeDaysCount === 1 ? t("stats.days_active_one") : t("stats.days_active").replace("{count}", String(activeDaysCount))}
                </Text>
            </View>

            <View className="flex-row items-center gap-1.5 mb-4">
                <Text className="text-[11px] text-gray-500 dark:text-gray-400">{t("stats.less")}</Text>
                {tiers.map((color, idx) => (
                    <View
                        key={idx}
                        style={{ backgroundColor: color }}
                        className="w-3 h-3 rounded-xs"
                    />
                ))}
                <Text className="text-[11px] text-gray-500 dark:text-gray-400">{t("stats.more")}</Text>
                <Text className="text-[11px] text-gray-400 dark:text-gray-500 ml-1">
                    {t("stats.heatmap_scale")}
                </Text>
            </View>

            <View className="mb-4">
                <View className="flex-row items-center justify-between py-2.5">
                    <Text className="text-gray-500 dark:text-gray-400 text-base flex-1 pr-4">{t("stats.total_reviews")}</Text>
                    <Text className="text-gray-700 dark:text-gray-300 text-base font-bold">{totalReviews.toLocaleString()}</Text>
                </View>
                <View className="flex-row items-center justify-between py-2.5">
                    <Text className="text-gray-500 dark:text-gray-400 text-base flex-1 pr-4">{t("stats.days_studied")}</Text>
                    <Text className="text-gray-700 dark:text-gray-300 text-base font-bold">{pctActive}%</Text>
                </View>
                <View className="flex-row items-center justify-between py-2.5">
                    <Text className="text-gray-500 dark:text-gray-400 text-base flex-1 pr-4">{t("stats.daily_average")}</Text>
                    <Text className="text-gray-700 dark:text-gray-300 text-base font-bold">{dailyAvg}</Text>
                </View>
                <View className="flex-row items-center justify-between py-2.5">
                    <Text className="text-gray-500 dark:text-gray-400 text-base flex-1 pr-4">{t("stats.streak")}</Text>
                    <Text className="text-gray-700 dark:text-gray-300 text-base font-bold">
                        {t("stats.days_short").replace("{count}", String(currentStreak))}
                    </Text>
                </View>
            </View>

            {canScroll ? (
                <Text className="text-[11px] text-gray-400 dark:text-gray-500 mb-1.5">
                    {t("stats.heatmap_scroll_hint")}
                </Text>
            ) : null}

            <View onLayout={(e) => setViewportWidth(e.nativeEvent.layout.width)}>
                <ScrollView
                    ref={scrollRef}
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    onContentSizeChange={scrollToNow}
                    contentContainerStyle={{ minWidth: gridWidth }}
                >
                    <Svg width={gridWidth} height={gridHeight}>
                        <G>
                            {monthHeaders.map((m, idx) => (
                                <SvgText
                                    key={idx}
                                    x={m.x}
                                    y={12}
                                    fontSize="10"
                                    fontWeight="bold"
                                    fill={labelColor}
                                >
                                    {m.label}
                                </SvgText>
                            ))}
                        </G>

                        <G>
                            {[1, 3, 5].map((row) => (
                                <SvgText
                                    key={row}
                                    x={4}
                                    y={labelOffsetY + row * (cellSize + cellGap) + 11}
                                    fontSize="10"
                                    fontWeight="bold"
                                    fill={labelColor}
                                >
                                    {weekdayLabel(row)}
                                </SvgText>
                            ))}
                        </G>

                        <G>
                            {weeks.map((week, wIdx) => {
                                const x = labelOffsetX + wIdx * (cellSize + cellGap);
                                return week.map((day, dIdx) => {
                                    const y = labelOffsetY + dIdx * (cellSize + cellGap);
                                    const fillColor = tiers[day.intensityTier] || tiers[0];
                                    const isSelected = selectedDay?.dateStr === day.dateStr;

                                    return (
                                        <Rect
                                            key={`${wIdx}-${dIdx}`}
                                            x={x}
                                            y={y}
                                            width={cellSize}
                                            height={cellSize}
                                            rx={3}
                                            ry={3}
                                            fill={fillColor}
                                            stroke={isSelected ? (isDark ? palette.primary.dark : palette.primary.default) : "none"}
                                            strokeWidth={isSelected ? 2 : 0}
                                            accessibilityLabel={`${dayLabel(day)} — ${t("stats.cards_reviewed").replace("{count}", String(day.count))}`}
                                            onPress={() => {
                                                setHasClearedSelection(false);
                                                setSelectedDateStr(day.dateStr);
                                            }}
                                        />
                                    );
                                });
                            })}
                        </G>
                    </Svg>
                </ScrollView>
            </View>

            {selectedDay && (
                <View className="mt-4 pt-3 border-t border-gray-200 dark:border-gray-600 flex-row justify-between items-center">
                    <View className="flex-1 pr-3">
                        <Text className="text-gray-700 dark:text-gray-300 font-bold text-base">
                            {dayLabel(selectedDay)}
                        </Text>
                        <Text className="text-gray-500 dark:text-gray-400 text-base mt-0.5">
                            {selectedDay.count === 0
                                ? t("stats.no_reviews_day")
                                : t("stats.cards_reviewed").replace("{count}", String(selectedDay.count))}
                        </Text>
                    </View>
                    <TouchableOpacity
                        onPress={() => {
                            setHasClearedSelection(true);
                            setSelectedDateStr(null);
                        }}
                        className="w-11 h-11 items-center justify-center"
                        activeOpacity={0.7}
                        accessibilityRole="button"
                        accessibilityLabel={t("stats.close")}
                    >
                        <MaterialIcons
                            name="close"
                            size={20}
                            color={isDark ? palette.text.muted.dark : palette.text.muted.light}
                        />
                    </TouchableOpacity>
                </View>
            )}
        </View>
    );
};
