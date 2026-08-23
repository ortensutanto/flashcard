import React from "react";
import {
    View,
    Text,
    TouchableOpacity,
    ScrollView
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Stack } from "expo-router";
import { useAppSettings } from "../../db/helpers/app-settings-context";

export default function AccessibilitySettingsScreen() {
    const { settings, updateSettings, t } = useAppSettings();

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: "#F9FAFB" }} edges={["bottom", "left", "right"]}>
            <Stack.Screen
                options={{
                    title: t("accessibility.title"),
                    headerShadowVisible: false
                }}
            />

            <ScrollView className="flex-1 px-5 pt-4" showsVerticalScrollIndicator={false}>
                <View className="bg-white p-5 rounded-3xl border border-gray-100 mb-5 shadow-xs">
                    <Text className="text-gray-900 text-base font-bold mb-1">
                        {t("accessibility.font_scale")}
                    </Text>
                    <Text className="text-gray-400 text-xs mb-4">
                        Current scale: {Math.round(settings.fontScale * 100)}%
                    </Text>

                    <View className="flex-row gap-2">
                        {[0.8, 1.0, 1.2, 1.4].map((scale) => (
                            <TouchableOpacity
                                key={scale}
                                onPress={() => updateSettings({ fontScale: scale })}
                                className={`px-4 py-2.5 rounded-xl border flex-1 items-center ${
                                    settings.fontScale === scale
                                        ? "bg-blue-900 border-blue-900"
                                        : "bg-gray-50 border-gray-200"
                                }`}
                            >
                                <Text
                                    className={`font-black text-xs ${
                                        settings.fontScale === scale ? "text-white" : "text-gray-700"
                                    }`}
                                >
                                    {Math.round(scale * 100)}%
                                </Text>
                            </TouchableOpacity>
                        ))}
                    </View>
                </View>

                <View className="bg-white p-5 rounded-3xl border border-gray-100 mb-6 shadow-xs">
                    <Text className="text-gray-900 text-base font-bold mb-4">
                        {t("accessibility.button_size")}
                    </Text>

                    <View className="space-y-2">
                        {[
                            { key: "normal", labelKey: "accessibility.btn_normal" },
                            { key: "large", labelKey: "accessibility.btn_large" },
                            { key: "xlarge", labelKey: "accessibility.btn_xlarge" }
                        ].map((btn) => (
                            <TouchableOpacity
                                key={btn.key}
                                activeOpacity={0.8}
                                onPress={() => updateSettings({ answerButtonSize: btn.key as any })}
                                className={`flex-row justify-between items-center p-3.5 rounded-2xl border mb-2 ${
                                    settings.answerButtonSize === btn.key
                                        ? "bg-blue-50 border-blue-200"
                                        : "bg-gray-50 border-gray-100"
                                }`}
                            >
                                <Text className="text-gray-900 font-extrabold text-sm">
                                    {t(btn.labelKey)}
                                </Text>
                                {settings.answerButtonSize === btn.key && (
                                    <Text className="text-blue-800 font-black text-xs">Active</Text>
                                )}
                            </TouchableOpacity>
                        ))}
                    </View>
                </View>
            </ScrollView>
        </SafeAreaView>
    );
}
