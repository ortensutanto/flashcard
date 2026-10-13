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
import { useColorScheme } from "nativewind";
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
    const { settings, t } = useAppSettings();
    const { colorScheme } = useColorScheme();
    const isDark = colorScheme === "dark";

    const isSignedIn = Boolean(settings.authToken);

    if (!isPanelOpen) {
        return null;
    }

    const formatLastSync = () => {
        if (!lastSyncAt) return t("sync_panel.never");
        const diffSec = Math.floor((Date.now() - lastSyncAt) / 1000);
        if (diffSec < 60) return t("sync_panel.just_now");
        const diffMin = Math.floor(diffSec / 60);
        if (diffMin < 60) return t("sync_panel.minutes_ago").replace("{count}", String(diffMin));
        const diffHours = Math.floor(diffMin / 60);
        if (diffHours < 24) return t("sync_panel.hours_ago").replace("{count}", String(diffHours));
        return new Date(lastSyncAt).toLocaleDateString();
    };

    const isSyncing = syncState === "syncing";
    const mutedIcon = isDark ? "#B4ACBE" : "#8E8496";

    const rows = [
        { key: "cards", icon: "copy-outline" as const, label: t("sync_panel.cards"), pending: pendingCounts.cards },
        { key: "reviewLogs", icon: "stats-chart-outline" as const, label: t("sync_panel.study_stats"), pending: pendingCounts.reviewLogs },
        {
            key: "decksNotes",
            icon: "folder-outline" as const,
            label: t("sync_panel.decks_notes"),
            pending: pendingCounts.decks + pendingCounts.notes
        }
    ];

    return (
        <Modal
            transparent
            visible={isPanelOpen}
            animationType="fade"
            onRequestClose={() => setIsPanelOpen(false)}
        >
            <Pressable
                className="flex-1 bg-black/50"
                onPress={() => setIsPanelOpen(false)}
                accessibilityLabel={t("sync.title")}
            >
                <View className="pt-20 px-6 items-end">
                    <Pressable
                        onPress={(e) => e.stopPropagation()}
                        accessibilityViewIsModal
                        className="w-full max-w-sm bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 p-5"
                        style={{
                            shadowColor: "#000",
                            shadowOpacity: isDark ? 0.5 : 0.16,
                            shadowRadius: 32,
                            shadowOffset: { width: 0, height: 12 },
                            elevation: 16
                        }}
                    >
                        <View className="pb-4 border-b border-gray-200 dark:border-gray-700 mb-4">
                            <View className="flex-row items-center gap-2">
                                <Ionicons name="cloud-done-outline" size={20} color={isDark ? "#B7A8C6" : "#5F4F73"} />
                                <Text className="text-gray-800 dark:text-gray-100 font-bold text-lg">
                                    {t("sync.sync_status")}
                                </Text>
                            </View>
                            <Text className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                                {t("sync_panel.last_sync").replace("{value}", formatLastSync())}
                            </Text>
                        </View>

                        <View className="mb-5">
                            {rows.map((row, idx) => (
                                <View
                                    key={row.key}
                                    className={`flex-row justify-between items-center py-3 `}
                                >
                                    <View className="flex-row items-center gap-2.5">
                                        <Ionicons name={row.icon} size={18} color={mutedIcon} />
                                        <Text className="text-gray-800 dark:text-gray-100 font-medium text-base">
                                            {row.label}
                                        </Text>
                                    </View>
                                    {row.pending > 0 ? (
                                        <Text className="text-amber-700 dark:text-amber-300 font-bold text-base">
                                            {t("sync_panel.pending").replace("{count}", String(row.pending))}
                                        </Text>
                                    ) : (
                                        <Text className="text-primary-700 dark:text-primary-400 font-medium text-base">
                                            {t("sync_panel.up_to_date")}
                                        </Text>
                                    )}
                                </View>
                            ))}
                        </View>

                        {cloudUpdatesCount > 0 && (
                            <View className="bg-primary-50 dark:bg-primary-950/60 p-3.5 rounded-xl border border-primary-200 dark:border-primary-900 mb-4 flex-row justify-between items-center gap-3">
                                <View className="flex-row items-center gap-2 flex-1">
                                    <Text className="text-primary-800 dark:text-primary-300 font-bold text-base flex-1">
                                        {t("sync_panel.updates_available")}
                                    </Text>
                                </View>
                                <TouchableOpacity
                                    activeOpacity={0.85}
                                    onPress={importUpdates}
                                    disabled={isSyncing}
                                    accessibilityRole="button"
                                    accessibilityState={{ disabled: isSyncing }}
                                    className={`h-11 px-4 rounded-lg items-center justify-center ${
                                        isSyncing ? "bg-gray-100 dark:bg-gray-800" : "bg-primary-800"
                                    }`}
                                >
                                    <Text
                                        className={`text-sm font-bold ${
                                            isSyncing ? "text-gray-500 dark:text-gray-400" : "text-white"
                                        }`}
                                    >
                                        {t("sync_panel.import")}
                                    </Text>
                                </TouchableOpacity>
                            </View>
                        )}

                        {lastError && (
                            <View className="bg-rose-50 dark:bg-rose-950/60 p-3.5 rounded-xl border border-rose-200 dark:border-rose-900 mb-4 flex-row items-start gap-2">
                                <Ionicons name="alert-circle-outline" size={18} color={isDark ? "#fb7185" : "#e11d48"} />
                                <Text className="text-rose-800 dark:text-rose-300 text-base flex-1">
                                    {lastError}
                                </Text>
                            </View>
                        )}

                        {isSignedIn ? (
                            <TouchableOpacity
                                onPress={() => syncNow()}
                                disabled={isSyncing}
                                activeOpacity={0.85}
                                accessibilityRole="button"
                                accessibilityState={{ disabled: isSyncing }}
                                className={`h-14 rounded-xl items-center justify-center flex-row gap-2 ${
                                    isSyncing ? "bg-gray-100 dark:bg-gray-800" : "bg-primary-800"
                                }`}
                            >
                                {isSyncing ? (
                                    <>
                                        <ActivityIndicator color={mutedIcon} size="small" />
                                        <Text className="text-gray-600 dark:text-gray-300 font-bold text-base">
                                            {t("sync.status_syncing")}
                                        </Text>
                                    </>
                                ) : (
                                    <>
                                        <Ionicons name="sync" size={18} color="#ffffff" />
                                        <Text className="text-white font-bold text-base">{t("sync.sync_now")}</Text>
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
                                accessibilityRole="button"
                                className="h-14 bg-primary-800 rounded-xl items-center justify-center"
                            >
                                <Text className="text-white font-bold text-base">{t("sync_panel.sign_in")}</Text>
                            </TouchableOpacity>
                        )}
                    </Pressable>
                </View>
            </Pressable>
        </Modal>
    );
};
