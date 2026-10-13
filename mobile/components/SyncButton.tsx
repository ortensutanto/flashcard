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

    let iconColor = "#B4ACBE";
    if (isSignedIn) {
        if (syncState === "syncing") {
            iconColor = "#73628A";
        } else if (syncState === "error") {
            iconColor = "#f43f5e";
        } else if (pendingCounts.total > 0) {
            iconColor = "#f59e0b";
        } else if (cloudUpdatesCount > 0) {
            iconColor = "#73628A";
        } else {
            iconColor = "#8E8496";
        }
    }

    return (
        <TouchableOpacity
            activeOpacity={0.7}
            disabled={!isSignedIn}
            onPress={() => setIsPanelOpen(!isPanelOpen)}
            accessibilityRole="button"
            accessibilityLabel={isSignedIn ? "Sync status" : "Sign in to sync"}
            className={`w-12 h-12 rounded-lg bg-gray-100 dark:bg-gray-800 items-center justify-center relative ${
                !isSignedIn ? "opacity-40" : ""
            }`}
        >
            <Animated.View style={[{ width: 24, height: 24 }, animatedStyle]} className="items-center justify-center">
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
                    size={20}
                    color={iconColor}
                />
            </Animated.View>

            {isSignedIn && (
                pendingCounts.total > 0 ? (
                    <View className="absolute -top-1 -right-1 min-w-[20px] h-5 px-1.5 bg-amber-500 rounded-full items-center justify-center border-2 border-white dark:border-gray-900">
                        <Text
                            className="text-white text-xs leading-none font-bold"
                            numberOfLines={1}
                            allowFontScaling={false}
                        >
                            {pendingCounts.total > 99 ? "99+" : pendingCounts.total}
                        </Text>
                    </View>
                ) : cloudUpdatesCount > 0 ? (
                    <View className="absolute -top-0.5 -right-0.5 w-3 h-3 bg-primary-500 rounded-full border-2 border-white dark:border-gray-900" />
                ) : syncState === "error" ? (
                    <View className="absolute -top-0.5 -right-0.5 w-3 h-3 bg-rose-500 rounded-full border-2 border-white dark:border-gray-900" />
                ) : null
            )}
        </TouchableOpacity>
    );
};
