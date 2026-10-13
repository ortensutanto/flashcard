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
import { useColorScheme } from "nativewind";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useAppSettings } from "../../db/helpers/app-settings-context";
import {
    getBadgeData,
    BadgeData
} from "../../db/helpers/badges";
import {
    requestNotificationPermission,
    scheduleDailyStudyReminder
} from "../../services/notifications";

const GOAL_OPTIONS = [10, 20, 30, 50, 100, 200];
const REMINDER_TIMES = ["08:00", "13:00", "18:00", "20:00", "22:00"];

export default function NotificationsSettingsScreen() {
    const db = useSQLiteContext();
    const { settings, updateSettings, t } = useAppSettings();
    const { colorScheme } = useColorScheme();
    const isDark = colorScheme === "dark";

    const [badgeData, setBadgeData] = useState<BadgeData | null>(null);

    useFocusEffect(
        useCallback(() => {
            let isActive = true;

            async function load() {
                try {
                    const data = await getBadgeData(db);
                    if (isActive) {
                        setBadgeData(data);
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
        <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950" edges={["bottom", "left", "right"]}>
            <Stack.Screen
                options={{
                    title: t("notifications.title"),
                    headerShadowVisible: false
                }}
            />

            <ScrollView className="flex-1 px-6 pt-6" showsVerticalScrollIndicator={false}>
                <View className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 mb-5 p-4">
                    <View className="flex-row items-baseline gap-2">
                        <Text className="text-base font-bold text-gray-800 dark:text-gray-100">
                            {t("notifications.daily_goal")}
                        </Text>
                        <Text className="text-sm text-gray-500 dark:text-gray-400 flex-1">
                            {goalCards} {t("notifications.daily_goal_sub")}
                        </Text>
                    </View>

                    <View className="mt-4">
                        <View className="flex-row justify-between items-center mb-1.5">
                            <Text className="text-sm text-gray-500 dark:text-gray-400">
                                {t("notifications.today_progress")}
                            </Text>
                            <Text className="text-sm font-bold text-primary-800 dark:text-primary-300">
                                {progressPct}%
                            </Text>
                        </View>
                        <View className="h-2 w-full bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                            <View
                                className="h-full bg-primary-800 dark:bg-primary-500 rounded-full"
                                style={{ width: `${progressPct}%` }}
                            />
                        </View>
                        <Text className="text-sm text-gray-500 dark:text-gray-400 mt-2">
                            {t("notifications.cards_reviewed")
                                .replace("{count}", String(todayReviews))
                                .replace("{goal}", String(goalCards))}
                        </Text>
                    </View>

                    <View className="flex-row flex-wrap gap-2 mt-4">
                        {GOAL_OPTIONS.map((goal) => {
                            const isSelected = goalCards === goal;

                            return (
                                <TouchableOpacity
                                    key={goal}
                                    activeOpacity={0.7}
                                    accessibilityRole="radio"
                                    accessibilityState={{ selected: isSelected }}
                                    accessibilityLabel={`${goal} ${t("notifications.daily_goal_sub")}`}
                                    onPress={() => handleSelectGoal(goal)}
                                    className={`flex-1 min-w-[64px] h-12 rounded-lg border items-center justify-center ${
                                        isSelected
                                            ? "bg-primary-800 border-primary-800"
                                            : "bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-700"
                                    }`}
                                >
                                    <Text
                                        className={`text-sm font-bold ${
                                            isSelected ? "text-white" : "text-gray-700 dark:text-gray-300"
                                        }`}
                                    >
                                        {goal}
                                    </Text>
                                </TouchableOpacity>
                            );
                        })}
                    </View>
                </View>

                <View className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 mb-5 overflow-hidden">
                    <View className="flex-row items-center gap-3.5 px-4 py-4">
                        <Ionicons name="notifications-outline" size={20} color={isDark ? "#B4ACBE" : "#8E8496"} />
                        <View className="flex-1 pr-4">
                            <Text className="text-base text-gray-800 dark:text-gray-100 font-medium">
                                {t("notifications.study_reminder")}
                            </Text>
                            <Text className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
                                {t("notifications.reminder_time")}
                            </Text>
                        </View>
                        <Switch
                            value={settings.studyReminderEnabled}
                            onValueChange={handleToggleReminder}
                            trackColor={{ false: isDark ? "#544A5E" : "#DCD3E4", true: isDark ? "#73628A" : "#73628A" }}
                            thumbColor="#ffffff"
                        />
                    </View>

                    {settings.studyReminderEnabled ? (
                        <View className="flex-row gap-2 px-4 pb-4">
                            {REMINDER_TIMES.map((timeStr) => {
                                const isSelected = settings.studyReminderTime === timeStr;

                                return (
                                    <TouchableOpacity
                                        key={timeStr}
                                        activeOpacity={0.7}
                                        accessibilityRole="radio"
                                        accessibilityState={{ selected: isSelected }}
                                        accessibilityLabel={timeStr}
                                        onPress={() => handleSelectTime(timeStr)}
                                        className={`flex-1 h-12 rounded-lg border items-center justify-center ${
                                            isSelected
                                                ? "bg-primary-800 border-primary-800"
                                                : "bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-700"
                                        }`}
                                    >
                                        <Text
                                            className={`text-sm font-bold ${
                                                isSelected ? "text-white" : "text-gray-700 dark:text-gray-300"
                                            }`}
                                        >
                                            {timeStr}
                                        </Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </View>
                    ) : null}
                </View>

            </ScrollView>
        </SafeAreaView>
    );
}