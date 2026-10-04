import React, { useState } from "react";
import { View, Text, ScrollView, TouchableOpacity } from "react-native";
import Svg, { Rect, Text as SvgText, G } from "react-native-svg";
import { useColorScheme } from "nativewind";
import { HeatmapDay } from "../../db/helpers/user-stats";
import { useAppSettings } from "../../db/helpers/app-settings-context";

interface CalendarHeatmapProps {
    days: HeatmapDay[];
    currentStreak?: number;
    longestStreak?: number;
}

const HEATMAP_COLOR_TIERS_LIGHT = [
    "#ebedf0",
    "#9be9a8",
    "#40c463",
    "#30a14e",
    "#216e39"
];

const HEATMAP_COLOR_TIERS_DARK = [
    "#1e293b",
    "#065f46",
    "#059669",
    "#10b981",
    "#34d399"
];

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAY_LABELS = ["Mon", "Wed", "Fri"];

export const CalendarHeatmap: React.FC<CalendarHeatmapProps> = ({
    days,
    currentStreak = 0,
    longestStreak = 0
}) => {
    const { colorScheme } = useColorScheme();
    const { t } = useAppSettings();
    const isDark = colorScheme === "dark";
    const tiers = isDark ? HEATMAP_COLOR_TIERS_DARK : HEATMAP_COLOR_TIERS_LIGHT;
    const [selectedDay, setSelectedDay] = useState<HeatmapDay | null>(null);

    const cellSize = 11;
    const cellGap = 3;
    const labelOffsetX = 28;
    const labelOffsetY = 18;
    const labelColor = isDark ? "#a1a1aa" : "#71717a";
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

        const [y, m, d] = day.dateStr.split("-").map(Number);
        if (m !== lastMonth) {
            lastMonth = m;
            const posX = labelOffsetX + weekIdx * (cellSize + cellGap);
            monthHeaders.push({
                label: MONTH_NAMES[m - 1],
                x: posX
            });
        }
    }

    const pctActive = ((activeDaysCount / 365) * 100).toFixed(1);
    const dailyAvg = (totalReviews / 365).toFixed(1);

    const handleSelectDay = (day: HeatmapDay) => {
        setSelectedDay(day);
    };

    return (
        <View className="bg-white dark:bg-gray-900 p-5 rounded-2xl border border-gray-200 dark:border-gray-700 mb-6">
            <View className="flex-row justify-between items-center mb-3">
                <Text className="text-gray-700 dark:text-gray-300 font-bold text-sm">
                    {t("stats.review_heatmap")}
                </Text>
                <Text className="text-gray-500 dark:text-gray-400 text-sm font-bold">
                    {activeDaysCount === 1 ? t("stats.days_active_one") : t("stats.days_active").replace("{count}", String(activeDaysCount))}
                </Text>
            </View>

            <View className="flex-row items-center gap-1.5 mb-4">
                <Text className="text-[10px] text-gray-500 dark:text-gray-400 font-bold">{t("stats.less")}</Text>
                {tiers.map((color, idx) => (
                    <View
                        key={idx}
                        style={{ backgroundColor: color }}
                        className="w-2.5 h-2.5 rounded-xs border border-gray-200/40 dark:border-gray-700/40"
                    />
                ))}
                <Text className="text-[10px] text-gray-500 dark:text-gray-400 font-bold">{t("stats.more")}</Text>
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
                    <Text className="text-gray-700 dark:text-gray-300 text-base font-bold">{currentStreak}d</Text>
                </View>
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <Svg width={gridWidth} height={gridHeight}>
                    <G>
                        {monthHeaders.map((m, idx) => (
                            <SvgText
                                key={idx}
                                x={m.x}
                                y={12}
                                fontSize="9"
                                fontWeight="bold"
                                fill={labelColor}
                            >
                                {m.label}
                            </SvgText>
                        ))}
                    </G>

                    <G>
                        <SvgText x={4} y={labelOffsetY + 1 * (cellSize + cellGap) + 9} fontSize="8" fontWeight="bold" fill={labelColor}>
                            Mon
                        </SvgText>
                        <SvgText x={4} y={labelOffsetY + 3 * (cellSize + cellGap) + 9} fontSize="8" fontWeight="bold" fill={labelColor}>
                            Wed
                        </SvgText>
                        <SvgText x={4} y={labelOffsetY + 5 * (cellSize + cellGap) + 9} fontSize="8" fontWeight="bold" fill={labelColor}>
                            Fri
                        </SvgText>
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
                                        rx={2.5}
                                        ry={2.5}
                                        fill={fillColor}
                                        stroke={isSelected ? (isDark ? "#60a5fa" : "#2563eb") : (isDark ? "#18181b" : "#ffffff")}
                                        strokeWidth={isSelected ? 1.5 : 0.5}
                                        onPress={() => handleSelectDay(day)}
                                    />
                                );
                            });
                        })}
                    </G>
                </Svg>
            </ScrollView>

            {selectedDay && (
                <View className="mt-4 pt-3 border-t border-gray-200 dark:border-gray-700 flex-row justify-between items-center bg-blue-50 dark:bg-blue-950/60 p-3 rounded-2xl border-blue-100 dark:border-blue-900 border">
                    <View>
                        <Text className="text-blue-950 dark:text-blue-200 font-bold text-xs">
                            {selectedDay.dateStr}
                        </Text>
                        <Text className="text-blue-800 dark:text-blue-300 text-xs font-semibold">
                            {selectedDay.count === 0
                                ? "No reviews recorded on this day"
                                : `${selectedDay.count} cards reviewed`}
                        </Text>
                    </View>
                    <TouchableOpacity onPress={() => setSelectedDay(null)} className="p-1">
                        <Text className="text-gray-500 dark:text-gray-400 font-bold text-xs">✕</Text>
                    </TouchableOpacity>
                </View>
            )}
        </View>
    );
};
