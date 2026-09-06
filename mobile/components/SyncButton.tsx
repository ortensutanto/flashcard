import React, { useEffect } from "react";
import { View, Text, TouchableOpacity } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import Animated, {
    useSharedValue,
    useAnimatedStyle,
    withRepeat,
    withTiming,
    Easing,
    cancelAnimation
} from "react-native-reanimated";
import { useSync } from "../hooks/useSync";
import { useAppSettings } from "../db/helpers/app-settings-context";

export const SyncButton: React.FC = () => {
    const { syncState, pendingCounts, cloudUpdatesCount, isPanelOpen, setIsPanelOpen } = useSync();
    const { settings } = useAppSettings();

    const isSignedIn = Boolean(settings.authToken);
    const rotation = useSharedValue(0);

    useEffect(() => {
        if (syncState === "syncing") {
            rotation.value = withRepeat(
                withTiming(360, { duration: 1000, easing: Easing.linear }),
                -1,
                false
            );
        } else {
            cancelAnimation(rotation);
            rotation.value = 0;
        }
    }, [syncState, rotation]);

    const animatedStyle = useAnimatedStyle(() => ({
        transform: [{ rotate: `${rotation.value}deg` }]
    }));

    let iconColor = "#94a3b8";
    if (isSignedIn) {
        if (syncState === "syncing") {
            iconColor = "#2563eb";
        } else if (syncState === "error") {
            iconColor = "#f43f5e";
        } else if (pendingCounts.total > 0) {
            iconColor = "#f59e0b";
        } else if (cloudUpdatesCount > 0) {
            iconColor = "#3b82f6";
        } else {
            iconColor = "#475569";
        }
    }

    return (
        <TouchableOpacity
            activeOpacity={0.7}
            disabled={!isSignedIn}
            onPress={() => setIsPanelOpen(!isPanelOpen)}
            className={`w-10 h-10 rounded-2xl bg-gray-100 dark:bg-gray-800 items-center justify-center relative shadow-xs ${
                !isSignedIn ? "opacity-40" : ""
            }`}
        >
            <Animated.View style={animatedStyle}>
                <Ionicons
                    name={
                        !isSignedIn
                            ? "sync-circle-outline"
                            : syncState === "syncing"
                            ? "sync"
                            : syncState === "error"
                            ? "cloud-offline-outline"
                            : cloudUpdatesCount > 0
                            ? "cloud-download-outline"
                            : "sync-circle-outline"
                    }
                    size={22}
                    color={iconColor}
                />
            </Animated.View>

            {isSignedIn && (
                pendingCounts.total > 0 ? (
                    <View className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 bg-amber-500 rounded-full items-center justify-center border-2 border-white dark:border-gray-900">
                        <Text className="text-white text-[10px] font-black">
                            {pendingCounts.total > 99 ? "99+" : pendingCounts.total}
                        </Text>
                    </View>
                ) : cloudUpdatesCount > 0 ? (
                    <View className="absolute top-0 right-0 w-3 h-3 bg-blue-500 rounded-full border-2 border-white dark:border-gray-900" />
                ) : syncState === "error" ? (
                    <View className="absolute top-0 right-0 w-3 h-3 bg-rose-500 rounded-full border-2 border-white dark:border-gray-900" />
                ) : null
            )}
        </TouchableOpacity>
    );
};
