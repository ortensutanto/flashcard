import React from "react";
import { SafeAreaView } from "react-native-safe-area-context";
import { Stack } from "expo-router";
import { useColorScheme } from "nativewind";
import { UserStatsContent } from "../components/UserStatsContent";
import { useAppSettings } from "../db/helpers/app-settings-context";
import { palette } from "../constants/theme";

export default function UserStatsScreen() {
    const { t } = useAppSettings();
    const { colorScheme } = useColorScheme();
    const mode = colorScheme === "dark" ? "dark" : "light";
    const canvasBg = palette.canvas[mode];

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: canvasBg }} edges={["bottom", "left", "right"]}>
            <Stack.Screen
                options={{
                    title: t("home.stats_title"),
                    headerShadowVisible: false,
                    headerTintColor: palette.text.primary[mode],
                    headerStyle: {
                        backgroundColor: canvasBg
                    },
                    headerTitleStyle: {
                        fontSize: 20,
                        fontWeight: "700",
                        color: mode === "dark" ? palette.primary.brightDark : palette.primary.bright
                    }
                }}
            />
            <UserStatsContent paddingBottom={40} />
        </SafeAreaView>
    );
}
