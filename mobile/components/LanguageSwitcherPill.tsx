import React, {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState
} from "react";
import { View, Text, TouchableOpacity, Pressable, useWindowDimensions } from "react-native";
import { useColorScheme } from "nativewind";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { useAppSettings } from "../db/helpers/app-settings-context";
import { SUPPORTED_LANGUAGES, SupportedLanguage } from "../db/helpers/i18n";

interface AnchorRect {
    x: number;
    y: number;
    width: number;
    height: number;
}

interface HostMenuState {
    rect: AnchorRect;
    onLanguageChange?: (lang: SupportedLanguage) => void;
}

interface LanguageSwitcherContextValue {
    isOpen: boolean;
    openMenu: (rect: AnchorRect, onLanguageChange?: (lang: SupportedLanguage) => void) => void;
    closeMenu: () => void;
}

const LanguageSwitcherContext = createContext<LanguageSwitcherContextValue | null>(null);

function measureAnchorNode(node: View | null): Promise<AnchorRect | null> {
    if (!node) return Promise.resolve(null);

    return new Promise((resolve) => {
        const tryDomRect = (): AnchorRect | null => {
            const webNode = node as unknown as { getBoundingClientRect?: () => DOMRect };
            if (typeof webNode.getBoundingClientRect === "function") {
                const domRect = webNode.getBoundingClientRect();
                if (domRect && domRect.width > 0 && domRect.height > 0) {
                    return {
                        x: domRect.left,
                        y: domRect.top,
                        width: domRect.width,
                        height: domRect.height
                    };
                }
            }
            return null;
        };

        if (typeof node.measureInWindow === "function") {
            node.measureInWindow((x, y, width, height) => {
                if (width > 0 && height > 0 && Number.isFinite(x) && Number.isFinite(y)) {
                    resolve({ x, y, width, height });
                } else {
                    resolve(tryDomRect());
                }
            });
            return;
        }

        resolve(tryDomRect());
    });
}

const LanguageDropdownList: React.FC<{
    onSelect: (code: SupportedLanguage) => void;
}> = ({ onSelect }) => {
    const { settings } = useAppSettings();
    const { colorScheme } = useColorScheme();
    const isDark = colorScheme === "dark";
    const primaryIconColor = isDark ? "#B7A8C6" : "#5F4F73";

    return (
        <>
            {SUPPORTED_LANGUAGES.map((item) => {
                const active = item.code === settings.language;
                return (
                    <TouchableOpacity
                        key={item.code}
                        activeOpacity={0.75}
                        onPress={() => onSelect(item.code)}
                        accessibilityRole="menuitem"
                        accessibilityState={{ selected: active }}
                        className={`flex-row items-center justify-between px-2.5 py-2 rounded-lg ${
                            active ? "bg-primary-50 dark:bg-primary-950/70" : ""
                        }`}
                    >
                        <View className="flex-row items-center gap-2 flex-1 pr-1">
                            <View
                                className={`w-6 h-6 rounded-md items-center justify-center ${
                                    active
                                        ? "bg-primary-800 dark:bg-primary-600"
                                        : "bg-gray-100 dark:bg-gray-800"
                                }`}
                            >
                                <Text
                                    className={`text-[10px] font-bold ${
                                        active ? "text-white" : "text-gray-600 dark:text-gray-300"
                                    }`}
                                >
                                    {item.shortLabel}
                                </Text>
                            </View>
                            <Text
                                className={`text-xs font-bold flex-1 ${
                                    active
                                        ? "text-primary-900 dark:text-primary-200"
                                        : "text-gray-700 dark:text-gray-200"
                                }`}
                                numberOfLines={1}
                            >
                                {item.nativeName}
                            </Text>
                        </View>
                        {active && (
                            <MaterialIcons name="check" size={15} color={primaryIconColor} />
                        )}
                    </TouchableOpacity>
                );
            })}
        </>
    );
};

interface LanguageSwitcherHostProps {
    children: React.ReactNode;
    resetKey?: string | number | boolean;
}

export const LanguageSwitcherHost: React.FC<LanguageSwitcherHostProps> = ({
    children,
    resetKey
}) => {
    const { settings, updateSettings } = useAppSettings();
    const { colorScheme } = useColorScheme();
    const isDark = colorScheme === "dark";
    const { width: windowWidth, height: windowHeight } = useWindowDimensions();
    const [menuState, setMenuState] = useState<HostMenuState | null>(null);

    useEffect(() => {
        setMenuState(null);
    }, [resetKey]);

    const openMenu = useCallback(
        (rect: AnchorRect, onLanguageChange?: (lang: SupportedLanguage) => void) => {
            setMenuState({ rect, onLanguageChange });
        },
        []
    );

    const closeMenu = useCallback(() => {
        setMenuState(null);
    }, []);

    const handleSelectFromHost = useCallback(
        (code: SupportedLanguage) => {
            const cb = menuState?.onLanguageChange;
            setMenuState(null);
            if (settings.language !== code) {
                updateSettings({ language: code });
            }
            cb?.(code);
        },
        [menuState, settings.language, updateSettings]
    );

    const contextValue = useMemo<LanguageSwitcherContextValue>(
        () => ({
            isOpen: Boolean(menuState),
            openMenu,
            closeMenu
        }),
        [menuState, openMenu, closeMenu]
    );

    const menuTop = menuState
        ? Math.min(Math.max(12, menuState.rect.y + menuState.rect.height + 6), Math.max(12, windowHeight - 250))
        : 0;
    const menuRight = menuState
        ? Math.max(12, windowWidth - (menuState.rect.x + menuState.rect.width))
        : 12;

    return (
        <LanguageSwitcherContext.Provider value={contextValue}>
            <View className="flex-1" collapsable={false}>
                {children}
                {menuState && (
                    <>
                        <Pressable
                            className="absolute inset-0 bg-transparent"
                            style={{ zIndex: 999 }}
                            onPress={closeMenu}
                            accessibilityRole="button"
                            accessibilityLabel="Close language selector"
                        />
                        <View
                            style={{
                                position: "absolute",
                                top: menuTop,
                                right: menuRight,
                                width: 180,
                                zIndex: 1000,
                                shadowColor: "#000",
                                shadowOpacity: isDark ? 0.55 : 0.18,
                                shadowRadius: 16,
                                shadowOffset: { width: 0, height: 8 },
                                elevation: 24
                            }}
                            className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 p-1.5"
                        >
                            <LanguageDropdownList onSelect={handleSelectFromHost} />
                        </View>
                    </>
                )}
            </View>
        </LanguageSwitcherContext.Provider>
    );
};

interface LanguageSwitcherPillProps {
    onLanguageChange?: (lang: SupportedLanguage) => void;
}

export const LanguageSwitcherPill: React.FC<LanguageSwitcherPillProps> = ({
    onLanguageChange
}) => {
    const { settings, updateSettings } = useAppSettings();
    const { colorScheme } = useColorScheme();
    const isDark = colorScheme === "dark";
    const primaryIconColor = isDark ? "#B7A8C6" : "#5F4F73";
    const host = useContext(LanguageSwitcherContext);
    const pillRef = useRef<View>(null);
    const [inlineOpen, setInlineOpen] = useState(false);

    const currentLang =
        SUPPORTED_LANGUAGES.find((l) => l.code === settings.language) ?? SUPPORTED_LANGUAGES[0];

    const isOpen = host ? host.isOpen : inlineOpen;

    const handleToggle = async () => {
        if (!host) {
            setInlineOpen((prev) => !prev);
            return;
        }
        if (host.isOpen) {
            host.closeMenu();
            return;
        }
        const rect = await measureAnchorNode(pillRef.current);
        if (rect) {
            host.openMenu(rect, onLanguageChange);
        } else {
            setInlineOpen((prev) => !prev);
        }
    };

    const handleSelectInline = (code: SupportedLanguage) => {
        setInlineOpen(false);
        if (settings.language !== code) {
            updateSettings({ language: code });
        }
        onLanguageChange?.(code);
    };

    return (
        <View ref={pillRef} collapsable={false} style={{ position: "relative", zIndex: 60 }}>
            <TouchableOpacity
                activeOpacity={0.75}
                onPress={handleToggle}
                accessibilityRole="button"
                accessibilityState={{ expanded: isOpen }}
                className="flex-row items-center gap-1 px-2.5 py-1.5 rounded-lg bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700"
            >
                <MaterialIcons name="public" size={14} color={primaryIconColor} />
                <Text className="text-xs font-bold text-primary-800 dark:text-primary-300">
                    {currentLang.shortLabel}
                </Text>
                <MaterialIcons
                    name={isOpen ? "expand-less" : "expand-more"}
                    size={12}
                    color={isDark ? "#9A90A8" : "#655C74"}
                />
            </TouchableOpacity>

            {inlineOpen && (
                <View
                    style={{
                        position: "absolute",
                        top: 36,
                        right: 0,
                        width: 176,
                        zIndex: 100,
                        shadowColor: "#000",
                        shadowOpacity: isDark ? 0.55 : 0.18,
                        shadowRadius: 16,
                        shadowOffset: { width: 0, height: 8 },
                        elevation: 24
                    }}
                    className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 p-1.5"
                >
                    <LanguageDropdownList onSelect={handleSelectInline} />
                </View>
            )}
        </View>
    );
};
