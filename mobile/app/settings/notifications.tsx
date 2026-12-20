import React, { useState, useCallback } from "react";
import {
    View,
    Text,
    TouchableOpacity,
    ScrollView,
    Switch,
    Alert,
    Modal,
    Pressable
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
    const [isCustomTimeVisible, setIsCustomTimeVisible] = useState(false);
    const [customHour, setCustomHour] = useState(20);
    const [customMinute, setCustomMinute] = useState(0);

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

    const pad = (n: number) => String(n).padStart(2, "0");
    const formatTime = (h: number, m: number) => `${pad(h)}:${pad(m)}`;
    const isPresetTime = REMINDER_TIMES.includes(settings.studyReminderTime);

    const openCustomTime = () => {
        const [rawHour, rawMinute] = (settings.studyReminderTime || "20:00").split(":").map(Number);
        const hour = Number.isFinite(rawHour) ? Math.min(23, Math.max(0, rawHour)) : 20;
        const minute = Number.isFinite(rawMinute) ? Math.min(55, Math.max(0, Math.round(rawMinute / 5) * 5)) : 0;
        setCustomHour(hour);
        setCustomMinute(minute);
        setIsCustomTimeVisible(true);
    };

    const stepHour = (delta: number) => setCustomHour((prev) => (prev + delta + 24) % 24);
    const stepMinute = (delta: number) => setCustomMinute((prev) => (prev + delta + 60) % 60);

    const saveCustomTime = () => {
        setIsCustomTimeVisible(false);
        void handleSelectTime(formatTime(customHour, customMinute));
    };

    const todayReviews = badgeData?.todayReviewsCount ?? 0;
    const goalCards = settings.dailyGoalCards || 50;
    const progressPct = Math.min(Math.round((todayReviews / goalCards) * 100), 100);

    const cardSurface = {
        backgroundColor: tokens.controlFill,
        borderRadius: tokens.controlRadius,
        ...tokens.controlShadow.card
    };
    const raisedSurface = {
        backgroundColor: tokens.controlFillRaise,
        borderRadius: tokens.controlRadius,
        ...tokens.controlShadow.chip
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
                        <View className="flex-row gap-2 px-4 pb-3">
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

                    {settings.studyReminderEnabled ? (
                        <TouchableOpacity
                            activeOpacity={0.7}
                            onPress={openCustomTime}
                            accessibilityRole="button"
                            accessibilityLabel={
                                isPresetTime
                                    ? t("notifications.custom_time")
                                    : `${t("notifications.custom_time")}: ${settings.studyReminderTime}`
                            }
                            style={{
                                backgroundColor: tokens.controlFillRaise,
                                borderRadius: tokens.controlRadius
                            }}
                            className="mx-4 mb-4 min-h-[48px] px-4 flex-row items-center gap-3"
                        >
                            <MaterialIcons name="schedule" size={18} color={tokens.secondaryText} />
                            <Text style={{ color: tokens.primaryText }} className="flex-1 text-[15px]">
                                {t("notifications.custom_time")}
                            </Text>
                            <Text
                                style={{ color: isPresetTime ? tokens.secondaryText : tokens.highlight }}
                                className="text-[15px] font-medium"
                            >
                                {isPresetTime ? t("notifications.custom_time_set") : settings.studyReminderTime}
                            </Text>
                            <MaterialIcons name="chevron-right" size={18} color={tokens.secondaryText} />
                        </TouchableOpacity>
                    ) : null}
                </View>
            </ScrollView>

            <Modal
                visible={isCustomTimeVisible}
                transparent
                animationType="fade"
                statusBarTranslucent
                onRequestClose={() => setIsCustomTimeVisible(false)}
            >
                <View className="flex-1 bg-black/50 justify-center items-center px-6">
                    <Pressable
                        className="absolute inset-0"
                        onPress={() => setIsCustomTimeVisible(false)}
                        accessible={false}
                    />
                    <View
                        accessibilityViewIsModal
                        style={{
                            width: "100%",
                            maxWidth: 380,
                            backgroundColor: tokens.controlFill,
                            borderRadius: tokens.controlRadius,
                            ...tokens.controlShadow.card
                        }}
                        className="p-6"
                    >
                        <View className="flex-row justify-between items-center pb-3">
                            <Text style={{ color: tokens.title }} className="text-[20px] font-bold flex-1 pr-2">
                                {t("notifications.custom_time_title")}
                            </Text>
                            <TouchableOpacity
                                onPress={() => setIsCustomTimeVisible(false)}
                                accessibilityRole="button"
                                accessibilityLabel={t("settings.close")}
                                style={{ width: 44, height: 44, marginRight: -8, alignItems: "center", justifyContent: "center" }}
                            >
                                <MaterialIcons name="close" size={22} color={tokens.primaryText} />
                            </TouchableOpacity>
                        </View>

                        <View style={{ height: 1, backgroundColor: tokens.hairline }} className="mb-2" />

                        <Text style={{ color: tokens.emphasisText }} className="text-[26px] font-bold text-center my-4">
                            {formatTime(customHour, customMinute)}
                        </Text>

                        <View className="flex-row gap-3 mb-5">
                            <View style={raisedSurface} className="flex-1 p-3 items-center">
                                <Text style={{ color: tokens.secondaryText }} className="text-[13px] font-medium">
                                    {t("notifications.custom_hour")}
                                </Text>
                                <View className="flex-row gap-2 mt-2">
                                    <TouchableOpacity
                                        onPress={() => stepHour(-1)}
                                        accessibilityRole="button"
                                        accessibilityLabel={`${t("notifications.custom_hour")} −`}
                                        style={{ width: 44, height: 44, borderRadius: tokens.controlRadius, backgroundColor: tokens.controlFill }}
                                        className="items-center justify-center"
                                    >
                                        <MaterialIcons name="remove" size={20} color={tokens.primaryText} />
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                        onPress={() => stepHour(1)}
                                        accessibilityRole="button"
                                        accessibilityLabel={`${t("notifications.custom_hour")} +`}
                                        style={{ width: 44, height: 44, borderRadius: tokens.controlRadius, backgroundColor: tokens.controlFill }}
                                        className="items-center justify-center"
                                    >
                                        <MaterialIcons name="add" size={20} color={tokens.primaryText} />
                                    </TouchableOpacity>
                                </View>
                            </View>

                            <View style={raisedSurface} className="flex-1 p-3 items-center">
                                <Text style={{ color: tokens.secondaryText }} className="text-[13px] font-medium">
                                    {t("notifications.custom_minute")}
                                </Text>
                                <View className="flex-row gap-2 mt-2">
                                    <TouchableOpacity
                                        onPress={() => stepMinute(-5)}
                                        accessibilityRole="button"
                                        accessibilityLabel={`${t("notifications.custom_minute")} −`}
                                        style={{ width: 44, height: 44, borderRadius: tokens.controlRadius, backgroundColor: tokens.controlFill }}
                                        className="items-center justify-center"
                                    >
                                        <MaterialIcons name="remove" size={20} color={tokens.primaryText} />
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                        onPress={() => stepMinute(5)}
                                        accessibilityRole="button"
                                        accessibilityLabel={`${t("notifications.custom_minute")} +`}
                                        style={{ width: 44, height: 44, borderRadius: tokens.controlRadius, backgroundColor: tokens.controlFill }}
                                        className="items-center justify-center"
                                    >
                                        <MaterialIcons name="add" size={20} color={tokens.primaryText} />
                                    </TouchableOpacity>
                                </View>
                            </View>
                        </View>

                        <View className="flex-row gap-3">
                            <TouchableOpacity
                                onPress={() => setIsCustomTimeVisible(false)}
                                activeOpacity={0.85}
                                accessibilityRole="button"
                                style={raisedSurface}
                                className="flex-1 min-h-[48px] items-center justify-center"
                            >
                                <Text style={{ color: tokens.primaryText }} className="text-[15px] font-medium">
                                    {t("notifications.cancel")}
                                </Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                onPress={saveCustomTime}
                                activeOpacity={0.85}
                                accessibilityRole="button"
                                style={{ backgroundColor: tokens.highlight, borderRadius: tokens.controlRadius }}
                                className="flex-1 min-h-[48px] items-center justify-center"
                            >
                                <Text style={{ color: tokens.highlightInk }} className="text-[15px] font-medium">
                                    {t("notifications.save")}
                                </Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>
        </SafeAreaView>
    );
}
