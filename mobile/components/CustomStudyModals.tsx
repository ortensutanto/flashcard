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
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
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
import { controlTokens } from "../constants/theme";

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
    const tokens = controlTokens(colorScheme === "dark");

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
                        style={{
                            width: "100%",
                            maxWidth: 420,
                            maxHeight: "88%",
                            backgroundColor: tokens.controlFill,
                            borderRadius: tokens.controlRadius,
                            ...tokens.controlShadow.card
                        }}
                        className="p-5"
                    >
                        <View className="flex-row justify-between items-start pb-3">
                            <View className="flex-1 pr-2">
                                <Text style={{ color: tokens.title }} className="text-lg font-bold">
                                    {t("deck_options.custom_options_title")}
                                </Text>
                                <Text style={{ color: tokens.secondaryText }} className="text-xs mt-1">
                                    {t("deck_options.custom_options_subtitle")}
                                </Text>
                            </View>
                            <TouchableOpacity
                                onPress={onClose}
                                activeOpacity={0.6}
                                accessibilityRole="button"
                                accessibilityLabel={t("deck_options.cancel")}
                                style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center", marginRight: -8, marginTop: -8 }}
                            >
                                <MaterialIcons name="close" size={22} color={tokens.primaryText} />
                            </TouchableOpacity>
                        </View>

                        <View style={{ height: 1, backgroundColor: tokens.hairline }} className="mb-3" />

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
                                    icon: "layers" as const,
                                    title: t("deck_options.opt_increase_review"),
                                    desc: t("deck_options.opt_increase_review_desc"),
                                    reschedules: true,
                                    isPrimary: false
                                },
                                {
                                    key: "forgotten" as CustomOptionType,
                                    icon: "refresh" as const,
                                    title: t("deck_options.opt_forgotten"),
                                    desc: t("deck_options.opt_forgotten_desc"),
                                    reschedules: true,
                                    isPrimary: false
                                },
                                {
                                    key: "ahead" as CustomOptionType,
                                    icon: "fast-forward" as const,
                                    title: t("deck_options.opt_ahead"),
                                    desc: t("deck_options.opt_ahead_desc"),
                                    reschedules: true,
                                    isPrimary: false
                                },
                                {
                                    key: "preview_new" as CustomOptionType,
                                    icon: "visibility" as const,
                                    title: t("deck_options.opt_preview_new"),
                                    desc: t("deck_options.opt_preview_new_desc"),
                                    reschedules: false,
                                    isPrimary: false
                                },
                                {
                                    key: "by_tag" as CustomOptionType,
                                    icon: "sell" as const,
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
                                    accessibilityRole="button"
                                    accessibilityLabel={opt.title}
                                    style={{ backgroundColor: tokens.controlFillRaise, borderRadius: tokens.controlRadius }}
                                    className="p-3.5 mb-2.5 flex-row items-start"
                                >
                                    <MaterialIcons
                                        name={opt.icon}
                                        size={20}
                                        color={tokens.secondaryText}
                                        style={{ marginRight: 12, marginTop: 1 }}
                                    />
                                    <View className="flex-1">
                                        <View className="flex-row items-center justify-between flex-wrap gap-1">
                                            <Text style={{ color: tokens.primaryText }} className="font-medium text-sm flex-1 pr-1">
                                                {opt.title}
                                            </Text>
                                            <Text
                                                style={{ color: opt.reschedules ? tokens.highlight : tokens.warning }}
                                                className="text-xs font-medium"
                                            >
                                                {opt.reschedules
                                                    ? t("deck_options.badge_reschedule")
                                                    : t("deck_options.badge_no_reschedule")}
                                            </Text>
                                        </View>
                                        <Text style={{ color: tokens.secondaryText }} className="text-xs mt-1">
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
                        style={{
                            width: "100%",
                            maxWidth: 380,
                            backgroundColor: tokens.controlFill,
                            borderRadius: tokens.controlRadius,
                            ...tokens.controlShadow.card
                        }}
                        className="p-6"
                    >
                        <View className="flex-row justify-between items-center pb-3">
                            <Text style={{ color: tokens.title }} className="text-lg font-bold flex-1 pr-2">
                                {getPromptTitle()}
                            </Text>
                            <TouchableOpacity
                                onPress={() => setActivePromptOption(null)}
                                activeOpacity={0.6}
                                accessibilityRole="button"
                                accessibilityLabel={t("deck_options.cancel")}
                                style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center", marginRight: -8, marginTop: -8 }}
                            >
                                <MaterialIcons name="close" size={22} color={tokens.primaryText} />
                            </TouchableOpacity>
                        </View>

                        <View style={{ height: 1, backgroundColor: tokens.hairline }} className="mb-3" />

                        {getPromptDescription() ? (
                            <Text style={{ color: tokens.secondaryText }} className="text-xs mb-4">
                                {getPromptDescription()}
                            </Text>
                        ) : null}

                        <Text style={{ color: tokens.secondaryText }} className="text-xs font-medium mb-2">
                            {getPromptInputLabel()}
                        </Text>
                        <TextInput
                            style={{
                                backgroundColor: tokens.controlFillRaise,
                                borderRadius: tokens.controlRadius,
                                color: tokens.primaryText
                            }}
                            className="px-4 py-3 text-base font-medium mb-5"
                            keyboardType="numeric"
                            value={promptInputValue}
                            onChangeText={setPromptInputValue}
                            autoFocus
                            selectionColor={tokens.highlight}
                            placeholderTextColor={tokens.mutedText}
                        />

                        <TouchableOpacity
                            onPress={handleExecutePromptOption}
                            style={{ backgroundColor: tokens.highlight, borderRadius: tokens.controlRadius }}
                            className="py-3.5 items-center justify-center"
                            activeOpacity={0.85}
                            accessibilityRole="button"
                            accessibilityLabel={t("deck_options.start")}
                        >
                            <Text style={{ color: tokens.highlightInk }} className="text-sm font-medium">
                                {t("deck_options.start")}
                            </Text>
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
                        style={{
                            width: "100%",
                            maxWidth: 380,
                            height: 440,
                            backgroundColor: tokens.controlFill,
                            borderRadius: tokens.controlRadius,
                            ...tokens.controlShadow.card
                        }}
                        className="p-6"
                    >
                        <View className="flex-row justify-between items-center pb-3">
                            <Text style={{ color: tokens.title }} className="text-lg font-bold flex-1 pr-2">
                                {customStep === 1 ? t("deck_options.select_how_many") : t("deck_options.select_tags")}
                            </Text>
                            <TouchableOpacity
                                onPress={closeCustomStudyModal}
                                activeOpacity={0.6}
                                accessibilityRole="button"
                                accessibilityLabel={t("deck_options.cancel")}
                                style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center", marginRight: -8, marginTop: -8 }}
                            >
                                <MaterialIcons name="close" size={22} color={tokens.primaryText} />
                            </TouchableOpacity>
                        </View>

                        <View style={{ height: 1, backgroundColor: tokens.hairline }} className="mb-4" />

                        {customStep === 1 ? (
                            <View className="flex-1 justify-between">
                                <ScrollView showsVerticalScrollIndicator={false} className="flex-1">
                                    <Text style={{ color: tokens.secondaryText }} className="text-xs font-medium mb-2">
                                        {t("deck_options.max_cards_count")}
                                    </Text>
                                    <TextInput
                                        style={{
                                            backgroundColor: tokens.controlFillRaise,
                                            borderRadius: tokens.controlRadius,
                                            color: tokens.primaryText
                                        }}
                                        className="px-4 py-3 text-base font-medium mb-4"
                                        keyboardType="numeric"
                                        value={customCardCountInput}
                                        onChangeText={setCustomCardCountInput}
                                        placeholder={t("deck_options.card_limit_ph")}
                                        placeholderTextColor={tokens.mutedText}
                                        selectionColor={tokens.highlight}
                                    />

                                    <Text style={{ color: tokens.secondaryText }} className="text-xs font-medium mb-2">
                                        {t("deck_options.filter_mode")}
                                    </Text>
                                    <TouchableOpacity
                                        onPress={() => setIsFilterModalVisible(true)}
                                        accessibilityRole="button"
                                        accessibilityLabel={selectedFilterLabel}
                                        style={{ backgroundColor: tokens.controlFillRaise, borderRadius: tokens.controlRadius }}
                                        className="px-4 py-3 flex-row justify-between items-center mb-4"
                                    >
                                        <Text style={{ color: tokens.primaryText }} className="text-sm font-medium flex-1 pr-2">
                                            {selectedFilterLabel}
                                        </Text>
                                        <MaterialIcons name="expand-more" size={20} color={tokens.secondaryText} />
                                    </TouchableOpacity>
                                </ScrollView>

                                <TouchableOpacity
                                    onPress={handleNextStep1}
                                    style={{ backgroundColor: tokens.highlight, borderRadius: tokens.controlRadius }}
                                    className="py-3.5 items-center justify-center mt-2"
                                    activeOpacity={0.85}
                                    accessibilityRole="button"
                                    accessibilityLabel={t("deck_options.next")}
                                >
                                    <Text style={{ color: tokens.highlightInk }} className="text-sm font-medium">
                                        {t("deck_options.next")}
                                    </Text>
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
                                                accessibilityRole="button"
                                                accessibilityState={{ selected: isChecked }}
                                                accessibilityLabel={tag}
                                                style={{
                                                    backgroundColor: isChecked ? tokens.controlFillSelected : tokens.controlFillRaise,
                                                    borderRadius: tokens.controlRadius
                                                }}
                                                className="p-3.5 mb-2 flex-row justify-between items-center"
                                            >
                                                <Text
                                                    style={{ color: isChecked ? tokens.title : tokens.primaryText }}
                                                    className="text-sm font-medium flex-1 pr-3"
                                                >
                                                    {tag}
                                                </Text>
                                                <MaterialIcons
                                                    name={isChecked ? "check-circle" : "crop-square"}
                                                    size={20}
                                                    color={isChecked ? tokens.highlight : tokens.mutedText}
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
                                    style={{
                                        backgroundColor: tokens.highlight,
                                        borderRadius: tokens.controlRadius,
                                        opacity: canStartTagStudy ? 1 : 0.5
                                    }}
                                    className="py-3.5 items-center justify-center"
                                    activeOpacity={0.85}
                                >
                                    <Text style={{ color: tokens.highlightInk }} className="text-sm font-medium">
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
                                style={{
                                    width: "100%",
                                    maxWidth: 380,
                                    backgroundColor: tokens.controlFill,
                                    borderRadius: tokens.controlRadius,
                                    ...tokens.controlShadow.card
                                }}
                                className="p-6"
                            >
                                <View className="flex-row justify-between items-center pb-3">
                                    <Text style={{ color: tokens.title }} className="text-lg font-bold flex-1 pr-2">
                                        {t("deck_options.select_filter_mode")}
                                    </Text>
                                    <TouchableOpacity
                                        onPress={() => setIsFilterModalVisible(false)}
                                        activeOpacity={0.6}
                                        accessibilityRole="button"
                                        accessibilityLabel={t("deck_options.cancel")}
                                        style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center", marginRight: -8, marginTop: -8 }}
                                    >
                                        <MaterialIcons name="close" size={22} color={tokens.primaryText} />
                                    </TouchableOpacity>
                                </View>

                                <View style={{ height: 1, backgroundColor: tokens.hairline }} className="mb-3" />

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
                                                accessibilityRole="button"
                                                accessibilityState={{ selected: isSelected }}
                                                accessibilityLabel={opt.label}
                                                style={{
                                                    backgroundColor: isSelected ? tokens.controlFillSelected : tokens.controlFillRaise,
                                                    borderRadius: tokens.controlRadius
                                                }}
                                                className="p-3.5 mb-2 flex-row justify-between items-center"
                                            >
                                                <Text
                                                    style={{ color: isSelected ? tokens.title : tokens.primaryText }}
                                                    className="text-sm font-medium flex-1 pr-3"
                                                >
                                                    {opt.label}
                                                </Text>
                                                {isSelected && (
                                                    <MaterialIcons name="check-circle" size={20} color={tokens.highlight} />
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
