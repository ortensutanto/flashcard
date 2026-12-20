import React from "react";
import { View, Text, TouchableOpacity } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { useColorScheme } from "nativewind";
import { useAppSettings } from "../db/helpers/app-settings-context";
import { palette } from "../constants/theme";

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
    const { colorScheme } = useColorScheme();
    const isDark = colorScheme === "dark";
    const mode = isDark ? "dark" : "light";

    const totalDue = dueTodayCards;
    const progressRatio = totalDue === 0
        ? 1
        : Math.min(1, Math.max(0, todayReviewsCount / totalDue));

    const size = 58;
    const strokeWidth = 8;
    const radius = (size - strokeWidth) / 2;
    const circumference = 2 * Math.PI * radius;
    const strokeDashoffset = circumference * (1 - progressRatio);

    const streakUnit = currentStreak === 1
        ? t("home.day_streak").replace("{count}", "").trim()
        : t("home.days_streak").replace("{count}", "").trim();

    const trackColor = isDark ? "rgba(238, 231, 214, 0.08)" : "rgba(246, 240, 225, 0.14)";
    const ringColor = palette.accent[mode];
    const primaryTextColor = palette.text.primary[mode];
    const secondaryTextColor = palette.text.secondary[mode];

    const content = (
        <View className={`flex-row items-center gap-3.5 py-1 ${className ?? ""}`}>
            <View style={{ width: size, height: size }} className="items-center justify-center">
                <Svg width={size} height={size} style={{ transform: [{ rotate: "-90deg" }] }}>
                    <Circle
                        cx={size / 2}
                        cy={size / 2}
                        r={radius}
                        stroke={trackColor}
                        strokeWidth={strokeWidth}
                        fill="transparent"
                    />
                    <Circle
                        cx={size / 2}
                        cy={size / 2}
                        r={radius}
                        stroke={ringColor}
                        strokeWidth={strokeWidth}
                        strokeDasharray={`${circumference} ${circumference}`}
                        strokeDashoffset={strokeDashoffset}
                        strokeLinecap="butt"
                        fill="transparent"
                    />
                </Svg>
            </View>

            <View className="flex-1 justify-center">
                <View className="flex-row items-baseline gap-1.5">
                    <Text
                        style={{ color: ringColor }}
                        className="text-xl font-bold"
                    >
                        {currentStreak}
                    </Text>
                    <Text
                        style={{ color: primaryTextColor }}
                        className="text-base font-normal"
                    >
                        {streakUnit}
                    </Text>
                </View>

                <Text
                    style={{ color: secondaryTextColor }}
                    className="text-base mt-0.5"
                >
                    {todayReviewsCount} of {totalDue} {t("home.today_goal_suffix") === "home.today_goal_suffix" ? "Today" : t("home.today_goal_suffix")}
                </Text>
            </View>
        </View>
    );

    if (onPress) {
        return (
            <TouchableOpacity activeOpacity={0.75} onPress={onPress}>
                {content}
            </TouchableOpacity>
        );
    }

    return content;
};
