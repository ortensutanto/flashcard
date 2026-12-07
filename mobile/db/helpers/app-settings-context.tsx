import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from "react";
import { Platform } from "react-native";
import { useSQLiteContext } from "expo-sqlite";
import { useColorScheme } from "nativewind";
import { getDefaultSystemLanguage, isSupportedLanguage, translate, SupportedLanguage } from "./i18n";
import { loginApi, registerApi, fetchMeApi, UserDTO } from "../../services/auth";
import { clearLocalUserData } from "./db-purge";
import { DEFAULT_SYNC_TIMEOUT_SEC, resolveSyncTimeoutSec } from "../../constants/sync";

export interface AppSettings {
    dailyGoalCards: number;
    language: SupportedLanguage;
    theme: "light" | "dark" | "system";
    showCourseBackground: boolean;
    showNextRepetitionDays: boolean;
    aiAssistantEnabled: boolean;
    cardSortOrder: "course" | "random" | "interval";
    keepScreenOn: boolean;
    dayCutoffHours: number;
    autoSync: boolean;
    syncMetered: boolean;
    networkTimeoutSec: number;
    fontScale: number;
    answerButtonSize: "normal" | "large" | "xlarge";
    studyReminderEnabled: boolean;
    studyReminderTime: string;
    username: string;
    email: string;
    authToken: string;
    hasSeenTutorial: boolean;
    hasSeededTutorialDeck: boolean;
    tutorialDeckId: string;
    hasSeenCreateCardTutorial: boolean;
    hasSeenFsrsTutorial: boolean;
}

interface AppSettingsContextValue {
    settings: AppSettings;
    loading: boolean;
    updateSettings: (newSettings: Partial<AppSettings>) => Promise<void>;
    t: (keyPath: string) => string;
    login: (email: string, pass: string) => Promise<UserDTO>;
    register: (name: string, email: string, pass: string) => Promise<UserDTO>;
    logout: (options?: { clearLocalData?: boolean }) => Promise<void>;
}

const defaultSettings: AppSettings = {
    dailyGoalCards: 50,
    language: getDefaultSystemLanguage(),
    theme: "system",
    showCourseBackground: true,
    showNextRepetitionDays: true,
    aiAssistantEnabled: true,
    cardSortOrder: "course",
    keepScreenOn: false,
    dayCutoffHours: 4,
    autoSync: true,
    syncMetered: false,
    networkTimeoutSec: DEFAULT_SYNC_TIMEOUT_SEC,
    fontScale: 1.0,
    answerButtonSize: "normal",
    studyReminderEnabled: false,
    studyReminderTime: "20:00",
    username: "",
    email: "",
    authToken: "",
    hasSeenTutorial: false,
    hasSeededTutorialDeck: false,
    tutorialDeckId: "",
    hasSeenCreateCardTutorial: false,
    hasSeenFsrsTutorial: false
};

const AppSettingsContext = createContext<AppSettingsContextValue>({
    settings: defaultSettings,
    loading: true,
    updateSettings: async () => {},
    t: (keyPath: string) => keyPath,
    login: async () => { throw new Error("Unimplemented"); },
    register: async () => { throw new Error("Unimplemented"); },
    logout: async () => {}
});

export const AppSettingsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const db = useSQLiteContext();
    const { setColorScheme } = useColorScheme();
    const [settings, setSettings] = useState<AppSettings>(defaultSettings);
    const [loading, setLoading] = useState(true);
    const settingsRef = useRef<AppSettings>(defaultSettings);
    const validatedTokenRef = useRef<string | null>(null);
    const setColorSchemeRef = useRef(setColorScheme);

    useEffect(() => {
        setColorSchemeRef.current = setColorScheme;
    }, [setColorScheme]);

    const applyThemeScheme = useCallback((theme: AppSettings["theme"]) => {
        if (Platform.OS === "web" && typeof window !== "undefined") {
            const prefersDark = window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
            const resolved: "light" | "dark" = theme === "system" ? (prefersDark ? "dark" : "light") : theme;
            setColorSchemeRef.current(resolved);
            document.documentElement.classList.toggle("dark", resolved === "dark");
            document.documentElement.style.colorScheme = resolved;
        } else {
            setColorSchemeRef.current(theme);
        }
    }, []);

    useEffect(() => {
        applyThemeScheme(settings.theme);
        if (Platform.OS !== "web" || settings.theme !== "system" || typeof window === "undefined" || !window.matchMedia) {
            return;
        }
        const mql = window.matchMedia("(prefers-color-scheme: dark)");
        const handleChange = () => applyThemeScheme("system");
        mql.addEventListener("change", handleChange);
        return () => mql.removeEventListener("change", handleChange);
    }, [settings.theme, applyThemeScheme]);

    const loadSettingsFromDb = useCallback(async () => {
        try {
            const row = await db.getFirstAsync<any>(
                "SELECT * FROM app_settings WHERE id = 1"
            );

            if (row) {
                if (row.theme) {
                    applyThemeScheme(row.theme);
                }

                const sysLang = getDefaultSystemLanguage();
                const lang: SupportedLanguage = isSupportedLanguage(row.interface_language)
                    ? row.interface_language
                    : sysLang;

                const token = row.auth_token ?? "";
                let currentEmail = row.email ?? "";
                let currentName = row.username ?? "";
                if (currentEmail === "user@example.com") currentEmail = "";
                if (currentName === "Learner") currentName = "";

                const loadedSettings: AppSettings = {
                    dailyGoalCards: row.daily_goal_cards ?? 50,
                    language: lang,
                    theme: row.theme ?? "system",
                    showCourseBackground: Boolean(row.show_course_background ?? 1),
                    showNextRepetitionDays: Boolean(row.show_next_repetition_days ?? 1),
                    aiAssistantEnabled: Boolean(row.ai_assistant_enabled ?? 1),
                    cardSortOrder: row.card_sort_order ?? "course",
                    keepScreenOn: Boolean(row.keep_screen_on ?? 0),
                    dayCutoffHours: row.day_cutoff_hours ?? 4,
                    autoSync: Boolean(row.auto_sync ?? 1),
                    syncMetered: Boolean(row.sync_metered ?? 0),
                    networkTimeoutSec: (() => {
                        const resolved = resolveSyncTimeoutSec(row.network_timeout_sec);
                        if (resolved !== row.network_timeout_sec) {
                            db.runAsync("UPDATE app_settings SET network_timeout_sec = ? WHERE id = 1;", [resolved]).catch(() => {});
                        }
                        return resolved;
                    })(),
                    fontScale: row.font_scale ?? 1.0,
                    answerButtonSize: row.answer_button_size ?? "normal",
                    studyReminderEnabled: Boolean(row.study_reminder_enabled ?? 0),
                    studyReminderTime: row.study_reminder_time ?? "20:00",
                    username: currentName,
                    email: currentEmail,
                    authToken: token,
                    hasSeenTutorial: Boolean(row.has_seen_tutorial ?? 0),
                    hasSeededTutorialDeck: Boolean(row.has_seeded_tutorial_deck ?? 0),
                    tutorialDeckId: row.tutorial_deck_id ?? "",
                    hasSeenCreateCardTutorial: Boolean(row.has_seen_create_card_tutorial ?? 0),
                    hasSeenFsrsTutorial: Boolean(row.has_seen_fsrs_tutorial ?? 0)
                };
                settingsRef.current = loadedSettings;
                setSettings(loadedSettings);
            }
        } catch (e) {
            console.warn("Failed to load app settings from SQLite:", e);
        } finally {
            setLoading(false);
        }
    }, [db, applyThemeScheme]);

    useEffect(() => {
        loadSettingsFromDb();
    }, [loadSettingsFromDb]);

    useEffect(() => {
        const token = settings.authToken;
        if (!token || validatedTokenRef.current === token) {
            return;
        }
        validatedTokenRef.current = token;

        fetchMeApi(token)
            .then((me) => {
                setSettings((prev) => {
                    const newEmail = me.email || prev.email;
                    const newUsername = me.displayName || prev.username;
                    if (newEmail === prev.email && newUsername === prev.username) {
                        return prev;
                    }
                    const next = {
                        ...prev,
                        email: newEmail,
                        username: newUsername
                    };
                    settingsRef.current = next;
                    return next;
                });
            })
            .catch(() => {});
    }, [settings.authToken]);

    const updateSettings = async (newPartial: Partial<AppSettings>) => {
        const updated = { ...settingsRef.current, ...newPartial };
        settingsRef.current = updated;
        setSettings(updated);

        try {
            await db.runAsync(
                "INSERT INTO app_settings (" +
                "id, daily_goal_cards, interface_language, theme, " +
                "show_course_background, show_next_repetition_days, ai_assistant_enabled, " +
                "card_sort_order, keep_screen_on, day_cutoff_hours, auto_sync, " +
                "sync_metered, network_timeout_sec, font_scale, answer_button_size, " +
                "study_reminder_enabled, study_reminder_time, username, email, " +
                "auth_token, has_seen_tutorial, has_seeded_tutorial_deck, tutorial_deck_id, has_seen_create_card_tutorial, has_seen_fsrs_tutorial, updated_at, is_dirty" +
                ") VALUES (" +
                "1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1" +
                ") ON CONFLICT(id) DO UPDATE SET " +
                "daily_goal_cards = excluded.daily_goal_cards, " +
                "interface_language = excluded.interface_language, " +
                "theme = excluded.theme, " +
                "show_course_background = excluded.show_course_background, " +
                "show_next_repetition_days = excluded.show_next_repetition_days, " +
                "ai_assistant_enabled = excluded.ai_assistant_enabled, " +
                "card_sort_order = excluded.card_sort_order, " +
                "keep_screen_on = excluded.keep_screen_on, " +
                "day_cutoff_hours = excluded.day_cutoff_hours, " +
                "auto_sync = excluded.auto_sync, " +
                "sync_metered = excluded.sync_metered, " +
                "network_timeout_sec = excluded.network_timeout_sec, " +
                "font_scale = excluded.font_scale, " +
                "answer_button_size = excluded.answer_button_size, " +
                "study_reminder_enabled = excluded.study_reminder_enabled, " +
                "study_reminder_time = excluded.study_reminder_time, " +
                "username = excluded.username, " +
                "email = excluded.email, " +
                "auth_token = excluded.auth_token, " +
                "has_seen_tutorial = excluded.has_seen_tutorial, " +
                "has_seeded_tutorial_deck = excluded.has_seeded_tutorial_deck, " +
                "tutorial_deck_id = excluded.tutorial_deck_id, " +
                "has_seen_create_card_tutorial = excluded.has_seen_create_card_tutorial, " +
                "has_seen_fsrs_tutorial = excluded.has_seen_fsrs_tutorial, " +
                "updated_at = excluded.updated_at, " +
                "is_dirty = 1",
                [
                    updated.dailyGoalCards,
                    updated.language,
                    updated.theme,
                    updated.showCourseBackground ? 1 : 0,
                    updated.showNextRepetitionDays ? 1 : 0,
                    updated.aiAssistantEnabled ? 1 : 0,
                    updated.cardSortOrder,
                    updated.keepScreenOn ? 1 : 0,
                    updated.dayCutoffHours,
                    updated.autoSync ? 1 : 0,
                    updated.syncMetered ? 1 : 0,
                    updated.networkTimeoutSec,
                    updated.fontScale,
                    updated.answerButtonSize,
                    updated.studyReminderEnabled ? 1 : 0,
                    updated.studyReminderTime,
                    updated.username,
                    updated.email,
                    updated.authToken,
                    updated.hasSeenTutorial ? 1 : 0,
                    updated.hasSeededTutorialDeck ? 1 : 0,
                    updated.tutorialDeckId,
                    updated.hasSeenCreateCardTutorial ? 1 : 0,
                    updated.hasSeenFsrsTutorial ? 1 : 0,
                    Date.now()
                ]
            );
        } catch (e) {
            console.warn("Failed to update app_settings in SQLite:", e);
        }
    };

    const login = async (email: string, pass: string): Promise<UserDTO> => {
        const res = await loginApi(email, pass);
        await updateSettings({
            authToken: res.token,
            email: res.user.email,
            username: res.user.displayName
        });
        return res.user;
    };

    const register = async (name: string, email: string, pass: string): Promise<UserDTO> => {
        const res = await registerApi(name, email, pass);
        await updateSettings({
            authToken: res.token,
            email: res.user.email,
            username: res.user.displayName
        });
        return res.user;
    };

    const logout = async (options?: { clearLocalData?: boolean }) => {
        validatedTokenRef.current = null;
        if (options?.clearLocalData) {
            await clearLocalUserData(db);
        } else {
            await db.runAsync("DELETE FROM sync_state;");
        }
        await updateSettings({
            authToken: "",
            email: "",
            username: ""
        });
    };

    const t = useCallback(
        (keyPath: string) => translate(keyPath, settings.language),
        [settings.language]
    );

    return (
        <AppSettingsContext.Provider value={{ settings, loading, updateSettings, t, login, register, logout }}>
            {children}
        </AppSettingsContext.Provider>
    );
};

export const useAppSettings = () => useContext(AppSettingsContext);
