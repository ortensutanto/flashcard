import React from "react";
import {
    View,
    Text,
    Modal,
    TouchableOpacity,
    ScrollView,
    Pressable
} from "react-native";
import { useColorScheme } from "nativewind";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { useAppSettings } from "../db/helpers/app-settings-context";
import { controlTokens } from "../constants/theme";
import { LanguageSwitcherHost, LanguageSwitcherPill } from "./LanguageSwitcherPill";

interface AppGuideModalProps {
    visible: boolean;
    onClose: () => void;
    onStartSpotlightTour?: () => void;
    onOpenFsrsGuide?: () => void;
    onOpenDemoDeck?: () => void;
}

type IconName = React.ComponentProps<typeof MaterialIcons>["name"];

export const AppGuideModal: React.FC<AppGuideModalProps> = ({
    visible,
    onClose,
    onStartSpotlightTour,
    onOpenFsrsGuide,
    onOpenDemoDeck
}) => {
    const { t } = useAppSettings();
    const { colorScheme } = useColorScheme();
    const isDark = colorScheme === "dark";
    const tokens = controlTokens(isDark);

    if (!visible) {
        return null;
    }

    const steps: { id: string; title: string; desc: string }[] = [
        {
            id: "step1",
            title: t("app_guide.step1_title"),
            desc: t("app_guide.step1_desc")
        },
        {
            id: "step2",
            title: t("app_guide.step2_title"),
            desc: t("app_guide.step2_desc")
        },
        {
            id: "step3",
            title: t("app_guide.step3_title"),
            desc: t("app_guide.step3_desc")
        },
        {
            id: "step4",
            title: t("app_guide.step4_title"),
            desc: t("app_guide.step4_desc")
        }
    ];

    const shortcutCandidates: { id: string; icon: IconName; label: string; onPress?: () => void }[] = [
        { id: "spotlight", icon: "explore", label: t("app_guide.btn_spotlight"), onPress: onStartSpotlightTour },
        { id: "fsrs", icon: "analytics", label: t("app_guide.btn_fsrs"), onPress: onOpenFsrsGuide },
        { id: "demo", icon: "menu-book", label: t("app_guide.btn_demo_deck"), onPress: onOpenDemoDeck }
    ];
    const shortcuts = shortcutCandidates.filter((item) => Boolean(item.onPress));

    return (
        <Modal
            visible={visible}
            transparent
            animationType="fade"
            statusBarTranslucent
            onRequestClose={onClose}
        >
            <LanguageSwitcherHost resetKey={visible}>
                <View className="flex-1 bg-black/50 justify-center items-center px-5 py-6">
                    <Pressable
                        className="absolute inset-0"
                        onPress={onClose}
                        accessibilityLabel={t("app_guide.a11y_close")}
                    />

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
                    >
                        <View
                            style={{ zIndex: 40 }}
                            className="px-5 pt-4 pb-3 flex-row items-center justify-between gap-2"
                        >
                            <Text
                                style={{ color: tokens.title }}
                                className="text-lg font-bold flex-1"
                                numberOfLines={1}
                            >
                                {t("app_guide.title")}
                            </Text>

                            <View className="flex-row items-center gap-2">
                                <LanguageSwitcherPill />

                                <TouchableOpacity
                                    activeOpacity={0.6}
                                    onPress={onClose}
                                    accessibilityRole="button"
                                    accessibilityLabel={t("app_guide.a11y_close")}
                                    style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center", marginRight: -8 }}
                                >
                                    <MaterialIcons name="close" size={22} color={tokens.primaryText} />
                                </TouchableOpacity>
                            </View>
                        </View>

                        <View style={{ height: 1, backgroundColor: tokens.hairline }} />

                        <ScrollView
                            showsVerticalScrollIndicator={false}
                            bounces={false}
                            contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 20 }}
                        >
                            <Text style={{ color: tokens.secondaryText }} className="text-sm mb-4">
                                {t("app_guide.subtitle")}
                            </Text>

                            <View className="gap-2.5 mb-6">
                                {steps.map((step) => (
                                    <View
                                        key={step.id}
                                        style={{ backgroundColor: tokens.controlFillRaise, borderRadius: tokens.controlRadius }}
                                        className="p-3.5"
                                    >
                                        <View className="flex-1">
                                            <Text style={{ color: tokens.title }} className="text-sm font-bold">
                                                {step.title}
                                            </Text>
                                            <Text style={{ color: tokens.secondaryText }} className="text-xs mt-1">
                                                {step.desc}
                                            </Text>
                                        </View>
                                    </View>
                                ))}
                            </View>

                            {shortcuts.length > 0 && (
                                <View>
                                    <Text style={{ color: tokens.secondaryText }} className="text-xs font-medium mb-2.5">
                                        {t("app_guide.shortcuts_title")}
                                    </Text>
                                    <View className="flex-row flex-wrap gap-2">
                                        {shortcuts.map((item) => (
                                            <TouchableOpacity
                                                key={item.id}
                                                activeOpacity={0.8}
                                                onPress={() => {
                                                    onClose();
                                                    item.onPress?.();
                                                }}
                                                accessibilityRole="button"
                                                style={{ backgroundColor: tokens.controlFillRaise, borderRadius: tokens.controlRadius }}
                                                className="flex-row items-center gap-1.5 px-3 py-2.5"
                                            >
                                                <MaterialIcons name={item.icon} size={15} color={tokens.highlight} />
                                                <Text style={{ color: tokens.primaryText }} className="text-xs font-medium">
                                                    {item.label}
                                                </Text>
                                            </TouchableOpacity>
                                        ))}
                                    </View>
                                </View>
                            )}
                        </ScrollView>

                        <View style={{ height: 1, backgroundColor: tokens.hairline }} />

                        <View className="px-5 pt-4 pb-5">
                            <TouchableOpacity
                                activeOpacity={0.85}
                                onPress={onClose}
                                accessibilityRole="button"
                                style={{ backgroundColor: tokens.highlight, borderRadius: tokens.controlRadius }}
                                className="py-3.5 items-center justify-center"
                            >
                                <Text style={{ color: tokens.highlightInk }} className="text-sm font-medium">
                                    {t("app_guide.got_it")}
                                </Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </LanguageSwitcherHost>
        </Modal>
    );
};
