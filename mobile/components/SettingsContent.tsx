import React, { useState } from "react";
import {
    View,
    Text,
    TouchableOpacity,
    ScrollView,
    Modal,
    Pressable
} from "react-native";
import { useRouter } from "expo-router";
import { useColorScheme } from "nativewind";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useAppSettings } from "../db/helpers/app-settings-context";
import { SUPPORTED_LANGUAGES, SupportedLanguage } from "../db/helpers/i18n";

interface SettingsContentProps {
    paddingBottom?: number;
    onOpenAppGuide?: () => void;
    onOpenTutorial?: () => void;
    onOpenCreateCardTutorial?: () => void;
    onOpenFsrsGuide?: () => void;
    onOpenDemoDeck?: () => void;
    onLanguageChange?: (lang: SupportedLanguage) => void;
}

type IoniconName = React.ComponentProps<typeof Ionicons>["name"];

interface SettingsRowProps {
    icon: IoniconName;
    label: string;
    subtitle?: string;
    rightBadge?: string;
    onPress: () => void;
    isLast?: boolean;
}

const SettingsRow: React.FC<SettingsRowProps> = ({
    icon,
    label,
    subtitle,
    rightBadge,
    onPress,
    isLast
}) => (
    <TouchableOpacity
        activeOpacity={0.7}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={label}
        className={`flex-row items-center gap-3.5 px-4 py-4 ${
            isLast ? "" : "border-b border-gray-200 dark:border-gray-700"
        }`}
    >
        <Ionicons name={icon} size={20} color="#8E8496" />
        <View className="flex-1 pr-2">
            <Text className="text-gray-800 dark:text-gray-100 text-base font-medium">{label}</Text>
            {subtitle ? (
                <Text className="text-gray-500 dark:text-gray-400 text-sm mt-0.5">{subtitle}</Text>
            ) : null}
        </View>
        {rightBadge ? (
            <View className="px-2.5 py-1 rounded-lg bg-primary-50 dark:bg-primary-950/70 border border-primary-200 dark:border-primary-800 mr-1">
                <Text className="text-xs font-bold text-primary-800 dark:text-primary-300">
                    {rightBadge}
                </Text>
            </View>
        ) : null}
        <Ionicons name="chevron-forward" size={18} color="#B4ACBE" />
    </TouchableOpacity>
);

export const SettingsContent: React.FC<SettingsContentProps> = ({
    paddingBottom = 110,
    onOpenAppGuide,
    onOpenTutorial,
    onOpenCreateCardTutorial,
    onOpenFsrsGuide,
    onOpenDemoDeck,
    onLanguageChange
}) => {
    const router = useRouter();
    const { settings, updateSettings, t } = useAppSettings();
    const { colorScheme } = useColorScheme();
    const isDark = colorScheme === "dark";
    const primaryIconColor = isDark ? "#B7A8C6" : "#5F4F73";

    const [isLanguageModalVisible, setIsLanguageModalVisible] = useState(false);
    const [isHelpModalVisible, setIsHelpModalVisible] = useState(false);

    const currentLanguageOption =
        SUPPORTED_LANGUAGES.find((l) => l.code === settings.language) ?? SUPPORTED_LANGUAGES[0];

    const hasAnyHelpGuide = Boolean(
        onOpenAppGuide ||
        onOpenTutorial ||
        onOpenCreateCardTutorial ||
        onOpenFsrsGuide ||
        onOpenDemoDeck
    );

    interface HelpGuideItem {
        id: string;
        icon: IoniconName;
        title: string;
        subtitle: string;
        onPress?: () => void;
    }

    const conceptGuideCandidates: HelpGuideItem[] = [
        {
            id: "app_guide",
            icon: "help-circle-outline",
            title: t("settings.app_guide"),
            subtitle: t("settings.app_guide_sub"),
            onPress: onOpenAppGuide
        },
        {
            id: "fsrs_guide",
            icon: "analytics-outline",
            title: t("settings.fsrs_guide"),
            subtitle: t("settings.fsrs_guide_sub"),
            onPress: onOpenFsrsGuide
        }
    ];
    const conceptGuides = conceptGuideCandidates.filter((g) => Boolean(g.onPress));

    const interactiveGuideCandidates: HelpGuideItem[] = [
        {
            id: "spotlight",
            icon: "compass-outline",
            title: t("settings.tutorial"),
            subtitle: t("settings.tutorial_sub"),
            onPress: onOpenTutorial
        },
        {
            id: "create_card",
            icon: "create-outline",
            title: t("settings.create_card_tutorial"),
            subtitle: t("settings.create_card_tutorial_sub"),
            onPress: onOpenCreateCardTutorial
        },
        {
            id: "demo_deck",
            icon: "book-outline",
            title: t("settings.tutorial_deck"),
            subtitle: t("settings.tutorial_deck_sub"),
            onPress: onOpenDemoDeck
        }
    ];
    const interactiveGuides = interactiveGuideCandidates.filter((g) => Boolean(g.onPress));

    const handleTriggerGuide = (callback?: () => void) => {
        setIsHelpModalVisible(false);
        if (callback) {
            setTimeout(() => {
                callback();
            }, 120);
        }
    };

    return (
        <>
            <ScrollView
                className="flex-1 px-6 pt-6"
                contentContainerStyle={{ paddingBottom }}
                showsVerticalScrollIndicator={false}
            >
                <View className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden">
                    <SettingsRow
                        icon="person-outline"
                        label={t("settings.profile_accounts")}
                        subtitle={t("settings.profile_sub")}
                        onPress={() => router.push("/settings/profile" as any)}
                    />

                    <SettingsRow
                        icon="globe-outline"
                        label={t("settings.interface_language")}
                        subtitle={`${currentLanguageOption.nativeName} (${currentLanguageOption.englishName})`}
                        rightBadge={currentLanguageOption.shortLabel}
                        onPress={() => setIsLanguageModalVisible(true)}
                    />

                    <SettingsRow
                        icon="albums-outline"
                        label={t("settings.learning_setting")}
                        subtitle={t("settings.learning_sub")}
                        onPress={() => router.push("/settings/learning" as any)}
                    />

                    <SettingsRow
                        icon="notifications-outline"
                        label={t("settings.notifications_goals")}
                        subtitle={t("settings.notifications_sub")}
                        onPress={() => router.push("/settings/notifications" as any)}
                    />

                    <SettingsRow
                        icon="contrast-outline"
                        label={t("settings.appearance")}
                        subtitle={t("settings.appearance_sub")}
                        onPress={() => router.push("/settings/appearance" as any)}
                    />

                    <SettingsRow
                        icon="sync-outline"
                        label={t("settings.synchronization")}
                        subtitle={t("settings.sync_sub")}
                        onPress={() => router.push("/settings/sync" as any)}
                        isLast={!hasAnyHelpGuide}
                    />

                    {hasAnyHelpGuide && (
                        <SettingsRow
                            icon="help-buoy-outline"
                            label={t("settings.help_center")}
                            subtitle={t("settings.help_center_sub")}
                            onPress={() => setIsHelpModalVisible(true)}
                            isLast
                        />
                    )}
                </View>
            </ScrollView>

            {/* Interface Language Picker Modal */}
            <Modal
                visible={isLanguageModalVisible}
                transparent
                animationType="fade"
                statusBarTranslucent
                onRequestClose={() => setIsLanguageModalVisible(false)}
            >
                <View className="flex-1 bg-black/55 justify-center items-center px-5 py-6">
                    <Pressable
                        className="absolute inset-0"
                        onPress={() => setIsLanguageModalVisible(false)}
                    />

                    <View
                        accessibilityViewIsModal
                        className="w-full max-w-sm bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-700 overflow-hidden"
                        style={{
                            shadowColor: "#000",
                            shadowOpacity: isDark ? 0.55 : 0.2,
                            shadowRadius: 32,
                            shadowOffset: { width: 0, height: 14 },
                            elevation: 20
                        }}
                    >
                        <View className="px-5 pt-4 pb-3 border-b border-gray-200 dark:border-gray-700 flex-row items-center justify-between">
                            <View className="flex-row items-center gap-2.5 flex-1">
                                <View className="w-8 h-8 rounded-lg bg-primary-50 dark:bg-primary-950/70 border border-primary-200 dark:border-primary-900 items-center justify-center">
                                    <Ionicons name="globe-outline" size={18} color={primaryIconColor} />
                                </View>
                                <Text className="text-base font-bold text-gray-900 dark:text-gray-100 flex-1" numberOfLines={1}>
                                    {t("settings.select_language_title")}
                                </Text>
                            </View>
                            <TouchableOpacity
                                activeOpacity={0.75}
                                onPress={() => setIsLanguageModalVisible(false)}
                                hitSlop={8}
                                accessibilityRole="button"
                                className="w-8 h-8 rounded-lg items-center justify-center"
                            >
                                <Ionicons name="close" size={20} color={isDark ? "#B4ACBE" : "#655C74"} />
                            </TouchableOpacity>
                        </View>

                        <View className="p-4 gap-2">
                            {SUPPORTED_LANGUAGES.map((lang) => {
                                const isSelected = settings.language === lang.code;
                                return (
                                    <TouchableOpacity
                                        key={lang.code}
                                        activeOpacity={0.75}
                                        accessibilityRole="radio"
                                        accessibilityState={{ selected: isSelected }}
                                        onPress={() => {
                                            updateSettings({ language: lang.code });
                                            setIsLanguageModalVisible(false);
                                            onLanguageChange?.(lang.code);
                                        }}
                                        className={`flex-row items-center justify-between px-4 py-3.5 rounded-xl border ${
                                            isSelected
                                                ? "bg-primary-50 dark:bg-primary-950/60 border-primary-300 dark:border-primary-800"
                                                : "bg-gray-50 dark:bg-gray-800/70 border-gray-200 dark:border-gray-700"
                                        }`}
                                    >
                                        <View className="flex-row items-center gap-3 flex-1">
                                            <View
                                                className={`w-9 h-9 rounded-lg items-center justify-center border ${
                                                    isSelected
                                                        ? "bg-primary-800 dark:bg-primary-600 border-primary-800 dark:border-primary-500"
                                                        : "bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-700"
                                                }`}
                                            >
                                                <Text
                                                    className={`text-xs font-bold ${
                                                        isSelected ? "text-white" : "text-gray-700 dark:text-gray-300"
                                                    }`}
                                                >
                                                    {lang.shortLabel}
                                                </Text>
                                            </View>
                                            <View className="flex-1">
                                                <Text
                                                    className={`text-sm font-bold ${
                                                        isSelected
                                                            ? "text-primary-900 dark:text-primary-200"
                                                            : "text-gray-800 dark:text-gray-100"
                                                    }`}
                                                >
                                                    {lang.nativeName}
                                                </Text>
                                                <Text className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                                                    {lang.englishName}
                                                </Text>
                                            </View>
                                        </View>
                                        <Ionicons
                                            name={isSelected ? "checkmark-circle" : "ellipse-outline"}
                                            size={22}
                                            color={isSelected ? primaryIconColor : isDark ? "#655C74" : "#B4ACBE"}
                                        />
                                    </TouchableOpacity>
                                );
                            })}
                        </View>
                    </View>
                </View>
            </Modal>

            {/* Consolidated Help & Guides Modal */}
            <Modal
                visible={isHelpModalVisible}
                transparent
                animationType="fade"
                statusBarTranslucent
                onRequestClose={() => setIsHelpModalVisible(false)}
            >
                <View className="flex-1 bg-black/55 justify-center items-center px-5 py-6">
                    <Pressable
                        className="absolute inset-0"
                        onPress={() => setIsHelpModalVisible(false)}
                        accessibilityLabel={t("settings.a11y_close_help")}
                    />

                    <View
                        accessibilityViewIsModal
                        className="w-full max-w-md bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-700 overflow-hidden"
                        style={{
                            maxHeight: "88%",
                            shadowColor: "#000",
                            shadowOpacity: isDark ? 0.55 : 0.2,
                            shadowRadius: 32,
                            shadowOffset: { width: 0, height: 14 },
                            elevation: 20
                        }}
                    >
                        <View className="px-5 pt-4 pb-3 border-b border-gray-200 dark:border-gray-700 flex-row items-center justify-between gap-2">
                            <View className="flex-row items-center gap-2.5 flex-1">
                                <View className="w-8 h-8 rounded-lg bg-primary-50 dark:bg-primary-950/70 border border-primary-200 dark:border-primary-900 items-center justify-center">
                                    <Ionicons name="help-buoy-outline" size={18} color={primaryIconColor} />
                                </View>
                                <Text className="text-base font-bold text-gray-900 dark:text-gray-100 flex-1" numberOfLines={1}>
                                    {t("settings.help_center")}
                                </Text>
                            </View>
                            <TouchableOpacity
                                activeOpacity={0.75}
                                onPress={() => setIsHelpModalVisible(false)}
                                hitSlop={8}
                                accessibilityRole="button"
                                accessibilityLabel={t("settings.a11y_close_help")}
                                className="w-8 h-8 rounded-lg items-center justify-center"
                            >
                                <Ionicons name="close" size={20} color={isDark ? "#B4ACBE" : "#655C74"} />
                            </TouchableOpacity>
                        </View>

                        <ScrollView
                            showsVerticalScrollIndicator={false}
                            bounces={false}
                            contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 20 }}
                        >
                            {conceptGuides.length > 0 && (
                                <View className="mb-5">
                                    <Text className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-2.5">
                                        {t("settings.help_section_concepts")}
                                    </Text>
                                    <View className="bg-gray-50 dark:bg-gray-800/70 rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden">
                                        {conceptGuides.map((guide, idx) => (
                                            <TouchableOpacity
                                                key={guide.id}
                                                activeOpacity={0.75}
                                                onPress={() => handleTriggerGuide(guide.onPress)}
                                                accessibilityRole="button"
                                                className={`flex-row items-center gap-3.5 px-4 py-3.5 ${
                                                    idx === conceptGuides.length - 1
                                                        ? ""
                                                        : "border-b border-gray-200 dark:border-gray-700"
                                                }`}
                                            >
                                                <View className="w-9 h-9 rounded-lg bg-primary-50 dark:bg-primary-950/70 border border-primary-200 dark:border-primary-900 items-center justify-center">
                                                    <Ionicons name={guide.icon} size={18} color={primaryIconColor} />
                                                </View>
                                                <View className="flex-1 pr-2">
                                                    <Text className="text-sm font-bold text-gray-800 dark:text-gray-100">
                                                        {guide.title}
                                                    </Text>
                                                    <Text className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 leading-4">
                                                        {guide.subtitle}
                                                    </Text>
                                                </View>
                                                <Ionicons name="chevron-forward" size={18} color="#B4ACBE" />
                                            </TouchableOpacity>
                                        ))}
                                    </View>
                                </View>
                            )}

                            {interactiveGuides.length > 0 && (
                                <View>
                                    <Text className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-2.5">
                                        {t("settings.help_section_interactive")}
                                    </Text>
                                    <View className="bg-gray-50 dark:bg-gray-800/70 rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden">
                                        {interactiveGuides.map((guide, idx) => (
                                            <TouchableOpacity
                                                key={guide.id}
                                                activeOpacity={0.75}
                                                onPress={() => handleTriggerGuide(guide.onPress)}
                                                accessibilityRole="button"
                                                className={`flex-row items-center gap-3.5 px-4 py-3.5 ${
                                                    idx === interactiveGuides.length - 1
                                                        ? ""
                                                        : "border-b border-gray-200 dark:border-gray-700"
                                                }`}
                                            >
                                                <View className="w-9 h-9 rounded-lg bg-primary-50 dark:bg-primary-950/70 border border-primary-200 dark:border-primary-900 items-center justify-center">
                                                    <Ionicons name={guide.icon} size={18} color={primaryIconColor} />
                                                </View>
                                                <View className="flex-1 pr-2">
                                                    <Text className="text-sm font-bold text-gray-800 dark:text-gray-100">
                                                        {guide.title}
                                                    </Text>
                                                    <Text className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 leading-4">
                                                        {guide.subtitle}
                                                    </Text>
                                                </View>
                                                <Ionicons name="chevron-forward" size={18} color="#B4ACBE" />
                                            </TouchableOpacity>
                                        ))}
                                    </View>
                                </View>
                            )}
                        </ScrollView>
                    </View>
                </View>
            </Modal>
        </>
    );
};
