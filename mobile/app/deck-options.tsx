import React, { useEffect, useState } from "react";
import {
    View,
    Text,
    TextInput,
    TouchableOpacity,
    ScrollView,
    Switch,
    Alert,
    Modal,

} from "react-native";
import { useColorScheme } from "nativewind";
import { SafeAreaView } from "react-native-safe-area-context";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import Ionicons from "@expo/vector-icons/Ionicons";
import {
    getDeckOptionsLocal,
    saveDeckOptionsLocal,
    increaseTodayLimitsLocal,
    deleteDeckLocal,
    getDecksLocal,
    resolveCanonicalDeckId
} from "../db/helpers/decks";
import {
    CustomStudyFilterMode,
    getMatchingCardsForCustomStudyLocal,
    createCustomStudyDeckLocal,
    getForgottenCardsForCustomStudyLocal,
    getReviewAheadCardsForCustomStudyLocal,
    getPreviewNewCardsForCustomStudyLocal
} from "../db/helpers/custom-study";
import { useAppSettings } from "../db/helpers/app-settings-context";

type CustomOptionType =
    | "increase_new"
    | "increase_review"
    | "forgotten"
    | "ahead"
    | "preview_new"
    | "by_tag";

export default function DeckOptionsScreen() {
    const { deckId } = useLocalSearchParams<{ deckId: string }>();
    const db = useSQLiteContext();
    const router = useRouter();
    const { t } = useAppSettings();

    const filterOptions: { label: string; value: CustomStudyFilterMode }[] = [
        { label: t("deck_options.filter_new"), value: "new" },
        { label: t("deck_options.filter_due"), value: "due" },
        { label: t("deck_options.filter_review"), value: "review" },
        { label: t("deck_options.filter_all_no_reschedule"), value: "all_no_reschedule" }
    ];

    const [newCards, setNewCards] = useState(20);
    const [maxReviews, setMaxReviews] = useState(200);
    const [ignoreLimit, setIgnoreLimit] = useState(false);
    const [publishedDeckId, setPublishedDeckId] = useState<string | null>(null);

    const [isOptionsModalVisible, setIsOptionsModalVisible] = useState(false);
    const [activePromptOption, setActivePromptOption] = useState<CustomOptionType | null>(null);
    const [promptInputValue, setPromptInputValue] = useState("10");

    const [isCustomStudyModalVisible, setIsCustomStudyModalVisible] = useState(false);
    const [customStep, setCustomStep] = useState<1 | 2>(1);
    const [customCardCountInput, setCustomCardCountInput] = useState("20");
    const [customFilterMode, setCustomFilterMode] = useState<CustomStudyFilterMode>("new");
    const [availableTagsForCustom, setAvailableTagsForCustom] = useState<string[]>([]);
    const [selectedTagsForCustom, setSelectedTagsForCustom] = useState<string[]>([]);
    const [isFilterModalVisible, setIsFilterModalVisible] = useState(false);

    useEffect(() => {
        if (deckId) {
            loadOptions();
        }
    }, [deckId, db]);

    const loadOptions = async () => {
        try {
            const data = await getDeckOptionsLocal(db, deckId);
            setNewCards(data.newCardsPerDay);
            setMaxReviews(data.reviewsPerDay);
            setIgnoreLimit(data.newCardsIgnoreReviewLimit);

            const canonicalId = await resolveCanonicalDeckId(db, deckId);
            const decks = await getDecksLocal(db);
            const found = decks.find((d) => d.id === canonicalId);
            setPublishedDeckId(found?.publishedDeckId || null);
        } catch (error) {
            Alert.alert(t("deck_options.error_title"), t("deck_options.error_load"));
        }
    };

    const handleSave = async () => {
        try {
            await saveDeckOptionsLocal(db, deckId, {
                newCardsPerDay: newCards,
                reviewsPerDay: maxReviews,
                newCardsIgnoreReviewLimit: ignoreLimit
            });
            Alert.alert(t("deck_options.save_success_title"), t("deck_options.save_success_msg"), [
                { text: t("deck_options.ok"), onPress: () => router.back() }
            ]);
        } catch (error) {
            Alert.alert(t("deck_options.error_title"), t("deck_options.error_save"));
        }
    };

    const updateNewCards = (val: number) => {
        setNewCards(Math.max(0, val));
    };

    const updateMaxReviews = (val: number) => {
        setMaxReviews(Math.max(0, val));
    };

    const handleSelectOption = (opt: CustomOptionType) => {
        setIsOptionsModalVisible(false);
        if (opt === "by_tag") {
            setCustomStep(1);
            setCustomCardCountInput("20");
            setCustomFilterMode("new");
            setAvailableTagsForCustom([]);
            setSelectedTagsForCustom([]);
            setIsCustomStudyModalVisible(true);
        } else if (opt === "increase_new") {
            setPromptInputValue("10");
            setActivePromptOption(opt);
        } else if (opt === "increase_review") {
            setPromptInputValue("50");
            setActivePromptOption(opt);
        } else if (opt === "forgotten") {
            setPromptInputValue("1");
            setActivePromptOption(opt);
        } else if (opt === "ahead") {
            setPromptInputValue("3");
            setActivePromptOption(opt);
        } else if (opt === "preview_new") {
            setPromptInputValue("20");
            setActivePromptOption(opt);
        }
    };

    const handleExecutePromptOption = async () => {
        if (!activePromptOption) return;
        const val = parseInt(promptInputValue, 10) || 1;
        try {
            if (activePromptOption === "increase_new") {
                await increaseTodayLimitsLocal(db, deckId, val, 0);
                setActivePromptOption(null);
                router.push({
                    pathname: "/review",
                    params: { deckId, deckTitle: t("review.title") }
                });
            } else if (activePromptOption === "increase_review") {
                await increaseTodayLimitsLocal(db, deckId, 0, val);
                setActivePromptOption(null);
                router.push({
                    pathname: "/review",
                    params: { deckId, deckTitle: t("review.title") }
                });
            } else if (activePromptOption === "forgotten") {
                const customDeckId = await getForgottenCardsForCustomStudyLocal(db, deckId, val);
                setActivePromptOption(null);
                router.push({
                    pathname: "/review",
                    params: { deckId: customDeckId, deckTitle: t("deck_options.custom_study_deck") }
                });
            } else if (activePromptOption === "ahead") {
                const customDeckId = await getReviewAheadCardsForCustomStudyLocal(db, deckId, val);
                setActivePromptOption(null);
                router.push({
                    pathname: "/review",
                    params: { deckId: customDeckId, deckTitle: t("deck_options.custom_study_deck") }
                });
            } else if (activePromptOption === "preview_new") {
                const customDeckId = await getPreviewNewCardsForCustomStudyLocal(db, deckId, val);
                setActivePromptOption(null);
                router.push({
                    pathname: "/review",
                    params: { deckId: customDeckId, deckTitle: t("deck_options.custom_study_deck"), noReschedule: "true" }
                });
            }
        } catch (error) {
            Alert.alert(t("deck_options.error_title"), t("deck_options.error_custom_exec"));
        }
    };

    const handleNextStep1 = async () => {
        try {
            const res = await getMatchingCardsForCustomStudyLocal(db, deckId, customFilterMode);
            if (res.availableTags.length === 0) {
                Alert.alert(t("deck_options.notice_title"), t("deck_options.no_matching_cards"));
                return;
            }
            setAvailableTagsForCustom(res.availableTags);
            setSelectedTagsForCustom([...res.availableTags]);
            setCustomStep(2);
        } catch (error) {
            Alert.alert(t("deck_options.error_title"), t("deck_options.error_filter"));
        }
    };

    const handleToggleCustomTag = (tag: string) => {
        setSelectedTagsForCustom((prev) =>
            prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
        );
    };

    const handleStartCustomStudy = async () => {
        try {
            const count = parseInt(customCardCountInput, 10) || 20;
            const customDeckId = await createCustomStudyDeckLocal(
                db,
                deckId,
                count,
                customFilterMode,
                selectedTagsForCustom
            );
            setIsCustomStudyModalVisible(false);
            router.push({
                pathname: "/review",
                params: {
                    deckId: customDeckId,
                    deckTitle: t("deck_options.custom_study_deck"),
                    noReschedule: customFilterMode === "all_no_reschedule" ? "true" : "false"
                }
            });
        } catch (error) {
            Alert.alert(t("deck_options.error_title"), t("deck_options.error_custom_create"));
        }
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

    const handleDeleteDeck = () => {
        Alert.alert(
            t("deck_options.delete_deck_confirm_title"),
            t("deck_options.delete_deck_confirm_msg"),
            [
                { text: t("deck_options.cancel"), style: "cancel" },
                {
                    text: t("deck_options.delete"),
                    style: "destructive",
                    onPress: async () => {
                        try {
                            await deleteDeckLocal(db, deckId);
                            router.dismissTo("/");
                        } catch (error) {
                            Alert.alert(t("deck_options.error_title"), t("deck_options.error_delete"));
                        }
                    }
                }
            ]
        );
    };

    const { colorScheme } = useColorScheme();
    const isDark = colorScheme === "dark";

    return (
        <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950" edges={["bottom", "left", "right"]}>
            <Stack.Screen
                options={{
                    title: t("deck_options.title"),
                    headerRight: () => (
                        <TouchableOpacity onPress={handleSave} className="p-1">
                            <Ionicons name="checkmark-sharp" size={24} color={isDark ? "#B7A8C6" : "#5F4F73"} />
                        </TouchableOpacity>
                    )
                }}
            />

            <ScrollView className="flex-1 px-4 pt-4" showsVerticalScrollIndicator={false}>
                <View className="mb-6">
                    <Text className="text-primary-900 dark:text-primary-400 text-xs font-bold uppercase tracking-wider mb-5">
                        {t("deck_options.daily_limits")}
                    </Text>

                    <View className="flex-row justify-between items-center mb-6">
                        <View className="flex-1 mr-2">
                            <Text className="text-base font-bold text-gray-900 dark:text-white">{t("deck_options.new_cards")}</Text>
                            <Text className="text-xs text-gray-400 dark:text-gray-500">{t("deck_options.cards_per_day")}</Text>
                        </View>
                        <View className="flex-row items-center gap-2">
                            <TouchableOpacity
                                onPress={() => updateNewCards(newCards - 1)}
                                className="p-1"
                            >
                                <Ionicons name="remove-circle-outline" size={26} color={isDark ? "#B7A8C6" : "#5F4F73"} />
                            </TouchableOpacity>
                            <TextInput
                                className="w-16 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl px-2 py-1.5 text-center text-base font-bold text-gray-900 dark:text-white"
                                keyboardType="numeric"
                                value={String(newCards)}
                                onChangeText={(val) => updateNewCards(parseInt(val, 10) || 0)}
                            />
                            <TouchableOpacity
                                onPress={() => updateNewCards(newCards + 1)}
                                className="p-1"
                            >
                                <Ionicons name="add-circle-outline" size={26} color={isDark ? "#B7A8C6" : "#5F4F73"} />
                            </TouchableOpacity>
                        </View>
                    </View>

                    <View className="flex-row justify-between items-center mb-6">
                        <View className="flex-1 mr-2">
                            <Text className="text-base font-bold text-gray-900 dark:text-white">{t("deck_options.max_reviews")}</Text>
                            <Text className="text-xs text-gray-400 dark:text-gray-500">{t("deck_options.cards_per_day")}</Text>
                        </View>
                        <View className="flex-row items-center gap-2">
                            <TouchableOpacity
                                onPress={() => updateMaxReviews(maxReviews - 1)}
                                className="p-1"
                            >
                                <Ionicons name="remove-circle-outline" size={26} color={isDark ? "#B7A8C6" : "#5F4F73"} />
                            </TouchableOpacity>
                            <TextInput
                                className="w-16 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl px-2 py-1.5 text-center text-base font-bold text-gray-900 dark:text-white"
                                keyboardType="numeric"
                                value={String(maxReviews)}
                                onChangeText={(val) => updateMaxReviews(parseInt(val, 10) || 0)}
                            />
                            <TouchableOpacity
                                onPress={() => updateMaxReviews(maxReviews + 1)}
                                className="p-1"
                            >
                                <Ionicons name="add-circle-outline" size={26} color={isDark ? "#B7A8C6" : "#5F4F73"} />
                            </TouchableOpacity>
                        </View>
                    </View>

                    <View className="flex-row justify-between items-center py-2">
                        <Text className="text-sm font-bold text-gray-900 dark:text-white flex-1 mr-3">
                            {t("deck_options.ignore_limit")}
                        </Text>
                        <Switch
                            value={ignoreLimit}
                            onValueChange={setIgnoreLimit}
                            trackColor={{ false: isDark ? "#544A5E" : "#e2e8f0", true: "#5F4F73" }}
                            thumbColor="#ffffff"
                        />
                    </View>
                </View>

                <TouchableOpacity
                    onPress={() => setIsOptionsModalVisible(true)}
                    className="bg-primary-800 py-4 rounded-2xl items-center justify-center flex-row gap-2 mb-4"
                    activeOpacity={0.85}
                >
                    <Ionicons name="sparkles-outline" size={18} color="white" />
                    <Text className="text-white font-bold text-base">
                        {t("deck_options.custom_study")}
                    </Text>
                </TouchableOpacity>

                {publishedDeckId ? (
                    <TouchableOpacity
                        onPress={() => router.push({ pathname: "/edit-deck", params: { deckId } })}
                        className="bg-primary-50 dark:bg-primary-950/40 border border-primary-200 dark:border-primary-900 py-4 rounded-2xl items-center justify-center flex-row gap-2 mb-4"
                        activeOpacity={0.85}
                    >
                        <Ionicons name="cloud-upload-outline" size={18} color={isDark ? "#B7A8C6" : "#5F4F73"} />
                        <Text className="text-primary-800 dark:text-primary-300 font-bold text-base">
                            {t("shared_decks.edit_listing")}
                        </Text>
                    </TouchableOpacity>
                ) : null}

                <TouchableOpacity
                    onPress={handleDeleteDeck}
                    className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 py-4 rounded-2xl items-center justify-center flex-row gap-2 mb-8"
                    activeOpacity={0.85}
                >
                    <Ionicons name="trash-outline" size={18} color="#e11d48" />
                    <Text className="text-rose-600 dark:text-rose-400 font-bold text-base">
                        {t("deck_options.delete_deck")}
                    </Text>
                </TouchableOpacity>
            </ScrollView>

            <Modal
                visible={isOptionsModalVisible}
                animationType="fade"
                transparent={true}
                onRequestClose={() => setIsOptionsModalVisible(false)}
            >
                <View className="flex-1 bg-black/50 justify-center items-center px-6">
                    <View className="bg-white dark:bg-gray-900 rounded-2xl p-6 w-full max-w-sm border border-gray-200 dark:border-gray-700 shadow-xl max-h-[85%]">
                        <View className="flex-row justify-between items-center mb-4 border-b border-gray-200 dark:border-gray-700 pb-3">
                            <Text className="text-gray-900 dark:text-white text-xl font-bold flex-1 pr-2">
                                {t("deck_options.custom_options_title")}
                            </Text>
                            <TouchableOpacity onPress={() => setIsOptionsModalVisible(false)} className="p-1">
                                <Ionicons name="close" size={24} color={isDark ? "#B4ACBE" : "#544A5E"} />
                            </TouchableOpacity>
                        </View>

                        <ScrollView showsVerticalScrollIndicator={false}>
                            <TouchableOpacity
                                onPress={() => handleSelectOption("increase_new")}
                                className="bg-gray-50 dark:bg-gray-800/80 p-3.5 rounded-2xl mb-2.5 flex-row items-center border border-gray-200 dark:border-gray-600"
                            >
                                <Ionicons name="add-circle-outline" size={20} color={isDark ? "#B7A8C6" : "#5F4F73"} className="mr-3" />
                                <Text className="text-gray-900 dark:text-white font-bold text-sm ml-3 flex-1">
                                    {t("deck_options.opt_increase_new")}
                                </Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                onPress={() => handleSelectOption("increase_review")}
                                className="bg-gray-50 dark:bg-gray-800/80 p-3.5 rounded-2xl mb-2.5 flex-row items-center border border-gray-200 dark:border-gray-600"
                            >
                                <Ionicons name="add-circle-outline" size={20} color={isDark ? "#B7A8C6" : "#5F4F73"} className="mr-3" />
                                <Text className="text-gray-900 dark:text-white font-bold text-sm ml-3 flex-1">
                                    {t("deck_options.opt_increase_review")}
                                </Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                onPress={() => handleSelectOption("forgotten")}
                                className="bg-gray-50 dark:bg-gray-800/80 p-3.5 rounded-2xl mb-2.5 flex-row items-center border border-gray-200 dark:border-gray-600"
                            >
                                <Ionicons name="refresh-circle-outline" size={20} color={isDark ? "#B7A8C6" : "#5F4F73"} className="mr-3" />
                                <Text className="text-gray-900 dark:text-white font-bold text-sm ml-3 flex-1">
                                    {t("deck_options.opt_forgotten")}
                                </Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                onPress={() => handleSelectOption("ahead")}
                                className="bg-gray-50 dark:bg-gray-800/80 p-3.5 rounded-2xl mb-2.5 flex-row items-center border border-gray-200 dark:border-gray-600"
                            >
                                <Ionicons name="play-forward-outline" size={20} color={isDark ? "#B7A8C6" : "#5F4F73"} className="mr-3" />
                                <Text className="text-gray-900 dark:text-white font-bold text-sm ml-3 flex-1">
                                    {t("deck_options.opt_ahead")}
                                </Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                onPress={() => handleSelectOption("preview_new")}
                                className="bg-gray-50 dark:bg-gray-800/80 p-3.5 rounded-2xl mb-2.5 flex-row items-center border border-gray-200 dark:border-gray-600"
                            >
                                <Ionicons name="eye-outline" size={20} color={isDark ? "#B7A8C6" : "#5F4F73"} className="mr-3" />
                                <Text className="text-gray-900 dark:text-white font-bold text-sm ml-3 flex-1">
                                    {t("deck_options.opt_preview_new")}
                                </Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                onPress={() => handleSelectOption("by_tag")}
                                className="bg-primary-800 p-3.5 rounded-2xl mb-2 flex-row items-center justify-center gap-2"
                            >
                                <Ionicons name="pricetag-outline" size={18} color="white" />
                                <Text className="text-white font-bold text-sm">
                                    {t("deck_options.opt_by_tag")}
                                </Text>
                            </TouchableOpacity>
                        </ScrollView>
                    </View>
                </View>
            </Modal>

            <Modal
                visible={activePromptOption !== null}
                animationType="fade"
                transparent={true}
                onRequestClose={() => setActivePromptOption(null)}
            >
                <View className="flex-1 bg-black/50 justify-center items-center px-6">
                    <View className="bg-white dark:bg-gray-900 rounded-2xl p-6 w-full max-w-sm border border-gray-200 dark:border-gray-700 shadow-xl">
                        <View className="flex-row justify-between items-center mb-4 border-b border-gray-200 dark:border-gray-700 pb-3">
                            <Text className="text-gray-900 dark:text-white text-lg font-bold flex-1 pr-2">
                                {getPromptTitle()}
                            </Text>
                            <TouchableOpacity onPress={() => setActivePromptOption(null)} className="p-1">
                                <Ionicons name="close" size={24} color={isDark ? "#B4ACBE" : "#544A5E"} />
                            </TouchableOpacity>
                        </View>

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
                onRequestClose={() => setIsCustomStudyModalVisible(false)}
            >
                <View className="flex-1 bg-black/50 justify-center items-center px-6">
                    <View className="bg-white dark:bg-gray-900 rounded-2xl p-6 w-full max-w-sm border border-gray-200 dark:border-gray-700 shadow-xl" style={{ height: 440 }}>
                        <View className="flex-row justify-between items-center mb-4 border-b border-gray-200 dark:border-gray-700 pb-3">
                            <Text className="text-gray-900 dark:text-white text-lg font-bold flex-1 pr-2">
                                {customStep === 1 ? t("deck_options.select_how_many") : t("deck_options.select_tags")}
                            </Text>
                            <TouchableOpacity onPress={() => setIsCustomStudyModalVisible(false)} className="p-1">
                                <Ionicons name="close" size={24} color={isDark ? "#B4ACBE" : "#544A5E"} />
                            </TouchableOpacity>
                        </View>

                        {customStep === 1 ? (
                            <View className="flex-1 justify-between">
                                <ScrollView showsVerticalScrollIndicator={false} className="flex-1">
                                    <Text className="text-gray-700 dark:text-gray-300 text-xs font-bold uppercase mb-2">{t("deck_options.max_cards_count")}</Text>
                                    <TextInput
                                        className="bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl px-4 py-3 text-base font-bold text-gray-900 dark:text-white mb-4"
                                        keyboardType="numeric"
                                        value={customCardCountInput}
                                        onChangeText={setCustomCardCountInput}
                                        placeholder={t("deck_options.card_limit_ph")}
                                        placeholderTextColor="#9A90A8"
                                    />

                                    <Text className="text-gray-700 dark:text-gray-300 text-xs font-bold uppercase mb-2">{t("deck_options.filter_mode")}</Text>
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
                                                    isChecked ? "bg-primary-50 dark:bg-primary-950/60 border-primary-200 dark:border-primary-900" : "bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-800"
                                                }`}
                                            >
                                                <Text className={`text-sm font-bold ${isChecked ? "text-primary-900 dark:text-primary-300" : "text-gray-900 dark:text-white"}`}>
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
                                    className="bg-primary-800 py-3.5 rounded-2xl items-center justify-center"
                                    activeOpacity={0.85}
                                >
                                    <Text className="text-white font-bold text-base">
                                        {t("deck_options.start_custom_study")}
                                    </Text>
                                </TouchableOpacity>
                            </View>
                        )}
                    </View>
                </View>
            </Modal>

            <Modal
                visible={isFilterModalVisible}
                animationType="fade"
                transparent={true}
                onRequestClose={() => setIsFilterModalVisible(false)}
            >
                <View className="flex-1 bg-black/50 justify-center items-center px-6">
                    <View className="bg-white dark:bg-gray-900 rounded-2xl p-6 w-full max-w-sm border border-gray-200 dark:border-gray-700 shadow-xl">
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
                                            isSelected ? "bg-primary-50 dark:bg-primary-950/60 border-primary-200 dark:border-primary-900" : "bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-800"
                                        }`}
                                    >
                                        <Text className={`text-sm font-bold ${isSelected ? "text-primary-900 dark:text-primary-300" : "text-gray-900 dark:text-white"}`}>
                                            {opt.label}
                                        </Text>
                                        {isSelected && (
                                            <Ionicons name="checkmark-circle" size={20} color={isDark ? "#B7A8C6" : "#5F4F73"} />
                                        )}
                                    </TouchableOpacity>
                                );
                            })}
                        </ScrollView>
                    </View>
                </View>
            </Modal>
        </SafeAreaView>
    );
}
