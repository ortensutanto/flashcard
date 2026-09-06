import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

export const DAILY_REMINDER_ID = "daily_study_reminder";

export function initNotificationHandler(): void {
    if (Platform.OS === "web") {
        return;
    }

    Notifications.setNotificationHandler({
        handleNotification: async () => ({
            shouldShowBanner: true,
            shouldShowList: true,
            shouldPlaySound: true,
            shouldSetBadge: false
        })
    });

    if (Platform.OS === "android") {
        Notifications.setNotificationChannelAsync("default", {
            name: "Default",
            importance: Notifications.AndroidImportance.HIGH,
            vibrationPattern: [0, 250, 250, 250],
            lightColor: "#1e3a8a"
        }).catch(() => {});
    }
}

export async function requestNotificationPermission(): Promise<boolean> {
    if (Platform.OS === "web") {
        return false;
    }

    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    if (existingStatus !== "granted") {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
    }
    return finalStatus === "granted";
}

export async function scheduleDailyStudyReminder(
    enabled: boolean,
    timeStr: string,
    options?: { title?: string; body?: string }
): Promise<void> {
    if (Platform.OS === "web") {
        return;
    }

    try {
        await Notifications.cancelScheduledNotificationAsync(DAILY_REMINDER_ID);
    } catch {}

    if (!enabled) {
        return;
    }

    const parts = timeStr.split(":");
    const hour = parseInt(parts[0] ?? "20", 10);
    const minute = parseInt(parts[1] ?? "0", 10);

    if (isNaN(hour) || isNaN(minute) || hour < 0 || hour > 23 || minute < 0 || minute > 59) {
        return;
    }

    await Notifications.scheduleNotificationAsync({
        identifier: DAILY_REMINDER_ID,
        content: {
            title: options?.title ?? "Time to Study!",
            body: options?.body ?? "Keep your streak alive with a quick flashcard session.",
            sound: "default"
        },
        trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DAILY,
            hour,
            minute
        }
    });
}

export async function reconcileDailyReminder(
    enabled: boolean,
    timeStr: string
): Promise<void> {
    await scheduleDailyStudyReminder(enabled, timeStr);
}
