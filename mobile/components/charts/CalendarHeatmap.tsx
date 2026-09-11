import React, { useState } from "react";
import { View, Text, ScrollView, TouchableOpacity } from "react-native";
import Svg, { Rect, Text as SvgText, G } from "react-native-svg";
import { useColorScheme } from "nativewind";
import { HeatmapDay } from "../../db/helpers/user-stats";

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
    const isDark = colorScheme === "dark";
    const tiers = isDark ? HEATMAP_COLOR_TIERS_DARK : HEATMAP_COLOR_TIERS_LIGHT;
    const [selectedDay, setSelectedDay] = useState<HeatmapDay | null>(null);

    const cellSize = 11;
    const cellGap = 3;
    const labelOffsetX = 28;
    const labelOffsetY = 18;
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
        <View className="bg-white dark:bg-gray-900 p-5 rounded-3xl border border-gray-100 dark:border-gray-800 mb-6 shadow-xs">
            <View className="flex-row justify-between items-center mb-4 pb-3 border-b border-gray-100 dark:border-gray-800">
                <View className="flex-row items-center gap-2">
                    <Text className="text-gray-900 dark:text-white text-sm font-black uppercase tracking-wider">
                        Review Heatmap
                    </Text>
                    <View className="bg-emerald-100 dark:bg-emerald-950/60 px-2 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-900">
                        <Text className="text-emerald-800 dark:text-emerald-300 font-extrabold text-[10px]">
                            {activeDaysCount} Days Active
                        </Text>
                    </View>
                </View>

                <View className="flex-row items-center gap-1.5">
                    <Text className="text-[10px] text-gray-400 dark:text-gray-500 font-bold">Less</Text>
                    {tiers.map((color, idx) => (
                        <View
                            key={idx}
                            style={{ backgroundColor: color }}
                            className="w-2.5 h-2.5 rounded-xs border border-gray-200/40 dark:border-gray-700/40"
                        />
                    ))}
                    <Text className="text-[10px] text-gray-400 dark:text-gray-500 font-bold">More</Text>
                </View>
            </View>

            <View className="flex-row justify-around bg-gray-50 dark:bg-gray-950 p-3 rounded-2xl mb-4 border border-gray-100 dark:border-gray-800">
                <View className="items-center">
                    <Text className="text-gray-900 dark:text-white font-black text-sm">{totalReviews.toLocaleString()}</Text>
                    <Text className="text-gray-400 dark:text-gray-500 text-[10px] font-bold uppercase">Total Reviews</Text>
                </View>
                <View className="items-center">
                    <Text className="text-emerald-600 dark:text-emerald-400 font-black text-sm">{pctActive}%</Text>
                    <Text className="text-gray-400 dark:text-gray-500 text-[10px] font-bold uppercase">Days Studied</Text>
                </View>
                <View className="items-center">
                    <Text className="text-blue-900 dark:text-blue-400 font-black text-sm">{dailyAvg}</Text>
                    <Text className="text-gray-400 dark:text-gray-500 text-[10px] font-bold uppercase">Daily Avg</Text>
                </View>
                <View className="items-center">
                    <Text className="text-orange-600 dark:text-orange-400 font-black text-sm">🔥 {currentStreak}d</Text>
                    <Text className="text-gray-400 dark:text-gray-500 text-[10px] font-bold uppercase">Streak</Text>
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
                                fill="#94a3b8"
                            >
                                {m.label}
                            </SvgText>
                        ))}
                    </G>

                    <G>
                        <SvgText x={4} y={labelOffsetY + 1 * (cellSize + cellGap) + 9} fontSize="8" fontWeight="bold" fill="#94a3b8">
                            Mon
                        </SvgText>
                        <SvgText x={4} y={labelOffsetY + 3 * (cellSize + cellGap) + 9} fontSize="8" fontWeight="bold" fill="#94a3b8">
                            Wed
                        </SvgText>
                        <SvgText x={4} y={labelOffsetY + 5 * (cellSize + cellGap) + 9} fontSize="8" fontWeight="bold" fill="#94a3b8">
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
                                        stroke={isSelected ? (isDark ? "#60a5fa" : "#2563eb") : (isDark ? "#0f172a" : "#ffffff")}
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
                <View className="mt-4 pt-3 border-t border-gray-100 dark:border-gray-800 flex-row justify-between items-center bg-blue-50/60 dark:bg-blue-950/60 p-3 rounded-2xl border-blue-100 dark:border-blue-900 border">
                    <View>
                        <Text className="text-blue-950 dark:text-blue-200 font-black text-xs">
                            {selectedDay.dateStr}
                        </Text>
                        <Text className="text-blue-800 dark:text-blue-300 text-xs font-semibold">
                            {selectedDay.count === 0
                                ? "No reviews recorded on this day"
                                : `${selectedDay.count} cards reviewed`}
                        </Text>
                    </View>
                    <TouchableOpacity onPress={() => setSelectedDay(null)} className="p-1">
                        <Text className="text-gray-400 dark:text-gray-500 font-black text-xs">✕</Text>
                    </TouchableOpacity>
                </View>
            )}
        </View>
    );
};
