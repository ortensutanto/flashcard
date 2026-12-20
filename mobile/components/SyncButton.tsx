import React, { useEffect } from "react";
import { View, Text, TouchableOpacity } from "react-native";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import Animated, {
    useSharedValue,
    useAnimatedStyle,
    withRepeat,
    withTiming,
    Easing,
    cancelAnimation
} from "react-native-reanimated";
import { useColorScheme } from "nativewind";
import { useSync } from "../hooks/useSync";
import { useAppSettings } from "../db/helpers/app-settings-context";
import { palette } from "../constants/theme";

export const SyncButton: React.FC = () => {
    const { syncState, pendingCounts, cloudUpdatesCount, isPanelOpen, setIsPanelOpen } = useSync();
    const { settings, t } = useAppSettings();
    const { colorScheme } = useColorScheme();
    const isDark = colorScheme === "dark";
    const mode = isDark ? "dark" : "light";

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

    let iconColor: string = palette.text.primary[mode];
    if (isSignedIn) {
        if (syncState === "syncing") {
            iconColor = isDark ? palette.primary.dark : palette.primary.default;
        } else if (syncState === "error") {
            iconColor = palette.rating.again[mode];
        } else if (pendingCounts.total > 0) {
            iconColor = palette.rating.hard[mode];
        } else if (cloudUpdatesCount > 0) {
            iconColor = isDark ? palette.primary.dark : palette.primary.default;
        } else {
            iconColor = palette.text.primary[mode];
        }
    }

    return (
        <TouchableOpacity
            activeOpacity={0.7}
            disabled={!isSignedIn}
            onPress={() => setIsPanelOpen(!isPanelOpen)}
            accessibilityRole="button"
            accessibilityLabel={isSignedIn ? t("sync.sync_status") : t("profile.sign_in")}
            className={`w-10 h-10 rounded-full items-center justify-center relative ${
                !isSignedIn ? "opacity-50" : ""
            }`}
        >
            <Animated.View style={[{ width: 28, height: 28 }, animatedStyle]} className="items-center justify-center">
                <MaterialIcons
                    name={
                        !isSignedIn
                            ? "sync"
                            : syncState === "syncing"
                            ? "sync"
                            : syncState === "error"
                            ? "cloud-off"
                            : cloudUpdatesCount > 0
                            ? "cloud-download"
                            : "sync"
                    }
                    size={24}
                    color={iconColor}
                />
            </Animated.View>

            {isSignedIn &&
                (pendingCounts.total > 0 ? (
                    <View
                        style={{
                            backgroundColor: palette.rating.hard[mode],
                            borderColor: palette.canvas[mode]
                        }}
                        className="absolute -top-1 -right-1 min-w-[20px] h-5 px-1.5 rounded-full items-center justify-center border-2"
                    >
                        <Text
                            style={{
                                color: isDark ? palette.primary.inkDark : palette.primary.ink
                            }}
                            className="text-[11px] leading-none font-bold"
                            numberOfLines={1}
                            allowFontScaling={false}
                        >
                            {pendingCounts.total > 99 ? "99+" : pendingCounts.total}
                        </Text>
                    </View>
                ) : cloudUpdatesCount > 0 ? (
                    <View
                        style={{
                            backgroundColor: isDark ? palette.primary.dark : palette.primary.default,
                            borderColor: palette.canvas[mode]
                        }}
                        className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full border-2"
                    />
                ) : syncState === "error" ? (
                    <View
                        style={{
                            backgroundColor: palette.rating.again[mode],
                            borderColor: palette.canvas[mode]
                        }}
                        className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full border-2"
                    />
                ) : null)}
        </TouchableOpacity>
    );
};
