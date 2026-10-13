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
import { useAppSettings } from "../../db/helpers/app-settings-context";

type SortOrder = "course" | "random" | "interval";

const SORT_OPTIONS: {
    value: SortOrder;
    icon: React.ComponentProps<typeof Ionicons>["name"];
    labelKey: string;
}[] = [
    { value: "course", icon: "list-outline", labelKey: "learning.order_in_course" },
    { value: "random", icon: "shuffle-outline", labelKey: "learning.random_order" },
    { value: "interval", icon: "time-outline", labelKey: "learning.interval_ascending" }
];

const CUTOFF_HOURS = [0, 2, 4, 6, 8];

export default function LearningSettingsScreen() {
    const { settings, updateSettings, t } = useAppSettings();
    const { colorScheme } = useColorScheme();
    const isDark = colorScheme === "dark";
    const selectedColor = isDark ? "#B7A8C6" : "#5F4F73";

    return (
        <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950" edges={["bottom", "left", "right"]}>
            <Stack.Screen
                options={{
                    title: t("learning.title"),
                    headerShadowVisible: false
                }}
            />

            <ScrollView className="flex-1 px-6 pt-6" showsVerticalScrollIndicator={false}>
                <View className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 mb-5 overflow-hidden">
                    <View className="flex-row items-center gap-3.5 px-4 py-4">
                        <Ionicons name="phone-portrait-outline" size={20} color={isDark ? "#B4ACBE" : "#8E8496"} />
                        <Text className="flex-1 pr-4 text-base text-gray-800 dark:text-gray-100 font-medium">
                            {t("learning.keep_screen_on")}
                        </Text>
                        <Switch
                            value={settings.keepScreenOn}
                            onValueChange={(val) => updateSettings({ keepScreenOn: val })}
                            trackColor={{ false: isDark ? "#544A5E" : "#DCD3E4", true: isDark ? "#73628A" : "#73628A" }}
                            thumbColor="#ffffff"
                        />
                    </View>
                </View>

                <View className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 mb-5 p-4">
                    <Text className="text-base font-bold text-gray-800 dark:text-gray-100">
                        {t("learning.day_cutoff")}
                    </Text>
                    <Text className="text-sm text-gray-500 dark:text-gray-400 mt-0.5 mb-3">
                        {settings.dayCutoffHours} {t("learning.cutoff_sub")}
                    </Text>

                    <View className="flex-row bg-gray-100 dark:bg-gray-800 p-1 rounded-lg border border-gray-200 dark:border-gray-700">
                        {CUTOFF_HOURS.map((h) => {
                            const isSelected = settings.dayCutoffHours === h;

                            return (
                                <TouchableOpacity
                                    key={h}
                                    activeOpacity={0.7}
                                    accessibilityRole="radio"
                                    accessibilityState={{ selected: isSelected }}
                                    accessibilityLabel={`+${h}h`}
                                    onPress={() => updateSettings({ dayCutoffHours: h })}
                                    className={`flex-1 h-12 rounded-md items-center justify-center ${
                                        isSelected
                                            ? "bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700"
                                            : "border border-transparent"
                                    }`}
                                >
                                    <Text
                                        className={`text-sm font-bold ${
                                            isSelected
                                                ? "text-primary-800 dark:text-primary-300"
                                                : "text-gray-500 dark:text-gray-400"
                                        }`}
                                    >
                                        +{h}h
                                    </Text>
                                </TouchableOpacity>
                            );
                        })}
                    </View>
                </View>

                <Text className="text-gray-500 dark:text-gray-400 text-base mb-2">
                    {t("learning.sort_repetitions_by")}
                </Text>

                <View className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden">
                    {SORT_OPTIONS.map((option, index) => {
                        const isSelected = settings.cardSortOrder === option.value;
                        const isLast = index === SORT_OPTIONS.length - 1;

                        return (
                            <TouchableOpacity
                                key={option.value}
                                activeOpacity={0.7}
                                accessibilityRole="radio"
                                accessibilityState={{ selected: isSelected }}
                                accessibilityLabel={t(option.labelKey)}
                                onPress={() => updateSettings({ cardSortOrder: option.value })}
                                className={`flex-row items-center gap-3.5 px-4 py-4 ${
                                    isLast ? "" : "border-b border-gray-200 dark:border-gray-700"
                                }`}
                            >
                                <Ionicons name={option.icon} size={20} color={isDark ? "#B4ACBE" : "#8E8496"} />
                                <Text className="flex-1 text-base text-gray-800 dark:text-gray-100 font-medium">
                                    {t(option.labelKey)}
                                </Text>
                                <Ionicons
                                    name={isSelected ? "checkmark-circle" : "ellipse-outline"}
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