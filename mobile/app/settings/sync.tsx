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
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { useColorScheme } from "nativewind";
import { useAppSettings } from "../../db/helpers/app-settings-context";
import { useSync } from "../../hooks/useSync";
import { palette, controlTokens } from "../../constants/theme";

export default function SyncSettingsScreen() {
    const router = useRouter();
    const { settings, updateSettings, t } = useAppSettings();
    const { colorScheme } = useColorScheme();
    const isDark = colorScheme === "dark";
    const mode = isDark ? "dark" : "light";
    const tokens = controlTokens(isDark);
    const canvasBg = palette.canvas[mode];
    const {
        syncState,
        pendingCounts,
        lastSyncAt,
        lastError,
        syncNow
    } = useSync();

    const isSignedIn = Boolean(settings.authToken);

    const cardSurface = {
        backgroundColor: tokens.controlFill,
        borderRadius: tokens.controlRadius,
        ...tokens.controlShadow.card
    };
    const raisedSurface = {
        backgroundColor: tokens.controlFillRaise,
        borderRadius: tokens.controlRadius,
        ...tokens.controlShadow.chip
    };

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

    const statusTone = !isSignedIn
        ? palette.rating.hard[mode]
        : syncState === "error"
        ? palette.rating.again[mode]
        : tokens.highlight;

    const statusText = !isSignedIn
        ? t("sync.status_guest")
        : syncState === "syncing"
        ? t("sync.status_syncing")
        : syncState === "error"
        ? lastError || "Sync failed"
        : pendingCounts.total > 0
        ? `${pendingCounts.total} ${t("sync.status_pending")}`
        : `${t("sync.status_connected")}${lastSyncText ? ` • ${lastSyncText}` : ""}`;

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: canvasBg }} edges={["bottom", "left", "right"]}>
            <Stack.Screen
                options={{
                    title: t("sync.title"),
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
                {!isSignedIn && (
                    <View style={raisedSurface} className="p-4 mb-5 flex-row items-center gap-3">
                        <MaterialIcons name="info-outline" size={20} color={palette.rating.hard[mode]} />
                        <Text style={{ color: tokens.primaryText }} className="text-[15px] flex-1">
                            {t("sync.sync_disabled_hint")}
                        </Text>
                    </View>
                )}

                <View style={cardSurface} className="p-4 mb-5">
                    <View className="flex-row justify-between items-center">
                        <View className="flex-row items-center gap-3 flex-1 pr-3">
                            {!isSignedIn ? (
                                <MaterialIcons name="person" size={20} color={palette.rating.hard[mode]} />
                            ) : syncState === "syncing" ? (
                                <ActivityIndicator size="small" color={tokens.highlight} />
                            ) : syncState === "error" ? (
                                <MaterialIcons name="error-outline" size={20} color={palette.rating.again[mode]} />
                            ) : (
                                <MaterialIcons name="cloud-done" size={20} color={tokens.highlight} />
                            )}

                            <View className="flex-1">
                                <Text style={{ color: tokens.emphasisText }} className="text-[15px] font-bold">
                                    {syncState === "error" ? t("sync.status_error") : t("sync.sync_status")}
                                </Text>
                                <Text
                                    style={{ color: statusTone }}
                                    className="text-[13px] font-medium mt-0.5"
                                    numberOfLines={2}
                                >
                                    {statusText}
                                </Text>
                            </View>
                        </View>

                        {!isSignedIn ? (
                            <TouchableOpacity
                                activeOpacity={0.85}
                                onPress={() => router.push("/settings/profile" as any)}
                                accessibilityRole="button"
                                style={{ backgroundColor: tokens.highlight, borderRadius: tokens.controlRadius }}
                                className="min-h-[44px] px-4 items-center justify-center"
                            >
                                <Text style={{ color: tokens.highlightInk }} className="text-[15px] font-medium">
                                    {t("profile.sign_in")}
                                </Text>
                            </TouchableOpacity>
                        ) : (
                            <TouchableOpacity
                                activeOpacity={0.85}
                                onPress={() => syncNow(false)}
                                disabled={syncState === "syncing"}
                                accessibilityRole="button"
                                accessibilityState={{ disabled: syncState === "syncing" }}
                                style={{
                                    backgroundColor:
                                        syncState === "syncing" ? tokens.controlFillRaise : tokens.highlight,
                                    borderRadius: tokens.controlRadius
                                }}
                                className="min-h-[44px] px-4 flex-row items-center gap-1.5 justify-center"
                            >
                                <MaterialIcons
                                    name="sync"
                                    size={16}
                                    color={syncState === "syncing" ? tokens.secondaryText : tokens.highlightInk}
                                />
                                <Text
                                    style={{
                                        color: syncState === "syncing" ? tokens.secondaryText : tokens.highlightInk
                                    }}
                                    className="text-[15px] font-medium"
                                >
                                    {t("sync.sync_now")}
                                </Text>
                            </TouchableOpacity>
                        )}
                    </View>
                </View>

                <View style={cardSurface} className="p-4 mb-5">
                    <View
                        style={{ borderBottomWidth: 1, borderBottomColor: tokens.hairline }}
                        className="flex-row justify-between items-center pb-4 mb-4"
                    >
                        <View className="flex-1 pr-4">
                            <Text
                                style={{ color: isSignedIn ? tokens.emphasisText : tokens.secondaryText }}
                                className="text-[15px] font-bold"
                            >
                                {t("sync.auto_sync")}
                            </Text>
                            <Text style={{ color: tokens.secondaryText }} className="text-[13px] mt-0.5">
                                {t("sync.auto_sync_sub")}
                            </Text>
                        </View>
                        <Switch
                            value={settings.autoSync}
                            disabled={!isSignedIn}
                            onValueChange={(val) => updateSettings({ autoSync: val })}
                            trackColor={{ false: tokens.controlFillRaise, true: tokens.highlight }}
                            thumbColor={palette.text.emphasis[mode]}
                            accessibilityLabel={t("sync.auto_sync")}
                        />
                    </View>

                    <View className="flex-row justify-between items-center">
                        <View className="flex-1 pr-4">
                            <Text
                                style={{ color: isSignedIn ? tokens.emphasisText : tokens.secondaryText }}
                                className="text-[15px] font-bold"
                            >
                                {t("sync.metered")}
                            </Text>
                            <Text style={{ color: tokens.secondaryText }} className="text-[13px] mt-0.5">
                                {t("sync.metered_sub")}
                            </Text>
                        </View>
                        <Switch
                            value={settings.syncMetered}
                            disabled={!isSignedIn}
                            onValueChange={(val) => updateSettings({ syncMetered: val })}
                            trackColor={{ false: tokens.controlFillRaise, true: tokens.highlight }}
                            thumbColor={palette.text.emphasis[mode]}
                            accessibilityLabel={t("sync.metered")}
                        />
                    </View>
                </View>

                <View style={cardSurface} className="p-4 mb-6">
                    <Text
                        style={{ color: isSignedIn ? tokens.emphasisText : tokens.secondaryText }}
                        className="text-[15px] font-bold"
                    >
                        {t("sync.network_timeout")}
                    </Text>
                    <Text style={{ color: tokens.secondaryText }} className="text-[13px] mt-0.5 mb-4">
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
                                    style={{
                                        backgroundColor: isSelected
                                            ? tokens.controlFillSelected
                                            : tokens.controlFillRaise,
                                        borderRadius: tokens.controlRadius,
                                        opacity: isDisabled ? 0.5 : 1
                                    }}
                                    className="flex-1 min-h-[44px] items-center justify-center"
                                >
                                    <Text
                                        style={{
                                            color: isSelected ? tokens.title : tokens.primaryText
                                        }}
                                        className="text-[13px] font-bold"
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
