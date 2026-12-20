import React from "react";
import {
    View,
    Text,
    TouchableOpacity,
    ScrollView
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Stack } from "expo-router";
import { useColorScheme } from "nativewind";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { useAppSettings } from "../../db/helpers/app-settings-context";

type ThemeOption = "light" | "dark" | "system";

const THEME_OPTIONS: { value: ThemeOption; icon: React.ComponentProps<typeof MaterialIcons>["name"]; labelKey: string }[] = [
    { value: "light", icon: "wb-sunny", labelKey: "appearance.light" },
    { value: "dark", icon: "dark-mode", labelKey: "appearance.dark" },
    { value: "system", icon: "smartphone", labelKey: "appearance.system" }
];

export default function AppearanceSettingsScreen() {
    const { settings, updateSettings, t } = useAppSettings();
    const { colorScheme } = useColorScheme();
    const isDark = colorScheme === "dark";
    const selectedColor = isDark ? "#B7A8C6" : "#5F4F73";

    return (
        <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950" edges={["bottom", "left", "right"]}>
            <Stack.Screen
                options={{
                    title: t("appearance.title"),
                    headerShadowVisible: false
                }}
            />

            <ScrollView className="flex-1 px-6 pt-6" showsVerticalScrollIndicator={false}>
                <View className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden">
                    {THEME_OPTIONS.map((option, index) => {
                        const isSelected = settings.theme === option.value;
                        const isLast = index === THEME_OPTIONS.length - 1;

                        return (
                            <TouchableOpacity
                                key={option.value}
                                activeOpacity={0.7}
                                accessibilityRole="radio"
                                accessibilityState={{ selected: isSelected }}
                                accessibilityLabel={t(option.labelKey)}
                                onPress={() => updateSettings({ theme: option.value })}
                                className={`flex-row items-center gap-3.5 px-4 py-4 ${
                                    isLast ? "" : "border-b border-gray-200 dark:border-gray-700"
                                }`}
                            >
                                <MaterialIcons name={option.icon} size={20} color={isDark ? "#B4ACBE" : "#8E8496"} />
                                <Text className="flex-1 text-base text-gray-800 dark:text-gray-100 font-medium">
                                    {t(option.labelKey)}
                                </Text>
                                <MaterialIcons
                                    name={isSelected ? "check-circle" : "radio-button-unchecked"}
                                    size={22}
                                    color={isSelected ? selectedColor : (isDark ? "#655C74" : "#B4ACBE")}
                                />
                            </TouchableOpacity>
                        );
                    })}
                </View>
            </ScrollView>
        </SafeAreaView>
    );
}