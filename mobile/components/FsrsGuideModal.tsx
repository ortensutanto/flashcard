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
import { palette, controlTokens } from "../constants/theme";
import { LanguageSwitcherHost, LanguageSwitcherPill } from "./LanguageSwitcherPill";

interface FsrsGuideModalProps {
    visible: boolean;
    onClose: () => void;
}

type IconName = React.ComponentProps<typeof MaterialIcons>["name"];

export const FsrsGuideModal: React.FC<FsrsGuideModalProps> = ({ visible, onClose }) => {
    const { t } = useAppSettings();
    const { colorScheme } = useColorScheme();
    const isDark = colorScheme === "dark";
    const tokens = controlTokens(isDark);
    const mode = tokens.mode;

    if (!visible) {
        return null;
    }

    // Same four grade fills as the rating strip, so the guide teaches the
    // buttons the student is about to press.
    const ratingItems = [
        {
            id: "again",
            label: t("stats.answer_again"),
            desc: t("fsrs_guide.rating_again_desc"),
            fill: palette.danger[mode]
        },
        {
            id: "hard",
            label: t("stats.answer_hard"),
            desc: t("fsrs_guide.rating_hard_desc"),
            fill: palette.warning[mode]
        },
        {
            id: "good",
            label: t("stats.answer_good"),
            desc: t("fsrs_guide.rating_good_desc"),
            fill: isDark ? palette.primary.dark : palette.rating.good.light
        },
        {
            id: "easy",
            label: t("stats.answer_easy"),
            desc: t("fsrs_guide.rating_easy_desc"),
            fill: palette.accent[mode]
        }
    ];

    const metricItems: { id: string; icon: IconName; title: string; desc: string }[] = [
        {
            id: "retrievability",
            icon: "monitor-heart",
            title: t("fsrs_guide.metric_retrievability_title"),
            desc: t("fsrs_guide.metric_retrievability_desc")
        },
        {
            id: "stability",
            icon: "verified-user",
            title: t("fsrs_guide.metric_stability_title"),
            desc: t("fsrs_guide.metric_stability_desc")
        },
        {
            id: "difficulty",
            icon: "speed",
            title: t("fsrs_guide.metric_difficulty_title"),
            desc: t("fsrs_guide.metric_difficulty_desc")
        }
    ];

    const stateItems: {
        id: string;
        label: string;
        desc: string;
        colors: { accent: { light: string; dark: string }; num: { light: string; dark: string } };
    }[] = [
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
                <View className="flex-1 bg-black/50 justify-center items-center px-5 py-6">
                    <Pressable
                        className="absolute inset-0"
                        onPress={onClose}
                        accessibilityLabel={t("fsrs_guide.a11y_close")}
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
                                {t("fsrs_guide.title")}
                            </Text>

                            <View className="flex-row items-center gap-2">
                                <LanguageSwitcherPill />

                                <TouchableOpacity
                                    activeOpacity={0.6}
                                    onPress={onClose}
                                    accessibilityRole="button"
                                    accessibilityLabel={t("fsrs_guide.a11y_close")}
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
                            <View
                                style={{ backgroundColor: tokens.controlFillRaise, borderRadius: tokens.controlRadius }}
                                className="p-4 mb-6"
                            >
                                <Text style={{ color: tokens.title }} className="text-sm font-bold">
                                    {t("fsrs_guide.overview_title")}
                                </Text>
                                <Text style={{ color: tokens.secondaryText }} className="text-xs mt-1.5">
                                    {t("fsrs_guide.overview_desc")}
                                </Text>
                            </View>

                            <Text style={{ color: tokens.primaryText }} className="text-sm font-bold mb-2.5">
                                {t("fsrs_guide.ratings_title")}
                            </Text>
                            <View className="gap-2 mb-6">
                                {ratingItems.map((item) => (
                                    <View
                                        key={item.id}
                                        style={{ backgroundColor: tokens.controlFillRaise, borderRadius: tokens.controlRadius }}
                                        className="p-3 flex-row items-center gap-3"
                                    >
                                        <View
                                            style={{ backgroundColor: item.fill, borderRadius: tokens.controlRadius, width: 80 }}
                                            className="py-1.5 px-2 items-center justify-center"
                                        >
                                            <Text
                                                style={{ color: tokens.highlightInk }}
                                                className="font-medium text-xs"
                                                numberOfLines={1}
                                            >
                                                {item.label}
                                            </Text>
                                        </View>
                                        <Text style={{ color: tokens.secondaryText }} className="text-xs flex-1">
                                            {item.desc}
                                        </Text>
                                    </View>
                                ))}
                            </View>

                            <Text style={{ color: tokens.primaryText }} className="text-sm font-bold mb-1">
                                {t("fsrs_guide.metrics_title")}
                            </Text>
                            <Text style={{ color: tokens.secondaryText }} className="text-xs mb-2.5">
                                {t("fsrs_guide.metrics_hint")}
                            </Text>
                            <View className="gap-2 mb-6">
                                {metricItems.map((m) => (
                                    <View
                                        key={m.id}
                                        style={{ backgroundColor: tokens.controlFillRaise, borderRadius: tokens.controlRadius }}
                                        className="p-3 flex-row items-start gap-3"
                                    >
                                        <MaterialIcons
                                            name={m.icon}
                                            size={18}
                                            color={tokens.secondaryText}
                                            style={{ marginTop: 1 }}
                                        />
                                        <View className="flex-1">
                                            <Text style={{ color: tokens.primaryText }} className="text-xs font-bold">
                                                {m.title}
                                            </Text>
                                            <Text style={{ color: tokens.secondaryText }} className="text-xs mt-0.5">
                                                {m.desc}
                                            </Text>
                                        </View>
                                    </View>
                                ))}
                            </View>

                            <Text style={{ color: tokens.primaryText }} className="text-sm font-bold mb-2.5">
                                {t("fsrs_guide.states_title")}
                            </Text>
                            <View className="gap-2 mb-6">
                                {stateItems.map((st) => (
                                    <View
                                        key={st.id}
                                        style={{ backgroundColor: tokens.controlFillRaise, borderRadius: tokens.controlRadius }}
                                        className="px-3 py-3 flex-row items-start gap-2.5"
                                    >
                                        <View
                                            style={{
                                                width: 10,
                                                height: 10,
                                                borderRadius: 9999,
                                                marginTop: 4,
                                                backgroundColor: st.colors.accent[mode]
                                            }}
                                        />
                                        <View className="flex-1">
                                            <Text style={{ color: st.colors.num[mode] }} className="text-xs font-bold">
                                                {st.label}
                                            </Text>
                                            <Text style={{ color: tokens.secondaryText }} className="text-xs mt-0.5">
                                                {st.desc}
                                            </Text>
                                        </View>
                                    </View>
                                ))}
                            </View>

                            <View
                                style={{ backgroundColor: tokens.controlFillRaise, borderRadius: tokens.controlRadius }}
                                className="p-3.5 flex-row items-start gap-2.5"
                            >
                                <MaterialIcons name="warning" size={18} color={tokens.warning} />
                                <View className="flex-1">
                                    <Text style={{ color: tokens.primaryText }} className="text-xs font-bold">
                                        {t("fsrs_guide.leech_title")}
                                    </Text>
                                    <Text style={{ color: tokens.secondaryText }} className="text-xs mt-0.5">
                                        {t("fsrs_guide.leech_desc")}
                                    </Text>
                                </View>
                            </View>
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
