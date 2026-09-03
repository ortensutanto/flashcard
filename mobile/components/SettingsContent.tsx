import React from "react";
import {
    View,
    Text,
    TouchableOpacity,
    ScrollView
} from "react-native";
import { useRouter } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useAppSettings } from "../db/helpers/app-settings-context";

interface SettingsContentProps {
    paddingBottom?: number;
}

export const SettingsContent: React.FC<SettingsContentProps> = ({ paddingBottom = 110 }) => {
    const router = useRouter();
    const { settings, updateSettings, t } = useAppSettings();

    return (
        <ScrollView
            className="flex-1 px-5 pt-4"
            contentContainerStyle={{ paddingBottom }}
            showsVerticalScrollIndicator={false}
        >
            <View className="space-y-4">
                <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => router.push("/settings/profile" as any)}
                    className="bg-white dark:bg-gray-900 p-5 rounded-3xl border border-gray-100 dark:border-gray-800 mb-3 shadow-xs flex-row justify-between items-center"
                >
                    <View className="flex-row items-center gap-3.5 flex-1 pr-2">
                        <View className="bg-blue-50 dark:bg-blue-950/60 p-3 rounded-2xl border border-blue-100 dark:border-blue-900">
                            <Ionicons name="person-circle-outline" size={24} color="#3b82f6" />
                        </View>
                        <View className="flex-1">
                            <Text className="text-gray-900 dark:text-white text-base font-extrabold">
                                {t("settings.profile_accounts")}
                            </Text>
                            <Text className="text-gray-400 dark:text-gray-500 text-xs mt-0.5">
                                {t("settings.profile_sub")}
                            </Text>
                        </View>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color="#9ca3af" />
                </TouchableOpacity>

                <View className="bg-white dark:bg-gray-900 p-5 rounded-3xl border border-gray-100 dark:border-gray-800 mb-3 shadow-xs flex-row justify-between items-center">
                    <View className="flex-row items-center gap-3.5 flex-1 pr-2">
                        <View className="bg-emerald-50 dark:bg-emerald-950/60 p-3 rounded-2xl border border-emerald-100 dark:border-emerald-900">
                            <Ionicons name="globe-outline" size={24} color="#10b981" />
                        </View>
                        <Text className="text-gray-900 dark:text-white text-base font-extrabold flex-1">
                            {t("settings.interface_language")}
                        </Text>
                    </View>

                    <View className="flex-row bg-gray-100 dark:bg-gray-800 p-1 rounded-2xl border border-gray-200 dark:border-gray-700">
                        <TouchableOpacity
                            onPress={() => updateSettings({ language: "en" })}
                            className={`px-3 py-1.5 rounded-xl ${
                                settings.language === "en" ? "bg-white dark:bg-gray-900 shadow-xs" : ""
                            }`}
                        >
                            <Text
                                className={`text-xs font-black ${
                                    settings.language === "en" ? "text-blue-900 dark:text-blue-400" : "text-gray-500 dark:text-gray-400"
                                }`}
                            >
                                English
                            </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            onPress={() => updateSettings({ language: "id" })}
                            className={`px-3 py-1.5 rounded-xl ${
                                settings.language === "id" ? "bg-white dark:bg-gray-900 shadow-xs" : ""
                            }`}
                        >
                            <Text
                                className={`text-xs font-black ${
                                    settings.language === "id" ? "text-blue-900 dark:text-blue-400" : "text-gray-500 dark:text-gray-400"
                                }`}
                            >
                                Indonesia
                            </Text>
                        </TouchableOpacity>
                    </View>
                </View>

                <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => router.push("/settings/learning" as any)}
                    className="bg-white dark:bg-gray-900 p-5 rounded-3xl border border-gray-100 dark:border-gray-800 mb-3 shadow-xs flex-row justify-between items-center"
                >
                    <View className="flex-row items-center gap-3.5 flex-1 pr-2">
                        <View className="bg-purple-50 dark:bg-purple-950/60 p-3 rounded-2xl border border-purple-100 dark:border-purple-900">
                            <Ionicons name="extension-puzzle-outline" size={24} color="#8b5cf6" />
                        </View>
                        <View className="flex-1">
                            <Text className="text-gray-900 dark:text-white text-base font-extrabold">
                                {t("settings.learning_setting")}
                            </Text>
                            <Text className="text-gray-400 dark:text-gray-500 text-xs mt-0.5">
                                {t("settings.learning_sub")}
                            </Text>
                        </View>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color="#9ca3af" />
                </TouchableOpacity>

                <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => router.push("/settings/notifications" as any)}
                    className="bg-white dark:bg-gray-900 p-5 rounded-3xl border border-gray-100 dark:border-gray-800 mb-3 shadow-xs flex-row justify-between items-center"
                >
                    <View className="flex-row items-center gap-3.5 flex-1 pr-2">
                        <View className="bg-amber-50 dark:bg-amber-950/60 p-3 rounded-2xl border border-amber-100 dark:border-amber-900">
                            <Ionicons name="notifications-outline" size={24} color="#f59e0b" />
                        </View>
                        <View className="flex-1">
                            <Text className="text-gray-900 dark:text-white text-base font-extrabold">
                                {t("settings.notifications_goals")}
                            </Text>
                            <Text className="text-gray-400 dark:text-gray-500 text-xs mt-0.5">
                                {t("settings.notifications_sub")}
                            </Text>
                        </View>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color="#9ca3af" />
                </TouchableOpacity>

                <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => router.push("/settings/appearance" as any)}
                    className="bg-white dark:bg-gray-900 p-5 rounded-3xl border border-gray-100 dark:border-gray-800 mb-3 shadow-xs flex-row justify-between items-center"
                >
                    <View className="flex-row items-center gap-3.5 flex-1 pr-2">
                        <View className="bg-rose-50 dark:bg-rose-950/60 p-3 rounded-2xl border border-rose-100 dark:border-rose-900">
                            <Ionicons name="color-palette-outline" size={24} color="#f43f5e" />
                        </View>
                        <View className="flex-1">
                            <Text className="text-gray-900 dark:text-white text-base font-extrabold">
                                {t("settings.appearance")}
                            </Text>
                            <Text className="text-gray-400 dark:text-gray-500 text-xs mt-0.5">
                                {t("settings.appearance_sub")}
                            </Text>
                        </View>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color="#9ca3af" />
                </TouchableOpacity>

                <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => router.push("/settings/sync" as any)}
                    className="bg-white dark:bg-gray-900 p-5 rounded-3xl border border-gray-100 dark:border-gray-800 mb-3 shadow-xs flex-row justify-between items-center"
                >
                    <View className="flex-row items-center gap-3.5 flex-1 pr-2">
                        <View className="bg-teal-50 dark:bg-teal-950/60 p-3 rounded-2xl border border-teal-100 dark:border-teal-900">
                            <Ionicons name="sync-outline" size={24} color="#14b8a6" />
                        </View>
                        <View className="flex-1">
                            <Text className="text-gray-900 dark:text-white text-base font-extrabold">
                                {t("settings.synchronization")}
                            </Text>
                            <Text className="text-gray-400 dark:text-gray-500 text-xs mt-0.5">
                                {t("settings.sync_sub")}
                            </Text>
                        </View>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color="#9ca3af" />
                </TouchableOpacity>

                <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => router.push("/settings/accessibility" as any)}
                    className="bg-white dark:bg-gray-900 p-5 rounded-3xl border border-gray-100 dark:border-gray-800 mb-6 shadow-xs flex-row justify-between items-center"
                >
                    <View className="flex-row items-center gap-3.5 flex-1 pr-2">
                        <View className="bg-indigo-50 dark:bg-indigo-950/60 p-3 rounded-2xl border border-indigo-100 dark:border-indigo-900">
                            <Ionicons name="body-outline" size={24} color="#6366f1" />
                        </View>
                        <View className="flex-1">
                            <Text className="text-gray-900 dark:text-white text-base font-extrabold">
                                {t("settings.accessibility")}
                            </Text>
                            <Text className="text-gray-400 dark:text-gray-500 text-xs mt-0.5">
                                {t("settings.accessibility_sub")}
                            </Text>
                        </View>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color="#9ca3af" />
                </TouchableOpacity>
            </View>
        </ScrollView>
    );
};
