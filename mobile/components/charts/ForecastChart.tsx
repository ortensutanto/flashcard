import React from "react";
import { View, Text } from "react-native";
import { useColorScheme } from "nativewind";
import { palette } from "../../constants/theme";
import { ForecastItem } from "../../db/helpers/user-stats";
import { useAppSettings } from "../../db/helpers/app-settings-context";

interface ForecastChartProps {
    days: ForecastItem[];
}

const CHART_HEIGHT = 116;

export const ForecastChart: React.FC<ForecastChartProps> = ({ days }) => {
    const { colorScheme } = useColorScheme();
    const { t } = useAppSettings();
    const isDark = colorScheme === "dark";

    const accent = isDark ? palette.accent.dark : palette.accent.light;
    const future = isDark ? palette.accentSoft.dark : palette.accentSoft.light;
    const track = isDark ? palette.surfaceSubtle.dark : palette.surfaceSubtle.light;

    const maxCount = Math.max(1, ...days.map((d) => d.count));

    return (
        <View className="bg-white dark:bg-gray-900 p-5 rounded-xl border border-gray-200 dark:border-gray-600 mb-6">
            <View className="flex-row items-baseline justify-between mb-4">
                <Text className="text-gray-700 dark:text-gray-300 font-bold text-sm">
                    {t("stats.forecast_title")}
                </Text>
                <Text className="text-gray-400 dark:text-gray-500 text-xs">
                    {t("stats.forecast_span").replace("{count}", String(Math.max(0, days.length - 1)))}
                </Text>
            </View>

            <View className="flex-row items-end" style={{ height: CHART_HEIGHT }}>
                {days.map((day, idx) => {
                    const isToday = idx === 0;
                    const barHeight = day.count > 0
                        ? Math.max(6, Math.round((day.count / maxCount) * CHART_HEIGHT))
                        : 0;

                    return (
                        <View key={day.dateStr} className="flex-1 items-center justify-end h-full">
                            {barHeight > 0 ? (
                                <View
                                    style={{
                                        height: barHeight,
                                        width: "62%",
                                        backgroundColor: isToday ? accent : future
                                    }}
                                    className={isToday ? "rounded-t-md" : "rounded-t-sm"}
                                />
                            ) : (
                                <View style={{ height: 3, width: "62%", backgroundColor: track }} />
                            )}
                        </View>
                    );
                })}
            </View>

            <View className="flex-row mt-1.5 -mx-2">
                {days.map((day, idx) => (
                    <View key={day.dateStr} className="flex-1 items-center">
                        <Text
                            numberOfLines={1}
                            className={`text-[10px] ${idx === 0 ? "font-bold" : ""}`}
                            style={{
                                color: idx === 0
                                    ? accent
                                    : isDark ? palette.text.muted.dark : palette.text.muted.light
                            }}
                        >
                            {idx === 0 ? t("stats.today") : day.label}
                        </Text>
                    </View>
                ))}
            </View>

            <View className="mt-4">
                <View className="flex-row items-center justify-between py-2.5">
                    <Text className="text-gray-500 dark:text-gray-400 text-base flex-1 pr-4">
                        {t("stats.forecast_due_today")}
                    </Text>
                    <Text className="text-base font-bold text-gray-700 dark:text-gray-300">
                        {(days.length > 0 ? days[0].count : 0).toLocaleString()}
                    </Text>
                </View>
                <View className="flex-row items-center justify-between py-2.5">
                    <Text className="text-gray-500 dark:text-gray-400 text-base flex-1 pr-4">
                        {t("stats.forecast_next_days").replace("{count}", String(Math.max(0, days.length - 1)))}
                    </Text>
                    <Text className="text-base font-bold text-gray-700 dark:text-gray-300">
                        {days.slice(1).reduce((sum, d) => sum + d.count, 0).toLocaleString()}
                    </Text>
                </View>
            </View>
        </View>
    );
};
