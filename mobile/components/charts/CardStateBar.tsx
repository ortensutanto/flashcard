import React from "react";
import { View, Text } from "react-native";
import { useColorScheme } from "nativewind";
import { palette } from "../../constants/theme";
import { CardStateDistributionData } from "../../db/helpers/user-stats";
import { useAppSettings } from "../../db/helpers/app-settings-context";

interface CardStateBarProps {
    data: CardStateDistributionData;
}

export const CardStateBar: React.FC<CardStateBarProps> = ({ data }) => {
    const { colorScheme } = useColorScheme();
    const { t } = useAppSettings();
    const isDark = colorScheme === "dark";

    const total = data.totalCards;
    const segments = [
        { key: "stats.state_new", count: data.newCount, color: isDark ? palette.maturity.new.dark : palette.maturity.new.light },
        { key: "stats.state_learning", count: data.learningCount, color: isDark ? palette.maturity.learning.dark : palette.maturity.learning.light },
        { key: "stats.state_young", count: data.youngCount, color: isDark ? palette.maturity.young.dark : palette.maturity.young.light },
        { key: "stats.state_mature", count: data.matureCount, color: isDark ? palette.maturity.mature.dark : palette.maturity.mature.light }
    ];

    return (
        <View className="bg-white dark:bg-gray-900 p-5 rounded-xl border border-gray-200 dark:border-gray-600 mb-6">
            <Text className="text-gray-700 dark:text-gray-300 font-bold text-sm mb-4">
                {t("stats.card_state_distribution")}
            </Text>

            <View className="h-2.5 w-full flex-row overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800 mb-1">
                {total === 0 ? null : segments.map((seg, idx) => (
                    seg.count > 0 ? (
                        <View
                            key={idx}
                            style={{
                                backgroundColor: seg.color,
                                flexGrow: seg.count,
                                marginRight: idx === segments.length - 1 ? 0 : 2
                            }}
                        />
                    ) : null
                ))}
            </View>

            <View className="mb-3">
                <View className="flex-row items-center justify-between py-2.5">
                    <Text className="text-gray-500 dark:text-gray-400 text-base flex-1 pr-4">
                        {t("stats.total_cards")}
                    </Text>
                    <Text className="text-gray-700 dark:text-gray-300 text-base font-bold">
                        {total.toLocaleString()}
                    </Text>
                </View>
            </View>

            <View>
                {segments.map((seg, idx) => {
                    const pct = total > 0 ? Math.round((seg.count / total) * 1000) / 10 : 0;
                    return (
                        <View key={idx} className="flex-row items-center py-2">
                            <View
                                style={{ backgroundColor: seg.color }}
                                className="w-2.5 h-2.5 rounded-sm mr-2.5"
                            />
                            <Text className="text-base text-gray-500 dark:text-gray-400 flex-1">
                                {t(seg.key)}
                            </Text>
                            {total === 0 ? (
                                <Text className="text-base text-gray-400 dark:text-gray-500">
                                    {t("stats.empty_cards")}
                                </Text>
                            ) : (
                                <Text className="text-base text-gray-700 dark:text-gray-300 font-bold">
                                    {seg.count.toLocaleString()}
                                    <Text className="font-normal text-gray-400 dark:text-gray-500">
                                        {"  "}{pct}%
                                    </Text>
                                </Text>
                            )}
                        </View>
                    );
                })}
            </View>
        </View>
    );
};
