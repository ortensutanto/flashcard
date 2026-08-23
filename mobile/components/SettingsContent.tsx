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
                    className="bg-white p-5 rounded-3xl border border-gray-100 mb-3 shadow-xs flex-row justify-between items-center"
                >
                    <View className="flex-row items-center gap-3.5 flex-1 pr-2">
                        <View className="bg-blue-50 p-3 rounded-2xl border border-blue-100">
                            <Ionicons name="person-circle-outline" size={24} color="#1e40af" />
                        </View>
                        <View className="flex-1">
                            <Text className="text-gray-900 text-base font-extrabold">
                                {t("settings.profile_accounts")}
                            </Text>
                            <Text className="text-gray-400 text-xs mt-0.5">
                                {t("settings.profile_sub")}
                            </Text>
                        </View>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color="#000000" />
                </TouchableOpacity>

                <View className="bg-white p-5 rounded-3xl border border-gray-100 mb-3 shadow-xs flex-row justify-between items-center">
                    <View className="flex-row items-center gap-3.5 flex-1 pr-2">
                        <View className="bg-emerald-50 p-3 rounded-2xl border border-emerald-100">
                            <Ionicons name="globe-outline" size={24} color="#047857" />
                        </View>
                        <Text className="text-gray-900 text-base font-extrabold flex-1">
                            {t("settings.interface_language")}
                        </Text>
                    </View>

                    <View className="flex-row bg-gray-100 p-1 rounded-2xl border border-gray-200">
                        <TouchableOpacity
                            onPress={() => updateSettings({ language: "en" })}
                            className={`px-3 py-1.5 rounded-xl ${
                                settings.language === "en" ? "bg-white shadow-xs" : ""
                            }`}
                        >
                            <Text
                                className={`text-xs font-black ${
                                    settings.language === "en" ? "text-blue-900" : "text-gray-500"
                                }`}
                            >
                                English
                            </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            onPress={() => updateSettings({ language: "id" })}
                            className={`px-3 py-1.5 rounded-xl ${
                                settings.language === "id" ? "bg-white shadow-xs" : ""
                            }`}
                        >
                            <Text
                                className={`text-xs font-black ${
                                    settings.language === "id" ? "text-blue-900" : "text-gray-500"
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
                    className="bg-white p-5 rounded-3xl border border-gray-100 mb-3 shadow-xs flex-row justify-between items-center"
                >
                    <View className="flex-row items-center gap-3.5 flex-1 pr-2">
                        <View className="bg-purple-50 p-3 rounded-2xl border border-purple-100">
                            <Ionicons name="extension-puzzle-outline" size={24} color="#7c3aed" />
                        </View>
                        <View className="flex-1">
                            <Text className="text-gray-900 text-base font-extrabold">
                                {t("settings.learning_setting")}
                            </Text>
                            <Text className="text-gray-400 text-xs mt-0.5">
                                {t("settings.learning_sub")}
                            </Text>
                        </View>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color="#000000" />
                </TouchableOpacity>

                <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => router.push("/settings/notifications" as any)}
                    className="bg-white p-5 rounded-3xl border border-gray-100 mb-3 shadow-xs flex-row justify-between items-center"
                >
                    <View className="flex-row items-center gap-3.5 flex-1 pr-2">
                        <View className="bg-amber-50 p-3 rounded-2xl border border-amber-100">
                            <Ionicons name="notifications-outline" size={24} color="#d97706" />
                        </View>
                        <View className="flex-1">
                            <Text className="text-gray-900 text-base font-extrabold">
                                {t("settings.notifications_goals")}
                            </Text>
                            <Text className="text-gray-400 text-xs mt-0.5">
                                {t("settings.notifications_sub")}
                            </Text>
                        </View>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color="#000000" />
                </TouchableOpacity>

                <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => router.push("/settings/appearance" as any)}
                    className="bg-white p-5 rounded-3xl border border-gray-100 mb-3 shadow-xs flex-row justify-between items-center"
                >
                    <View className="flex-row items-center gap-3.5 flex-1 pr-2">
                        <View className="bg-rose-50 p-3 rounded-2xl border border-rose-100">
                            <Ionicons name="color-palette-outline" size={24} color="#e11d48" />
                        </View>
                        <View className="flex-1">
                            <Text className="text-gray-900 text-base font-extrabold">
                                {t("settings.appearance")}
                            </Text>
                            <Text className="text-gray-400 text-xs mt-0.5">
                                {t("settings.appearance_sub")}
                            </Text>
                        </View>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color="#000000" />
                </TouchableOpacity>

                <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => router.push("/settings/sync" as any)}
                    className="bg-white p-5 rounded-3xl border border-gray-100 mb-3 shadow-xs flex-row justify-between items-center"
                >
                    <View className="flex-row items-center gap-3.5 flex-1 pr-2">
                        <View className="bg-teal-50 p-3 rounded-2xl border border-teal-100">
                            <Ionicons name="sync-outline" size={24} color="#0d9488" />
                        </View>
                        <View className="flex-1">
                            <Text className="text-gray-900 text-base font-extrabold">
                                {t("settings.synchronization")}
                            </Text>
                            <Text className="text-gray-400 text-xs mt-0.5">
                                {t("settings.sync_sub")}
                            </Text>
                        </View>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color="#000000" />
                </TouchableOpacity>

                <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => router.push("/settings/accessibility" as any)}
                    className="bg-white p-5 rounded-3xl border border-gray-100 mb-6 shadow-xs flex-row justify-between items-center"
                >
                    <View className="flex-row items-center gap-3.5 flex-1 pr-2">
                        <View className="bg-indigo-50 p-3 rounded-2xl border border-indigo-100">
                            <Ionicons name="body-outline" size={24} color="#4f46e5" />
                        </View>
                        <View className="flex-1">
                            <Text className="text-gray-900 text-base font-extrabold">
                                {t("settings.accessibility")}
                            </Text>
                            <Text className="text-gray-400 text-xs mt-0.5">
                                {t("settings.accessibility_sub")}
                            </Text>
                        </View>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color="#000000" />
                </TouchableOpacity>
            </View>
        </ScrollView>
    );
};
