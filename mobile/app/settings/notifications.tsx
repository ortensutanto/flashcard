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
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { useAppSettings } from "../../db/helpers/app-settings-context";
import {
    getBadgeData,
    BadgeData
} from "../../db/helpers/badges";
import {
    requestNotificationPermission,
    scheduleDailyStudyReminder
} from "../../services/notifications";
import { palette, controlTokens } from "../../constants/theme";

const GOAL_OPTIONS = [10, 20, 30, 50, 100, 200];
const REMINDER_TIMES = ["08:00", "13:00", "18:00", "20:00", "22:00"];

export default function NotificationsSettingsScreen() {
    const db = useSQLiteContext();
    const { settings, updateSettings, t } = useAppSettings();
    const { colorScheme } = useColorScheme();
    const isDark = colorScheme === "dark";
    const mode = isDark ? "dark" : "light";
    const tokens = controlTokens(isDark);
    const canvasBg = palette.canvas[mode];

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

    const cardSurface = {
        backgroundColor: tokens.controlFill,
        borderRadius: tokens.controlRadius,
        ...tokens.controlShadow.card
    };

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: canvasBg }} edges={["bottom", "left", "right"]}>
            <Stack.Screen
                options={{
                    title: t("notifications.title"),
                    headerShadowVisible: false,
                    headerTintColor: tokens.primaryText,
                    headerStyle: {
                        backgroundColor: canvasBg
                    },
                    headerTitleStyle: {
                        fontSize: 20,
                        fontWeight: "700",
                        color: tokens.title
                    }
                }}
            />

            <ScrollView className="flex-1 px-6 pt-5" showsVerticalScrollIndicator={false}>
                <View style={cardSurface} className="mb-5 p-4">
                    <View className="flex-row items-baseline gap-2">
                        <Text style={{ color: tokens.emphasisText }} className="text-[15px] font-bold">
                            {t("notifications.daily_goal")}
                        </Text>
                        <Text style={{ color: tokens.secondaryText }} className="text-[13px] flex-1">
                            {goalCards} {t("notifications.daily_goal_sub")}
                        </Text>
                    </View>

                    <View className="mt-4">
                        <View className="flex-row justify-between items-center mb-1.5">
                            <Text style={{ color: tokens.secondaryText }} className="text-[13px]">
                                {t("notifications.today_progress")}
                            </Text>
                            <Text style={{ color: tokens.highlight }} className="text-[13px] font-bold">
                                {progressPct}%
                            </Text>
                        </View>
                        <View
                            style={{ backgroundColor: tokens.controlFillRaise, borderRadius: tokens.controlRadius }}
                            className="h-2 w-full overflow-hidden"
                        >
                            <View
                                style={{ backgroundColor: tokens.highlight, width: `${progressPct}%` }}
                                className="h-full"
                            />
                        </View>
                        <Text style={{ color: tokens.secondaryText }} className="text-[13px] mt-2">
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
                                    style={{
                                        backgroundColor: isSelected
                                            ? tokens.controlFillSelected
                                            : tokens.controlFillRaise,
                                        borderRadius: tokens.controlRadius
                                    }}
                                    className="flex-1 min-w-[64px] min-h-[44px] items-center justify-center"
                                >
                                    <Text
                                        style={{ color: isSelected ? tokens.title : tokens.primaryText }}
                                        className="text-[15px] font-bold"
                                    >
                                        {goal}
                                    </Text>
                                </TouchableOpacity>
                            );
                        })}
                    </View>
                </View>

                <View style={cardSurface} className="mb-5 overflow-hidden">
                    <View className="min-h-[56px] flex-row items-center gap-3.5 px-4 py-3.5">
                        <MaterialIcons name="notifications" size={20} color={tokens.secondaryText} />
                        <View className="flex-1 pr-4">
                            <Text style={{ color: tokens.emphasisText }} className="text-[15px] font-medium">
                                {t("notifications.study_reminder")}
                            </Text>
                            <Text style={{ color: tokens.secondaryText }} className="text-[13px] mt-0.5">
                                {t("notifications.reminder_time")}
                            </Text>
                        </View>
                        <Switch
                            value={settings.studyReminderEnabled}
                            onValueChange={handleToggleReminder}
                            trackColor={{ false: tokens.controlFillRaise, true: tokens.highlight }}
                            thumbColor={palette.text.emphasis[mode]}
                            accessibilityLabel={t("notifications.study_reminder")}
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
                                        style={{
                                            backgroundColor: isSelected
                                                ? tokens.controlFillSelected
                                                : tokens.controlFillRaise,
                                            borderRadius: tokens.controlRadius
                                        }}
                                        className="flex-1 min-h-[44px] items-center justify-center"
                                    >
                                        <Text
                                            style={{ color: isSelected ? tokens.title : tokens.primaryText }}
                                            className="text-[13px] font-bold"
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
