import React from "react";
import {
    View,
    Text,
    Switch,
    TouchableOpacity,
    ScrollView,
    ActivityIndicator
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Stack, useRouter } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useColorScheme } from "nativewind";
import { useAppSettings } from "../../db/helpers/app-settings-context";
import { useSync } from "../../hooks/useSync";

export default function SyncSettingsScreen() {
    const router = useRouter();
    const { settings, updateSettings, t } = useAppSettings();
    const { colorScheme } = useColorScheme();
    const isDark = colorScheme === "dark";
    const {
        syncState,
        pendingCounts,
        lastSyncAt,
        lastError,
        syncNow
    } = useSync();

    const isSignedIn = Boolean(settings.authToken);

    const formatLastSync = () => {
        if (!lastSyncAt) return null;
        const diffSec = Math.floor((Date.now() - lastSyncAt) / 1000);
        if (diffSec < 60) return "Just now";
        const diffMin = Math.floor(diffSec / 60);
        if (diffMin < 60) return `${diffMin}m ago`;
        const diffHours = Math.floor(diffMin / 60);
        if (diffHours < 24) return `${diffHours}h ago`;
        return new Date(lastSyncAt).toLocaleDateString();
    };

    const lastSyncText = formatLastSync();

    return (
        <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950" edges={["bottom", "left", "right"]}>
            <Stack.Screen
                options={{
                    title: t("sync.title"),
                    headerShadowVisible: false
                }}
            />

            <ScrollView className="flex-1 px-6 pt-6" showsVerticalScrollIndicator={false}>
                {!isSignedIn && (
                    <View className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-4 rounded-xl mb-5 flex-row items-center gap-3">
                        <Ionicons name="information-circle-outline" size={20} color="#b45309" />
                        <Text className="text-amber-900 dark:text-amber-200 text-base flex-1">
                            {t("sync.sync_disabled_hint")}
                        </Text>
                    </View>
                )}

                <View className="bg-white dark:bg-gray-900 p-4 rounded-xl border border-gray-200 dark:border-gray-700 mb-5">
                    <View className="flex-row justify-between items-center">
                        <View className="flex-row items-center gap-3 flex-1 pr-3">
                            {!isSignedIn ? (
                                <Ionicons name="person-outline" size={20} color={isDark ? "#fbbf24" : "#b45309"} />
                            ) : syncState === "syncing" ? (
                                <ActivityIndicator size="small" color={isDark ? "#B7A8C6" : "#5F4F73"} />
                            ) : syncState === "error" ? (
                                <Ionicons name="alert-circle-outline" size={20} color={isDark ? "#fb7185" : "#e11d48"} />
                            ) : (
                                <Ionicons name="cloud-done-outline" size={20} color={isDark ? "#CBC5EA" : "#4A7080"} />
                            )}

                            <View className="flex-1">
                                <Text className="text-gray-800 dark:text-gray-100 text-base font-bold">
                                    {syncState === "error" ? t("sync.status_error") : t("sync.sync_status")}
                                </Text>
                                <Text
                                    className={`text-base font-medium mt-0.5 ${
                                        !isSignedIn
                                            ? "text-amber-600 dark:text-amber-400"
                                            : syncState === "syncing"
                                            ? "text-primary-700 dark:text-primary-400"
                                            : syncState === "error"
                                            ? "text-rose-600 dark:text-rose-400"
                                            : pendingCounts.total > 0
                                            ? "text-primary-700 dark:text-primary-400"
                                            : "text-primary-700 dark:text-primary-400"
                                    }`}
                                    numberOfLines={1}
                                >
                                    {!isSignedIn
                                        ? t("sync.status_guest")
                                        : syncState === "syncing"
                                        ? t("sync.status_syncing")
                                        : syncState === "error"
                                        ? lastError || "Sync failed"
                                        : pendingCounts.total > 0
                                        ? `${pendingCounts.total} ${t("sync.status_pending")}`
                                        : `${t("sync.status_connected")}${lastSyncText ? ` • ${lastSyncText}` : ""}`}
                                </Text>
                            </View>
                        </View>

                        {!isSignedIn ? (
                            <TouchableOpacity
                                activeOpacity={0.85}
                                onPress={() => router.push("/settings/profile" as any)}
                                accessibilityRole="button"
                                className="h-12 px-4 rounded-xl bg-primary-800 items-center justify-center"
                            >
                                <Text className="text-white text-sm font-bold">Sign In</Text>
                            </TouchableOpacity>
                        ) : (
                            <TouchableOpacity
                                activeOpacity={0.85}
                                onPress={() => syncNow(false)}
                                disabled={syncState === "syncing"}
                                accessibilityRole="button"
                                accessibilityState={{ disabled: syncState === "syncing" }}
                                className={`h-12 px-4 rounded-xl flex-row items-center gap-1.5 justify-center ${
                                    syncState === "syncing" ? "bg-gray-100 dark:bg-gray-800" : "bg-primary-800"
                                }`}
                            >
                                <Ionicons
                                    name="sync"
                                    size={16}
                                    color={syncState === "syncing" ? (isDark ? "#B4ACBE" : "#8E8496") : "#ffffff"}
                                />
                                <Text
                                    className={`text-sm font-bold ${
                                        syncState === "syncing" ? "text-gray-500 dark:text-gray-400" : "text-white"
                                    }`}
                                >
                                    {t("sync.sync_now")}
                                </Text>
                            </TouchableOpacity>
                        )}
                    </View>
                </View>

                <View className="bg-white dark:bg-gray-900 p-4 rounded-xl border border-gray-200 dark:border-gray-700 mb-5">
                    <View className="flex-row justify-between items-center pb-4 mb-4 border-b border-gray-200 dark:border-gray-700">
                        <View className="flex-1 pr-4">
                            <Text className={`text-base font-bold ${isSignedIn ? "text-gray-800 dark:text-gray-100" : "text-gray-500 dark:text-gray-400"}`}>
                                {t("sync.auto_sync")}
                            </Text>
                            <Text className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
                                {t("sync.auto_sync_sub")}
                            </Text>
                        </View>
                        <Switch
                            value={settings.autoSync}
                            disabled={!isSignedIn}
                            onValueChange={(val) => updateSettings({ autoSync: val })}
                            trackColor={{ false: "#DCD3E4", true: "#5F4F73" }}
                            thumbColor="#ffffff"
                        />
                    </View>

                    <View className="flex-row justify-between items-center">
                        <View className="flex-1 pr-4">
                            <Text className={`text-base font-bold ${isSignedIn ? "text-gray-800 dark:text-gray-100" : "text-gray-500 dark:text-gray-400"}`}>
                                {t("sync.metered")}
                            </Text>
                            <Text className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
                                {t("sync.metered_sub")}
                            </Text>
                        </View>
                        <Switch
                            value={settings.syncMetered}
                            disabled={!isSignedIn}
                            onValueChange={(val) => updateSettings({ syncMetered: val })}
                            trackColor={{ false: "#DCD3E4", true: "#5F4F73" }}
                            thumbColor="#ffffff"
                        />
                    </View>
                </View>

                <View className="bg-white dark:bg-gray-900 p-4 rounded-xl border border-gray-200 dark:border-gray-700 mb-6">
                    <Text className={`text-base font-bold ${isSignedIn ? "text-gray-800 dark:text-gray-100" : "text-gray-500 dark:text-gray-400"}`}>
                        {t("sync.network_timeout")}
                    </Text>
                    <Text className="text-sm text-gray-500 dark:text-gray-400 mt-0.5 mb-4">
                        {t("sync.timeout_sub")}
                    </Text>

                    <View className="flex-row gap-2">
                        {[120, 300, 600, 900].map((sec) => {
                            const isSelected = settings.networkTimeoutSec === sec;
                            const isDisabled = !isSignedIn;
                            return (
                                <TouchableOpacity
                                    key={sec}
                                    disabled={isDisabled}
                                    onPress={() => updateSettings({ networkTimeoutSec: sec })}
                                    accessibilityRole="button"
                                    accessibilityState={{ selected: isSelected, disabled: isDisabled }}
                                    className={`flex-1 py-3.5 rounded-lg border items-center ${
                                        isSelected
                                            ? "bg-primary-800 border-primary-800"
                                            : isDisabled
                                            ? "bg-gray-50 dark:bg-gray-800/60 border-gray-200 dark:border-gray-700"
                                            : "bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-700"
                                    }`}
                                >
                                    <Text
                                        className={`text-sm font-bold ${
                                            isSelected
                                                ? "text-white"
                                                : isDisabled
                                                ? "text-gray-400 dark:text-gray-500"
                                                : "text-gray-700 dark:text-gray-300"
                                        }`}
                                    >
                                        {sec >= 60 ? `${Math.round(sec / 60)}m` : `${sec}s`}
                                    </Text>
                                </TouchableOpacity>
                            );
                        })}
                    </View>
                </View>
            </ScrollView>
        </SafeAreaView>
    );
}
