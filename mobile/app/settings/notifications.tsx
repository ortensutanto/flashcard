import React, { useState, useCallback } from "react";
import {
    View,
    Text,
    TouchableOpacity,
    ScrollView,
    Switch,
    Alert
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Stack, useFocusEffect } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useAppSettings } from "../../db/helpers/app-settings-context";
import {
    getBadgeData,
    evaluateBadges,
    BadgeData,
    BadgeItem
} from "../../db/helpers/badges";
import {
    requestNotificationPermission,
    scheduleDailyStudyReminder
} from "../../services/notifications";

export default function NotificationsSettingsScreen() {
    const db = useSQLiteContext();
    const { settings, updateSettings, t } = useAppSettings();
    const [badgeData, setBadgeData] = useState<BadgeData | null>(null);
    const [badges, setBadges] = useState<BadgeItem[]>([]);

    useFocusEffect(
        useCallback(() => {
            let isActive = true;

            async function load() {
                try {
                    const data = await getBadgeData(db);
                    if (isActive) {
                        setBadgeData(data);
                        setBadges(evaluateBadges(data));
                    }
                } catch (e) {
                    console.error("Failed to load badge data:", e);
                }
            }

            load();

            return () => {
                isActive = false;
            };
        }, [db])
    );

    const handleToggleReminder = async (enabled: boolean) => {
        if (enabled) {
            const granted = await requestNotificationPermission();
            if (!granted) {
                Alert.alert(
                    t("notifications.permission_denied_title"),
                    t("notifications.permission_denied_msg")
                );
                return;
            }

            await updateSettings({ studyReminderEnabled: true });
            await scheduleDailyStudyReminder(true, settings.studyReminderTime, {
                title: t("notifications.study_reminder_notification_title"),
                body: t("notifications.study_reminder_notification_body")
            });
        } else {
            await updateSettings({ studyReminderEnabled: false });
            await scheduleDailyStudyReminder(false, settings.studyReminderTime);
        }
    };

    const handleSelectTime = async (timeStr: string) => {
        await updateSettings({ studyReminderTime: timeStr });
        if (settings.studyReminderEnabled) {
            await scheduleDailyStudyReminder(true, timeStr, {
                title: t("notifications.study_reminder_notification_title"),
                body: t("notifications.study_reminder_notification_body")
            });
        }
    };

    const handleSelectGoal = async (goal: number) => {
        await updateSettings({ dailyGoalCards: goal });
        if (badgeData) {
            setBadgeData({ ...badgeData, dailyGoalCards: goal });
        }
    };

    const todayReviews = badgeData?.todayReviewsCount ?? 0;
    const goalCards = settings.dailyGoalCards || 50;
    const progressPct = Math.min(Math.round((todayReviews / goalCards) * 100), 100);

    return (
        <SafeAreaView className="flex-1 bg-gray-50 dark:bg-[#090d16]" edges={["bottom", "left", "right"]}>
            <Stack.Screen
                options={{
                    title: t("notifications.title"),
                    headerShadowVisible: false
                }}
            />

            <ScrollView className="flex-1 px-5 pt-4" showsVerticalScrollIndicator={false}>
                <View className="bg-white dark:bg-gray-900 p-5 rounded-3xl border border-gray-100 dark:border-gray-800 mb-5 shadow-xs">
                    <Text className="text-gray-900 dark:text-white text-base font-bold mb-1">
                        {t("notifications.daily_goal")}
                    </Text>
                    <Text className="text-gray-500 dark:text-gray-400 text-xs mb-4">
                        {settings.dailyGoalCards} {t("notifications.daily_goal_sub")}
                    </Text>

                    <View className="mb-4 bg-gray-50 dark:bg-gray-800/60 p-3 rounded-2xl border border-gray-100 dark:border-gray-800">
                        <View className="flex-row justify-between items-center mb-1.5">
                            <Text className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                                {t("notifications.today_progress")}
                            </Text>
                            <Text className="text-xs font-bold text-blue-600 dark:text-blue-400">
                                {progressPct}%
                            </Text>
                        </View>
                        <View className="h-2.5 w-full bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                            <View
                                className="h-full bg-blue-600 dark:bg-blue-500 rounded-full"
                                style={{ width: `${progressPct}%` }}
                            />
                        </View>
                        <Text className="text-[11px] text-gray-500 dark:text-gray-400 mt-1.5">
                            {t("notifications.cards_reviewed")
                                .replace("{count}", String(todayReviews))
                                .replace("{goal}", String(goalCards))}
                        </Text>
                    </View>

                    <View className="flex-row flex-wrap gap-2">
                        {[10, 20, 30, 50, 100, 200].map((goal) => {
                            const isSelected = settings.dailyGoalCards === goal;
                            return (
                                <TouchableOpacity
                                    key={goal}
                                    onPress={() => handleSelectGoal(goal)}
                                    className={`px-4 py-2.5 rounded-xl border ${
                                        isSelected
                                            ? "bg-blue-900 dark:bg-blue-600 border-blue-900 dark:border-blue-600"
                                            : "bg-gray-50 dark:bg-gray-800 border-gray-200 dark:border-gray-700"
                                    }`}
                                >
                                    <Text
                                        className={`font-black text-xs ${
                                            isSelected
                                                ? "text-white"
                                                : "text-gray-700 dark:text-gray-300"
                                        }`}
                                    >
                                        {goal} cards
                                    </Text>
                                </TouchableOpacity>
                            );
                        })}
                    </View>
                </View>

                <View className="bg-white dark:bg-gray-900 p-5 rounded-3xl border border-gray-100 dark:border-gray-800 mb-5 shadow-xs">
                    <View className="flex-row items-center justify-between mb-2">
                        <View className="flex-1 pr-3">
                            <Text className="text-gray-900 dark:text-white text-base font-bold">
                                {t("notifications.study_reminder")}
                            </Text>
                            <Text className="text-gray-500 dark:text-gray-400 text-xs mt-0.5">
                                {t("notifications.reminder_time")}
                            </Text>
                        </View>
                        <Switch
                            value={settings.studyReminderEnabled}
                            onValueChange={handleToggleReminder}
                            trackColor={{ false: "#d1d5db", true: "#1e3a8a" }}
                            thumbColor="#ffffff"
                        />
                    </View>

                    {settings.studyReminderEnabled && (
                        <View className="flex-row gap-2 mt-3">
                            {["08:00", "13:00", "18:00", "20:00", "22:00"].map((timeStr) => {
                                const isSelected = settings.studyReminderTime === timeStr;
                                return (
                                    <TouchableOpacity
                                        key={timeStr}
                                        onPress={() => handleSelectTime(timeStr)}
                                        className={`px-3 py-2.5 rounded-xl border flex-1 items-center ${
                                            isSelected
                                                ? "bg-blue-900 dark:bg-blue-600 border-blue-900 dark:border-blue-600"
                                                : "bg-gray-50 dark:bg-gray-800 border-gray-200 dark:border-gray-700"
                                        }`}
                                    >
                                        <Text
                                            className={`font-black text-xs ${
                                                isSelected
                                                    ? "text-white"
                                                    : "text-gray-700 dark:text-gray-300"
                                            }`}
                                        >
                                            {timeStr}
                                        </Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </View>
                    )}
                </View>

                <View className="bg-white dark:bg-gray-900 p-5 rounded-3xl border border-gray-100 dark:border-gray-800 mb-6 shadow-xs">
                    <Text className="text-gray-900 dark:text-white text-base font-bold mb-4">
                        {t("notifications.badges")}
                    </Text>

                    <View className="gap-3">
                        {badges.map((badge) => {
                            const isStreak = badge.id === "streak_master";
                            const isRetention = badge.id === "retention_legend";

                            const iconBg = badge.unlocked
                                ? isStreak
                                    ? "bg-orange-100 dark:bg-orange-950/60"
                                    : isRetention
                                        ? "bg-emerald-100 dark:bg-emerald-950/60"
                                        : "bg-blue-100 dark:bg-blue-950/60"
                                : "bg-gray-100 dark:bg-gray-800";

                            const iconColor = badge.unlocked
                                ? isStreak
                                    ? "#ea580c"
                                    : isRetention
                                        ? "#059669"
                                        : "#2563eb"
                                : "#9ca3af";

                            return (
                                <View
                                    key={badge.id}
                                    className={`p-4 rounded-2xl border flex-row items-center justify-between ${
                                        badge.unlocked
                                            ? "bg-emerald-50/30 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/40"
                                            : "bg-gray-50/60 dark:bg-gray-800/40 border-gray-100 dark:border-gray-800 opacity-75"
                                    }`}
                                >
                                    <View className="flex-row items-center flex-1 mr-3">
                                        <View className={`p-3 rounded-2xl mr-3.5 ${iconBg}`}>
                                            <Ionicons
                                                name={badge.iconName}
                                                size={22}
                                                color={iconColor}
                                            />
                                        </View>
                                        <View className="flex-1">
                                            <Text className="text-gray-900 dark:text-white font-bold text-sm">
                                                {t(badge.titleKey)}
                                            </Text>
                                            <Text className="text-gray-500 dark:text-gray-400 text-xs mt-0.5">
                                                {t(badge.descKey)}
                                            </Text>
                                            <Text className="text-xs font-semibold text-gray-700 dark:text-gray-300 mt-1">
                                                {badge.displayProgress}
                                            </Text>
                                        </View>
                                    </View>

                                    <View
                                        className={`px-2.5 py-1 rounded-full ${
                                            badge.unlocked
                                                ? "bg-emerald-100 dark:bg-emerald-900/50"
                                                : "bg-gray-200 dark:bg-gray-700"
                                        }`}
                                    >
                                        <Text
                                            className={`text-[10px] font-bold ${
                                                badge.unlocked
                                                    ? "text-emerald-700 dark:text-emerald-300"
                                                    : "text-gray-600 dark:text-gray-400"
                                            }`}
                                        >
                                            {badge.unlocked
                                                ? t("notifications.unlocked")
                                                : t("notifications.locked")}
                                        </Text>
                                    </View>
                                </View>
                            );
                        })}
                    </View>
                </View>
            </ScrollView>
        </SafeAreaView>
    );
}
