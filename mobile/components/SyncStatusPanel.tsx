import React from "react";
import {
    View,
    Text,
    TouchableOpacity,
    Modal,
    ActivityIndicator,
    Pressable
} from "react-native";
import { useRouter } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useSync } from "../hooks/useSync";
import { useAppSettings } from "../db/helpers/app-settings-context";

export const SyncStatusPanel: React.FC = () => {
    const router = useRouter();
    const {
        syncState,
        pendingCounts,
        cloudUpdatesCount,
        lastSyncAt,
        lastError,
        isPanelOpen,
        setIsPanelOpen,
        syncNow,
        importUpdates
    } = useSync();
    const { settings } = useAppSettings();

    const isSignedIn = Boolean(settings.authToken);

    if (!isPanelOpen) {
        return null;
    }

    const formatLastSync = () => {
        if (!lastSyncAt) return "Never";
        const diffSec = Math.floor((Date.now() - lastSyncAt) / 1000);
        if (diffSec < 60) return "Just now";
        const diffMin = Math.floor(diffSec / 60);
        if (diffMin < 60) return `${diffMin}m ago`;
        const diffHours = Math.floor(diffMin / 60);
        if (diffHours < 24) return `${diffHours}h ago`;
        return new Date(lastSyncAt).toLocaleDateString();
    };

    return (
        <Modal
            transparent
            visible={isPanelOpen}
            animationType="fade"
            onRequestClose={() => setIsPanelOpen(false)}
        >
            <Pressable
                className="flex-1 bg-black/30"
                onPress={() => setIsPanelOpen(false)}
            >
                <View className="pt-24 px-5 items-end">
                    <Pressable
                        onPress={(e) => e.stopPropagation()}
                        className="w-full max-w-sm bg-white dark:bg-gray-900 rounded-3xl border border-gray-100 dark:border-gray-800 p-5 shadow-2xl"
                    >
                        <View className="flex-row justify-between items-center pb-4 border-b border-gray-100 dark:border-gray-800 mb-4">
                            <View className="flex-row items-center gap-2">
                                <Ionicons name="cloud-done-outline" size={20} color="#2563eb" />
                                <Text className="text-gray-900 dark:text-white font-black text-base">
                                    Cloud Sync
                                </Text>
                            </View>
                            <Text className="text-gray-400 dark:text-gray-500 font-bold text-xs">
                                Last: {formatLastSync()}
                            </Text>
                        </View>

                        <View className="space-y-3 mb-5">
                            <View className="flex-row justify-between items-center py-1">
                                <View className="flex-row items-center gap-2.5">
                                    <Ionicons name="copy-outline" size={16} color="#64748b" />
                                    <Text className="text-gray-800 dark:text-gray-200 font-bold text-sm">
                                        Cards
                                    </Text>
                                </View>
                                {pendingCounts.cards > 0 ? (
                                    <View className="bg-amber-50 dark:bg-amber-950/60 px-2.5 py-1 rounded-full border border-amber-200 dark:border-amber-900">
                                        <Text className="text-amber-700 dark:text-amber-300 font-black text-xs">
                                            {pendingCounts.cards} pending
                                        </Text>
                                    </View>
                                ) : (
                                    <Text className="text-emerald-600 dark:text-emerald-400 font-black text-xs">
                                        ✓ up to date
                                    </Text>
                                )}
                            </View>

                            <View className="flex-row justify-between items-center py-1">
                                <View className="flex-row items-center gap-2.5">
                                    <Ionicons name="stats-chart-outline" size={16} color="#64748b" />
                                    <Text className="text-gray-800 dark:text-gray-200 font-bold text-sm">
                                        Study Stats
                                    </Text>
                                </View>
                                {pendingCounts.reviewLogs > 0 ? (
                                    <View className="bg-amber-50 dark:bg-amber-950/60 px-2.5 py-1 rounded-full border border-amber-200 dark:border-amber-900">
                                        <Text className="text-amber-700 dark:text-amber-300 font-black text-xs">
                                            {pendingCounts.reviewLogs} pending
                                        </Text>
                                    </View>
                                ) : (
                                    <Text className="text-emerald-600 dark:text-emerald-400 font-black text-xs">
                                        ✓ up to date
                                    </Text>
                                )}
                            </View>

                            <View className="flex-row justify-between items-center py-1">
                                <View className="flex-row items-center gap-2.5">
                                    <Ionicons name="folder-outline" size={16} color="#64748b" />
                                    <Text className="text-gray-800 dark:text-gray-200 font-bold text-sm">
                                        Decks & Notes
                                    </Text>
                                </View>
                                {pendingCounts.decks + pendingCounts.notes > 0 ? (
                                    <View className="bg-amber-50 dark:bg-amber-950/60 px-2.5 py-1 rounded-full border border-amber-200 dark:border-amber-900">
                                        <Text className="text-amber-700 dark:text-amber-300 font-black text-xs">
                                            {pendingCounts.decks + pendingCounts.notes} pending
                                        </Text>
                                    </View>
                                ) : (
                                    <Text className="text-emerald-600 dark:text-emerald-400 font-black text-xs">
                                        ✓ up to date
                                    </Text>
                                )}
                            </View>
                        </View>

                        {cloudUpdatesCount > 0 && (
                            <View className="bg-blue-50 dark:bg-blue-950/60 p-3.5 rounded-2xl border border-blue-200 dark:border-blue-900 mb-4 flex-row justify-between items-center">
                                <View className="flex-row items-center gap-2">
                                    <Ionicons name="arrow-down-circle" size={18} color="#2563eb" />
                                    <Text className="text-blue-900 dark:text-blue-300 font-black text-xs">
                                        Updates available
                                    </Text>
                                </View>
                                <TouchableOpacity
                                    onPress={importUpdates}
                                    disabled={syncState === "syncing"}
                                    className="bg-blue-800 px-3 py-1.5 rounded-xl"
                                >
                                    <Text className="text-white font-extrabold text-xs">Import</Text>
                                </TouchableOpacity>
                            </View>
                        )}

                        {lastError && (
                            <View className="bg-rose-50 dark:bg-rose-950/60 p-3 rounded-2xl border border-rose-200 dark:border-rose-900 mb-4">
                                <Text className="text-rose-700 dark:text-rose-300 font-bold text-xs">
                                    {lastError}
                                </Text>
                            </View>
                        )}

                        {isSignedIn ? (
                            <TouchableOpacity
                                onPress={() => syncNow()}
                                disabled={syncState === "syncing"}
                                activeOpacity={0.85}
                                className="bg-blue-800 py-3.5 rounded-2xl items-center justify-center flex-row gap-2 shadow-xs"
                            >
                                {syncState === "syncing" ? (
                                    <>
                                        <ActivityIndicator color="#ffffff" size="small" />
                                        <Text className="text-white font-black text-sm">Syncing...</Text>
                                    </>
                                ) : (
                                    <>
                                        <Ionicons name="sync" size={16} color="#ffffff" />
                                        <Text className="text-white font-black text-sm">Sync Now</Text>
                                    </>
                                )}
                            </TouchableOpacity>
                        ) : (
                            <TouchableOpacity
                                onPress={() => {
                                    setIsPanelOpen(false);
                                    router.push("/login" as any);
                                }}
                                activeOpacity={0.85}
                                className="bg-blue-800 py-3.5 rounded-2xl items-center justify-center shadow-xs"
                            >
                                <Text className="text-white font-black text-sm">Sign In to Sync</Text>
                            </TouchableOpacity>
                        )}
                    </Pressable>
                </View>
            </Pressable>
        </Modal>
    );
};
