import React from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { useAppSettings } from "../db/helpers/app-settings-context";

interface DailyStreakProgressCardProps {
    currentStreak: number;
    todayReviewsCount: number;
    dueTodayCards: number;
    onPress?: () => void;
    className?: string;
}

export const DailyStreakProgressCard: React.FC<DailyStreakProgressCardProps> = ({
    currentStreak,
    todayReviewsCount,
    dueTodayCards,
    onPress,
    className
}) => {
    const { t } = useAppSettings();
    const totalDue = dueTodayCards;
    const progressPct = totalDue === 0
        ? 100
        : Math.min(100, Math.max(0, Math.round((todayReviewsCount / totalDue) * 100)));

    const streakLabel = currentStreak === 1
        ? t("home.day_streak").replace("{count}", "1")
        : t("home.days_streak").replace("{count}", String(currentStreak));

    const cardContent = (
        <View className={`bg-white dark:bg-gray-900 p-4 rounded-xl border border-gray-200 dark:border-gray-700 ${className ?? ""}`}>
            <Text className="text-gray-700 dark:text-gray-300 font-bold text-lg mb-3">
                {streakLabel}
            </Text>

            <View className="flex-row justify-between items-center mb-2">
                <Text className="text-base text-gray-500 dark:text-gray-400">
                    {t("home.daily_progress_bar")}
                </Text>
                <Text className="text-base font-bold text-gray-800 dark:text-gray-200">
                    {todayReviewsCount}/{totalDue}
                </Text>
            </View>

            <View className="h-2 w-full bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
                <View
                    className="h-full bg-red-500 dark:bg-red-500 rounded-full"
                    style={{ width: `${progressPct}%` }}
                />
            </View>
        </View>
    );

    if (onPress) {
        return (
            <TouchableOpacity activeOpacity={0.7} onPress={onPress}>
                {cardContent}
            </TouchableOpacity>
        );
    }

    return cardContent;
};