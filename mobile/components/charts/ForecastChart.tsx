import React, { useState } from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { useColorScheme } from "nativewind";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { palette, controlTokens } from "../../constants/theme";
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
    const tokens = controlTokens(isDark);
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

    const accent = isDark ? palette.primary.dark : palette.primary.default;
    const primaryHighlight = tokens.highlight;
    const future = isDark ? palette.primary.softDark : palette.primary.soft;
    const track = isDark ? palette.surfaceSubtle.dark : palette.surfaceSubtle.light;

    const maxCount = Math.max(1, ...visibleDays.map((d) => d.count));

    return (
        <View
            style={{ backgroundColor: tokens.controlFill, borderRadius: tokens.controlRadius, ...tokens.controlShadow.card }}
            className="p-5 mb-6"
        >
            <View className="flex-row items-center justify-between mb-2">
                <View className="flex-1 pr-2">
                    <Text style={{ color: tokens.emphasisText }} className="font-bold text-[15px]">
                        {t("stats.forecast_title")}
                    </Text>
                </View>

                <View style={{ backgroundColor: tokens.controlFillRaise, borderRadius: tokens.controlRadius }} className="flex-row p-0.5">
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
                                style={{
                                    backgroundColor: active ? tokens.controlFillSelected : "transparent",
                                    borderRadius: tokens.controlRadius
                                }}
                                className="px-2.5 py-1"
                            >
                                <Text
                                    style={{ color: active ? tokens.title : tokens.secondaryText }}
                                    className="text-[13px] font-bold"
                                >
                                    {r === 7 ? t("stats.forecast_range_7d") : t("stats.forecast_range_14d")}
                                </Text>
                            </TouchableOpacity>
                        );
                    })}
                </View>
            </View>

            {selectedDay && (
                <View
                    style={{ backgroundColor: tokens.controlFillRaise, borderRadius: tokens.controlRadius, ...tokens.controlShadow.chip }}
                    className="px-3.5 py-2.5 mb-3 flex-row items-center justify-between"
                >
                    <View className="flex-row items-center gap-2 flex-1">
                        <MaterialIcons name="calendar-today" size={16} color={primaryHighlight} />
                        <Text style={{ color: tokens.title }} className="text-[13px] font-bold flex-1">
                            {t("stats.forecast_selected_day")
                                .replace("{label}", activeIdx === 0 ? t("stats.today") : formatWeekday(selectedDay.dateStr, selectedDay.label))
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
                                    style={{ color: tokens.highlight }}
                                    className="text-[10px] font-bold mb-1"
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
                                        borderTopLeftRadius: 3,
                                        borderTopRightRadius: 3
                                    }}
                                />
                            ) : (
                                <View
                                    style={{
                                        height: isSelected ? 6 : 3,
                                        width: rangeDays === 7 ? "55%" : "68%",
                                        backgroundColor: isSelected ? primaryHighlight : track,
                                        borderTopLeftRadius: 3,
                                        borderTopRightRadius: 3
                                    }}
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
                                        : tokens.secondaryText
                                }}
                            >
                                {idx === 0 ? t("stats.today") : formatWeekday(day.dateStr, day.label)}
                            </Text>
                        </TouchableOpacity>
                    );
                })}
            </View>

            <View style={{ borderTopWidth: 1, borderTopColor: tokens.hairline }} className="mt-4 pt-2">
                <View className="flex-row items-center justify-between py-2">
                    <Text style={{ color: tokens.secondaryText }} className="text-[15px] flex-1 pr-4">
                        {t("stats.forecast_due_today")}
                    </Text>
                    <Text style={{ color: tokens.emphasisText }} className="text-[15px] font-bold">
                        {(visibleDays.length > 0 ? visibleDays[0].count : 0).toLocaleString()}
                    </Text>
                </View>
                <View className="flex-row items-center justify-between py-2">
                    <Text style={{ color: tokens.secondaryText }} className="text-[15px] flex-1 pr-4">
                        {t("stats.forecast_next_days").replace("{count}", String(Math.max(0, visibleDays.length - 1)))}
                    </Text>
                    <Text style={{ color: tokens.emphasisText }} className="text-[15px] font-bold">
                        {visibleDays.slice(1).reduce((sum, d) => sum + d.count, 0).toLocaleString()}
                    </Text>
                </View>
            </View>
        </View>
    );
};
