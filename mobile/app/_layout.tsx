import "../global.css";

import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Platform, Text, TouchableOpacity, View } from "react-native";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SQLiteProvider } from "expo-sqlite";
import { useColorScheme } from "nativewind";
import * as SplashScreen from "expo-splash-screen";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { initializeDatabase } from "@/db/schema";
import { AppSettingsProvider, useAppSettings } from "@/db/helpers/app-settings-context";
import { getDefaultSystemLanguage, translate } from "@/db/helpers/i18n";
import { SyncProvider } from "@/hooks/useSync";
import { initNotificationHandler, reconcileDailyReminder } from "@/services/notifications";
import { palette, controlTokens } from "@/constants/theme";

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
        <>
            <StatusBar style={isDark ? "light" : "dark"} />
            <Stack
                screenOptions={{
                    headerShadowVisible: false,
                    headerStyle: {
                        backgroundColor: isDark ? palette.canvas.dark : palette.canvas.light
                    },
                    headerTintColor: isDark
                        ? palette.text.primary.dark
                        : palette.text.primary.light,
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
        </>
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

function DatabaseErrorScreen({ error, onRetry }: { error: Error; onRetry: () => void }) {
    const { colorScheme } = useColorScheme();
    const isDark = colorScheme === "dark";
    const mode = isDark ? "dark" : "light";
    const tokens = controlTokens(isDark);
    const canvasBg = palette.canvas[mode];
    const lang = getDefaultSystemLanguage();

    const msg = error.message || "";
    const isOpfsLock =
        Platform.OS === "web" &&
        (error.name === "NoModificationAllowedError" ||
            msg.includes("createSyncAccessHandle") ||
            msg.includes("NoModificationAllowedError") ||
            msg.includes("Invalid VFS state"));

    const title = translate(isOpfsLock ? "db_error.opfs_title" : "db_error.generic_title", lang);
    const description = translate(isOpfsLock ? "db_error.opfs_desc" : "db_error.generic_desc", lang);
    const reloadLabel = translate("db_error.reload", lang);

    return (
        <View
            style={{ flex: 1, backgroundColor: canvasBg }}
            className="justify-center items-center px-6"
        >
            <View
                style={{
                    width: "100%",
                    maxWidth: 380,
                    backgroundColor: tokens.controlFill,
                    borderRadius: tokens.controlRadius,
                    ...tokens.controlShadow.card
                }}
                className="p-6"
            >
                <View
                    style={{
                        backgroundColor: tokens.controlFillRaise,
                        borderRadius: tokens.controlRadius,
                        ...tokens.controlShadow.chip
                    }}
                    className="w-11 h-11 items-center justify-center mb-4"
                >
                    <MaterialIcons
                        name={isOpfsLock ? "layers" : "error-outline"}
                        size={22}
                        color={tokens.highlight}
                    />
                </View>
                <Text style={{ color: tokens.emphasisText }} className="text-[20px] font-bold">
                    {title}
                </Text>
                <Text
                    style={{ color: tokens.secondaryText }}
                    className="text-[15px] leading-[21px] mt-2"
                >
                    {description}
                </Text>
                <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={onRetry}
                    accessibilityRole="button"
                    accessibilityLabel={reloadLabel}
                    style={{
                        backgroundColor: tokens.highlight,
                        borderRadius: tokens.controlRadius
                    }}
                    className="min-h-[48px] items-center justify-center mt-6 flex-row gap-2"
                >
                    <MaterialIcons name="refresh" size={18} color={tokens.highlightInk} />
                    <Text style={{ color: tokens.highlightInk }} className="text-[15px] font-medium">
                        {reloadLabel}
                    </Text>
                </TouchableOpacity>
            </View>
        </View>
    );
}

const WEB_HOVER_STYLE_ID = "synapz-web-hover-styles";
const WEB_HOVER_CSS = `
[tabindex="0"]:not([aria-disabled="true"]):not([aria-modal="true"]):not(.inset-0):not(.bg-black\\/50):not(.bg-black\\/55):not(.bg-black\\/65):not(.bg-transparent):not(input):not(textarea),
[role="button"]:not([aria-disabled="true"]):not([aria-modal="true"]):not(.inset-0):not(.bg-black\\/50):not(.bg-black\\/55):not(.bg-black\\/65):not(.bg-transparent),
button:not(:disabled),
a[href] {
    cursor: pointer;
    transition-property: filter, opacity, box-shadow !important;
    transition-duration: 140ms !important;
    transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1) !important;
}

/* The wash comes from the control fill itself; hover only lifts the paper. */
[data-hovered="true"] {
    filter: brightness(1.06);
}
.dark [data-hovered="true"] {
    filter: brightness(1.12);
}
`;


function useWebHoverFeedback() {
    useEffect(() => {
        if (Platform.OS !== "web" || typeof window === "undefined" || typeof document === "undefined") {
            return;
        }

        let styleEl = document.getElementById(WEB_HOVER_STYLE_ID) as HTMLStyleElement | null;
        if (!styleEl) {
            styleEl = document.createElement("style");
            styleEl.id = WEB_HOVER_STYLE_ID;
            document.head.appendChild(styleEl);
        }
        styleEl.textContent = WEB_HOVER_CSS;

        const selector = '[tabindex="0"], [role="button"], button, a[href]';
        let hoveredEl: HTMLElement | null = null;
        let lastTouchTap: { x: number; y: number; time: number } | null = null;
        let touchResetTimer: ReturnType<typeof setTimeout> | null = null;

        const isIgnoredElement = (el: HTMLElement): boolean => {
            const tag = el.tagName.toLowerCase();
            if (tag === "input" || tag === "textarea" || tag === "select") return true;
            if (el.getAttribute("contenteditable") === "true") return true;
            if (el.getAttribute("aria-disabled") === "true" || (el as HTMLButtonElement).disabled) return true;
            if (el.getAttribute("aria-modal") === "true") return true;
            const cls = typeof el.className === "string" ? el.className : "";
            if (
                cls.includes("inset-0") ||
                cls.includes("bg-black/50") ||
                cls.includes("bg-black/55") ||
                cls.includes("bg-black/65")
            ) {
                return true;
            }
            const inlineBg = el.style?.backgroundColor || "";
            if (
                el.style?.position === "absolute" &&
                (cls.includes("bg-black") || inlineBg.includes("rgba(0, 0, 0"))
            ) {
                return true;
            }
            return false;
        };

        const findInteractiveTarget = (start: EventTarget | null): HTMLElement | null => {
            let node = start instanceof HTMLElement ? start : null;
            while (node && node !== document.body && node !== document.documentElement) {
                if (node.matches(selector) && !isIgnoredElement(node)) {
                    return node;
                }
                node = node.parentElement;
            }
            return null;
        };

        const setHovered = (next: HTMLElement | null) => {
            if (hoveredEl === next) return;
            if (hoveredEl) {
                hoveredEl.removeAttribute("data-hovered");
            }
            hoveredEl = next;
            if (hoveredEl) {
                const current = hoveredEl;
                current.setAttribute("data-hovered", "true");
                const clearOnLeave = () => {
                    current.removeAttribute("data-hovered");
                    if (hoveredEl === current) {
                        hoveredEl = null;
                    }
                };
                current.addEventListener("pointerleave", clearOnLeave, { once: true });
                current.addEventListener("mouseleave", clearOnLeave, { once: true });
            }
        };

        const scheduleTouchClear = (delayMs = 150) => {
            if (touchResetTimer) {
                clearTimeout(touchResetTimer);
            }
            touchResetTimer = setTimeout(() => {
                setHovered(null);
            }, delayMs);
        };

        const isSynthesizedPostTapEvent = (clientX: number, clientY: number): boolean => {
            if (!lastTouchTap) return false;
            const elapsed = Date.now() - lastTouchTap.time;
            if (elapsed > 600) {
                lastTouchTap = null;
                return false;
            }
            return Math.hypot(clientX - lastTouchTap.x, clientY - lastTouchTap.y) < 6;
        };

        const updateFromCoords = (clientX: number, clientY: number, fallback: EventTarget | null) => {
            if (hoveredEl && hoveredEl.isConnected) {
                const r = hoveredEl.getBoundingClientRect();
                if (clientX < r.left || clientX > r.right || clientY < r.top || clientY > r.bottom) {
                    hoveredEl.removeAttribute("data-hovered");
                    hoveredEl = null;
                }
            }
            const hit = document.elementFromPoint(clientX, clientY) || fallback;
            setHovered(findInteractiveTarget(hit));
        };

        const onPointerDown = (e: PointerEvent) => {
            if (e.pointerType === "touch") {
                lastTouchTap = { x: e.clientX, y: e.clientY, time: Date.now() };
                setHovered(findInteractiveTarget(e.target));
                scheduleTouchClear(350);
            }
        };

        const onPointerMove = (e: PointerEvent) => {
            if (isSynthesizedPostTapEvent(e.clientX, e.clientY)) {
                return;
            }
            if (touchResetTimer) {
                clearTimeout(touchResetTimer);
                touchResetTimer = null;
            }
            updateFromCoords(e.clientX, e.clientY, e.target);
        };

        const onMouseMove = (e: MouseEvent) => {
            if (isSynthesizedPostTapEvent(e.clientX, e.clientY)) {
                return;
            }
            if (touchResetTimer) {
                clearTimeout(touchResetTimer);
                touchResetTimer = null;
            }
            updateFromCoords(e.clientX, e.clientY, e.target);
        };

        const onPointerOver = (e: PointerEvent) => {
            if (e.pointerType === "touch" || isSynthesizedPostTapEvent(e.clientX, e.clientY)) {
                return;
            }
            setHovered(findInteractiveTarget(e.target));
        };

        const onPointerOut = (e: PointerEvent) => {
            if (!e.relatedTarget) {
                setHovered(null);
            } else {
                setHovered(findInteractiveTarget(e.relatedTarget));
            }
        };

        const onPointerUp = (e: PointerEvent) => {
            if (e.pointerType === "touch") {
                lastTouchTap = { x: e.clientX, y: e.clientY, time: Date.now() };
                scheduleTouchClear(120);
            } else {
                requestAnimationFrame(() => {
                    updateFromCoords(e.clientX, e.clientY, e.target);
                });
            }
        };

        const onTouchStart = (e: TouchEvent) => {
            const t = e.touches?.[0] || e.changedTouches?.[0];
            lastTouchTap = { x: t?.clientX ?? 0, y: t?.clientY ?? 0, time: Date.now() };
            setHovered(findInteractiveTarget(e.target));
            scheduleTouchClear(350);
        };

        const onTouchEnd = (e: TouchEvent) => {
            const t = e.changedTouches?.[0];
            if (t) {
                lastTouchTap = { x: t.clientX, y: t.clientY, time: Date.now() };
            } else if (lastTouchTap) {
                lastTouchTap.time = Date.now();
            }
            scheduleTouchClear(120);
        };

        const onClick = (e: MouseEvent) => {
            const active = document.activeElement as HTMLElement | null;
            if (active && active !== document.body) {
                const tag = active.tagName.toLowerCase();
                if (tag !== "input" && tag !== "textarea" && tag !== "select" && active.getAttribute("contenteditable") !== "true") {
                    active.blur?.();
                }
            }
            if (isSynthesizedPostTapEvent(e.clientX, e.clientY)) {
                scheduleTouchClear(100);
            } else {
                requestAnimationFrame(() => {
                    updateFromCoords(e.clientX, e.clientY, e.target);
                });
            }
        };

        const onPointerCancel = () => {
            setHovered(null);
        };
        const onDocumentLeave = (e: MouseEvent) => {
            if (!e.relatedTarget) {
                setHovered(null);
            }
        };
        const onWindowBlur = () => {
            setHovered(null);
        };

        window.addEventListener("pointerdown", onPointerDown, true);
        window.addEventListener("pointermove", onPointerMove, true);
        window.addEventListener("mousemove", onMouseMove, true);
        window.addEventListener("pointerover", onPointerOver, true);
        window.addEventListener("pointerout", onPointerOut, true);
        window.addEventListener("pointerup", onPointerUp, true);
        window.addEventListener("pointercancel", onPointerCancel, true);
        window.addEventListener("touchstart", onTouchStart, true);
        window.addEventListener("touchend", onTouchEnd, true);
        window.addEventListener("touchcancel", onTouchEnd, true);
        window.addEventListener("click", onClick, true);
        document.addEventListener("mouseout", onDocumentLeave, true);
        window.addEventListener("blur", onWindowBlur);

        return () => {
            if (touchResetTimer) {
                clearTimeout(touchResetTimer);
            }
            setHovered(null);
            window.removeEventListener("pointerdown", onPointerDown, true);
            window.removeEventListener("pointermove", onPointerMove, true);
            window.removeEventListener("mousemove", onMouseMove, true);
            window.removeEventListener("pointerover", onPointerOver, true);
            window.removeEventListener("pointerout", onPointerOut, true);
            window.removeEventListener("pointerup", onPointerUp, true);
            window.removeEventListener("pointercancel", onPointerCancel, true);
            window.removeEventListener("touchstart", onTouchStart, true);
            window.removeEventListener("touchend", onTouchEnd, true);
            window.removeEventListener("touchcancel", onTouchEnd, true);
            window.removeEventListener("click", onClick, true);
            document.removeEventListener("mouseout", onDocumentLeave, true);
            window.removeEventListener("blur", onWindowBlur);
        };
    }, []);
}

export default function RootLayout() {
    useWebHoverFeedback();
    const [dbError, setDbError] = useState<Error | null>(null);
    const [retryKey, setRetryKey] = useState(0);
    const reportedErrorRef = useRef(false);

    const handleDbError = useCallback((err: Error) => {
        if (reportedErrorRef.current) return;
        reportedErrorRef.current = true;
        SplashScreen.hideAsync().catch(() => {});
        setTimeout(() => setDbError(err), 0);
    }, []);

    const handleRetry = useCallback(() => {
        if (Platform.OS === "web" && typeof window !== "undefined") {
            window.location.reload();
            return;
        }
        reportedErrorRef.current = false;
        setDbError(null);
        setRetryKey((k) => k + 1);
    }, []);

    if (dbError) {
        return <DatabaseErrorScreen error={dbError} onRetry={handleRetry} />;
    }

    return (
        <SQLiteProvider
            key={retryKey}
            databaseName="flashcard"
            onInit={initializeDatabase}
            onError={handleDbError}
        >
            <AppSettingsProvider>
                <SyncProvider>
                    <RootContent />
                </SyncProvider>
            </AppSettingsProvider>
        </SQLiteProvider>
    );
}
