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
import { useAppSettings } from "../../db/helpers/app-settings-context";
import { useSync } from "../../hooks/useSync";

export default function SyncSettingsScreen() {
    const router = useRouter();
    const { settings, updateSettings, t } = useAppSettings();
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

            <ScrollView className="flex-1 px-5 pt-4" showsVerticalScrollIndicator={false}>
                {!isSignedIn && (
                    <View className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-4 rounded-2xl mb-5 flex-row items-center gap-3">
                        <Ionicons name="information-circle-outline" size={22} color="#d97706" />
                        <Text className="text-amber-800 dark:text-amber-300 text-xs font-semibold flex-1">
                            {t("sync.sync_disabled_hint")}
                        </Text>
                    </View>
                )}

                <View className="bg-white dark:bg-gray-900 p-5 rounded-3xl border border-gray-100 dark:border-gray-800 mb-5 shadow-xs">
                    <View className="flex-row justify-between items-center">
                        <View className="flex-row items-center gap-3 flex-1 pr-3">
                            {!isSignedIn ? (
                                <View className="bg-amber-100 dark:bg-amber-950/60 p-2.5 rounded-2xl border border-amber-200 dark:border-amber-900">
                                    <Ionicons name="person-outline" size={20} color="#d97706" />
                                </View>
                            ) : syncState === "syncing" ? (
                                <View className="bg-blue-100 dark:bg-blue-950/60 p-2.5 rounded-2xl border border-blue-200 dark:border-blue-900">
                                    <ActivityIndicator size="small" color="#1e40af" />
                                </View>
                            ) : syncState === "error" ? (
                                <View className="bg-rose-100 dark:bg-rose-950/60 p-2.5 rounded-2xl border border-rose-200 dark:border-rose-900">
                                    <Ionicons name="alert-circle-outline" size={20} color="#e11d48" />
                                </View>
                            ) : (
                                <View className="bg-emerald-100 dark:bg-emerald-950/60 p-2.5 rounded-2xl border border-emerald-200 dark:border-emerald-900">
                                    <Ionicons name="cloud-done-outline" size={20} color="#047857" />
                                </View>
                            )}

                            <View className="flex-1">
                                <Text className="text-gray-900 dark:text-white text-sm font-black">
                                    {syncState === "error" ? t("sync.status_error") : t("sync.sync_status")}
                                </Text>
                                <Text
                                    className={`text-xs font-bold mt-0.5 ${
                                        !isSignedIn
                                            ? "text-amber-600 dark:text-amber-400"
                                            : syncState === "syncing"
                                            ? "text-blue-700 dark:text-blue-400"
                                            : syncState === "error"
                                            ? "text-rose-600 dark:text-rose-400"
                                            : pendingCounts.total > 0
                                            ? "text-blue-700 dark:text-blue-400"
                                            : "text-emerald-700 dark:text-emerald-400"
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
                                activeOpacity={0.8}
                                onPress={() => router.push("/settings/profile" as any)}
                                className="bg-blue-800 px-3.5 py-2 rounded-xl"
                            >
                                <Text className="text-white text-xs font-black">Sign In</Text>
                            </TouchableOpacity>
                        ) : (
                            <TouchableOpacity
                                activeOpacity={0.8}
                                onPress={() => syncNow(false)}
                                disabled={syncState === "syncing"}
                                className={`px-3.5 py-2 rounded-xl flex-row items-center gap-1.5 ${
                                    syncState === "syncing" ? "bg-gray-100 dark:bg-gray-800" : "bg-blue-800"
                                }`}
                            >
                                <Ionicons name="sync" size={14} color="#ffffff" />
                                <Text className="text-white text-xs font-black">
                                    {t("sync.sync_now")}
                                </Text>
                            </TouchableOpacity>
                        )}
                    </View>
                </View>

                <View className={`bg-white dark:bg-gray-900 p-5 rounded-3xl border border-gray-100 dark:border-gray-800 mb-5 shadow-xs ${!isSignedIn ? "opacity-50" : ""}`}>
                    <View className="flex-row justify-between items-center py-2 border-b border-gray-100 dark:border-gray-800 mb-2">
                        <View className="flex-1 pr-4">
                            <Text className="text-gray-900 dark:text-white text-base font-extrabold">
                                {t("sync.auto_sync")}
                            </Text>
                            <Text className="text-gray-400 dark:text-gray-500 text-xs">
                                {t("sync.auto_sync_sub")}
                            </Text>
                        </View>
                        <Switch
                            value={settings.autoSync}
                            disabled={!isSignedIn}
                            onValueChange={(val) => updateSettings({ autoSync: val })}
                            trackColor={{ false: "#e2e8f0", true: "#1e40af" }}
                            thumbColor="#ffffff"
                        />
                    </View>

                    <View className="flex-row justify-between items-center py-2">
                        <View className="flex-1 pr-4">
                            <Text className="text-gray-900 dark:text-white text-base font-extrabold">
                                {t("sync.metered")}
                            </Text>
                            <Text className="text-gray-400 dark:text-gray-500 text-xs">
                                {t("sync.metered_sub")}
                            </Text>
                        </View>
                        <Switch
                            value={settings.syncMetered}
                            disabled={!isSignedIn}
                            onValueChange={(val) => updateSettings({ syncMetered: val })}
                            trackColor={{ false: "#e2e8f0", true: "#1e40af" }}
                            thumbColor="#ffffff"
                        />
                    </View>
                </View>

                <View className={`bg-white dark:bg-gray-900 p-5 rounded-3xl border border-gray-100 dark:border-gray-800 mb-6 shadow-xs ${!isSignedIn ? "opacity-50" : ""}`}>
                    <Text className="text-gray-900 dark:text-white text-base font-extrabold mb-1">
                        {t("sync.network_timeout")}
                    </Text>
                    <Text className="text-gray-400 dark:text-gray-500 text-xs mb-4">
                        {t("sync.timeout_sub")}
                    </Text>

                    <View className="flex-row gap-2">
                        {[120, 300, 600, 900].map((sec) => (
                            <TouchableOpacity
                                key={sec}
                                disabled={!isSignedIn}
                                onPress={() => updateSettings({ networkTimeoutSec: sec })}
                                className={`px-4 py-2.5 rounded-xl border flex-1 items-center ${
                                    settings.networkTimeoutSec === sec
                                        ? "bg-blue-900 border-blue-900"
                                        : "bg-gray-50 dark:bg-gray-800 border-gray-200 dark:border-gray-700"
                                }`}
                            >
                                <Text
                                    className={`font-black text-xs ${
                                        settings.networkTimeoutSec === sec
                                            ? "text-white"
                                            : "text-gray-700 dark:text-gray-300"
                                    }`}
                                >
                                    {sec >= 60 ? `${Math.round(sec / 60)}m` : `${sec}s`}
                                </Text>
                            </TouchableOpacity>
                        ))}
                    </View>
                </View>
            </ScrollView>
        </SafeAreaView>
    );
}
