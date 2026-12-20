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
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { useAppSettings } from "../db/helpers/app-settings-context";
import { SUPPORTED_LANGUAGES, SupportedLanguage } from "../db/helpers/i18n";
import { controlTokens } from "../constants/theme";

interface SettingsContentProps {
    paddingBottom?: number;
    onOpenAppGuide?: () => void;
    onOpenTutorial?: () => void;
    onOpenCreateCardTutorial?: () => void;
    onOpenFsrsGuide?: () => void;
    onOpenDemoDeck?: () => void;
    onLanguageChange?: (lang: SupportedLanguage) => void;
}

type IconName = React.ComponentProps<typeof MaterialIcons>["name"];

interface HelpGuideItem {
    id: string;
    icon: IconName;
    title: string;
    subtitle: string;
    onPress?: () => void;
}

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
    const tokens = controlTokens(isDark);

    const cardSurface = {
        backgroundColor: tokens.controlFill,
        borderRadius: tokens.controlRadius,
        ...tokens.controlShadow.card
    };
    const raisedSurface = {
        backgroundColor: tokens.controlFillRaise,
        borderRadius: tokens.controlRadius,
        ...tokens.controlShadow.chip
    };
    const rowStyle = {
        borderBottomWidth: 1,
        borderBottomColor: tokens.hairline
    };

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

    const conceptGuideCandidates: HelpGuideItem[] = [
        {
            id: "app_guide",
            icon: "help-outline",
            title: t("settings.app_guide"),
            subtitle: t("settings.app_guide_sub"),
            onPress: onOpenAppGuide
        },
        {
            id: "fsrs_guide",
            icon: "analytics",
            title: t("settings.fsrs_guide"),
            subtitle: t("settings.fsrs_guide_sub"),
            onPress: onOpenFsrsGuide
        }
    ];
    const conceptGuides = conceptGuideCandidates.filter((g) => Boolean(g.onPress));

    const interactiveGuideCandidates: HelpGuideItem[] = [
        {
            id: "spotlight",
            icon: "explore",
            title: t("settings.tutorial"),
            subtitle: t("settings.tutorial_sub"),
            onPress: onOpenTutorial
        },
        {
            id: "create_card",
            icon: "edit",
            title: t("settings.create_card_tutorial"),
            subtitle: t("settings.create_card_tutorial_sub"),
            onPress: onOpenCreateCardTutorial
        },
        {
            id: "demo_deck",
            icon: "menu-book",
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

    const renderRow = (
        icon: IconName,
        label: string,
        subtitle: string,
        onPress: () => void,
        options?: { badge?: string; isLast?: boolean }
    ) => (
        <TouchableOpacity
            activeOpacity={0.7}
            onPress={onPress}
            accessibilityRole="button"
            accessibilityLabel={label}
            style={options?.isLast ? undefined : rowStyle}
            className="min-h-[56px] flex-row items-center gap-3.5 px-4 py-3.5"
        >
            <MaterialIcons name={icon} size={20} color={tokens.secondaryText} />
            <View className="flex-1 pr-2">
                <Text style={{ color: tokens.emphasisText }} className="text-[15px] font-medium">
                    {label}
                </Text>
                {subtitle ? (
                    <Text style={{ color: tokens.secondaryText }} className="text-[13px] mt-0.5">
                        {subtitle}
                    </Text>
                ) : null}
            </View>
            {options?.badge ? (
                <Text style={{ color: tokens.highlight }} className="text-[13px] font-bold mr-1">
                    {options.badge}
                </Text>
            ) : null}
            <MaterialIcons name="chevron-right" size={18} color={tokens.secondaryText} />
        </TouchableOpacity>
    );

    const renderModalPanel = (children: React.ReactNode) => (
        <View
            accessibilityViewIsModal
            style={{
                width: "100%",
                maxWidth: 420,
                maxHeight: "88%",
                backgroundColor: tokens.controlFill,
                borderRadius: tokens.controlRadius,
                ...tokens.controlShadow.card
            }}
            className="p-6"
        >
            {children}
        </View>
    );

    const renderPanelHeader = (
        icon: IconName,
        title: string,
        onClose: () => void,
        closeLabel: string
    ) => (
        <>
            <View className="flex-row justify-between items-center pb-3">
                <View className="flex-row items-center gap-2.5 flex-1 pr-2">
                    <MaterialIcons name={icon} size={18} color={tokens.highlight} />
                    <Text style={{ color: tokens.title }} className="text-[20px] font-bold flex-1" numberOfLines={2}>
                        {title}
                    </Text>
                </View>
                <TouchableOpacity
                    activeOpacity={0.6}
                    onPress={onClose}
                    accessibilityRole="button"
                    accessibilityLabel={closeLabel}
                    style={{ width: 44, height: 44, marginRight: -8, alignItems: "center", justifyContent: "center" }}
                >
                    <MaterialIcons name="close" size={22} color={tokens.primaryText} />
                </TouchableOpacity>
            </View>
            <View style={{ height: 1, backgroundColor: tokens.hairline }} className="mb-3" />
        </>
    );

    const renderGuideRow = (guide: HelpGuideItem, isLast: boolean) => (
        <TouchableOpacity
            key={guide.id}
            activeOpacity={0.7}
            onPress={() => handleTriggerGuide(guide.onPress)}
            accessibilityRole="button"
            style={isLast ? undefined : rowStyle}
            className="min-h-[56px] flex-row items-center gap-3.5 px-4 py-3.5"
        >
            <MaterialIcons name={guide.icon} size={20} color={tokens.secondaryText} />
            <View className="flex-1 pr-2">
                <Text style={{ color: tokens.emphasisText }} className="text-[15px] font-medium">
                    {guide.title}
                </Text>
                <Text style={{ color: tokens.secondaryText }} className="text-[13px] mt-0.5 leading-4">
                    {guide.subtitle}
                </Text>
            </View>
            <MaterialIcons name="chevron-right" size={18} color={tokens.secondaryText} />
        </TouchableOpacity>
    );

    return (
        <>
            <ScrollView
                className="flex-1 px-6 pt-5"
                contentContainerStyle={{ paddingBottom }}
                showsVerticalScrollIndicator={false}
            >
                <View style={cardSurface} className="overflow-hidden">
                    {renderRow(
                        "person",
                        t("settings.profile_accounts"),
                        t("settings.profile_sub"),
                        () => router.push("/settings/profile" as any)
                    )}
                    {renderRow(
                        "public",
                        t("settings.interface_language"),
                        `${currentLanguageOption.nativeName} (${currentLanguageOption.englishName})`,
                        () => setIsLanguageModalVisible(true),
                        { badge: currentLanguageOption.shortLabel }
                    )}
                    {renderRow(
                        "school",
                        t("settings.learning_setting"),
                        t("settings.learning_sub"),
                        () => router.push("/settings/learning" as any)
                    )}
                    {renderRow(
                        "notifications",
                        t("settings.notifications_goals"),
                        t("settings.notifications_sub"),
                        () => router.push("/settings/notifications" as any)
                    )}
                    {renderRow(
                        "contrast",
                        t("settings.appearance"),
                        t("settings.appearance_sub"),
                        () => router.push("/settings/appearance" as any)
                    )}
                    {renderRow(
                        "sync",
                        t("settings.synchronization"),
                        t("settings.sync_sub"),
                        () => router.push("/settings/sync" as any),
                        { isLast: !hasAnyHelpGuide }
                    )}
                    {hasAnyHelpGuide
                        ? renderRow(
                              "support",
                              t("settings.help_center"),
                              t("settings.help_center_sub"),
                              () => setIsHelpModalVisible(true),
                              { isLast: true }
                          )
                        : null}
                </View>
            </ScrollView>

            <Modal
                visible={isLanguageModalVisible}
                transparent
                animationType="fade"
                statusBarTranslucent
                onRequestClose={() => setIsLanguageModalVisible(false)}
            >
                <View className="flex-1 bg-black/50 justify-center items-center px-5 py-6">
                    <Pressable
                        className="absolute inset-0"
                        onPress={() => setIsLanguageModalVisible(false)}
                        accessible={false}
                    />
                    {renderModalPanel(
                        <>
                            {renderPanelHeader(
                                "public",
                                t("settings.select_language_title"),
                                () => setIsLanguageModalVisible(false),
                                t("settings.close")
                            )}
                            <ScrollView showsVerticalScrollIndicator={false}>
                                <View className="gap-2">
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
                                                style={{
                                                    backgroundColor: isSelected
                                                        ? tokens.controlFillSelected
                                                        : tokens.controlFillRaise,
                                                    borderRadius: tokens.controlRadius
                                                }}
                                                className="min-h-[56px] flex-row items-center justify-between px-4 py-3"
                                            >
                                                <View className="flex-row items-center gap-3 flex-1">
                                                    <View
                                                        style={{
                                                            minWidth: 36,
                                                            backgroundColor: isSelected
                                                                ? tokens.highlight
                                                                : tokens.controlFill,
                                                            borderRadius: tokens.controlRadius
                                                        }}
                                                        className="h-9 px-2 items-center justify-center"
                                                    >
                                                        <Text
                                                            style={{ color: isSelected ? tokens.highlightInk : tokens.secondaryText }}
                                                            className="text-[13px] font-bold"
                                                        >
                                                            {lang.shortLabel}
                                                        </Text>
                                                    </View>
                                                    <View className="flex-1">
                                                        <Text
                                                            style={{ color: isSelected ? tokens.title : tokens.emphasisText }}
                                                            className="text-[15px] font-bold"
                                                        >
                                                            {lang.nativeName}
                                                        </Text>
                                                        <Text style={{ color: tokens.secondaryText }} className="text-[13px] mt-0.5">
                                                            {lang.englishName}
                                                        </Text>
                                                    </View>
                                                </View>
                                                <MaterialIcons
                                                    name={isSelected ? "check-circle" : "radio-button-unchecked"}
                                                    size={22}
                                                    color={isSelected ? tokens.highlight : tokens.mutedText}
                                                />
                                            </TouchableOpacity>
                                        );
                                    })}
                                </View>
                            </ScrollView>
                        </>
                    )}
                </View>
            </Modal>

            <Modal
                visible={isHelpModalVisible}
                transparent
                animationType="fade"
                statusBarTranslucent
                onRequestClose={() => setIsHelpModalVisible(false)}
            >
                <View className="flex-1 bg-black/50 justify-center items-center px-5 py-6">
                    <Pressable
                        className="absolute inset-0"
                        onPress={() => setIsHelpModalVisible(false)}
                        accessibilityLabel={t("settings.a11y_close_help")}
                        accessible={false}
                    />
                    {renderModalPanel(
                        <>
                            {renderPanelHeader(
                                "support",
                                t("settings.help_center"),
                                () => setIsHelpModalVisible(false),
                                t("settings.a11y_close_help")
                            )}
                            <ScrollView showsVerticalScrollIndicator={false} bounces={false}>
                                {conceptGuides.length > 0 && (
                                    <View className="mb-5">
                                        <Text style={{ color: tokens.secondaryText }} className="text-[13px] font-bold mb-2">
                                            {t("settings.help_section_concepts")}
                                        </Text>
                                        <View style={raisedSurface} className="overflow-hidden">
                                            {conceptGuides.map((guide, idx) =>
                                                renderGuideRow(guide, idx === conceptGuides.length - 1)
                                            )}
                                        </View>
                                    </View>
                                )}
                                {interactiveGuides.length > 0 && (
                                    <View>
                                        <Text style={{ color: tokens.secondaryText }} className="text-[13px] font-bold mb-2">
                                            {t("settings.help_section_interactive")}
                                        </Text>
                                        <View style={raisedSurface} className="overflow-hidden">
                                            {interactiveGuides.map((guide, idx) =>
                                                renderGuideRow(guide, idx === interactiveGuides.length - 1)
                                            )}
                                        </View>
                                    </View>
                                )}
                            </ScrollView>
                        </>
                    )}
                </View>
            </Modal>
        </>
    );
};
