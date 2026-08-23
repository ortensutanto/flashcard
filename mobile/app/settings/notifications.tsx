import React from "react";
import {
    View,
    Text,
    TouchableOpacity,
    ScrollView
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Stack } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useAppSettings } from "../../db/helpers/app-settings-context";

export default function NotificationsSettingsScreen() {
    const { settings, updateSettings, t } = useAppSettings();

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: "#F9FAFB" }} edges={["bottom", "left", "right"]}>
            <Stack.Screen
                options={{
                    title: t("notifications.title"),
                    headerShadowVisible: false
                }}
            />

            <ScrollView className="flex-1 px-5 pt-4" showsVerticalScrollIndicator={false}>
                <View className="bg-white p-5 rounded-3xl border border-gray-100 mb-5 shadow-xs">
                    <Text className="text-gray-900 text-base font-bold mb-1">
                        {t("notifications.daily_goal")}
                    </Text>
                    <Text className="text-gray-400 text-xs mb-4">
                        {settings.dailyGoalCards} {t("notifications.daily_goal_sub")}
                    </Text>

                    <View className="flex-row flex-wrap gap-2">
                        {[10, 20, 30, 50, 100, 200].map((goal) => (
                            <TouchableOpacity
                                key={goal}
                                onPress={() => updateSettings({ dailyGoalCards: goal })}
                                className={`px-4 py-2.5 rounded-xl border ${
                                    settings.dailyGoalCards === goal
                                        ? "bg-blue-900 border-blue-900"
                                        : "bg-gray-50 border-gray-200"
                                }`}
                            >
                                <Text
                                    className={`font-black text-xs ${
                                        settings.dailyGoalCards === goal ? "text-white" : "text-gray-700"
                                    }`}
                                >
                                    {goal} cards
                                </Text>
                            </TouchableOpacity>
                        ))}
                    </View>
                </View>

                <View className="bg-white p-5 rounded-3xl border border-gray-100 mb-5 shadow-xs">
                    <Text className="text-gray-900 text-base font-bold mb-1">
                        {t("notifications.study_reminder")}
                    </Text>
                    <Text className="text-gray-400 text-xs mb-4">
                        {t("notifications.reminder_time")}
                    </Text>

                    <View className="flex-row gap-2">
                        {["08:00", "13:00", "18:00", "20:00", "22:00"].map((timeStr) => (
                            <TouchableOpacity
                                key={timeStr}
                                onPress={() => updateSettings({ studyReminderTime: timeStr })}
                                className={`px-3 py-2.5 rounded-xl border flex-1 items-center ${
                                    settings.studyReminderTime === timeStr
                                        ? "bg-blue-900 border-blue-900"
                                        : "bg-gray-50 border-gray-200"
                                }`}
                            >
                                <Text
                                    className={`font-black text-xs ${
                                        settings.studyReminderTime === timeStr ? "text-white" : "text-gray-700"
                                    }`}
                                >
                                    {timeStr}
                                </Text>
                            </TouchableOpacity>
                        ))}
                    </View>
                </View>

                <View className="bg-white p-5 rounded-3xl border border-gray-100 mb-6 shadow-xs">
                    <Text className="text-gray-900 text-base font-bold mb-4">
                        {t("notifications.badges")}
                    </Text>

                    <View className="flex-row justify-around">
                        <View className="items-center">
                            <View className="bg-orange-100 p-3 rounded-full mb-1">
                                <Ionicons name="flame" size={24} color="#ea580c" />
                            </View>
                            <Text className="text-gray-900 font-bold text-xs">
                                {t("notifications.streak_master")}
                            </Text>
                        </View>

                        <View className="items-center">
                            <View className="bg-emerald-100 p-3 rounded-full mb-1">
                                <Ionicons name="trophy" size={24} color="#059669" />
                            </View>
                            <Text className="text-gray-900 font-bold text-xs">
                                {t("notifications.retention_legend")}
                            </Text>
                        </View>

                        <View className="items-center">
                            <View className="bg-blue-100 p-3 rounded-full mb-1">
                                <Ionicons name="layers" size={24} color="#2563eb" />
                            </View>
                            <Text className="text-gray-900 font-bold text-xs">
                                {t("notifications.deck_builder")}
                            </Text>
                        </View>
                    </View>
                </View>
            </ScrollView>
        </SafeAreaView>
    );
}
