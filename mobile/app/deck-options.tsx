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
    StyleSheet,
    useColorScheme
} from "react-native";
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

const FILTER_OPTIONS: { label: string; value: CustomStudyFilterMode }[] = [
    { label: "New cards only", value: "new" },
    { label: "Due cards only", value: "due" },
    { label: "Review cards", value: "review" },
    { label: "All cards but no reschedule", value: "all_no_reschedule" }
];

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
            Alert.alert("Error", "Failed to load deck options.");
        }
    };

    const handleSave = async () => {
        try {
            await saveDeckOptionsLocal(db, deckId, {
                newCardsPerDay: newCards,
                reviewsPerDay: maxReviews,
                newCardsIgnoreReviewLimit: ignoreLimit
            });
            Alert.alert("Success", "Deck options saved successfully!", [
                { text: "OK", onPress: () => router.back() }
            ]);
        } catch (error) {
            Alert.alert("Error", "Failed to save deck options.");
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
                    params: { deckId, deckTitle: "Study" }
                });
            } else if (activePromptOption === "increase_review") {
                await increaseTodayLimitsLocal(db, deckId, 0, val);
                setActivePromptOption(null);
                router.push({
                    pathname: "/review",
                    params: { deckId, deckTitle: "Study" }
                });
            } else if (activePromptOption === "forgotten") {
                const customDeckId = await getForgottenCardsForCustomStudyLocal(db, deckId, val);
                setActivePromptOption(null);
                router.push({
                    pathname: "/review",
                    params: { deckId: customDeckId, deckTitle: "Custom Study Deck" }
                });
            } else if (activePromptOption === "ahead") {
                const customDeckId = await getReviewAheadCardsForCustomStudyLocal(db, deckId, val);
                setActivePromptOption(null);
                router.push({
                    pathname: "/review",
                    params: { deckId: customDeckId, deckTitle: "Custom Study Deck" }
                });
            } else if (activePromptOption === "preview_new") {
                const customDeckId = await getPreviewNewCardsForCustomStudyLocal(db, deckId, val);
                setActivePromptOption(null);
                router.push({
                    pathname: "/review",
                    params: { deckId: customDeckId, deckTitle: "Custom Study Deck", noReschedule: "true" }
                });
            }
        } catch (error) {
            Alert.alert("Error", "Failed to execute custom study option.");
        }
    };

    const handleNextStep1 = async () => {
        try {
            const res = await getMatchingCardsForCustomStudyLocal(db, deckId, customFilterMode);
            if (res.availableTags.length === 0) {
                Alert.alert("Notice", "There are no cards that fit the description");
                return;
            }
            setAvailableTagsForCustom(res.availableTags);
            setSelectedTagsForCustom([...res.availableTags]);
            setCustomStep(2);
        } catch (error) {
            Alert.alert("Error", "Failed to filter cards.");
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
                    deckTitle: "Custom Study Deck",
                    noReschedule: customFilterMode === "all_no_reschedule" ? "true" : "false"
                }
            });
        } catch (error) {
            Alert.alert("Error", "Failed to create custom study deck.");
        }
    };

    const selectedFilterLabel = FILTER_OPTIONS.find((f) => f.value === customFilterMode)?.label || "";

    const getPromptTitle = () => {
        switch (activePromptOption) {
            case "increase_new": return "Increase today's new card limit";
            case "increase_review": return "Increase today's review card limit";
            case "forgotten": return "Review forgotten cards";
            case "ahead": return "Review ahead";
            case "preview_new": return "Preview new cards";
            default: return "Custom Study";
        }
    };

    const getPromptInputLabel = () => {
        switch (activePromptOption) {
            case "increase_new": return "New cards to add for today";
            case "increase_review": return "Review cards to add for today";
            case "forgotten": return "Forgotten in the last (days)";
            case "ahead": return "Review ahead by (days)";
            case "preview_new": return "New cards to preview";
            default: return "Count";
        }
    };

    const handleDeleteDeck = () => {
        Alert.alert(
            "Delete Deck?",
            "Are you sure you want to delete this deck and all cards inside it? This action cannot be undone.",
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Delete",
                    style: "destructive",
                    onPress: async () => {
                        try {
                            await deleteDeckLocal(db, deckId);
                            router.dismissTo("/");
                        } catch (error) {
                            Alert.alert("Error", "Failed to delete deck.");
                        }
                    }
                }
            ]
        );
    };

    const colorScheme = useColorScheme();
    const isDark = colorScheme === "dark";

    return (
        <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950" edges={["bottom", "left", "right"]}>
            <Stack.Screen
                options={{
                    title: "Deck Options",
                    headerRight: () => (
                        <TouchableOpacity onPress={handleSave} className="p-1">
                            <Ionicons name="checkmark-sharp" size={24} color={isDark ? "#60a5fa" : "#1e40af"} />
                        </TouchableOpacity>
                    )
                }}
            />

            <ScrollView className="flex-1 px-4 pt-4" showsVerticalScrollIndicator={false}>
                <View className="bg-white dark:bg-gray-900 p-5 rounded-2xl border border-gray-100 dark:border-gray-800 mb-6 shadow-xs">
                    <Text className="text-blue-900 dark:text-blue-400 text-xs font-bold uppercase tracking-wider mb-5">
                        Daily Limits
                    </Text>

                    <View className="flex-row justify-between items-center mb-6 pb-4 border-b border-gray-100 dark:border-gray-800">
                        <View className="flex-1 mr-2">
                            <Text className="text-base font-bold text-gray-900 dark:text-white">New Cards</Text>
                            <Text className="text-xs text-gray-400 dark:text-gray-500">Cards per day</Text>
                        </View>
                        <View className="flex-row items-center gap-2">
                            <TouchableOpacity
                                onPress={() => updateNewCards(newCards - 1)}
                                className="p-1"
                            >
                                <Ionicons name="remove-circle-outline" size={26} color={isDark ? "#60a5fa" : "#1e40af"} />
                            </TouchableOpacity>
                            <TextInput
                                className="w-16 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl px-2 py-1.5 text-center text-base font-bold text-gray-900 dark:text-white"
                                keyboardType="numeric"
                                value={String(newCards)}
                                onChangeText={(t) => updateNewCards(parseInt(t, 10) || 0)}
                            />
                            <TouchableOpacity
                                onPress={() => updateNewCards(newCards + 1)}
                                className="p-1"
                            >
                                <Ionicons name="add-circle-outline" size={26} color={isDark ? "#60a5fa" : "#1e40af"} />
                            </TouchableOpacity>
                        </View>
                    </View>

                    <View className="flex-row justify-between items-center mb-6 pb-4 border-b border-gray-100 dark:border-gray-800">
                        <View className="flex-1 mr-2">
                            <Text className="text-base font-bold text-gray-900 dark:text-white">Maximum Reviews</Text>
                            <Text className="text-xs text-gray-400 dark:text-gray-500">Cards per day</Text>
                        </View>
                        <View className="flex-row items-center gap-2">
                            <TouchableOpacity
                                onPress={() => updateMaxReviews(maxReviews - 1)}
                                className="p-1"
                            >
                                <Ionicons name="remove-circle-outline" size={26} color={isDark ? "#60a5fa" : "#1e40af"} />
                            </TouchableOpacity>
                            <TextInput
                                className="w-16 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl px-2 py-1.5 text-center text-base font-bold text-gray-900 dark:text-white"
                                keyboardType="numeric"
                                value={String(maxReviews)}
                                onChangeText={(t) => updateMaxReviews(parseInt(t, 10) || 0)}
                            />
                            <TouchableOpacity
                                onPress={() => updateMaxReviews(maxReviews + 1)}
                                className="p-1"
                            >
                                <Ionicons name="add-circle-outline" size={26} color={isDark ? "#60a5fa" : "#1e40af"} />
                            </TouchableOpacity>
                        </View>
                    </View>

                    <View className="flex-row justify-between items-center py-2">
                        <Text className="text-sm font-bold text-gray-900 dark:text-white flex-1 mr-3">
                            New cards ignore review limit
                        </Text>
                        <Switch
                            value={ignoreLimit}
                            onValueChange={setIgnoreLimit}
                            trackColor={{ false: isDark ? "#374151" : "#e2e8f0", true: "#1e40af" }}
                            thumbColor="#ffffff"
                        />
                    </View>
                </View>

                <TouchableOpacity
                    onPress={() => setIsOptionsModalVisible(true)}
                    className="bg-blue-800 py-4 rounded-2xl items-center justify-center flex-row gap-2 mb-4"
                    activeOpacity={0.85}
                >
                    <Ionicons name="sparkles-outline" size={18} color="white" />
                    <Text className="text-white font-extrabold text-sm uppercase tracking-wider">
                        Custom Study
                    </Text>
                </TouchableOpacity>

                {publishedDeckId ? (
                    <TouchableOpacity
                        onPress={() => router.push({ pathname: "/edit-deck", params: { deckId } })}
                        className="bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 py-4 rounded-2xl items-center justify-center flex-row gap-2 mb-4"
                        activeOpacity={0.85}
                    >
                        <Ionicons name="cloud-upload-outline" size={18} color={isDark ? "#60a5fa" : "#1e40af"} />
                        <Text className="text-blue-800 dark:text-blue-300 font-extrabold text-sm uppercase tracking-wider">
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
                    <Text className="text-rose-600 dark:text-rose-400 font-extrabold text-sm uppercase tracking-wider">
                        Delete Deck
                    </Text>
                </TouchableOpacity>
            </ScrollView>

            {/* Custom Study Options Main Menu Modal */}
            <Modal
                visible={isOptionsModalVisible}
                animationType="fade"
                transparent={true}
                onRequestClose={() => setIsOptionsModalVisible(false)}
            >
                <View className="flex-1 bg-black/50 justify-center items-center px-6">
                    <View className="bg-white dark:bg-gray-900 rounded-3xl p-6 w-full max-w-sm border border-gray-100 dark:border-gray-800 shadow-xl max-h-[85%]">
                        <View className="flex-row justify-between items-center mb-4 border-b border-gray-100 dark:border-gray-800 pb-3">
                            <Text className="text-gray-900 dark:text-white text-lg font-black uppercase tracking-wider">
                                Custom Study Options
                            </Text>
                            <TouchableOpacity onPress={() => setIsOptionsModalVisible(false)} className="p-1">
                                <Ionicons name="close" size={24} color={isDark ? "#94a3b8" : "#1e293b"} />
                            </TouchableOpacity>
                        </View>

                        <ScrollView showsVerticalScrollIndicator={false}>
                            <TouchableOpacity
                                onPress={() => handleSelectOption("increase_new")}
                                className="bg-gray-50 dark:bg-gray-800/80 p-3.5 rounded-2xl mb-2.5 flex-row items-center border border-gray-100 dark:border-gray-700"
                            >
                                <Ionicons name="add-circle-outline" size={20} color={isDark ? "#60a5fa" : "#1e40af"} className="mr-3" />
                                <Text className="text-gray-900 dark:text-white font-bold text-sm ml-3 flex-1">
                                    Increase today's new card limit
                                </Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                onPress={() => handleSelectOption("increase_review")}
                                className="bg-gray-50 dark:bg-gray-800/80 p-3.5 rounded-2xl mb-2.5 flex-row items-center border border-gray-100 dark:border-gray-700"
                            >
                                <Ionicons name="add-circle-outline" size={20} color={isDark ? "#60a5fa" : "#1e40af"} className="mr-3" />
                                <Text className="text-gray-900 dark:text-white font-bold text-sm ml-3 flex-1">
                                    Increase today's review card limit
                                </Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                onPress={() => handleSelectOption("forgotten")}
                                className="bg-gray-50 dark:bg-gray-800/80 p-3.5 rounded-2xl mb-2.5 flex-row items-center border border-gray-100 dark:border-gray-700"
                            >
                                <Ionicons name="refresh-circle-outline" size={20} color={isDark ? "#60a5fa" : "#1e40af"} className="mr-3" />
                                <Text className="text-gray-900 dark:text-white font-bold text-sm ml-3 flex-1">
                                    Review forgotten cards
                                </Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                onPress={() => handleSelectOption("ahead")}
                                className="bg-gray-50 dark:bg-gray-800/80 p-3.5 rounded-2xl mb-2.5 flex-row items-center border border-gray-100 dark:border-gray-700"
                            >
                                <Ionicons name="play-forward-outline" size={20} color={isDark ? "#60a5fa" : "#1e40af"} className="mr-3" />
                                <Text className="text-gray-900 dark:text-white font-bold text-sm ml-3 flex-1">
                                    Review ahead
                                </Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                onPress={() => handleSelectOption("preview_new")}
                                className="bg-gray-50 dark:bg-gray-800/80 p-3.5 rounded-2xl mb-2.5 flex-row items-center border border-gray-100 dark:border-gray-700"
                            >
                                <Ionicons name="eye-outline" size={20} color={isDark ? "#60a5fa" : "#1e40af"} className="mr-3" />
                                <Text className="text-gray-900 dark:text-white font-bold text-sm ml-3 flex-1">
                                    Preview new cards
                                </Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                onPress={() => handleSelectOption("by_tag")}
                                className="bg-blue-800 p-3.5 rounded-2xl mb-2 flex-row items-center justify-center gap-2"
                            >
                                <Ionicons name="pricetag-outline" size={18} color="white" />
                                <Text className="text-white font-bold text-sm">
                                    Study by card state or tag
                                </Text>
                            </TouchableOpacity>
                        </ScrollView>
                    </View>
                </View>
            </Modal>

            {/* Prompt Input Modal for Custom Options 1-5 */}
            <Modal
                visible={activePromptOption !== null}
                animationType="fade"
                transparent={true}
                onRequestClose={() => setActivePromptOption(null)}
            >
                <View className="flex-1 bg-black/50 justify-center items-center px-6">
                    <View className="bg-white dark:bg-gray-900 rounded-3xl p-6 w-full max-w-sm border border-gray-100 dark:border-gray-800 shadow-xl">
                        <View className="flex-row justify-between items-center mb-4 border-b border-gray-100 dark:border-gray-800 pb-3">
                            <Text className="text-gray-900 dark:text-white text-sm font-black uppercase tracking-wider flex-1 pr-2">
                                {getPromptTitle()}
                            </Text>
                            <TouchableOpacity onPress={() => setActivePromptOption(null)} className="p-1">
                                <Ionicons name="close" size={24} color={isDark ? "#94a3b8" : "#1e293b"} />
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
                            className="bg-blue-800 py-3.5 rounded-2xl items-center justify-center"
                            activeOpacity={0.85}
                        >
                            <Text className="text-white font-extrabold text-sm uppercase tracking-wider">Start</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>

            {/* Custom Study Wizard Modal (Option 6) */}
            <Modal
                visible={isCustomStudyModalVisible}
                animationType="fade"
                transparent={true}
                onRequestClose={() => setIsCustomStudyModalVisible(false)}
            >
                <View className="flex-1 bg-black/50 justify-center items-center px-6">
                    <View className="bg-white dark:bg-gray-900 rounded-3xl p-6 w-full max-w-sm border border-gray-100 dark:border-gray-800 shadow-xl" style={{ height: 440 }}>
                        <View className="flex-row justify-between items-center mb-4 border-b border-gray-100 dark:border-gray-800 pb-3">
                            <Text className="text-gray-900 dark:text-white text-base font-black uppercase tracking-wider">
                                {customStep === 1 ? "Select how many cards" : "Select Tags"}
                            </Text>
                            <TouchableOpacity onPress={() => setIsCustomStudyModalVisible(false)} className="p-1">
                                <Ionicons name="close" size={24} color={isDark ? "#94a3b8" : "#1e293b"} />
                            </TouchableOpacity>
                        </View>

                        {customStep === 1 ? (
                            <View className="flex-1 justify-between">
                                <ScrollView showsVerticalScrollIndicator={false} className="flex-1">
                                    <Text className="text-gray-700 dark:text-gray-300 text-xs font-bold uppercase mb-2">Max Cards Count</Text>
                                    <TextInput
                                        className="bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl px-4 py-3 text-base font-bold text-gray-900 dark:text-white mb-4"
                                        keyboardType="numeric"
                                        value={customCardCountInput}
                                        onChangeText={setCustomCardCountInput}
                                        placeholder="Enter card limit..."
                                        placeholderTextColor="#9ca3af"
                                    />

                                    <Text className="text-gray-700 dark:text-gray-300 text-xs font-bold uppercase mb-2">Filter Mode</Text>
                                    <TouchableOpacity
                                        onPress={() => setIsFilterModalVisible(true)}
                                        className="bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl px-4 py-3 flex-row justify-between items-center mb-4"
                                    >
                                        <Text className="text-sm font-bold text-gray-900 dark:text-white flex-1 pr-2">
                                            {selectedFilterLabel}
                                        </Text>
                                        <Ionicons name="chevron-down" size={20} color={isDark ? "#94a3b8" : "#64748b"} />
                                    </TouchableOpacity>
                                </ScrollView>

                                <TouchableOpacity
                                    onPress={handleNextStep1}
                                    className="bg-blue-800 py-3.5 rounded-2xl items-center justify-center mt-2"
                                    activeOpacity={0.85}
                                >
                                    <Text className="text-white font-extrabold text-sm uppercase tracking-wider">Next</Text>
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
                                                    isChecked ? "bg-blue-50 dark:bg-blue-950/60 border-blue-200 dark:border-blue-900" : "bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-800"
                                                }`}
                                            >
                                                <Text className={`text-sm font-bold ${isChecked ? "text-blue-900 dark:text-blue-300" : "text-gray-900 dark:text-white"}`}>
                                                    {tag}
                                                </Text>
                                                <Ionicons
                                                    name={isChecked ? "checkbox" : "square-outline"}
                                                    size={20}
                                                    color={isChecked ? (isDark ? "#60a5fa" : "#1e40af") : "#94a3b8"}
                                                />
                                            </TouchableOpacity>
                                        );
                                    })}
                                </ScrollView>

                                <TouchableOpacity
                                    onPress={handleStartCustomStudy}
                                    className="bg-blue-800 py-3.5 rounded-2xl items-center justify-center"
                                    activeOpacity={0.85}
                                >
                                    <Text className="text-white font-extrabold text-sm uppercase tracking-wider">
                                        Start Custom Study
                                    </Text>
                                </TouchableOpacity>
                            </View>
                        )}
                    </View>
                </View>
            </Modal>

            {/* External Filter Mode Selector Modal */}
            <Modal
                visible={isFilterModalVisible}
                animationType="fade"
                transparent={true}
                onRequestClose={() => setIsFilterModalVisible(false)}
            >
                <View className="flex-1 bg-black/50 justify-center items-center px-6">
                    <View className="bg-white dark:bg-gray-900 rounded-3xl p-6 w-full max-w-sm border border-gray-100 dark:border-gray-800 shadow-xl">
                        <View className="flex-row justify-between items-center mb-4 border-b border-gray-100 dark:border-gray-800 pb-3">
                            <Text className="text-gray-900 dark:text-white text-base font-black uppercase tracking-wider">
                                Select Filter Mode
                            </Text>
                            <TouchableOpacity onPress={() => setIsFilterModalVisible(false)} className="p-1">
                                <Ionicons name="close" size={24} color={isDark ? "#94a3b8" : "#1e293b"} />
                            </TouchableOpacity>
                        </View>

                        <ScrollView showsVerticalScrollIndicator={false}>
                            {FILTER_OPTIONS.map((opt) => {
                                const isSelected = customFilterMode === opt.value;
                                return (
                                    <TouchableOpacity
                                        key={opt.value}
                                        onPress={() => {
                                            setCustomFilterMode(opt.value);
                                            setIsFilterModalVisible(false);
                                        }}
                                        className={`p-3.5 rounded-xl mb-2 flex-row justify-between items-center border ${
                                            isSelected ? "bg-blue-50 dark:bg-blue-950/60 border-blue-200 dark:border-blue-900" : "bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-800"
                                        }`}
                                    >
                                        <Text className={`text-sm font-bold ${isSelected ? "text-blue-900 dark:text-blue-300" : "text-gray-900 dark:text-white"}`}>
                                            {opt.label}
                                        </Text>
                                        {isSelected && (
                                            <Ionicons name="checkmark-circle" size={20} color={isDark ? "#60a5fa" : "#1e40af"} />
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

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: "#F9FAFB",
    },
});
