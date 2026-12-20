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
import { palette, controlTokens } from "../../constants/theme";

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
    const mode = isDark ? "dark" : "light";
    const tokens = controlTokens(isDark);
    const canvasBg = palette.canvas[mode];

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: canvasBg }} edges={["bottom", "left", "right"]}>
            <Stack.Screen
                options={{
                    title: t("appearance.title"),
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
                <View
                    style={{
                        backgroundColor: tokens.controlFill,
                        borderRadius: tokens.controlRadius,
                        ...tokens.controlShadow.card
                    }}
                    className="overflow-hidden"
                >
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
                                style={
                                    isLast
                                        ? undefined
                                        : { borderBottomWidth: 1, borderBottomColor: tokens.hairline }
                                }
                                className="min-h-[56px] flex-row items-center gap-3.5 px-4 py-3.5"
                            >
                                <MaterialIcons name={option.icon} size={20} color={tokens.secondaryText} />
                                <Text style={{ color: tokens.emphasisText }} className="flex-1 text-[15px] font-medium">
                                    {t(option.labelKey)}
                                </Text>
                                <MaterialIcons
                                    name={isSelected ? "check-circle" : "radio-button-unchecked"}
                                    size={22}
                                    color={isSelected ? tokens.highlight : tokens.mutedText}
                                />
                            </TouchableOpacity>
                        );
                    })}
                </View>
            </ScrollView>
        </SafeAreaView>
    );
}
