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
import Ionicons from "@expo/vector-icons/Ionicons";
import { useAppSettings } from "../db/helpers/app-settings-context";
import { LanguageSwitcherHost, LanguageSwitcherPill } from "./LanguageSwitcherPill";

interface AppGuideModalProps {
    visible: boolean;
    onClose: () => void;
    onStartSpotlightTour?: () => void;
    onOpenFsrsGuide?: () => void;
    onOpenDemoDeck?: () => void;
}

type IoniconName = React.ComponentProps<typeof Ionicons>["name"];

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
    const primaryIconColor = isDark ? "#B7A8C6" : "#5F4F73";

    if (!visible) {
        return null;
    }

    const steps: { id: string; icon: IoniconName; title: string; desc: string }[] = [
        {
            id: "step1",
            icon: "add-circle-outline",
            title: t("app_guide.step1_title"),
            desc: t("app_guide.step1_desc")
        },
        {
            id: "step2",
            icon: "layers-outline",
            title: t("app_guide.step2_title"),
            desc: t("app_guide.step2_desc")
        },
        {
            id: "step3",
            icon: "school-outline",
            title: t("app_guide.step3_title"),
            desc: t("app_guide.step3_desc")
        },
        {
            id: "step4",
            icon: "stats-chart-outline",
            title: t("app_guide.step4_title"),
            desc: t("app_guide.step4_desc")
        }
    ];

    const shortcutCandidates: { id: string; icon: IoniconName; label: string; onPress?: () => void }[] = [
        { id: "spotlight", icon: "compass-outline", label: t("app_guide.btn_spotlight"), onPress: onStartSpotlightTour },
        { id: "fsrs", icon: "analytics-outline", label: t("app_guide.btn_fsrs"), onPress: onOpenFsrsGuide },
        { id: "demo", icon: "book-outline", label: t("app_guide.btn_demo_deck"), onPress: onOpenDemoDeck }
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
            <View className="flex-1 bg-black/55 justify-center items-center px-5 py-6">
                <Pressable
                    className="absolute inset-0"
                    onPress={onClose}
                    accessibilityLabel={t("app_guide.a11y_close")}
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
                    <View
                        style={{ zIndex: 40 }}
                        className="px-5 pt-4 pb-3 border-b border-gray-200 dark:border-gray-700 flex-row items-center justify-between gap-2"
                    >
                        <View className="flex-row items-center gap-2 flex-1">
                            <View className="w-8 h-8 rounded-lg bg-primary-50 dark:bg-primary-950/70 border border-primary-200 dark:border-primary-900 items-center justify-center">
                                <Ionicons name="help-circle-outline" size={18} color={primaryIconColor} />
                            </View>
                            <Text className="text-base font-bold text-gray-900 dark:text-gray-100 flex-1" numberOfLines={1}>
                                {t("app_guide.title")}
                            </Text>
                        </View>

                        <View className="flex-row items-center gap-2">
                            <LanguageSwitcherPill />

                            <TouchableOpacity
                                activeOpacity={0.75}
                                onPress={onClose}
                                hitSlop={8}
                                accessibilityRole="button"
                                accessibilityLabel={t("app_guide.a11y_close")}
                                className="w-8 h-8 rounded-lg items-center justify-center"
                            >
                                <Ionicons name="close" size={20} color={isDark ? "#B4ACBE" : "#655C74"} />
                            </TouchableOpacity>
                        </View>
                    </View>

                    <ScrollView
                        showsVerticalScrollIndicator={false}
                        bounces={false}
                        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 20 }}
                    >
                        <Text className="text-xs text-gray-600 dark:text-gray-400 mb-4 leading-5">
                            {t("app_guide.subtitle")}
                        </Text>

                        <View className="gap-3 mb-5">
                            {steps.map((step) => (
                                <View
                                    key={step.id}
                                    className="bg-gray-50 dark:bg-gray-800/70 border border-gray-200 dark:border-gray-700 rounded-xl p-3.5 flex-row items-start gap-3"
                                >
                                    <View className="w-9 h-9 rounded-lg bg-primary-50 dark:bg-primary-950/70 border border-primary-200 dark:border-primary-900 items-center justify-center mt-0.5">
                                        <Ionicons name={step.icon} size={18} color={primaryIconColor} />
                                    </View>
                                    <View className="flex-1">
                                        <Text className="text-sm font-bold text-gray-800 dark:text-gray-100">
                                            {step.title}
                                        </Text>
                                        <Text className="text-xs text-gray-600 dark:text-gray-300 mt-1 leading-5">
                                            {step.desc}
                                        </Text>
                                    </View>
                                </View>
                            ))}
                        </View>

                        {shortcuts.length > 0 && (
                            <View>
                                <Text className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-2.5">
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
                                            className="flex-row items-center gap-1.5 px-3 py-2 rounded-xl bg-primary-50 dark:bg-primary-950/60 border border-primary-200 dark:border-primary-900"
                                        >
                                            <Ionicons name={item.icon} size={15} color={primaryIconColor} />
                                            <Text className="text-xs font-bold text-primary-800 dark:text-primary-300">
                                                {item.label}
                                            </Text>
                                        </TouchableOpacity>
                                    ))}
                                </View>
                            </View>
                        )}
                    </ScrollView>

                    <View className="px-5 pt-3 pb-4 border-t border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900">
                        <TouchableOpacity
                            activeOpacity={0.85}
                            onPress={onClose}
                            accessibilityRole="button"
                            className="bg-primary-800 active:bg-primary-900 py-3.5 rounded-xl items-center justify-center"
                        >
                            <Text className="text-white font-bold text-sm">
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
