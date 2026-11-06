import "../global.css";

import { useEffect } from "react";
import { Alert, Platform } from "react-native";
import { Stack } from "expo-router";
import { SQLiteProvider } from "expo-sqlite";
import { useColorScheme } from "nativewind";
import * as SplashScreen from "expo-splash-screen";
import { initializeDatabase } from "@/db/schema";
import { AppSettingsProvider, useAppSettings } from "@/db/helpers/app-settings-context";
import { SyncProvider } from "@/hooks/useSync";
import { initNotificationHandler, reconcileDailyReminder } from "@/services/notifications";
import { palette } from "@/constants/theme";

if (Platform.OS === "web" && typeof window !== "undefined") {
    Alert.alert = (title, message, buttons) => {
        const text = [title, message].filter(Boolean).join("\n\n");
        if (!buttons || buttons.length === 0) {
            window.alert(text);
            return;
        }
        if (buttons.length === 1) {
            window.alert(text);
            buttons[0]?.onPress?.();
            return;
        }
        const cancelBtn = buttons.find((b) => b.style === "cancel") ?? buttons[0];
        const confirmBtn = buttons.find((b) => b.style !== "cancel") ?? buttons[buttons.length - 1];
        if (window.confirm(text)) {
            confirmBtn?.onPress?.();
        } else {
            cancelBtn?.onPress?.();
        }
    };
}

SplashScreen.preventAutoHideAsync().catch(() => {});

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
    const { t } = useAppSettings();
    const isDark = colorScheme === "dark";

    return (
        <Stack
            screenOptions={{
                headerShadowVisible: false,
                headerStyle: {
                    backgroundColor: isDark ? palette.canvas.dark : palette.surface.light
                },
                headerTintColor: isDark ? palette.text.primary.dark : palette.text.primary.light,
                contentStyle: {
                    backgroundColor: isDark ? palette.canvas.dark : palette.canvas.light
                }
            }}
        >
            <Stack.Screen name="index" options={{ headerShown: false }} />
            <Stack.Screen name="create-card" options={{ title: t("create_card.create_title") }} />
            <Stack.Screen name="review" options={{ title: t("review.title") }} />
            <Stack.Screen name="stats" options={{ title: t("home.stats_title") }} />
            <Stack.Screen name="browse" options={{ headerShown: false }} />
            <Stack.Screen name="browse-tags" options={{ title: t("browse.filter_by_tags") }} />
            <Stack.Screen name="shared-decks/index" options={{ title: t("shared_decks.title") }} />
            <Stack.Screen name="shared-decks/[id]" options={{ title: t("shared_decks.title") }} />
            <Stack.Screen name="shared-decks/upload" options={{ title: t("shared_decks.upload_title") }} />
        </Stack>
    );
}

function RootContent() {
    const { loading } = useAppSettings();

    useEffect(() => {
        if (!loading) {
            SplashScreen.hideAsync().catch(() => {});
        }
    }, [loading]);

    useEffect(() => {
        const timeout = setTimeout(() => {
            SplashScreen.hideAsync().catch(() => {});
        }, 3000);
        return () => clearTimeout(timeout);
    }, []);

    if (loading) {
        return null;
    }

    return (
        <>
            <NotificationInitializer />
            <RootStack />
        </>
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
                    <RootContent />
                </SyncProvider>
            </AppSettingsProvider>
        </SQLiteProvider>
    );
}
