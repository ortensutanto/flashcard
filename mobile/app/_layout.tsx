import "../global.css";

import { useEffect } from "react";
import { Stack } from "expo-router";
import { SQLiteProvider } from "expo-sqlite";
import { useColorScheme } from "nativewind";
import { initializeDatabase } from "@/db/schema";
import { AppSettingsProvider, useAppSettings } from "@/db/helpers/app-settings-context";
import { SyncProvider } from "@/hooks/useSync";
import { initNotificationHandler, reconcileDailyReminder } from "@/services/notifications";

function NotificationInitializer() {
    const { settings } = useAppSettings();

    useEffect(() => {
        initNotificationHandler();
    }, []);

    useEffect(() => {
        reconcileDailyReminder(settings.studyReminderEnabled, settings.studyReminderTime);
    }, [settings.studyReminderEnabled, settings.studyReminderTime]);

    return null;
}

function RootStack() {
    const { colorScheme } = useColorScheme();
    const isDark = colorScheme === "dark";

    return (
        <Stack
            screenOptions={{
                headerShadowVisible: false,
                headerStyle: {
                    backgroundColor: isDark ? "#090d16" : "#ffffff"
                },
                headerTintColor: isDark ? "#ffffff" : "#111827",
                contentStyle: {
                    backgroundColor: isDark ? "#090d16" : "#f9fafb"
                }
            }}
        >
            <Stack.Screen name="index" options={{ headerShown: false }} />
            <Stack.Screen name="create-card" options={{ title: "Create Card" }} />
            <Stack.Screen name="create-card2" options={{ title: "Create Card" }} />
            <Stack.Screen name="review" options={{ title: "Study" }} />
            <Stack.Screen name="stats" options={{ title: "User Statistics" }} />
            <Stack.Screen name="browse" options={{ headerShown: false }} />
            <Stack.Screen name="shared-decks/index" options={{ title: "Shared Decks" }} />
            <Stack.Screen name="shared-decks/[id]" options={{ title: "Shared Decks" }} />
            <Stack.Screen name="shared-decks/upload" options={{ title: "Upload Shared Deck" }} />
        </Stack>
    );
}

export default function RootLayout() {
    return (
        <SQLiteProvider
            databaseName="flashcard"
            onInit={initializeDatabase}
        >
            <AppSettingsProvider>
                <SyncProvider>
                    <NotificationInitializer />
                    <RootStack />
                </SyncProvider>
            </AppSettingsProvider>
        </SQLiteProvider>
    );
}
