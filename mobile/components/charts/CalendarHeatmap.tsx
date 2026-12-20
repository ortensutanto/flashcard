import React, { useRef, useState } from "react";
import { View, Text, ScrollView, TouchableOpacity, useWindowDimensions } from "react-native";
import Svg, { Rect, Text as SvgText, G } from "react-native-svg";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { useColorScheme } from "nativewind";
import { palette, controlTokens } from "../../constants/theme";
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
    const { fontScale } = useWindowDimensions();
    const { t, settings } = useAppSettings();
    const isDark = colorScheme === "dark";
    const tokens = controlTokens(isDark);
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

    // Chart text follows the system font scale; the grid grows with it so the
    // cells stay proportionate and readable instead of shrinking the labels.
    const chartScale = Math.min(Math.max(fontScale, 1), 1.4);
    const cellSize = Math.round(14 * chartScale);
    const cellGap = 4;
    const labelOffsetX = Math.round(30 * chartScale);
    const labelOffsetY = Math.round(18 * chartScale);
    const svgFontSize = Math.round(10 * chartScale);
    const monthHeaderY = Math.round(11 * chartScale);
    const labelColor = isDark ? palette.text.secondary.dark : palette.text.secondary.light;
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

    const scrollToNow = () => {
        scrollRef.current?.scrollTo({ x: gridWidth, animated: false });
    };

    const selectedIdx = selectedDay ? days.findIndex((d) => d.dateStr === selectedDay.dateStr) : -1;
    const canStepBack = selectedIdx > 0;
    const canStepForward = selectedIdx >= 0 && selectedIdx < days.length - 1;
    const stepDay = (delta: number) => {
        if (selectedIdx < 0) return;
        const next = Math.min(days.length - 1, Math.max(0, selectedIdx + delta));
        if (next === selectedIdx) return;
        setHasClearedSelection(false);
        setSelectedDateStr(days[next].dateStr);
        // Keep the selected cell in view when stepping with the footer controls.
        const weekX = labelOffsetX + Math.floor(next / 7) * (cellSize + cellGap);
        scrollRef.current?.scrollTo({ x: Math.max(0, weekX - 60), animated: true });
    };

    return (
        <View
            style={{ backgroundColor: tokens.controlFill, borderRadius: tokens.controlRadius, ...tokens.controlShadow.card }}
            className="p-5 mb-6"
        >
            <View className="flex-row justify-between items-center mb-3">
                <Text style={{ color: tokens.emphasisText }} className="font-bold text-[15px]">
                    {t("stats.review_heatmap")}
                </Text>
                <Text style={{ color: tokens.secondaryText }} className="text-[13px] font-bold">
                    {activeDaysCount === 1 ? t("stats.days_active_one") : t("stats.days_active").replace("{count}", String(activeDaysCount))}
                </Text>
            </View>

            <View className="flex-row items-center gap-1.5 mb-4">
                <Text style={{ color: tokens.secondaryText }} className="text-[11px]">{t("stats.less")}</Text>
                {tiers.map((color, idx) => (
                    <View
                        key={idx}
                        style={{ backgroundColor: color }}
                        className="w-3 h-3 rounded-xs"
                    />
                ))}
                <Text style={{ color: tokens.secondaryText }} className="text-[11px]">{t("stats.more")}</Text>
            </View>

            <View className="mb-4">
                <View className="flex-row items-center justify-between py-2.5">
                    <Text style={{ color: tokens.secondaryText }} className="text-[15px] flex-1 pr-4">{t("stats.total_reviews")}</Text>
                    <Text style={{ color: tokens.emphasisText }} className="text-[15px] font-bold">{totalReviews.toLocaleString()}</Text>
                </View>
                <View className="flex-row items-center justify-between py-2.5">
                    <Text style={{ color: tokens.secondaryText }} className="text-[15px] flex-1 pr-4">{t("stats.days_studied")}</Text>
                    <Text style={{ color: tokens.emphasisText }} className="text-[15px] font-bold">{pctActive}%</Text>
                </View>
                <View className="flex-row items-center justify-between py-2.5">
                    <Text style={{ color: tokens.secondaryText }} className="text-[15px] flex-1 pr-4">{t("stats.daily_average")}</Text>
                    <Text style={{ color: tokens.emphasisText }} className="text-[15px] font-bold">{dailyAvg}</Text>
                </View>
                <View className="flex-row items-center justify-between py-2.5">
                    <Text style={{ color: tokens.secondaryText }} className="text-[15px] flex-1 pr-4">{t("stats.streak")}</Text>
                    <Text style={{ color: tokens.emphasisText }} className="text-[15px] font-bold">
                        {t("stats.days_short").replace("{count}", String(currentStreak))}
                    </Text>
                </View>
            </View>

            <View>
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
                                    y={monthHeaderY}
                                    fontSize={svgFontSize}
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
                                    y={labelOffsetY + row * (cellSize + cellGap) + Math.round(11 * chartScale)}
                                    fontSize={svgFontSize}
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
                                            opacity={
                                                selectedDay && selectedDay.dateStr !== day.dateStr ? 0.45 : 1
                                            }
                                            stroke={isSelected ? (isDark ? palette.text.primary.dark : palette.text.primary.light) : "none"}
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
                <View style={{ borderTopWidth: 1, borderTopColor: tokens.hairline }} className="mt-4 pt-3 flex-row justify-between items-center">
                    <View className="flex-1 pr-3">
                        <Text style={{ color: tokens.emphasisText }} className="text-[15px] font-bold">
                            {dayLabel(selectedDay)}
                        </Text>
                        <Text style={{ color: tokens.secondaryText }} className="text-[15px] mt-0.5">
                            {selectedDay.count === 0
                                ? t("stats.no_reviews_day")
                                : t("stats.cards_reviewed").replace("{count}", String(selectedDay.count))}
                        </Text>
                    </View>
                    <TouchableOpacity
                        onPress={() => stepDay(-1)}
                        disabled={!canStepBack}
                        style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center", opacity: canStepBack ? 1 : 0.35 }}
                        accessibilityRole="button"
                        accessibilityLabel={t("stats.prev_day")}
                        accessibilityState={{ disabled: !canStepBack }}
                    >
                        <MaterialIcons name="chevron-left" size={24} color={tokens.secondaryText} />
                    </TouchableOpacity>
                    <TouchableOpacity
                        onPress={() => stepDay(1)}
                        disabled={!canStepForward}
                        style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center", opacity: canStepForward ? 1 : 0.35 }}
                        accessibilityRole="button"
                        accessibilityLabel={t("stats.next_day")}
                        accessibilityState={{ disabled: !canStepForward }}
                    >
                        <MaterialIcons name="chevron-right" size={24} color={tokens.secondaryText} />
                    </TouchableOpacity>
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
                            color={tokens.secondaryText}
                        />
                    </TouchableOpacity>
                </View>
            )}
        </View>
    );
};
