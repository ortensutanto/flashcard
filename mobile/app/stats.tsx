import React from "react";
import { SafeAreaView } from "react-native-safe-area-context";
import { Stack } from "expo-router";
import { UserStatsContent } from "../components/UserStatsContent";
import { useAppSettings } from "../db/helpers/app-settings-context";

export default function UserStatsScreen() {
    const { t } = useAppSettings();

    return (
        <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950" edges={["bottom", "left", "right"]}>
            <Stack.Screen
                options={{
                    title: t("home.stats_title"),
                    headerShadowVisible: false
                }}
            />
            <UserStatsContent paddingBottom={40} />
        </SafeAreaView>
    );
}
