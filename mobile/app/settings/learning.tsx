import React from "react";
import {
    View,
    Text,
    Switch,
    TouchableOpacity,
    ScrollView
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Stack } from "expo-router";
import { useColorScheme } from "nativewind";
import Ionicons from "@expo/vector-icons/Ionicons";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useAppSettings } from "../../db/helpers/app-settings-context";

export default function LearningSettingsScreen() {
    const { settings, updateSettings, t } = useAppSettings();
    const { colorScheme } = useColorScheme();
    const isDark = colorScheme === "dark";

    return (
        <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950" edges={["bottom", "left", "right"]}>
            <Stack.Screen
                options={{
                    title: t("learning.title"),
                    headerShadowVisible: false
                }}
            />

            <ScrollView className="flex-1 px-5 pt-4" showsVerticalScrollIndicator={false}>
                <View className="bg-white dark:bg-gray-900 p-5 rounded-3xl border border-gray-100 dark:border-gray-800 mb-5 shadow-xs">
                    <View className="flex-row justify-between items-center py-2.5">
                        <Text className="text-gray-900 dark:text-white text-base font-extrabold flex-1 pr-4">
                            {t("learning.keep_screen_on")}
                        </Text>
                        <Switch
                            value={settings.keepScreenOn}
                            onValueChange={(val) => updateSettings({ keepScreenOn: val })}
                            trackColor={{ false: isDark ? "#374151" : "#e2e8f0", true: "#1e40af" }}
                            thumbColor="#ffffff"
                        />
                    </View>
                </View>

                <View className="bg-white dark:bg-gray-900 p-5 rounded-3xl border border-gray-100 dark:border-gray-800 mb-5 shadow-xs">
                    <Text className="text-gray-900 dark:text-white text-base font-extrabold mb-1">
                        {t("learning.day_cutoff")}
                    </Text>
                    <Text className="text-gray-400 dark:text-gray-500 text-xs mb-4">
                        {settings.dayCutoffHours} {t("learning.cutoff_sub")}
                    </Text>
                    <View className="flex-row gap-2">
                        {[0, 2, 4, 6, 8].map((h) => (
                            <TouchableOpacity
                                key={h}
                                onPress={() => updateSettings({ dayCutoffHours: h })}
                                className={`px-4 py-2.5 rounded-xl border flex-1 items-center ${
                                    settings.dayCutoffHours === h
                                        ? "bg-blue-900 dark:bg-blue-600 border-blue-900 dark:border-blue-600"
                                        : "bg-gray-50 dark:bg-gray-800 border-gray-200 dark:border-gray-700"
                                }`}
                            >
                                <Text
                                    className={`font-black text-xs ${
                                        settings.dayCutoffHours === h ? "text-white" : "text-gray-700 dark:text-gray-300"
                                    }`}
                                >
                                    +{h}h
                                </Text>
                            </TouchableOpacity>
                        ))}
                    </View>
                </View>

                <View className="bg-white dark:bg-gray-900 p-5 rounded-3xl border border-gray-100 dark:border-gray-800 mb-6 shadow-xs">
                    <Text className="text-gray-900 dark:text-white text-base font-extrabold mb-4">
                        {t("learning.sort_repetitions_by")}
                    </Text>

                    <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => updateSettings({ cardSortOrder: "course" })}
                        className={`flex-row items-center justify-between p-3.5 rounded-2xl border mb-2.5 ${
                            settings.cardSortOrder === "course"
                                ? "bg-blue-50 dark:bg-blue-950/60 border-blue-200 dark:border-blue-900"
                                : "bg-gray-50 dark:bg-gray-800/60 border-gray-100 dark:border-gray-800"
                        }`}
                    >
                        <View className="flex-row items-center gap-3">
                            <MaterialCommunityIcons
                                name="sort-alphabetical-ascending"
                                size={20}
                                color={settings.cardSortOrder === "course" ? (isDark ? "#60a5fa" : "#1e40af") : "#64748b"}
                            />
                            <Text
                                className={`text-sm font-extrabold ${
                                    settings.cardSortOrder === "course"
                                        ? "text-blue-900 dark:text-blue-300"
                                        : "text-gray-900 dark:text-white"
                                }`}
                            >
                                {t("learning.order_in_course")}
                            </Text>
                        </View>
                        <Ionicons
                            name={settings.cardSortOrder === "course" ? "checkmark-circle" : "ellipse-outline"}
                            size={20}
                            color={settings.cardSortOrder === "course" ? (isDark ? "#60a5fa" : "#1e40af") : (isDark ? "#4b5563" : "#cbd5e1")}
                        />
                    </TouchableOpacity>

                    <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => updateSettings({ cardSortOrder: "random" })}
                        className={`flex-row items-center justify-between p-3.5 rounded-2xl border mb-2.5 ${
                            settings.cardSortOrder === "random"
                                ? "bg-blue-50 dark:bg-blue-950/60 border-blue-200 dark:border-blue-900"
                                : "bg-gray-50 dark:bg-gray-800/60 border-gray-100 dark:border-gray-800"
                        }`}
                    >
                        <View className="flex-row items-center gap-3">
                            <MaterialCommunityIcons
                                name="shuffle-variant"
                                size={20}
                                color={settings.cardSortOrder === "random" ? (isDark ? "#60a5fa" : "#1e40af") : "#64748b"}
                            />
                            <Text
                                className={`text-sm font-extrabold ${
                                    settings.cardSortOrder === "random"
                                        ? "text-blue-900 dark:text-blue-300"
                                        : "text-gray-900 dark:text-white"
                                }`}
                            >
                                {t("learning.random_order")}
                            </Text>
                        </View>
                        <Ionicons
                            name={settings.cardSortOrder === "random" ? "checkmark-circle" : "ellipse-outline"}
                            size={20}
                            color={settings.cardSortOrder === "random" ? (isDark ? "#60a5fa" : "#1e40af") : (isDark ? "#4b5563" : "#cbd5e1")}
                        />
                    </TouchableOpacity>

                    <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => updateSettings({ cardSortOrder: "interval" })}
                        className={`flex-row items-center justify-between p-3.5 rounded-2xl border ${
                            settings.cardSortOrder === "interval"
                                ? "bg-blue-50 dark:bg-blue-950/60 border-blue-200 dark:border-blue-900"
                                : "bg-gray-50 dark:bg-gray-800/60 border-gray-100 dark:border-gray-800"
                        }`}
                    >
                        <View className="flex-row items-center gap-3">
                            <MaterialCommunityIcons
                                name="clock-outline"
                                size={20}
                                color={settings.cardSortOrder === "interval" ? (isDark ? "#60a5fa" : "#1e40af") : "#64748b"}
                            />
                            <Text
                                className={`text-sm font-extrabold ${
                                    settings.cardSortOrder === "interval"
                                        ? "text-blue-900 dark:text-blue-300"
                                        : "text-gray-900 dark:text-white"
                                }`}
                            >
                                {t("learning.interval_ascending")}
                            </Text>
                        </View>
                        <Ionicons
                            name={settings.cardSortOrder === "interval" ? "checkmark-circle" : "ellipse-outline"}
                            size={20}
                            color={settings.cardSortOrder === "interval" ? (isDark ? "#60a5fa" : "#1e40af") : (isDark ? "#4b5563" : "#cbd5e1")}
                        />
                    </TouchableOpacity>
                </View>
            </ScrollView>
        </SafeAreaView>
    );
}
