import React, { useEffect, useState } from "react";
import {
    View,
    Text,
    TouchableOpacity,
    ScrollView,
    TextInput,
    Modal,
    Alert,
    ActivityIndicator,
    Keyboard,
    RefreshControl,
    KeyboardAvoidingView,
    Platform
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useSQLiteContext } from "expo-sqlite";
import { useColorScheme } from "nativewind";
import Ionicons from "@expo/vector-icons/Ionicons";
import { LinearGradient } from "expo-linear-gradient";
import * as DocumentPicker from "expo-document-picker";
import { useFocusEffect, useRouter } from "expo-router";
import { Deck, Card } from "../types";
import { getTopTags, TagWithCount } from "../db/helpers/search";
import { getDecksLocal, createDeckLocal } from "../db/helpers/decks";
import { getCardsLocal, saveCardLocal } from "../db/helpers/cards";
import { getUserDailyProgressAndStreak, DailyProgressAndStreak } from "../db/helpers/user-stats";
import { DeckAccordion } from "../components/DeckAccordion";
import { UserStatsContent } from "../components/UserStatsContent";
import { BrowseContent } from "../components/BrowseContent";
import { SettingsContent } from "../components/SettingsContent";
import { DailyStreakProgressCard } from "../components/DailyStreakProgressCard";
import { SyncButton } from "../components/SyncButton";
import { SyncStatusPanel } from "../components/SyncStatusPanel";
import { API_URL } from "../constants/api";

interface AttachmentFile {
    uri: string;
    name: string;
    mimeType?: string;
}

enum SortOption {
    TitleAz = "Title (A-Z)",
    TitleZa = "Title (Z-A)",
    RecentUpdated = "Recently updated",
    MostCards = "Most cards",
    FewestCards = "Fewest cards"
}

export default function HomeScreen() {
    const db = useSQLiteContext();
    const router = useRouter();
    const { colorScheme } = useColorScheme();
    const isDark = colorScheme === "dark";
    const insets = useSafeAreaInsets();
    const bottomPadding = 130 + Math.max(insets.bottom, 16);

    const [activeTab, setActiveTab] = useState<"home" | "search" | "stats" | "settings">("home");
    const [decks, setDecks] = useState<Deck[]>([]);
    const [cards, setCards] = useState<Card[]>([]);
    const [tags, setTags] = useState<TagWithCount[]>([]);
    const [selectedTags, setSelectedTags] = useState<TagWithCount[]>([]);
    const [isSortModalVisible, setIsSortModalVisible] = useState(false);
    const [sortBy, setSortBy] = useState<SortOption | null>(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [dailyProgress, setDailyProgress] = useState<DailyProgressAndStreak | null>(null);

    const [isPlusMenuOpen, setIsPlusMenuOpen] = useState(false);
    const [isModalVisible, setIsModalVisible] = useState(false);
    const [createMode, setCreateMode] = useState<"manual" | "ai">("manual");
    const [newDeckTitle, setNewDeckTitle] = useState("");
    const [aiPrompt, setAiPrompt] = useState("");
    const [attachment, setAttachment] = useState<AttachmentFile | null>(null);
    const [creating, setCreating] = useState(false);
    const [creatingStatus, setCreatingStatus] = useState("");
    const [cardCount, setCardCount] = useState(20);
    const [cardCountInput, setCardCountInput] = useState("20");

    const sanitizeCardCount = (val: number): number => {
        return Math.max(5, Math.min(30, val));
    };

    const updateCardCount = (val: number) => {
        const clamped = sanitizeCardCount(val);
        setCardCount(clamped);
        setCardCountInput(String(clamped));
    };

    const handleCardCountTextChange = (text: string) => {
        setCardCountInput(text);
        const parsed = parseInt(text, 10);
        if (!isNaN(parsed)) {
            setCardCount(parsed);
        }
    };

    const handleCardCountBlur = () => {
        const parsed = parseInt(cardCountInput, 10);
        if (isNaN(parsed)) {
            updateCardCount(20);
        } else {
            updateCardCount(parsed);
        }
    };

    const fetchData = async (isRefresh: boolean = false) => {
        try {
            if (!isRefresh) {
                setLoading(true);
            }
            const [decksData, cardsData, tagsData, streakData] = await Promise.all([
                getDecksLocal(db),
                getCardsLocal(db),
                getTopTags(db),
                getUserDailyProgressAndStreak(db)
            ]);
            setDecks(decksData);
            setCards(cardsData);
            setTags(tagsData);
            setDailyProgress(streakData);
        } catch (e) {
            console.warn("Failed to load local data:", e);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    const onRefresh = () => {
        setRefreshing(true);
        fetchData(true);
    };

    useFocusEffect(
        React.useCallback(() => {
            fetchData();
        }, [db])
    );

    const handlePickDocument = async () => {
        try {
            const res = await DocumentPicker.getDocumentAsync({
                type: [
                    "text/plain",
                    "application/pdf",
                    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
                    "application/vnd.ms-powerpoint"
                ],
                copyToCacheDirectory: true
            });

            if (!res.canceled && res.assets && res.assets.length > 0) {
                const asset = res.assets[0];
                setAttachment({
                    uri: asset.uri,
                    name: asset.name,
                    mimeType: asset.mimeType
                });
            }
        } catch (e) {
            Alert.alert("Error", "Failed to pick document.");
        }
    };

    const isPowerPointAttachment = (attachment: AttachmentFile) => {
        const mime = (attachment.mimeType || "").toLowerCase();
        const name = (attachment.name || "").toLowerCase();
        return (
            mime === "application/vnd.openxmlformats-officedocument.presentationml.presentation" ||
            mime === "application/vnd.ms-powerpoint" ||
            name.endsWith(".pptx") ||
            name.endsWith(".ppt")
        );
    };

    const handleRemoveAttachment = () => {
        setAttachment(null);
    };

    const handleCreateDeck = async () => {
        if (!newDeckTitle.trim()) {
            Alert.alert("Required", "Please enter a deck name.");
            return;
        }

        setCreating(true);
        try {
            if (createMode === "manual") {
                await createDeckLocal(db, newDeckTitle.trim());
            } else {
                setCreatingStatus("Generating flashcards with AI...");
                const formData = new FormData();
                formData.append("topic", newDeckTitle.trim());
                formData.append("prompt", aiPrompt.trim());
                formData.append("count", String(cardCount));

                if (attachment) {
                    formData.append("file", {
                        uri: attachment.uri,
                        name: attachment.name,
                        type: attachment.mimeType || "application/octet-stream"
                    } as any);
                }

                const response = await fetch(`${API_URL}/generate/deck`, {
                    method: "POST",
                    body: formData
                });

                if (!response.ok) {
                    const errData = await response.json().catch(() => ({}));
                    throw new Error(errData.error || "AI service failed to generate cards.");
                }

                const data = await response.json();
                const cardsArray = Array.isArray(data.data)
                    ? data.data
                    : Array.isArray(data)
                    ? data
                    : [];

                if (cardsArray.length === 0) {
                    throw new Error("No cards were generated.");
                }

                const newDeck = await createDeckLocal(db, newDeckTitle.trim());

                for (const cardData of cardsArray) {
                    const rawType = cardData.cardType;
                    const cardType =
                        rawType === "Cloze Deletion" || rawType === "Image Occlusion"
                            ? rawType
                            : "Question and Answer";
                    const payload =
                        cardData.payload ||
                        { front: cardData.front || "", back: cardData.back || "" };
                    await saveCardLocal(db, {
                        deckId: newDeck.id,
                        cardType,
                        payload
                    });
                }
            }

            setNewDeckTitle("");
            setAiPrompt("");
            setAttachment(null);
            setCreateMode("manual");
            setIsModalVisible(false);
            await fetchData();
        } catch (e: any) {
            Alert.alert("Error", e.message || "Failed to create deck.");
        } finally {
            setCreating(false);
            setCreatingStatus("");
        }
    };

    const handleTagPress = (tag: TagWithCount) => {
        setSelectedTags((prev) => {
            const already = prev.find((t) => t.id === tag.id);
            return already ? prev.filter((t) => t.id !== tag.id) : [...prev, tag];
        });
    };

    const getCardsForDeck = (deck: Deck) => {
        return cards.filter(
            (card) => card.deckId === deck.id || card.deckId === deck.title
        );
    };

    const cardHasTag = (card: Card, tagName: string): boolean => {
        if (!card.tags) return false;
        return card.tags.split(",").map((t) => t.trim()).includes(tagName);
    };

    const visibleDecks = decks.filter((d) => {
        const deckCards = getCardsForDeck(d);
        return selectedTags.every((tag) => deckCards.some((card) => cardHasTag(card, tag.name)));
    });

    const sortedDecks = sortBy ? [...visibleDecks].sort((a, b) => {
        switch (sortBy) {
            case SortOption.TitleAz:
                return a.title.toLowerCase().localeCompare(b.title.toLowerCase());
            case SortOption.TitleZa:
                return b.title.toLowerCase().localeCompare(a.title.toLowerCase());
            case SortOption.RecentUpdated:
                return (b.updatedAt?.getTime() ?? 0) - (a.updatedAt?.getTime() ?? 0);
            case SortOption.MostCards: {
                const ac = getCardsForDeck(a).length;
                const bc = getCardsForDeck(b).length;
                return bc - ac;
            }
            case SortOption.FewestCards: {
                const ac = getCardsForDeck(a).length;
                const bc = getCardsForDeck(b).length;
                return ac - bc;
            }
            default:
                return 0;
        }
    }) : [...visibleDecks];

    const selectSort = (option: SortOption | null) => {
        setSortBy(sortBy === option ? null : option);
        setIsSortModalVisible(false);
    };

    return (
        <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950" edges={["top", "left", "right"]}>
            <View className="px-6 pt-4 pb-5 bg-white dark:bg-gray-900 border-b border-gray-100 dark:border-gray-800 shadow-xs">
                <Text className="text-blue-900 dark:text-blue-400 text-xs font-black uppercase tracking-widest">
                    Synapz Flashcards
                </Text>
                <View className="flex-row justify-between items-center mt-1">
                    <Text className="text-blue-900 dark:text-white text-3xl font-black">
                        {activeTab === "home"
                            ? "Your Decks"
                            : activeTab === "search"
                            ? "Search & Browse"
                            : activeTab === "stats"
                            ? "User Statistics"
                            : "Settings"}
                    </Text>
                    {activeTab === "home" && <SyncButton />}
                </View>
            </View>

            {activeTab === "stats" ? (
                <UserStatsContent paddingBottom={bottomPadding} />
            ) : activeTab === "search" ? (
                <BrowseContent paddingBottom={bottomPadding} />
            ) : activeTab === "settings" ? (
                <SettingsContent paddingBottom={bottomPadding} />
            ) : loading ? (
                <View className="flex-1 justify-center items-center">
                    <ActivityIndicator size="large" color="#1e40af" />
                    <Text className="text-gray-400 text-sm mt-3 font-semibold">
                        Loading your database...
                    </Text>
                </View>
            ) : decks.length === 0 ? (
                <ScrollView
                    className="flex-1 px-6 pt-6"
                    contentContainerStyle={{ paddingBottom: bottomPadding }}
                    showsVerticalScrollIndicator={false}
                    refreshControl={
                        <RefreshControl
                            refreshing={refreshing}
                            onRefresh={onRefresh}
                            colors={["#1e40af"]}
                            tintColor={isDark ? "#60a5fa" : "#1e40af"}
                        />
                    }
                >
                    {dailyProgress && (
                        <DailyStreakProgressCard
                            currentStreak={dailyProgress.currentStreak}
                            todayReviewsCount={dailyProgress.todayReviewsCount}
                            dueTodayCards={dailyProgress.dueTodayCards}
                            onPress={() => setActiveTab("stats")}
                            className="mb-5"
                        />
                    )}
                    <View className="justify-center items-center py-6">
                        <View className="bg-white dark:bg-gray-900 p-8 rounded-3xl border border-gray-100 dark:border-gray-800 items-center w-full max-w-sm">
                            <Ionicons name="folder-open-outline" size={60} color="#94a3b8" />
                            <Text className="text-gray-900 dark:text-white text-xl font-black mt-4 text-center">No Decks Found</Text>
                            <Text className="text-gray-400 dark:text-gray-500 text-sm text-center mt-2">
                                Create your first deck or generate 20 cards with AI.
                            </Text>
                            <TouchableOpacity
                                onPress={() => setIsModalVisible(true)}
                                className="bg-blue-800 px-6 py-3.5 rounded-2xl mt-6 flex-row items-center gap-2"
                            >
                                <Ionicons name="add" size={20} color="white" />
                                <Text className="text-white font-extrabold text-sm">Create New Deck</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </ScrollView>
            ) : (
                <ScrollView
                    className="flex-1 px-6 pt-6"
                    contentContainerStyle={{ paddingBottom: bottomPadding }}
                    showsVerticalScrollIndicator={false}
                    refreshControl={
                        <RefreshControl
                            refreshing={refreshing}
                            onRefresh={onRefresh}
                            colors={["#1e40af"]}
                            tintColor={isDark ? "#60a5fa" : "#1e40af"}
                        />
                    }
                >
                    {dailyProgress && (
                        <DailyStreakProgressCard
                            currentStreak={dailyProgress.currentStreak}
                            todayReviewsCount={dailyProgress.todayReviewsCount}
                            dueTodayCards={dailyProgress.dueTodayCards}
                            onPress={() => setActiveTab("stats")}
                            className="mb-5"
                        />
                    )}
                    {tags.length > 0 && (
                        <View className="mb-4 flex-row items-center relative">
                            <ScrollView
                                horizontal
                                showsHorizontalScrollIndicator={false}
                                contentContainerStyle={{ flexDirection: "row", paddingRight: 8 }}
                                style={{ height: 44 }}
                                className="flex-1"
                            >
                                {selectedTags.length > 0 && (
                                    <TouchableOpacity
                                        activeOpacity={0.7}
                                        onPress={() => setSelectedTags([])}
                                        hitSlop={6}
                                        className="w-10 h-10 rounded-full bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 items-center justify-center mr-2.5 shadow-2xs"
                                    >
                                        <Ionicons name="close" size={20} color={isDark ? "#60a5fa" : "#1e40af"} />
                                    </TouchableOpacity>
                                )}
                                {tags.map((tag) => {
                                    const isSelected = selectedTags.some((t) => t.id === tag.id);
                                    return (
                                        <TouchableOpacity
                                            key={tag.id}
                                            activeOpacity={0.7}
                                            onPress={() => handleTagPress(tag)}
                                            className={`rounded-full px-5 py-2.5 mr-2.5 shadow-xs border ${
                                                isSelected
                                                    ? "bg-blue-800 border-blue-800"
                                                    : "bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-800"
                                            }`}
                                        >
                                            <Text
                                                className={`text-sm font-extrabold ${
                                                    isSelected ? "text-white" : "text-gray-800 dark:text-gray-200"
                                                }`}
                                                numberOfLines={1}
                                            >
                                                {tag.name}
                                            </Text>
                                        </TouchableOpacity>
                                    );
                                })}
                            </ScrollView>
                            <LinearGradient
                                colors={[isDark ? "rgba(3,7,18,0)" : "rgba(249,250,251,0)", isDark ? "rgb(3,7,18)" : "rgb(249,250,251)"]}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 1, y: 0 }}
                                style={{ position: "absolute", right: 0, width: 36, height: 44 }}
                                pointerEvents="none"
                            />
                            <View className="relative ml-2">
                                <TouchableOpacity
                                    activeOpacity={0.7}
                                    onPress={() => setIsSortModalVisible(true)}
                                    className={`w-11 h-11 rounded-full items-center justify-center shadow-sm border ${
                                        sortBy
                                            ? "bg-blue-800 border-blue-300"
                                            : "bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-800"
                                    }`}
                                >
                                    <Ionicons
                                        name="funnel-outline"
                                        size={20}
                                        color={sortBy ? "white" : (isDark ? "#60a5fa" : "#1e40af")}
                                    />
                                </TouchableOpacity>
                                {sortBy && (
                                    <View className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-blue-800 border border-white dark:border-gray-900" />
                                )}
                            </View>
                        </View>
                    )}
                    {selectedTags.length > 0 && (
                        <View className="bg-blue-50 dark:bg-blue-950/60 border border-blue-100 dark:border-blue-900 rounded-2xl px-4 py-3 mb-4 flex-row items-center justify-between">
                            <Text className="text-blue-900 dark:text-blue-300 text-sm font-extrabold flex-1" numberOfLines={1}>
                                Decks with all tags: {selectedTags.map((t) => t.name).join(", ")}
                            </Text>
                            <Text className="text-blue-800 dark:text-blue-400 text-xs font-bold ml-2">
                                {visibleDecks.length} decks
                            </Text>
                        </View>
                    )}
                    {sortedDecks.length === 0 ? (
                        <Text className="text-gray-400 dark:text-gray-500 text-sm text-center mt-8">
                            No decks match the current filter.
                        </Text>
                    ) : sortedDecks.map((deck) => (
                        <DeckAccordion
                            key={deck.id}
                            deck={deck}
                            cards={getCardsForDeck(deck)}
                            onDeleteDeck={fetchData}
                        />
                    ))}
                </ScrollView>
            )}

            {isPlusMenuOpen && (
                <>
                    <TouchableOpacity
                        activeOpacity={1}
                        onPress={() => setIsPlusMenuOpen(false)}
                        className="absolute inset-0 bg-transparent z-40"
                    />

                    <View
                        style={{
                            position: "absolute",
                            bottom: 76 + Math.max(insets.bottom, 8),
                            alignSelf: "center",
                            zIndex: 50
                        }}
                        className="bg-white dark:bg-gray-900 rounded-3xl p-3 border border-gray-100 dark:border-gray-800 shadow-2xl w-60"
                    >
                        <TouchableOpacity
                            activeOpacity={0.8}
                            onPress={() => {
                                setIsPlusMenuOpen(false);
                                router.push("/shared-decks/" as any);
                            }}
                            className="flex-row items-center gap-3 p-3 rounded-2xl active:bg-gray-100 dark:active:bg-gray-800"
                        >
                            <Ionicons name="cloud-download-outline" size={22} color={isDark ? "#60a5fa" : "#1e40af"} />
                            <Text className="text-gray-900 dark:text-white font-extrabold text-sm">
                                Get shared decks
                            </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            activeOpacity={0.8}
                            onPress={() => {
                                setIsPlusMenuOpen(false);
                                setIsModalVisible(true);
                            }}
                            className="flex-row items-center gap-3 p-3 rounded-2xl active:bg-gray-100 dark:active:bg-gray-800"
                        >
                            <Ionicons name="folder-open-outline" size={22} color={isDark ? "#60a5fa" : "#1e40af"} />
                            <Text className="text-gray-900 dark:text-white font-extrabold text-sm">
                                Create deck
                            </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            activeOpacity={0.8}
                            onPress={() => {
                                setIsPlusMenuOpen(false);
                                router.push("/create-card" as any);
                            }}
                            className="flex-row items-center gap-3 p-3 rounded-2xl active:bg-gray-100 dark:active:bg-gray-800"
                        >
                            <Ionicons name="create-outline" size={22} color={isDark ? "#60a5fa" : "#1e40af"} />
                            <Text className="text-gray-900 dark:text-white font-extrabold text-sm">
                                Create card
                            </Text>
                        </TouchableOpacity>
                    </View>
                </>
            )}

            <View
                style={{ paddingBottom: Math.max(insets.bottom, 8), height: 64 + Math.max(insets.bottom, 8) }}
                className="absolute bottom-0 left-0 right-0 bg-white dark:bg-gray-900 border-t border-gray-200/80 dark:border-gray-800 px-2 flex-row justify-around items-center shadow-lg z-50"
            >
                <TouchableOpacity
                    onPress={() => {
                        setIsPlusMenuOpen(false);
                        setActiveTab("home");
                    }}
                    className="items-center justify-center flex-1 py-1"
                    activeOpacity={0.8}
                >
                    <Ionicons
                        name={activeTab === "home" ? "home" : "home-outline"}
                        size={22}
                        color={activeTab === "home" ? (isDark ? "#60a5fa" : "#1e40af") : "#94a3b8"}
                    />
                    <Text
                        className={`text-[10px] mt-0.5 font-bold ${
                            activeTab === "home" ? "text-blue-900 dark:text-blue-400 font-black" : "text-gray-400 dark:text-gray-500"
                        }`}
                    >
                        Home
                    </Text>
                </TouchableOpacity>

                <TouchableOpacity
                    onPress={() => {
                        setIsPlusMenuOpen(false);
                        setActiveTab("search");
                    }}
                    className="items-center justify-center flex-1 py-1"
                    activeOpacity={0.8}
                >
                    <Ionicons
                        name={activeTab === "search" ? "search" : "search-outline"}
                        size={22}
                        color={activeTab === "search" ? (isDark ? "#60a5fa" : "#1e40af") : "#94a3b8"}
                    />
                    <Text
                        className={`text-[10px] mt-0.5 font-bold ${
                            activeTab === "search" ? "text-blue-900 dark:text-blue-400 font-black" : "text-gray-400 dark:text-gray-500"
                        }`}
                    >
                        Search
                    </Text>
                </TouchableOpacity>

                <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={() => setIsPlusMenuOpen(!isPlusMenuOpen)}
                    className="w-13 h-13 bg-blue-800 rounded-full justify-center items-center shadow-md border-4 border-white dark:border-gray-900 transform -translate-y-4"
                >
                    <Ionicons name={isPlusMenuOpen ? "close" : "add"} size={30} color="white" />
                </TouchableOpacity>

                <TouchableOpacity
                    onPress={() => {
                        setIsPlusMenuOpen(false);
                        setActiveTab("stats");
                    }}
                    className="items-center justify-center flex-1 py-1"
                    activeOpacity={0.8}
                >
                    <Ionicons
                        name={activeTab === "stats" ? "stats-chart" : "stats-chart-outline"}
                        size={22}
                        color={activeTab === "stats" ? (isDark ? "#60a5fa" : "#1e40af") : "#94a3b8"}
                    />
                    <Text
                        className={`text-[10px] mt-0.5 font-bold ${
                            activeTab === "stats" ? "text-blue-900 dark:text-blue-400 font-black" : "text-gray-400 dark:text-gray-500"
                        }`}
                    >
                        Stats
                    </Text>
                </TouchableOpacity>

                <TouchableOpacity
                    onPress={() => {
                        setIsPlusMenuOpen(false);
                        setActiveTab("settings");
                    }}
                    className="items-center justify-center flex-1 py-1"
                    activeOpacity={0.8}
                >
                    <Ionicons
                        name={activeTab === "settings" ? "settings" : "settings-outline"}
                        size={22}
                        color={activeTab === "settings" ? (isDark ? "#60a5fa" : "#1e40af") : "#94a3b8"}
                    />
                    <Text
                        className={`text-[10px] mt-0.5 font-bold ${
                            activeTab === "settings" ? "text-blue-900 dark:text-blue-400 font-black" : "text-gray-400 dark:text-gray-500"
                        }`}
                    >
                        Settings
                    </Text>
                </TouchableOpacity>
            </View>

            <Modal visible={isModalVisible} transparent animationType="slide" onRequestClose={() => setIsModalVisible(false)}>
                <KeyboardAvoidingView
                    behavior={Platform.OS === "ios" ? "padding" : "height"}
                    className="flex-1 bg-black/50 justify-end"
                >
                    <View
                        style={{ paddingBottom: Math.max(insets.bottom, 16) }}
                        className="bg-white dark:bg-gray-900 rounded-t-[32px] p-6 shadow-2xl border-t border-gray-100 dark:border-gray-800 max-h-[90%]"
                    >
                        <View className="w-12 h-1 bg-gray-200 dark:bg-gray-700 rounded-full align-self-center mb-4 mx-auto" />

                        <View className="flex-row items-center justify-between mb-1">
                            <Text className="text-blue-900 dark:text-blue-400 text-2xl font-black">
                                Create New Deck
                            </Text>
                            <TouchableOpacity
                                hitSlop={8}
                                onPress={() => Keyboard.dismiss()}
                                className="bg-gray-100 dark:bg-gray-800 p-2 rounded-full"
                                accessibilityLabel="Dismiss keyboard"
                            >
                                <Ionicons name="chevron-down" size={18} color={isDark ? "#94a3b8" : "#64748b"} />
                            </TouchableOpacity>
                        </View>
                        <Text className="text-gray-400 dark:text-gray-400 text-sm font-semibold mb-4">
                            Choose manual creation or generate cards with AI.
                        </Text>

                        <ScrollView
                            showsVerticalScrollIndicator={false}
                            keyboardShouldPersistTaps="handled"
                            className="flex-shrink"
                        >
                            <View className="flex-row bg-gray-100 dark:bg-gray-800 p-1.5 rounded-2xl mb-5 border border-gray-200/60 dark:border-gray-700">
                                <TouchableOpacity
                                    onPress={() => setCreateMode("manual")}
                                    className={`flex-1 py-3 rounded-xl items-center flex-row justify-center gap-2 ${
                                        createMode === "manual" ? "bg-white dark:bg-gray-700 shadow-xs border border-gray-200/80 dark:border-gray-600" : ""
                                    }`}
                                    activeOpacity={0.85}
                                >
                                    <Ionicons
                                        name="create-outline"
                                        size={18}
                                        color={createMode === "manual" ? (isDark ? "#60a5fa" : "#1e40af") : "#64748b"}
                                    />
                                    <Text
                                        className={`font-bold text-sm ${
                                            createMode === "manual" ? "text-blue-900 dark:text-blue-300 font-extrabold" : "text-gray-500 dark:text-gray-400"
                                        }`}
                                    >
                                        Manual
                                    </Text>
                                </TouchableOpacity>

                                <TouchableOpacity
                                    onPress={() => setCreateMode("ai")}
                                    className={`flex-1 py-3 rounded-xl items-center flex-row justify-center gap-2 ${
                                        createMode === "ai" ? "bg-blue-800 shadow-xs" : ""
                                    }`}
                                    activeOpacity={0.85}
                                >
                                    <Ionicons
                                        name="sparkles-outline"
                                        size={18}
                                        color={createMode === "ai" ? "white" : "#64748b"}
                                    />
                                    <Text
                                        className={`font-bold text-sm ${
                                            createMode === "ai" ? "text-white font-extrabold" : "text-gray-500 dark:text-gray-400"
                                        }`}
                                    >
                                        Generate with AI
                                    </Text>
                                </TouchableOpacity>
                            </View>

                            <Text className="text-gray-700 dark:text-gray-300 text-xs font-bold uppercase mb-2">Deck Name</Text>
                            <TextInput
                                className="bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-2xl p-4 text-base text-gray-800 dark:text-white font-medium mb-4"
                                placeholder="e.g., Anatomy, Japanese N5, Biology"
                                placeholderTextColor="#9ca3af"
                                value={newDeckTitle}
                                onChangeText={setNewDeckTitle}
                            />

                            {createMode === "ai" && (
                                <View className="mb-2">
                                    <View className="flex-row items-center justify-between mb-2">
                                        <Text className="text-gray-700 dark:text-gray-300 text-xs font-bold uppercase">AI Instructions / Prompt</Text>
                                        <TouchableOpacity
                                            hitSlop={6}
                                            onPress={() => Keyboard.dismiss()}
                                            className="flex-row items-center gap-1 bg-gray-100 dark:bg-gray-800 px-2 py-1 rounded-lg"
                                        >
                                            <Ionicons name="checkmark-done" size={14} color={isDark ? "#60a5fa" : "#1e40af"} />
                                            <Text className="text-[11px] font-bold text-blue-900 dark:text-blue-300">Done Typing</Text>
                                        </TouchableOpacity>
                                    </View>
                                    <TextInput
                                        className="bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-2xl p-4 text-base text-gray-800 dark:text-white font-medium mb-4 min-h-[90px]"
                                        placeholder="Enter topic or prompt to generate cards..."
                                        placeholderTextColor="#9ca3af"
                                        multiline
                                        textAlignVertical="top"
                                        value={aiPrompt}
                                        onChangeText={setAiPrompt}
                                    />

                                    <Text className="text-gray-700 dark:text-gray-300 text-xs font-bold uppercase mb-2">Number of Cards (5 - 30)</Text>
                                    <View className="flex-row items-center justify-between bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-2xl p-2.5 mb-4">
                                        <TouchableOpacity
                                            onPress={() => updateCardCount(cardCount - 1)}
                                            className="w-10 h-10 bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl items-center justify-center shadow-xs"
                                        >
                                            <Ionicons name="remove" size={18} color={isDark ? "#60a5fa" : "#1e40af"} />
                                        </TouchableOpacity>
                                        <TextInput
                                            className="flex-1 text-center text-base font-extrabold text-gray-900 dark:text-white"
                                            keyboardType="numeric"
                                            value={cardCountInput}
                                            onChangeText={handleCardCountTextChange}
                                            onBlur={handleCardCountBlur}
                                        />
                                        <TouchableOpacity
                                            onPress={() => updateCardCount(cardCount + 1)}
                                            className="w-10 h-10 bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl items-center justify-center shadow-xs"
                                        >
                                            <Ionicons name="add" size={18} color={isDark ? "#60a5fa" : "#1e40af"} />
                                        </TouchableOpacity>
                                    </View>

                                    <Text className="text-gray-700 dark:text-gray-300 text-xs font-bold uppercase mb-2">Attachment (Optional)</Text>
                                    {attachment ? (
                                        <View className="bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-900 rounded-2xl p-3.5 flex-row justify-between items-center mb-4">
                                            <View className="flex-row items-center flex-1 pr-2">
                                                <Ionicons
                                                    name={isPowerPointAttachment(attachment) ? "easel" : "document-text-outline"}
                                                    size={20}
                                                    color={isDark ? "#60a5fa" : "#1e40af"}
                                                />
                                                <Text className="text-blue-900 dark:text-blue-300 font-bold text-sm ml-2.5 flex-1" numberOfLines={1}>
                                                    {attachment.name}
                                                </Text>
                                            </View>
                                            <TouchableOpacity onPress={handleRemoveAttachment} className="p-1">
                                                <Ionicons name="close-circle" size={22} color={isDark ? "#60a5fa" : "#1e40af"} />
                                            </TouchableOpacity>
                                        </View>
                                    ) : (
                                        <TouchableOpacity
                                            onPress={handlePickDocument}
                                            className="bg-gray-50 dark:bg-gray-800/60 border border-dashed border-gray-300 dark:border-gray-700 rounded-2xl p-3.5 flex-row items-center justify-center gap-2 mb-4"
                                        >
                                            <Ionicons name="attach-outline" size={20} color="#64748b" />
                                            <Text className="text-gray-600 dark:text-gray-400 font-bold text-sm">Attach File or Document</Text>
                                        </TouchableOpacity>
                                    )}
                                </View>
                            )}

                            <View className="flex-row gap-4 mt-2 mb-2">
                                <TouchableOpacity
                                    onPress={() => {
                                        setNewDeckTitle("");
                                        setAiPrompt("");
                                        setAttachment(null);
                                        setCardCount(20);
                                        setCardCountInput("20");
                                        setCreateMode("manual");
                                        setIsModalVisible(false);
                                    }}
                                    disabled={creating}
                                    className="flex-1 bg-gray-100 dark:bg-gray-800 py-4 rounded-2xl items-center"
                                >
                                    <Text className="text-gray-600 dark:text-gray-300 font-extrabold">Cancel</Text>
                                </TouchableOpacity>

                                <TouchableOpacity
                                    onPress={handleCreateDeck}
                                    disabled={creating}
                                    className="flex-1 bg-blue-800 py-4 rounded-2xl items-center shadow-sm flex-row justify-center gap-2"
                                    activeOpacity={0.85}
                                >
                                    {creating ? (
                                        <View className="flex-row items-center gap-2">
                                            <ActivityIndicator color="white" size="small" />
                                            <Text className="text-white font-extrabold text-xs">
                                                {creatingStatus || "Creating..."}
                                            </Text>
                                        </View>
                                    ) : (
                                        <Text className="text-white font-extrabold">
                                            {createMode === "ai" ? `Generate ${cardCount} Cards` : "Create Deck"}
                                        </Text>
                                    )}
                                </TouchableOpacity>
                            </View>
                        </ScrollView>
                    </View>
                </KeyboardAvoidingView>
            </Modal>

            <Modal
                visible={isSortModalVisible}
                animationType="fade"
                transparent={true}
                onRequestClose={() => setIsSortModalVisible(false)}
            >
                <View className="flex-1 bg-black/50 justify-center items-center px-6">
                    <View className="bg-white dark:bg-gray-900 rounded-3xl p-6 w-full max-w-sm border border-gray-100 dark:border-gray-800 shadow-xl" style={{ height: 420 }}>
                        <View className="flex-row justify-between items-center mb-4 border-b border-gray-100 dark:border-gray-800 pb-3">
                            <Text className="text-gray-900 dark:text-white text-base font-black uppercase tracking-wider">
                                Sort Decks
                            </Text>
                            <TouchableOpacity onPress={() => setIsSortModalVisible(false)} className="p-1">
                                <Ionicons name="close" size={24} color={isDark ? "#94a3b8" : "#1e293b"} />
                            </TouchableOpacity>
                        </View>

                        <View className="flex-1">
                            <ScrollView showsVerticalScrollIndicator={false} className="flex-1 mb-3">
                                <TouchableOpacity
                                    onPress={() => selectSort(null)}
                                    className={`p-3.5 rounded-xl mb-2 flex-row justify-between items-center border ${
                                        !sortBy
                                            ? "bg-blue-50 dark:bg-blue-950/60 border-blue-200 dark:border-blue-900"
                                            : "bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-800"
                                    }`}
                                >
                                    <Text className={`text-sm font-extrabold ${
                                        !sortBy ? "text-blue-900 dark:text-blue-300" : "text-gray-900 dark:text-gray-200"
                                    }`}>
                                        No sort (default)
                                    </Text>
                                    <Ionicons
                                        name={!sortBy ? "radio-button-on" : "radio-button-off"}
                                        size={20}
                                        color={!sortBy ? "#1e40af" : "#94a3b8"}
                                    />
                                </TouchableOpacity>
                                {Object.values(SortOption).map((option) => {
                                    const isSelected = sortBy === option;
                                    return (
                                        <TouchableOpacity
                                            key={option}
                                            onPress={() => selectSort(option)}
                                            className={`p-3.5 rounded-xl mb-2 flex-row justify-between items-center border ${
                                                isSelected
                                                    ? "bg-blue-50 dark:bg-blue-950/60 border-blue-200 dark:border-blue-900"
                                                    : "bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-800"
                                            }`}
                                        >
                                            <Text className={`text-sm font-extrabold ${
                                                isSelected
                                                    ? "text-blue-900 dark:text-blue-300"
                                                    : "text-gray-900 dark:text-gray-200"
                                            }`}>
                                                {option}
                                            </Text>
                                            <Ionicons
                                                name={isSelected ? "radio-button-on" : "radio-button-off"}
                                                size={20}
                                                color={isSelected ? "#1e40af" : "#94a3b8"}
                                            />
                                        </TouchableOpacity>
                                    );
                                })}
                            </ScrollView>

                            <TouchableOpacity
                                onPress={() => setIsSortModalVisible(false)}
                                className="bg-blue-800 py-3.5 rounded-2xl items-center justify-center"
                                activeOpacity={0.85}
                            >
                                <Text className="text-white font-extrabold text-sm uppercase tracking-wider">Done</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>

            <SyncStatusPanel />
        </SafeAreaView>
    );
}