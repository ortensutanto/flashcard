import React, { useState } from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { useColorScheme } from "nativewind";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { palette } from "../../constants/theme";
import { ForecastItem } from "../../db/helpers/user-stats";
import { useAppSettings } from "../../db/helpers/app-settings-context";

interface ForecastChartProps {
    days: ForecastItem[];
}

const CHART_HEIGHT = 122;

const LOCALE_TAG_MAP: Record<string, string> = {
    id: "id-ID",
    en: "en-US",
    ja: "ja-JP",
    zh: "zh-CN",
    es: "es-ES"
};

export const ForecastChart: React.FC<ForecastChartProps> = ({ days }) => {
    const { colorScheme } = useColorScheme();
    const { t, settings } = useAppSettings();
    const isDark = colorScheme === "dark";
    const localeTag = LOCALE_TAG_MAP[settings.language] || "en-US";

    const formatWeekday = (dateStr: string, fallback: string) => {
        if (!dateStr || dateStr.length < 10) return fallback;
        const y = Number(dateStr.slice(0, 4));
        const m = Number(dateStr.slice(5, 7));
        const d = Number(dateStr.slice(8, 10));
        if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) return fallback;
        return new Date(y, m - 1, d).toLocaleDateString(localeTag, { weekday: "short" });
    };

    const [rangeDays, setRangeDays] = useState<7 | 14>(14);
    const [selectedIdx, setSelectedIdx] = useState<number>(0);

    const visibleDays = days.slice(0, rangeDays);
    const activeIdx = selectedIdx < visibleDays.length ? selectedIdx : 0;
    const selectedDay = visibleDays[activeIdx] ?? visibleDays[0];

    const accent = isDark ? palette.accent.dark : palette.accent.light;
    const primaryHighlight = isDark ? "#B7A8C6" : "#5F4F73";
    const future = isDark ? palette.accentSoft.dark : palette.accentSoft.light;
    const track = isDark ? palette.surfaceSubtle.dark : palette.surfaceSubtle.light;

    const maxCount = Math.max(1, ...visibleDays.map((d) => d.count));

    return (
        <View className="bg-white dark:bg-gray-900 p-5 rounded-xl border border-gray-200 dark:border-gray-600 mb-6">
            <View className="flex-row items-center justify-between mb-2">
                <View className="flex-1 pr-2">
                    <Text className="text-gray-700 dark:text-gray-300 font-bold text-sm">
                        {t("stats.forecast_title")}
                    </Text>
                    <Text className="text-gray-400 dark:text-gray-500 text-xs mt-0.5">
                        {t("stats.forecast_tap_hint")}
                    </Text>
                </View>

                <View className="flex-row bg-gray-100 dark:bg-gray-800 p-0.5 rounded-lg border border-gray-200 dark:border-gray-700">
                    {([7, 14] as const).map((r) => {
                        const active = rangeDays === r;
                        return (
                            <TouchableOpacity
                                key={r}
                                activeOpacity={0.75}
                                onPress={() => {
                                    setRangeDays(r);
                                    if (selectedIdx >= r) {
                                        setSelectedIdx(0);
                                    }
                                }}
                                accessibilityRole="button"
                                accessibilityState={{ selected: active }}
                                className={`px-2.5 py-1 rounded-md ${
                                    active
                                        ? "bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700"
                                        : "border border-transparent"
                                }`}
                            >
                                <Text
                                    className={`text-xs font-bold ${
                                        active
                                            ? "text-primary-800 dark:text-primary-300"
                                            : "text-gray-500 dark:text-gray-400"
                                    }`}
                                >
                                    {r === 7 ? t("stats.forecast_range_7d") : t("stats.forecast_range_14d")}
                                </Text>
                            </TouchableOpacity>
                        );
                    })}
                </View>
            </View>

            {selectedDay && (
                <View className="bg-primary-50 dark:bg-primary-950/60 border border-primary-200 dark:border-primary-900 rounded-xl px-3.5 py-2.5 mb-3 flex-row items-center justify-between">
                    <View className="flex-row items-center gap-2 flex-1">
                        <MaterialIcons name="calendar-today" size={16} color={primaryHighlight} />
                        <Text className="text-xs font-bold text-primary-900 dark:text-primary-200 flex-1">
                            {t("stats.forecast_selected_day")
                                .replace("{label}", activeIdx === 0 ? t("stats.today") : formatWeekday(selectedDay.dateStr, selectedDay.label))
                                .replace("{date}", selectedDay.dateStr)
                                .replace("{count}", selectedDay.count.toLocaleString())}
                        </Text>
                    </View>
                </View>
            )}

            <View className="flex-row items-end" style={{ height: CHART_HEIGHT }}>
                {visibleDays.map((day, idx) => {
                    const isToday = idx === 0;
                    const isSelected = idx === activeIdx;
                    const barHeight =
                        day.count > 0
                            ? Math.max(10, Math.round((day.count / maxCount) * (CHART_HEIGHT - 18)))
                            : 0;

                    return (
                        <TouchableOpacity
                            key={day.dateStr}
                            activeOpacity={0.75}
                            onPress={() => setSelectedIdx(idx)}
                            accessibilityRole="button"
                            accessibilityState={{ selected: isSelected }}
                            className="flex-1 items-center justify-end h-full"
                        >
                            {day.count > 0 && isSelected && (
                                <Text
                                    className="text-[10px] font-bold text-primary-800 dark:text-primary-300 mb-1"
                                    numberOfLines={1}
                                >
                                    {day.count}
                                </Text>
                            )}
                            {barHeight > 0 ? (
                                <View
                                    style={{
                                        height: barHeight,
                                        width: rangeDays === 7 ? "55%" : "68%",
                                        backgroundColor: isSelected
                                            ? primaryHighlight
                                            : isToday
                                            ? accent
                                            : future,
                                        borderWidth: isSelected ? 1.5 : 0,
                                        borderColor: isDark ? "#ffffff" : "#313D5A"
                                    }}
                                    className="rounded-t-md"
                                />
                            ) : (
                                <View
                                    style={{
                                        height: isSelected ? 6 : 3,
                                        width: rangeDays === 7 ? "55%" : "68%",
                                        backgroundColor: isSelected ? primaryHighlight : track
                                    }}
                                    className="rounded-t-sm"
                                />
                            )}
                        </TouchableOpacity>
                    );
                })}
            </View>

            <View className="flex-row mt-1.5 -mx-1">
                {visibleDays.map((day, idx) => {
                    const isSelected = idx === activeIdx;
                    return (
                        <TouchableOpacity
                            key={day.dateStr}
                            activeOpacity={0.75}
                            onPress={() => setSelectedIdx(idx)}
                            className="flex-1 items-center py-0.5"
                        >
                            <Text
                                numberOfLines={1}
                                className={`text-[10px] ${
                                    isSelected || idx === 0 ? "font-bold" : ""
                                }`}
                                style={{
                                    color: isSelected
                                        ? primaryHighlight
                                        : idx === 0
                                        ? accent
                                        : isDark
                                        ? palette.text.muted.dark
                                        : palette.text.muted.light
                                }}
                            >
                                {idx === 0 ? t("stats.today") : formatWeekday(day.dateStr, day.label)}
                            </Text>
                        </TouchableOpacity>
                    );
                })}
            </View>

            <View className="mt-4 pt-2 border-t border-gray-100 dark:border-gray-800">
                <View className="flex-row items-center justify-between py-2">
                    <Text className="text-gray-500 dark:text-gray-400 text-sm flex-1 pr-4">
                        {t("stats.forecast_due_today")}
                    </Text>
                    <Text className="text-sm font-bold text-gray-700 dark:text-gray-300">
                        {(visibleDays.length > 0 ? visibleDays[0].count : 0).toLocaleString()}
                    </Text>
                </View>
                <View className="flex-row items-center justify-between py-2">
                    <Text className="text-gray-500 dark:text-gray-400 text-sm flex-1 pr-4">
                        {t("stats.forecast_next_days").replace("{count}", String(Math.max(0, visibleDays.length - 1)))}
                    </Text>
                    <Text className="text-sm font-bold text-gray-700 dark:text-gray-300">
                        {visibleDays.slice(1).reduce((sum, d) => sum + d.count, 0).toLocaleString()}
                    </Text>
                </View>
            </View>
        </View>
    );
};
