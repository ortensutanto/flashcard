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
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { useSync } from "../hooks/useSync";
import { useAppSettings } from "../db/helpers/app-settings-context";
import { palette, controlTokens } from "../constants/theme";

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
    const mode = isDark ? "dark" : "light";
    const tokens = controlTokens(isDark);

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
        return new Date(lastSyncAt).toLocaleDateString(settings.language);
    };

    const isSyncing = syncState === "syncing";

    const rows = [
        { key: "cards", icon: "content-copy" as const, label: t("sync_panel.cards"), pending: pendingCounts.cards },
        { key: "reviewLogs", icon: "bar-chart" as const, label: t("sync_panel.study_stats"), pending: pendingCounts.reviewLogs },
        {
            key: "decksNotes",
            icon: "folder" as const,
            label: t("sync_panel.decks_notes"),
            pending: pendingCounts.decks + pendingCounts.notes
        }
    ];

    const panelSurface = {
        backgroundColor: tokens.controlFill,
        borderRadius: tokens.controlRadius,
        ...tokens.controlShadow.card
    };
    const raisedSurface = {
        backgroundColor: tokens.controlFillRaise,
        borderRadius: tokens.controlRadius,
        ...tokens.controlShadow.chip
    };

    return (
        <Modal
            transparent
            visible={isPanelOpen}
            animationType="fade"
            onRequestClose={() => setIsPanelOpen(false)}
        >
            <Pressable
                className="flex-1 bg-black/55"
                onPress={() => setIsPanelOpen(false)}
                accessibilityRole="button"
                accessibilityLabel={t("settings.close")}
            >
                <View className="pt-20 px-6 items-end">
                    <Pressable
                        onPress={(e) => e.stopPropagation()}
                        accessibilityViewIsModal
                        style={panelSurface}
                        className="w-full max-w-[380px] p-5"
                    >
                        <View className="flex-row items-center justify-between">
                            <View className="flex-row items-center gap-2 flex-1 pr-2">
                                <MaterialIcons name="cloud-done" size={20} color={tokens.highlight} />
                                <Text style={{ color: tokens.title }} className="text-[20px] font-bold flex-1">
                                    {t("sync.sync_status")}
                                </Text>
                            </View>
                            <TouchableOpacity
                                onPress={() => setIsPanelOpen(false)}
                                accessibilityRole="button"
                                accessibilityLabel={t("settings.close")}
                                style={{ width: 44, height: 44, marginRight: -10 }}
                                className="items-center justify-center"
                            >
                                <MaterialIcons name="close" size={22} color={tokens.primaryText} />
                            </TouchableOpacity>
                        </View>

                        <Text style={{ color: tokens.secondaryText }} className="text-[13px] -mt-1">
                            {t("sync_panel.last_sync").replace("{value}", formatLastSync())}
                        </Text>

                        <View
                            style={{ height: 1, backgroundColor: tokens.hairline }}
                            className="my-4"
                        />

                        <View className="mb-4">
                            {rows.map((row) => (
                                <View
                                    key={row.key}
                                    className="min-h-[40px] flex-row justify-between items-center gap-3 py-1.5"
                                >
                                    <View className="flex-row items-center gap-2.5 flex-1 pr-2">
                                        <MaterialIcons
                                            name={row.icon}
                                            size={18}
                                            color={tokens.secondaryText}
                                        />
                                        <Text
                                            style={{ color: tokens.primaryText }}
                                            className="text-[15px] flex-1"
                                        >
                                            {row.label}
                                        </Text>
                                    </View>
                                    {row.pending > 0 ? (
                                        <Text
                                            style={{ color: palette.rating.hard[mode] }}
                                            className="text-[15px] font-medium"
                                        >
                                            {t("sync_panel.pending").replace(
                                                "{count}",
                                                String(row.pending)
                                            )}
                                        </Text>
                                    ) : (
                                        <Text
                                            style={{ color: palette.rating.good[mode] }}
                                            className="text-[15px] font-medium"
                                        >
                                            {t("sync_panel.up_to_date")}
                                        </Text>
                                    )}
                                </View>
                            ))}
                        </View>

                        {cloudUpdatesCount > 0 && (
                            <View
                                style={raisedSurface}
                                className="p-3.5 mb-4 flex-row items-center gap-3"
                            >
                                <Text
                                    style={{ color: tokens.title }}
                                    className="text-[15px] font-medium flex-1"
                                >
                                    {t("sync_panel.updates_available")}
                                </Text>
                                <TouchableOpacity
                                    activeOpacity={0.85}
                                    onPress={importUpdates}
                                    disabled={isSyncing}
                                    accessibilityRole="button"
                                    accessibilityState={{ disabled: isSyncing }}
                                    style={{
                                        backgroundColor: tokens.highlight,
                                        borderRadius: tokens.controlRadius,
                                        opacity: isSyncing ? 0.5 : 1
                                    }}
                                    className="min-h-[44px] px-4 items-center justify-center"
                                >
                                    <Text
                                        style={{ color: tokens.highlightInk }}
                                        className="text-[15px] font-medium"
                                    >
                                        {t("sync_panel.import")}
                                    </Text>
                                </TouchableOpacity>
                            </View>
                        )}

                        {lastError && (
                            <View
                                style={raisedSurface}
                                className="p-3.5 mb-4 flex-row items-start gap-2"
                            >
                                <MaterialIcons
                                    name="error-outline"
                                    size={18}
                                    color={palette.rating.again[mode]}
                                />
                                <Text
                                    style={{ color: tokens.primaryText }}
                                    className="text-[15px] leading-[21px] flex-1"
                                >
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
                                style={{
                                    backgroundColor: tokens.highlight,
                                    borderRadius: tokens.controlRadius
                                }}
                                className="min-h-[52px] items-center justify-center flex-row gap-2"
                            >
                                {isSyncing ? (
                                    <>
                                        <ActivityIndicator color={tokens.highlightInk} size="small" />
                                        <Text
                                            style={{ color: tokens.highlightInk }}
                                            className="text-[15px] font-medium"
                                        >
                                            {t("sync.status_syncing")}
                                        </Text>
                                    </>
                                ) : (
                                    <>
                                        <MaterialIcons
                                            name="sync"
                                            size={18}
                                            color={tokens.highlightInk}
                                        />
                                        <Text
                                            style={{ color: tokens.highlightInk }}
                                            className="text-[15px] font-medium"
                                        >
                                            {t("sync.sync_now")}
                                        </Text>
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
                                style={{
                                    backgroundColor: tokens.highlight,
                                    borderRadius: tokens.controlRadius
                                }}
                                className="min-h-[52px] items-center justify-center"
                            >
                                <Text
                                    style={{ color: tokens.highlightInk }}
                                    className="text-[15px] font-medium"
                                >
                                    {t("sync_panel.sign_in")}
                                </Text>
                            </TouchableOpacity>
                        )}
                    </Pressable>
                </View>
            </Pressable>
        </Modal>
    );
};
