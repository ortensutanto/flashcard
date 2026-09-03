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

export default function AppearanceSettingsScreen() {
    const { settings, updateSettings, t } = useAppSettings();

    return (
        <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950" edges={["bottom", "left", "right"]}>
            <Stack.Screen
                options={{
                    title: t("appearance.title"),
                    headerShadowVisible: false
                }}
            />

            <ScrollView className="flex-1 px-5 pt-4" showsVerticalScrollIndicator={false}>
                <View className="bg-white dark:bg-gray-900 p-5 rounded-3xl border border-gray-100 dark:border-gray-800 mb-6 shadow-xs">
                    <Text className="text-gray-900 dark:text-white text-base font-bold mb-4">
                        {t("appearance.theme_mode")}
                    </Text>

                    <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => updateSettings({ theme: "light" })}
                        className="flex-row items-center justify-between py-3.5 border-b border-gray-100 dark:border-gray-800"
                    >
                        <View className="flex-row items-center gap-3">
                            <Ionicons name="sunny-outline" size={20} color="#eab308" />
                            <Text className="text-gray-900 dark:text-white font-bold text-base">
                                {t("appearance.light")}
                            </Text>
                        </View>
                        <Ionicons
                            name={settings.theme === "light" ? "checkmark-circle" : "ellipse-outline"}
                            size={22}
                            color={settings.theme === "light" ? "#1e40af" : "#cbd5e1"}
                        />
                    </TouchableOpacity>

                    <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => updateSettings({ theme: "dark" })}
                        className="flex-row items-center justify-between py-3.5 border-b border-gray-100 dark:border-gray-800"
                    >
                        <View className="flex-row items-center gap-3">
                            <Ionicons name="moon-outline" size={20} color="#818cf8" />
                            <Text className="text-gray-900 dark:text-white font-bold text-base">
                                {t("appearance.dark")}
                            </Text>
                        </View>
                        <Ionicons
                            name={settings.theme === "dark" ? "checkmark-circle" : "ellipse-outline"}
                            size={22}
                            color={settings.theme === "dark" ? "#1e40af" : "#cbd5e1"}
                        />
                    </TouchableOpacity>

                    <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => updateSettings({ theme: "system" })}
                        className="flex-row items-center justify-between py-3.5"
                    >
                        <View className="flex-row items-center gap-3">
                            <Ionicons name="hardware-chip-outline" size={20} color="#64748b" />
                            <Text className="text-gray-900 dark:text-white font-bold text-base">
                                {t("appearance.system")}
                            </Text>
                        </View>
                        <Ionicons
                            name={settings.theme === "system" ? "checkmark-circle" : "ellipse-outline"}
                            size={22}
                            color={settings.theme === "system" ? "#1e40af" : "#cbd5e1"}
                        />
                    </TouchableOpacity>
                </View>
            </ScrollView>
        </SafeAreaView>
    );
}
