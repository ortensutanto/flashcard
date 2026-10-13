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

interface SettingsRowProps {
    icon: React.ComponentProps<typeof Ionicons>["name"];
    label: string;
    subtitle?: string;
    onPress: () => void;
    isLast?: boolean;
}

const SettingsRow: React.FC<SettingsRowProps> = ({ icon, label, subtitle, onPress, isLast }) => (
    <TouchableOpacity
        activeOpacity={0.7}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={label}
        className={`flex-row items-center gap-3.5 px-4 py-4 ${
            isLast ? "" : "border-b border-gray-200 dark:border-gray-700"
        }`}
    >
        <Ionicons name={icon} size={20} color="#8E8496" />
        <View className="flex-1 pr-2">
            <Text className="text-gray-800 dark:text-gray-100 text-base font-medium">{label}</Text>
            {subtitle ? (
                <Text className="text-gray-500 dark:text-gray-400 text-sm mt-0.5">{subtitle}</Text>
            ) : null}
        </View>
        <Ionicons name="chevron-forward" size={18} color="#B4ACBE" />
    </TouchableOpacity>
);

export const SettingsContent: React.FC<SettingsContentProps> = ({ paddingBottom = 110 }) => {
    const router = useRouter();
    const { settings, updateSettings, t } = useAppSettings();

    return (
        <ScrollView
            className="flex-1 px-6 pt-6"
            contentContainerStyle={{ paddingBottom }}
            showsVerticalScrollIndicator={false}
        >
            <View className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden">
                <SettingsRow
                    icon="person-outline"
                    label={t("settings.profile_accounts")}
                    subtitle={t("settings.profile_sub")}
                    onPress={() => router.push("/settings/profile" as any)}
                />

                <View className="flex-row items-center gap-3.5 px-4 py-4 border-b border-gray-200 dark:border-gray-700">
                    <Ionicons name="globe-outline" size={20} color="#8E8496" />
                    <Text className="flex-1 text-gray-800 dark:text-gray-100 text-base font-medium">
                        {t("settings.interface_language")}
                    </Text>

                    <View className="flex-row bg-gray-100 dark:bg-gray-800 p-1 rounded-lg">
                        <TouchableOpacity
                            activeOpacity={0.7}
                            accessibilityRole="button"
                            accessibilityState={{ selected: settings.language === "en" }}
                            onPress={() => updateSettings({ language: "en" })}
                            className={`px-3 h-12 rounded-md items-center justify-center ${
                                settings.language === "en"
                                    ? "bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700"
                                    : "border border-transparent"
                            }`}
                        >
                            <Text
                                className={`text-sm font-bold ${
                                    settings.language === "en"
                                        ? "text-primary-800 dark:text-primary-300"
                                        : "text-gray-500 dark:text-gray-400"
                                }`}
                            >
                                EN
                            </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            activeOpacity={0.7}
                            accessibilityRole="button"
                            accessibilityState={{ selected: settings.language === "id" }}
                            onPress={() => updateSettings({ language: "id" })}
                            className={`px-3 h-12 rounded-md items-center justify-center ${
                                settings.language === "id"
                                    ? "bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700"
                                    : "border border-transparent"
                            }`}
                        >
                            <Text
                                className={`text-sm font-bold ${
                                    settings.language === "id"
                                        ? "text-primary-800 dark:text-primary-300"
                                        : "text-gray-500 dark:text-gray-400"
                                }`}
                            >
                                ID
                            </Text>
                        </TouchableOpacity>
                    </View>
                </View>

                <SettingsRow
                    icon="albums-outline"
                    label={t("settings.learning_setting")}
                    subtitle={t("settings.learning_sub")}
                    onPress={() => router.push("/settings/learning" as any)}
                />

                <SettingsRow
                    icon="notifications-outline"
                    label={t("settings.notifications_goals")}
                    subtitle={t("settings.notifications_sub")}
                    onPress={() => router.push("/settings/notifications" as any)}
                />

                <SettingsRow
                    icon="contrast-outline"
                    label={t("settings.appearance")}
                    subtitle={t("settings.appearance_sub")}
                    onPress={() => router.push("/settings/appearance" as any)}
                />

                <SettingsRow
                    icon="sync-outline"
                    label={t("settings.synchronization")}
                    subtitle={t("settings.sync_sub")}
                    onPress={() => router.push("/settings/sync" as any)}
                    isLast
                />
            </View>
        </ScrollView>
    );
};