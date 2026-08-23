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
import Ionicons from "@expo/vector-icons/Ionicons";
import { useAppSettings } from "../../db/helpers/app-settings-context";

export default function SyncSettingsScreen() {
    const { settings, updateSettings, t } = useAppSettings();

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: "#F9FAFB" }} edges={["bottom", "left", "right"]}>
            <Stack.Screen
                options={{
                    title: t("sync.title"),
                    headerShadowVisible: false
                }}
            />

            <ScrollView className="flex-1 px-5 pt-4" showsVerticalScrollIndicator={false}>
                <View className="bg-white p-5 rounded-3xl border border-gray-100 mb-5 shadow-xs flex-row justify-between items-center">
                    <View className="flex-row items-center gap-3">
                        <View className="bg-emerald-100 p-2.5 rounded-2xl border border-emerald-200">
                            <Ionicons name="cloud-done-outline" size={20} color="#047857" />
                        </View>
                        <View>
                            <Text className="text-gray-900 text-sm font-black">
                                {t("sync.sync_status")}
                            </Text>
                            <Text className="text-emerald-700 text-xs font-bold">
                                {t("sync.status_connected")}
                            </Text>
                        </View>
                    </View>
                </View>

                <View className="bg-white p-5 rounded-3xl border border-gray-100 mb-5 shadow-xs">
                    <View className="flex-row justify-between items-center py-2 border-b border-gray-100 mb-2">
                        <View className="flex-1 pr-4">
                            <Text className="text-gray-900 text-base font-bold">
                                {t("sync.auto_sync")}
                            </Text>
                            <Text className="text-gray-400 text-xs">
                                {t("sync.auto_sync_sub")}
                            </Text>
                        </View>
                        <Switch
                            value={settings.autoSync}
                            onValueChange={(val) => updateSettings({ autoSync: val })}
                            trackColor={{ false: "#e2e8f0", true: "#1e40af" }}
                            thumbColor="#ffffff"
                        />
                    </View>

                    <View className="flex-row justify-between items-center py-2">
                        <View className="flex-1 pr-4">
                            <Text className="text-gray-900 text-base font-bold">
                                {t("sync.metered")}
                            </Text>
                            <Text className="text-gray-400 text-xs">
                                {t("sync.metered_sub")}
                            </Text>
                        </View>
                        <Switch
                            value={settings.syncMetered}
                            onValueChange={(val) => updateSettings({ syncMetered: val })}
                            trackColor={{ false: "#e2e8f0", true: "#1e40af" }}
                            thumbColor="#ffffff"
                        />
                    </View>
                </View>

                <View className="bg-white p-5 rounded-3xl border border-gray-100 mb-6 shadow-xs">
                    <Text className="text-gray-900 text-base font-bold mb-1">
                        {t("sync.network_timeout")}
                    </Text>
                    <Text className="text-gray-400 text-xs mb-4">
                        {t("sync.timeout_sub")}
                    </Text>

                    <View className="flex-row gap-2">
                        {[5, 10, 15, 30].map((sec) => (
                            <TouchableOpacity
                                key={sec}
                                onPress={() => updateSettings({ networkTimeoutSec: sec })}
                                className={`px-4 py-2.5 rounded-xl border flex-1 items-center ${
                                    settings.networkTimeoutSec === sec
                                        ? "bg-blue-900 border-blue-900"
                                        : "bg-gray-50 border-gray-200"
                                }`}
                            >
                                <Text
                                    className={`font-black text-xs ${
                                        settings.networkTimeoutSec === sec ? "text-white" : "text-gray-700"
                                    }`}
                                >
                                    {sec}s
                                </Text>
                            </TouchableOpacity>
                        ))}
                    </View>
                </View>
            </ScrollView>
        </SafeAreaView>
    );
}
