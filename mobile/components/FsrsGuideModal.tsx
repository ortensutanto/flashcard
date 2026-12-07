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
import { palette } from "../constants/theme";
import { LanguageSwitcherHost, LanguageSwitcherPill } from "./LanguageSwitcherPill";

interface FsrsGuideModalProps {
    visible: boolean;
    onClose: () => void;
}

type IoniconName = React.ComponentProps<typeof Ionicons>["name"];

export const FsrsGuideModal: React.FC<FsrsGuideModalProps> = ({ visible, onClose }) => {
    const { t } = useAppSettings();
    const { colorScheme } = useColorScheme();
    const isDark = colorScheme === "dark";
    const mode = isDark ? "dark" : "light";
    const primaryIconColor = isDark ? "#B7A8C6" : "#5F4F73";

    if (!visible) {
        return null;
    }

    const ratingItems = [
        {
            id: "again",
            label: t("stats.answer_again"),
            desc: t("fsrs_guide.rating_again_desc"),
            badgeClass: "bg-rose-500"
        },
        {
            id: "hard",
            label: t("stats.answer_hard"),
            desc: t("fsrs_guide.rating_hard_desc"),
            badgeClass: "bg-amber-500"
        },
        {
            id: "good",
            label: t("stats.answer_good"),
            desc: t("fsrs_guide.rating_good_desc"),
            badgeClass: "bg-grade-good dark:bg-grade-good-dark"
        },
        {
            id: "easy",
            label: t("stats.answer_easy"),
            desc: t("fsrs_guide.rating_easy_desc"),
            badgeClass: "bg-primary-600"
        }
    ];

    const metricItems: { id: string; icon: IoniconName; title: string; desc: string }[] = [
        {
            id: "retrievability",
            icon: "pulse-outline",
            title: t("fsrs_guide.metric_retrievability_title"),
            desc: t("fsrs_guide.metric_retrievability_desc")
        },
        {
            id: "stability",
            icon: "shield-checkmark-outline",
            title: t("fsrs_guide.metric_stability_title"),
            desc: t("fsrs_guide.metric_stability_desc")
        },
        {
            id: "difficulty",
            icon: "speedometer-outline",
            title: t("fsrs_guide.metric_difficulty_title"),
            desc: t("fsrs_guide.metric_difficulty_desc")
        }
    ];

    const stateItems = [
        {
            id: "new",
            label: t("deck_card.new"),
            desc: t("fsrs_guide.state_new_desc"),
            colors: palette.cardState.new
        },
        {
            id: "learning",
            label: t("deck_card.learning"),
            desc: t("fsrs_guide.state_learning_desc"),
            colors: palette.cardState.learning
        },
        {
            id: "review",
            label: t("deck_card.review"),
            desc: t("fsrs_guide.state_review_desc"),
            colors: palette.cardState.review
        }
    ];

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
                    accessibilityLabel={t("fsrs_guide.a11y_close")}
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
                                <Ionicons name="analytics-outline" size={18} color={primaryIconColor} />
                            </View>
                            <Text className="text-base font-bold text-gray-900 dark:text-gray-100 flex-1" numberOfLines={1}>
                                {t("fsrs_guide.title")}
                            </Text>
                        </View>

                        <View className="flex-row items-center gap-2">
                            <LanguageSwitcherPill />

                            <TouchableOpacity
                                activeOpacity={0.75}
                                onPress={onClose}
                                hitSlop={8}
                                accessibilityRole="button"
                                accessibilityLabel={t("fsrs_guide.a11y_close")}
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
                        <View className="bg-primary-50 dark:bg-primary-950/60 border border-primary-200 dark:border-primary-900 rounded-xl p-4 mb-5">
                            <Text className="text-sm font-bold text-primary-900 dark:text-primary-200">
                                {t("fsrs_guide.overview_title")}
                            </Text>
                            <Text className="text-xs text-primary-900/80 dark:text-primary-200/80 mt-1.5 leading-5">
                                {t("fsrs_guide.overview_desc")}
                            </Text>
                        </View>

                        <Text className="text-sm font-bold text-gray-800 dark:text-gray-100 mb-2.5">
                            {t("fsrs_guide.ratings_title")}
                        </Text>
                        <View className="gap-2 mb-5">
                            {ratingItems.map((item) => (
                                <View
                                    key={item.id}
                                    className="bg-gray-50 dark:bg-gray-800/70 border border-gray-200 dark:border-gray-700 rounded-xl p-3 flex-row items-center gap-3"
                                >
                                    <View className={`w-20 py-1.5 px-2 rounded-lg items-center justify-center ${item.badgeClass}`}>
                                        <Text className="text-white font-bold text-xs" numberOfLines={1}>
                                            {item.label}
                                        </Text>
                                    </View>
                                    <Text className="text-xs text-gray-600 dark:text-gray-300 flex-1 leading-5">
                                        {item.desc}
                                    </Text>
                                </View>
                            ))}
                        </View>

                        <Text className="text-sm font-bold text-gray-800 dark:text-gray-100 mb-1">
                            {t("fsrs_guide.metrics_title")}
                        </Text>
                        <Text className="text-xs text-gray-500 dark:text-gray-400 mb-2.5">
                            {t("fsrs_guide.metrics_hint")}
                        </Text>
                        <View className="gap-2 mb-5">
                            {metricItems.map((m) => (
                                <View
                                    key={m.id}
                                    className="bg-gray-50 dark:bg-gray-800/70 border border-gray-200 dark:border-gray-700 rounded-xl p-3 flex-row items-start gap-3"
                                >
                                    <View className="w-9 h-9 rounded-lg bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 items-center justify-center">
                                        <Ionicons name={m.icon} size={18} color={primaryIconColor} />
                                    </View>
                                    <View className="flex-1">
                                        <Text className="text-xs font-bold text-gray-800 dark:text-gray-100">
                                            {m.title}
                                        </Text>
                                        <Text className="text-xs text-gray-600 dark:text-gray-400 mt-0.5 leading-5">
                                            {m.desc}
                                        </Text>
                                    </View>
                                </View>
                            ))}
                        </View>

                        <Text className="text-sm font-bold text-gray-800 dark:text-gray-100 mb-2.5">
                            {t("fsrs_guide.states_title")}
                        </Text>
                        <View className="gap-2 mb-4">
                            {stateItems.map((st) => (
                                <View
                                    key={st.id}
                                    style={{
                                        backgroundColor: st.colors.bg[mode],
                                        borderColor: st.colors.border[mode],
                                        borderWidth: 1
                                    }}
                                    className="flex-row rounded-xl overflow-hidden"
                                >
                                    <View style={{ width: 4, backgroundColor: st.colors.accent[mode] }} />
                                    <View className="flex-1 px-3 py-2.5">
                                        <Text
                                            style={{ color: st.colors.num[mode] }}
                                            className="text-xs font-bold"
                                        >
                                            {st.label}
                                        </Text>
                                        <Text className="text-xs text-gray-600 dark:text-gray-300 mt-0.5 leading-5">
                                            {st.desc}
                                        </Text>
                                    </View>
                                </View>
                            ))}
                        </View>

                        <View className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 rounded-xl p-3.5 flex-row items-start gap-2.5">
                            <Ionicons name="warning-outline" size={18} color={isDark ? "#fbbf24" : "#b45309"} />
                            <View className="flex-1">
                                <Text className="text-xs font-bold text-amber-900 dark:text-amber-200">
                                    {t("fsrs_guide.leech_title")}
                                </Text>
                                <Text className="text-xs text-amber-900/85 dark:text-amber-200/85 mt-0.5 leading-5">
                                    {t("fsrs_guide.leech_desc")}
                                </Text>
                            </View>
                        </View>
                    </ScrollView>

                    <View className="px-5 pt-3 pb-4 border-t border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900">
                        <TouchableOpacity
                            activeOpacity={0.85}
                            onPress={onClose}
                            accessibilityRole="button"
                            className="bg-primary-800 active:bg-primary-900 py-3.5 rounded-xl items-center justify-center"
                        >
                            <Text className="text-white font-bold text-sm">
                                {t("fsrs_guide.got_it")}
                            </Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </View>
            </LanguageSwitcherHost>
        </Modal>
    );
};
