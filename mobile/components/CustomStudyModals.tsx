import React, { useEffect, useRef, useState } from "react";
import {
    View,
    Text,
    TextInput,
    TouchableOpacity,
    ScrollView,
    Alert,
    Modal,
    Pressable
} from "react-native";
import { useColorScheme } from "nativewind";
import { useRouter } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import Ionicons from "@expo/vector-icons/Ionicons";
import { increaseTodayLimitsLocal } from "../db/helpers/decks";
import {
    CustomStudyFilterMode,
    getMatchingCardsForCustomStudyLocal,
    createCustomStudyDeckLocal,
    getForgottenCardsForCustomStudyLocal,
    getReviewAheadCardsForCustomStudyLocal,
    getPreviewNewCardsForCustomStudyLocal
} from "../db/helpers/custom-study";
import { useAppSettings } from "../db/helpers/app-settings-context";

export type CustomOptionType =
    | "increase_new"
    | "increase_review"
    | "forgotten"
    | "ahead"
    | "preview_new"
    | "by_tag";

interface CustomStudyModalsProps {
    deckId: string;
    deckTitle?: string;
    visible: boolean;
    onClose: () => void;
    onExecuted?: () => void;
    navigationMode?: "push" | "replace";
}

function parsePositiveInt(raw: string, fallback: number): number {
    const parsed = parseInt(raw, 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export const CustomStudyModals: React.FC<CustomStudyModalsProps> = ({
    deckId,
    deckTitle,
    visible,
    onClose,
    onExecuted,
    navigationMode = "push"
}) => {
    const db = useSQLiteContext();
    const router = useRouter();
    const { t } = useAppSettings();
    const { colorScheme } = useColorScheme();
    const isDark = colorScheme === "dark";

    const filterOptions: { label: string; value: CustomStudyFilterMode }[] = [
        { label: t("deck_options.filter_new"), value: "new" },
        { label: t("deck_options.filter_due"), value: "due" },
        { label: t("deck_options.filter_review"), value: "review" },
        { label: t("deck_options.filter_all_no_reschedule"), value: "all_no_reschedule" }
    ];

    const [activePromptOption, setActivePromptOption] = useState<CustomOptionType | null>(null);
    const [promptInputValue, setPromptInputValue] = useState("10");

    const [isCustomStudyModalVisible, setIsCustomStudyModalVisible] = useState(false);
    const [customStep, setCustomStep] = useState<1 | 2>(1);
    const [customCardCountInput, setCustomCardCountInput] = useState("20");
    const [customFilterMode, setCustomFilterMode] = useState<CustomStudyFilterMode>("new");
    const [availableTagsForCustom, setAvailableTagsForCustom] = useState<string[]>([]);
    const [selectedTagsForCustom, setSelectedTagsForCustom] = useState<string[]>([]);
    const [isFilterModalVisible, setIsFilterModalVisible] = useState(false);

    const modalTransitionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
        return () => {
            if (modalTransitionTimerRef.current) {
                clearTimeout(modalTransitionTimerRef.current);
            }
        };
    }, []);

    const navigateToReview = (params: { deckId: string; deckTitle: string; noReschedule?: string }) => {
        const nextParams = { ...params, sessionKey: String(Date.now()) };
        if (navigationMode === "replace") {
            router.replace({ pathname: "/review", params: nextParams });
        } else {
            router.push({ pathname: "/review", params: nextParams });
        }
    };

    const scheduleAfterClose = (fn: () => void) => {
        if (modalTransitionTimerRef.current) {
            clearTimeout(modalTransitionTimerRef.current);
        }
        modalTransitionTimerRef.current = setTimeout(fn, 120);
    };

    const handleSelectOption = (opt: CustomOptionType) => {
        onClose();
        if (opt === "by_tag") {
            setCustomStep(1);
            setCustomCardCountInput("20");
            setCustomFilterMode("new");
            setAvailableTagsForCustom([]);
            setSelectedTagsForCustom([]);
            scheduleAfterClose(() => setIsCustomStudyModalVisible(true));
        } else if (opt === "increase_new") {
            setPromptInputValue("10");
            scheduleAfterClose(() => setActivePromptOption(opt));
        } else if (opt === "increase_review") {
            setPromptInputValue("50");
            scheduleAfterClose(() => setActivePromptOption(opt));
        } else if (opt === "forgotten") {
            setPromptInputValue("1");
            scheduleAfterClose(() => setActivePromptOption(opt));
        } else if (opt === "ahead") {
            setPromptInputValue("3");
            scheduleAfterClose(() => setActivePromptOption(opt));
        } else if (opt === "preview_new") {
            setPromptInputValue("20");
            scheduleAfterClose(() => setActivePromptOption(opt));
        }
    };

    const handleExecutePromptOption = async () => {
        if (!activePromptOption) return;
        const val = parsePositiveInt(promptInputValue, 1);
        const targetTitle = deckTitle || t("review.title");
        try {
            if (activePromptOption === "increase_new") {
                await increaseTodayLimitsLocal(db, deckId, val, 0);
                setActivePromptOption(null);
                onExecuted?.();
                navigateToReview({ deckId, deckTitle: targetTitle });
            } else if (activePromptOption === "increase_review") {
                await increaseTodayLimitsLocal(db, deckId, 0, val);
                setActivePromptOption(null);
                onExecuted?.();
                navigateToReview({ deckId, deckTitle: targetTitle });
            } else if (activePromptOption === "forgotten") {
                const customDeckId = await getForgottenCardsForCustomStudyLocal(db, deckId, val);
                setActivePromptOption(null);
                onExecuted?.();
                navigateToReview({ deckId: customDeckId, deckTitle: t("deck_options.custom_study_deck") });
            } else if (activePromptOption === "ahead") {
                const customDeckId = await getReviewAheadCardsForCustomStudyLocal(db, deckId, val);
                setActivePromptOption(null);
                onExecuted?.();
                navigateToReview({ deckId: customDeckId, deckTitle: t("deck_options.custom_study_deck") });
            } else if (activePromptOption === "preview_new") {
                const customDeckId = await getPreviewNewCardsForCustomStudyLocal(db, deckId, val);
                setActivePromptOption(null);
                onExecuted?.();
                navigateToReview({
                    deckId: customDeckId,
                    deckTitle: t("deck_options.custom_study_deck"),
                    noReschedule: "true"
                });
            }
        } catch {
            Alert.alert(t("deck_options.error_title"), t("deck_options.error_custom_exec"));
        }
    };

    const handleNextStep1 = async () => {
        try {
            const res = await getMatchingCardsForCustomStudyLocal(db, deckId, customFilterMode);
            if (res.matchingCards.length === 0) {
                Alert.alert(t("deck_options.notice_title"), t("deck_options.no_matching_cards"));
                return;
            }
            if (res.availableTags.length === 0) {
                const count = parsePositiveInt(customCardCountInput, 20);
                const customDeckId = await createCustomStudyDeckLocal(
                    db,
                    deckId,
                    count,
                    customFilterMode,
                    []
                );
                setIsCustomStudyModalVisible(false);
                onExecuted?.();
                navigateToReview({
                    deckId: customDeckId,
                    deckTitle: t("deck_options.custom_study_deck"),
                    noReschedule: customFilterMode === "all_no_reschedule" ? "true" : "false"
                });
                return;
            }
            setAvailableTagsForCustom(res.availableTags);
            setSelectedTagsForCustom([...res.availableTags]);
            setCustomStep(2);
        } catch {
            Alert.alert(t("deck_options.error_title"), t("deck_options.error_filter"));
        }
    };

    const handleToggleCustomTag = (tag: string) => {
        setSelectedTagsForCustom((prev) =>
            prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag]
        );
    };

    const canStartTagStudy = availableTagsForCustom.length === 0 || selectedTagsForCustom.length > 0;

    const handleStartCustomStudy = async () => {
        if (!canStartTagStudy) return;
        try {
            const count = parsePositiveInt(customCardCountInput, 20);
            const customDeckId = await createCustomStudyDeckLocal(
                db,
                deckId,
                count,
                customFilterMode,
                selectedTagsForCustom
            );
            setIsCustomStudyModalVisible(false);
            onExecuted?.();
            navigateToReview({
                deckId: customDeckId,
                deckTitle: t("deck_options.custom_study_deck"),
                noReschedule: customFilterMode === "all_no_reschedule" ? "true" : "false"
            });
        } catch {
            Alert.alert(t("deck_options.error_title"), t("deck_options.error_custom_create"));
        }
    };

    if (!visible && activePromptOption === null && !isCustomStudyModalVisible) {
        return null;
    }

    const closeCustomStudyModal = () => {
        setIsFilterModalVisible(false);
        setIsCustomStudyModalVisible(false);
    };

    const selectedFilterLabel = filterOptions.find((f) => f.value === customFilterMode)?.label || "";

    const getPromptTitle = () => {
        switch (activePromptOption) {
            case "increase_new": return t("deck_options.opt_increase_new");
            case "increase_review": return t("deck_options.opt_increase_review");
            case "forgotten": return t("deck_options.opt_forgotten");
            case "ahead": return t("deck_options.opt_ahead");
            case "preview_new": return t("deck_options.opt_preview_new");
            default: return t("deck_options.custom_study");
        }
    };

    const getPromptDescription = () => {
        switch (activePromptOption) {
            case "increase_new": return t("deck_options.opt_increase_new_desc");
            case "increase_review": return t("deck_options.opt_increase_review_desc");
            case "forgotten": return t("deck_options.opt_forgotten_desc");
            case "ahead": return t("deck_options.opt_ahead_desc");
            case "preview_new": return t("deck_options.opt_preview_new_desc");
            default: return "";
        }
    };

    const getPromptInputLabel = () => {
        switch (activePromptOption) {
            case "increase_new": return t("deck_options.input_increase_new");
            case "increase_review": return t("deck_options.input_increase_review");
            case "forgotten": return t("deck_options.input_forgotten");
            case "ahead": return t("deck_options.input_ahead");
            case "preview_new": return t("deck_options.input_preview_new");
            default: return t("deck_options.input_count");
        }
    };

    return (
        <>
            <Modal
                visible={visible}
                animationType="fade"
                transparent={true}
                statusBarTranslucent
                onRequestClose={onClose}
            >
                <View className="flex-1 bg-black/50 justify-center items-center px-5">
                    <Pressable
                        className="absolute inset-0"
                        onPress={onClose}
                        accessibilityLabel={t("deck_options.custom_options_title")}
                    />
                    <View
                        accessibilityViewIsModal
                        className="bg-white dark:bg-gray-900 rounded-2xl p-5 w-full max-w-md border border-gray-200 dark:border-gray-700 shadow-xl max-h-[88%]"
                    >
                        <View className="flex-row justify-between items-start mb-3.5 border-b border-gray-200 dark:border-gray-700 pb-3">
                            <View className="flex-1 pr-2">
                                <Text className="text-gray-900 dark:text-white text-xl font-bold">
                                    {t("deck_options.custom_options_title")}
                                </Text>
                                <Text className="text-gray-500 dark:text-gray-400 text-xs mt-1 leading-4">
                                    {t("deck_options.custom_options_subtitle")}
                                </Text>
                            </View>
                            <TouchableOpacity onPress={onClose} className="p-1">
                                <Ionicons name="close" size={24} color={isDark ? "#B4ACBE" : "#544A5E"} />
                            </TouchableOpacity>
                        </View>

                        <ScrollView showsVerticalScrollIndicator={false}>
                            {([
                                {
                                    key: "increase_new" as CustomOptionType,
                                    icon: "add-circle-outline" as const,
                                    title: t("deck_options.opt_increase_new"),
                                    desc: t("deck_options.opt_increase_new_desc"),
                                    reschedules: true,
                                    isPrimary: false
                                },
                                {
                                    key: "increase_review" as CustomOptionType,
                                    icon: "layers-outline" as const,
                                    title: t("deck_options.opt_increase_review"),
                                    desc: t("deck_options.opt_increase_review_desc"),
                                    reschedules: true,
                                    isPrimary: false
                                },
                                {
                                    key: "forgotten" as CustomOptionType,
                                    icon: "refresh-circle-outline" as const,
                                    title: t("deck_options.opt_forgotten"),
                                    desc: t("deck_options.opt_forgotten_desc"),
                                    reschedules: true,
                                    isPrimary: false
                                },
                                {
                                    key: "ahead" as CustomOptionType,
                                    icon: "play-forward-outline" as const,
                                    title: t("deck_options.opt_ahead"),
                                    desc: t("deck_options.opt_ahead_desc"),
                                    reschedules: true,
                                    isPrimary: false
                                },
                                {
                                    key: "preview_new" as CustomOptionType,
                                    icon: "eye-outline" as const,
                                    title: t("deck_options.opt_preview_new"),
                                    desc: t("deck_options.opt_preview_new_desc"),
                                    reschedules: false,
                                    isPrimary: false
                                },
                                {
                                    key: "by_tag" as CustomOptionType,
                                    icon: "pricetag-outline" as const,
                                    title: t("deck_options.opt_by_tag"),
                                    desc: t("deck_options.opt_by_tag_desc"),
                                    reschedules: true,
                                    isPrimary: true
                                }
                            ]).map((opt) => (
                                <TouchableOpacity
                                    key={opt.key}
                                    activeOpacity={0.8}
                                    onPress={() => handleSelectOption(opt.key)}
                                    className={`p-3.5 rounded-2xl mb-2.5 flex-row items-start border ${
                                        opt.isPrimary
                                            ? "bg-primary-50 dark:bg-primary-950/60 border-primary-300 dark:border-primary-800"
                                            : "bg-gray-50 dark:bg-gray-800/80 border-gray-200 dark:border-gray-700"
                                    }`}
                                >
                                    <View
                                        className={`w-9 h-9 rounded-xl items-center justify-center mr-3 mt-0.5 border ${
                                            opt.isPrimary
                                                ? "bg-primary-800 dark:bg-primary-600 border-primary-800 dark:border-primary-500"
                                                : "bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-700"
                                        }`}
                                    >
                                        <Ionicons
                                            name={opt.icon}
                                            size={18}
                                            color={opt.isPrimary ? "#ffffff" : isDark ? "#B7A8C6" : "#5F4F73"}
                                        />
                                    </View>
                                    <View className="flex-1">
                                        <View className="flex-row items-center justify-between flex-wrap gap-1">
                                            <Text
                                                className={`font-bold text-sm flex-1 pr-1 ${
                                                    opt.isPrimary
                                                        ? "text-primary-900 dark:text-primary-200"
                                                        : "text-gray-900 dark:text-white"
                                                }`}
                                            >
                                                {opt.title}
                                            </Text>
                                            <View
                                                className={`px-2 py-0.5 rounded-full ${
                                                    opt.reschedules
                                                        ? "bg-primary-100/80 dark:bg-primary-900/60"
                                                        : "bg-amber-100/80 dark:bg-amber-900/50"
                                                }`}
                                            >
                                                <Text
                                                    className={`text-[10px] font-bold ${
                                                        opt.reschedules
                                                            ? "text-primary-800 dark:text-primary-300"
                                                            : "text-amber-800 dark:text-amber-300"
                                                    }`}
                                                >
                                                    {opt.reschedules
                                                        ? t("deck_options.badge_reschedule")
                                                        : t("deck_options.badge_no_reschedule")}
                                                </Text>
                                            </View>
                                        </View>
                                        <Text className="text-xs text-gray-500 dark:text-gray-400 mt-1 leading-4">
                                            {opt.desc}
                                        </Text>
                                    </View>
                                </TouchableOpacity>
                            ))}
                        </ScrollView>
                    </View>
                </View>
            </Modal>

            <Modal
                visible={activePromptOption !== null}
                animationType="fade"
                transparent={true}
                statusBarTranslucent
                onRequestClose={() => setActivePromptOption(null)}
            >
                <View className="flex-1 bg-black/50 justify-center items-center px-6">
                    <Pressable
                        className="absolute inset-0"
                        onPress={() => setActivePromptOption(null)}
                        accessibilityLabel={getPromptTitle()}
                    />
                    <View
                        accessibilityViewIsModal
                        className="bg-white dark:bg-gray-900 rounded-2xl p-6 w-full max-w-sm border border-gray-200 dark:border-gray-700 shadow-xl"
                    >
                        <View className="flex-row justify-between items-center mb-3 border-b border-gray-200 dark:border-gray-700 pb-3">
                            <Text className="text-gray-900 dark:text-white text-lg font-bold flex-1 pr-2">
                                {getPromptTitle()}
                            </Text>
                            <TouchableOpacity onPress={() => setActivePromptOption(null)} className="p-1">
                                <Ionicons name="close" size={24} color={isDark ? "#B4ACBE" : "#544A5E"} />
                            </TouchableOpacity>
                        </View>

                        {getPromptDescription() ? (
                            <Text className="text-gray-500 dark:text-gray-400 text-xs mb-4 leading-4">
                                {getPromptDescription()}
                            </Text>
                        ) : null}

                        <Text className="text-gray-700 dark:text-gray-300 text-xs font-bold uppercase mb-2">
                            {getPromptInputLabel()}
                        </Text>
                        <TextInput
                            className="bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl px-4 py-3 text-base font-bold text-gray-900 dark:text-white mb-5"
                            keyboardType="numeric"
                            value={promptInputValue}
                            onChangeText={setPromptInputValue}
                            autoFocus
                        />

                        <TouchableOpacity
                            onPress={handleExecutePromptOption}
                            className="bg-primary-800 py-3.5 rounded-2xl items-center justify-center"
                            activeOpacity={0.85}
                        >
                            <Text className="text-white font-bold text-base">{t("deck_options.start")}</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>

            <Modal
                visible={isCustomStudyModalVisible}
                animationType="fade"
                transparent={true}
                statusBarTranslucent
                onRequestClose={() => {
                    if (isFilterModalVisible) {
                        setIsFilterModalVisible(false);
                    } else {
                        closeCustomStudyModal();
                    }
                }}
            >
                <View className="flex-1 bg-black/50 justify-center items-center px-6">
                    <Pressable
                        className="absolute inset-0"
                        onPress={closeCustomStudyModal}
                        accessibilityLabel={customStep === 1 ? t("deck_options.select_how_many") : t("deck_options.select_tags")}
                    />
                    <View
                        accessibilityViewIsModal={!isFilterModalVisible}
                        className="bg-white dark:bg-gray-900 rounded-2xl p-6 w-full max-w-sm border border-gray-200 dark:border-gray-700 shadow-xl"
                        style={{ height: 440 }}
                    >
                        <View className="flex-row justify-between items-center mb-4 border-b border-gray-200 dark:border-gray-700 pb-3">
                            <Text className="text-gray-900 dark:text-white text-lg font-bold flex-1 pr-2">
                                {customStep === 1 ? t("deck_options.select_how_many") : t("deck_options.select_tags")}
                            </Text>
                            <TouchableOpacity onPress={closeCustomStudyModal} className="p-1">
                                <Ionicons name="close" size={24} color={isDark ? "#B4ACBE" : "#544A5E"} />
                            </TouchableOpacity>
                        </View>

                        {customStep === 1 ? (
                            <View className="flex-1 justify-between">
                                <ScrollView showsVerticalScrollIndicator={false} className="flex-1">
                                    <Text className="text-gray-700 dark:text-gray-300 text-xs font-bold uppercase mb-2">
                                        {t("deck_options.max_cards_count")}
                                    </Text>
                                    <TextInput
                                        className="bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl px-4 py-3 text-base font-bold text-gray-900 dark:text-white mb-4"
                                        keyboardType="numeric"
                                        value={customCardCountInput}
                                        onChangeText={setCustomCardCountInput}
                                        placeholder={t("deck_options.card_limit_ph")}
                                        placeholderTextColor="#9A90A8"
                                    />

                                    <Text className="text-gray-700 dark:text-gray-300 text-xs font-bold uppercase mb-2">
                                        {t("deck_options.filter_mode")}
                                    </Text>
                                    <TouchableOpacity
                                        onPress={() => setIsFilterModalVisible(true)}
                                        className="bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl px-4 py-3 flex-row justify-between items-center mb-4"
                                    >
                                        <Text className="text-sm font-bold text-gray-900 dark:text-white flex-1 pr-2">
                                            {selectedFilterLabel}
                                        </Text>
                                        <Ionicons name="chevron-down" size={20} color={isDark ? "#B4ACBE" : "#8E8496"} />
                                    </TouchableOpacity>
                                </ScrollView>

                                <TouchableOpacity
                                    onPress={handleNextStep1}
                                    className="bg-primary-800 py-3.5 rounded-2xl items-center justify-center mt-2"
                                    activeOpacity={0.85}
                                >
                                    <Text className="text-white font-bold text-base">{t("deck_options.next")}</Text>
                                </TouchableOpacity>
                            </View>
                        ) : (
                            <View className="flex-1">
                                <ScrollView className="flex-1 mb-3" showsVerticalScrollIndicator={false}>
                                    {availableTagsForCustom.map((tag) => {
                                        const isChecked = selectedTagsForCustom.includes(tag);
                                        return (
                                            <TouchableOpacity
                                                key={tag}
                                                onPress={() => handleToggleCustomTag(tag)}
                                                className={`p-3.5 rounded-xl mb-2 flex-row justify-between items-center border ${
                                                    isChecked
                                                        ? "bg-primary-50 dark:bg-primary-950/60 border-primary-200 dark:border-primary-900"
                                                        : "bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-800"
                                                }`}
                                            >
                                                <Text
                                                    className={`text-sm font-bold ${
                                                        isChecked
                                                            ? "text-primary-900 dark:text-primary-300"
                                                            : "text-gray-900 dark:text-white"
                                                    }`}
                                                >
                                                    {tag}
                                                </Text>
                                                <Ionicons
                                                    name={isChecked ? "checkbox" : "square-outline"}
                                                    size={20}
                                                    color={isChecked ? (isDark ? "#B7A8C6" : "#5F4F73") : "#B4ACBE"}
                                                />
                                            </TouchableOpacity>
                                        );
                                    })}
                                </ScrollView>

                                <TouchableOpacity
                                    onPress={handleStartCustomStudy}
                                    disabled={!canStartTagStudy}
                                    accessibilityRole="button"
                                    accessibilityState={{ disabled: !canStartTagStudy }}
                                    className={`bg-primary-800 py-3.5 rounded-2xl items-center justify-center ${
                                        !canStartTagStudy ? "opacity-50" : ""
                                    }`}
                                    activeOpacity={0.85}
                                >
                                    <Text className="text-white font-bold text-base">
                                        {t("deck_options.start_custom_study")}
                                    </Text>
                                </TouchableOpacity>
                            </View>
                        )}
                    </View>

                    {isFilterModalVisible && (
                        <View
                            style={{ zIndex: 50 }}
                            className="absolute inset-0 bg-black/50 justify-center items-center px-6"
                        >
                            <Pressable
                                className="absolute inset-0"
                                onPress={() => setIsFilterModalVisible(false)}
                                accessibilityLabel={t("deck_options.select_filter_mode")}
                            />
                            <View
                                accessibilityViewIsModal
                                className="bg-white dark:bg-gray-900 rounded-2xl p-6 w-full max-w-sm border border-gray-200 dark:border-gray-700 shadow-xl"
                            >
                                <View className="flex-row justify-between items-center mb-4 border-b border-gray-200 dark:border-gray-700 pb-3">
                                    <Text className="text-gray-900 dark:text-white text-lg font-bold flex-1 pr-2">
                                        {t("deck_options.select_filter_mode")}
                                    </Text>
                                    <TouchableOpacity onPress={() => setIsFilterModalVisible(false)} className="p-1">
                                        <Ionicons name="close" size={24} color={isDark ? "#B4ACBE" : "#544A5E"} />
                                    </TouchableOpacity>
                                </View>

                                <ScrollView showsVerticalScrollIndicator={false}>
                                    {filterOptions.map((opt) => {
                                        const isSelected = customFilterMode === opt.value;
                                        return (
                                            <TouchableOpacity
                                                key={opt.value}
                                                onPress={() => {
                                                    setCustomFilterMode(opt.value);
                                                    setIsFilterModalVisible(false);
                                                }}
                                                className={`p-3.5 rounded-xl mb-2 flex-row justify-between items-center border ${
                                                    isSelected
                                                        ? "bg-primary-50 dark:bg-primary-950/60 border-primary-200 dark:border-primary-900"
                                                        : "bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-800"
                                                }`}
                                            >
                                                <Text
                                                    className={`text-sm font-bold ${
                                                        isSelected
                                                            ? "text-primary-900 dark:text-primary-300"
                                                            : "text-gray-900 dark:text-white"
                                                    }`}
                                                >
                                                    {opt.label}
                                                </Text>
                                                {isSelected && (
                                                    <Ionicons
                                                        name="checkmark-circle"
                                                        size={20}
                                                        color={isDark ? "#B7A8C6" : "#5F4F73"}
                                                    />
                                                )}
                                            </TouchableOpacity>
                                        );
                                    })}
                                </ScrollView>
                            </View>
                        </View>
                    )}
                </View>
            </Modal>
        </>
    );
};
