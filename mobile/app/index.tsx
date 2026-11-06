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
    RefreshControl,
    Platform
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useSQLiteContext } from "expo-sqlite";
import { useColorScheme } from "nativewind";
import Ionicons from "@expo/vector-icons/Ionicons";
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
import { useAppSettings } from "../db/helpers/app-settings-context";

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
    const { t } = useAppSettings();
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

    const getSortOptionLabel = (option: SortOption): string => {
        switch (option) {
            case SortOption.TitleAz:
                return t("home.sort_title_az");
            case SortOption.TitleZa:
                return t("home.sort_title_za");
            case SortOption.RecentUpdated:
                return t("home.sort_recent");
            case SortOption.MostCards:
                return t("home.sort_most_cards");
            case SortOption.FewestCards:
                return t("home.sort_fewest_cards");
            default:
                return option;
        }
    };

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
            Alert.alert(t("create_deck.error_title"), t("create_deck.error_pick_doc"));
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
            Alert.alert(t("create_deck.error_required_title"), t("create_deck.error_deck_name"));
            return;
        }
        if (createMode === "ai" && !aiPrompt.trim() && !attachment) {
            Alert.alert(t("create_deck.error_required_title"), t("create_deck.error_prompt"));
            return;
        }

        setCreating(true);
        try {
            if (createMode === "manual") {
                await createDeckLocal(db, newDeckTitle.trim());
            } else {
                setCreatingStatus(t("home.ai_generating_status"));
                const formData = new FormData();
                formData.append("topic", newDeckTitle.trim());
                formData.append("prompt", aiPrompt.trim());
                formData.append("count", String(cardCount));

                if (attachment) {
                    if (Platform.OS === "web") {
                        const fileRes = await fetch(attachment.uri);
                        const blob = await fileRes.blob();
                        formData.append("file", blob, attachment.name);
                    } else {
                        formData.append("file", {
                            uri: attachment.uri,
                            name: attachment.name,
                            type: attachment.mimeType || "application/octet-stream"
                        } as any);
                    }
                }

                const response = await fetch(`${API_URL}/generate/deck`, {
                    method: "POST",
                    body: formData
                });

                if (!response.ok) {
                    const errData = await response.json().catch(() => ({}));
                    throw new Error(errData.error || t("home.ai_failed"));
                }

                const data = await response.json();
                const cardsArray = Array.isArray(data.data)
                    ? data.data
                    : Array.isArray(data)
                    ? data
                    : [];

                if (cardsArray.length === 0) {
                    throw new Error(t("home.ai_no_cards"));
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
            Alert.alert(t("create_deck.error_title"), e.message || t("create_deck.error_create"));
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
            <View className="px-6 pt-4 pb-5 bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-700">
                <View className="flex-row justify-between items-center">
                    <Text className="text-3xl font-bold text-gray-800 dark:text-gray-100">
                        {activeTab === "home"
                            ? t("home.title")
                            : activeTab === "search"
                            ? t("home.search_title")
                            : activeTab === "stats"
                            ? t("home.stats_title")
                            : t("settings.title")}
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
                    <ActivityIndicator size="large" color="#5F4F73" />
                    <Text className="text-gray-500 dark:text-gray-400 text-sm mt-3 font-medium">
                        {t("home.loading_db")}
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
                            colors={["#5F4F73"]}
                            tintColor={isDark ? "#B7A8C6" : "#5F4F73"}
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
                    <View className="justify-center py-6">
                        <View className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl p-6 w-full">
                            <Text className="text-xl font-bold text-gray-800 dark:text-gray-100">{t("home.no_decks_title")}</Text>
                            <Text className="text-base text-gray-600 dark:text-gray-400 mt-2">
                                {t("home.no_decks_sub")}
                            </Text>
                            <TouchableOpacity
                                activeOpacity={0.85}
                                onPress={() => setIsModalVisible(true)}
                                className="bg-primary-800 active:bg-primary-900 px-6 py-4 rounded-xl mt-6 self-start flex-row items-center gap-2"
                            >
                                <Ionicons name="add" size={20} color="white" />
                                <Text className="text-white font-bold text-base">{t("home.create_a_deck")}</Text>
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
                            colors={["#5F4F73"]}
                            tintColor={isDark ? "#B7A8C6" : "#5F4F73"}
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
                    {decks.length > 0 && (
                        <View className="mb-4 flex-row items-center relative">
                            {tags.length > 0 && (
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
                                        className="w-12 h-12 rounded-lg bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 items-center justify-center mr-2.5"
                                    >
                                        <Ionicons name="close" size={20} color={isDark ? "#B7A8C6" : "#5F4F73"} />
                                    </TouchableOpacity>
                                )}
                                {tags.map((tag) => {
                                    const isSelected = selectedTags.some((t) => t.id === tag.id);
                                    return (
                                        <TouchableOpacity
                                            key={tag.id}
                                            activeOpacity={0.7}
                                            onPress={() => handleTagPress(tag)}
                                            className={`rounded-lg px-4 py-3.5 mr-2.5 border ${
                                                isSelected
                                                    ? "bg-primary-50 dark:bg-primary-950/60 border-primary-200 dark:border-primary-900"
                                                    : "bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-700"
                                            }`}
                                        >
                                            <Text
                                                className={`text-sm font-bold ${
                                                    isSelected ? "text-primary-800 dark:text-primary-300" : "text-gray-700 dark:text-gray-300"
                                                }`}
                                                numberOfLines={1}
                                            >
                                                {tag.name}
                                            </Text>
                                        </TouchableOpacity>
                                    );
                                })}
                            </ScrollView>
                            )}
                            {!tags.length && <View className="flex-1" />}
                            <View className="relative ml-2">
                                <TouchableOpacity
                                    activeOpacity={0.7}
                                    onPress={() => setIsSortModalVisible(true)}
                                    className={`w-12 h-12 rounded-lg items-center justify-center border ${
                                        sortBy
                                            ? "bg-primary-800 border-primary-800"
                                            : "bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-700"
                                    }`}
                                >
                                    <Ionicons
                                        name="funnel-outline"
                                        size={20}
                                        color={sortBy ? "white" : (isDark ? "#B7A8C6" : "#5F4F73")}
                                    />
                                </TouchableOpacity>
                                {sortBy && (
                                    <View className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-primary-800 border border-white dark:border-gray-900" />
                                )}
                            </View>
                        </View>
                    )}
                    {selectedTags.length > 0 && (
                        <View className="bg-primary-50 dark:bg-primary-950/60 border border-primary-200 dark:border-primary-900 rounded-xl px-4 py-3 mb-4 flex-row items-center justify-between">
                            <Text className="text-primary-800 dark:text-primary-300 text-sm font-bold flex-1" numberOfLines={1}>
                                {t("home.decks_with_all_tags").replace("{tags}", selectedTags.map((tag) => tag.name).join(", "))}
                            </Text>
                            <Text className="text-primary-800 dark:text-primary-400 text-xs font-bold ml-2">
                                {t("home.decks_count").replace("{count}", String(visibleDecks.length))}
                            </Text>
                        </View>
                    )}
                    {sortedDecks.length === 0 ? (
                        <Text className="text-gray-500 dark:text-gray-400 text-sm text-center mt-8">
                            {t("home.no_decks_filter")}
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
                            zIndex: 50,
                            shadowColor: "#000",
                            shadowOpacity: isDark ? 0.5 : 0.16,
                            shadowRadius: 24,
                            shadowOffset: { width: 0, height: 12 },
                            elevation: 16
                        }}
                        className="bg-white dark:bg-gray-900 rounded-xl p-2 border border-gray-200 dark:border-gray-700 w-56"
                    >
                        <TouchableOpacity
                            activeOpacity={0.8}
                            onPress={() => {
                                setIsPlusMenuOpen(false);
                                router.push("/shared-decks/" as any);
                            }}
                            className="flex-row items-center gap-3 px-3 py-3.5 rounded-lg active:bg-gray-100 dark:active:bg-gray-800"
                        >
                            <Ionicons name="cloud-download-outline" size={20} color={isDark ? "#B7A8C6" : "#5F4F73"} />
                            <Text className="text-gray-800 dark:text-gray-100 font-bold text-base">
                                {t("home.menu_shared_decks")}
                            </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            activeOpacity={0.8}
                            onPress={() => {
                                setIsPlusMenuOpen(false);
                                setIsModalVisible(true);
                            }}
                            className="flex-row items-center gap-3 px-3 py-3.5 rounded-lg active:bg-gray-100 dark:active:bg-gray-800"
                        >
                            <Ionicons name="folder-open-outline" size={20} color={isDark ? "#B7A8C6" : "#5F4F73"} />
                            <Text className="text-gray-800 dark:text-gray-100 font-bold text-base">
                                {t("home.menu_new_deck")}
                            </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            activeOpacity={0.8}
                            onPress={() => {
                                setIsPlusMenuOpen(false);
                                router.push("/create-card" as any);
                            }}
                            className="flex-row items-center gap-3 px-3 py-3.5 rounded-lg active:bg-gray-100 dark:active:bg-gray-800"
                        >
                            <Ionicons name="create-outline" size={20} color={isDark ? "#B7A8C6" : "#5F4F73"} />
                            <Text className="text-gray-800 dark:text-gray-100 font-bold text-base">
                                {t("home.menu_new_card")}
                            </Text>
                        </TouchableOpacity>
                    </View>
                </>
            )}

            <View
                style={{
                    paddingBottom: Math.max(insets.bottom, 8),
                    height: 64 + Math.max(insets.bottom, 8),
                    shadowColor: "#000",
                    shadowOpacity: isDark ? 0.45 : 0.08,
                    shadowRadius: 12,
                    shadowOffset: { width: 0, height: -4 },
                    elevation: 8
                }}
                className="absolute bottom-0 left-0 right-0 bg-white dark:bg-gray-900 border-t border-gray-200 dark:border-gray-700 px-2 flex-row justify-around items-center z-50"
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
                        color={activeTab === "home" ? (isDark ? "#B7A8C6" : "#5F4F73") : (isDark ? "#8E8496" : "#B4ACBE")}
                    />
                    <Text
                        className={`text-xs mt-1 font-bold ${
                            activeTab === "home" ? "text-primary-800 dark:text-primary-400" : "text-gray-500 dark:text-gray-400"
                        }`}
                    >
                        {t("tabs.home")}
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
                        color={activeTab === "search" ? (isDark ? "#B7A8C6" : "#5F4F73") : (isDark ? "#8E8496" : "#B4ACBE")}
                    />
                    <Text
                        className={`text-xs mt-1 font-bold ${
                            activeTab === "search" ? "text-primary-800 dark:text-primary-400" : "text-gray-500 dark:text-gray-400"
                        }`}
                    >
                        {t("tabs.search")}
                    </Text>
                </TouchableOpacity>

                <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={() => setIsPlusMenuOpen(!isPlusMenuOpen)}
                    className="w-14 h-14 bg-primary-800 rounded-full justify-center items-center border-4 border-white dark:border-gray-900 transform -translate-y-4"
                    style={{
                        shadowColor: "#000",
                        shadowOpacity: isDark ? 0.5 : 0.12,
                        shadowRadius: 8,
                        shadowOffset: { width: 0, height: 4 },
                        elevation: 6
                    }}
                >
                    <Ionicons name={isPlusMenuOpen ? "close" : "add"} size={28} color="white" />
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
                        color={activeTab === "stats" ? (isDark ? "#B7A8C6" : "#5F4F73") : (isDark ? "#8E8496" : "#B4ACBE")}
                    />
                    <Text
                        className={`text-xs mt-1 font-bold ${
                            activeTab === "stats" ? "text-primary-800 dark:text-primary-400" : "text-gray-500 dark:text-gray-400"
                        }`}
                    >
                        {t("tabs.stats")}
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
                        color={activeTab === "settings" ? (isDark ? "#B7A8C6" : "#5F4F73") : (isDark ? "#8E8496" : "#B4ACBE")}
                    />
                    <Text
                        className={`text-xs mt-1 font-bold ${
                            activeTab === "settings" ? "text-primary-800 dark:text-primary-400" : "text-gray-500 dark:text-gray-400"
                        }`}
                    >
                        {t("tabs.settings")}
                    </Text>
                </TouchableOpacity>
            </View>

            <Modal visible={isModalVisible} animationType="slide" transparent={false} onRequestClose={() => setIsModalVisible(false)}>
                <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950">
                    <View className="px-6 py-4 flex-row items-center bg-gray-50 dark:bg-gray-950">
                        <TouchableOpacity
                            onPress={() => setIsModalVisible(false)}
                            className="w-11 h-11 -ml-2 items-center justify-center"
                            activeOpacity={0.7}
                            accessibilityRole="button"
                            accessibilityLabel={t("create_deck.a11y_back")}
                        >
                            <Ionicons name="arrow-back" size={24} color={isDark ? "#DCD3E4" : "#544A5E"} />
                        </TouchableOpacity>
                        <Text className="text-gray-700 dark:text-gray-200 text-xl font-bold flex-1 ml-3">
                            {t("create_deck.title")}
                        </Text>
                    </View>

                    <ScrollView
                        showsVerticalScrollIndicator={false}
                        keyboardShouldPersistTaps="handled"
                        className="flex-1 px-6 pt-2"
                        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 24) }}
                    >
                            <View className="bg-gray-100 dark:bg-gray-800 p-1.5 rounded-lg flex-row border border-gray-200 dark:border-gray-700 min-h-[54px] mb-5">
                                <TouchableOpacity
                                    onPress={() => setCreateMode("manual")}
                                    className={`flex-1 min-h-[46px] rounded-md items-center flex-row justify-center gap-2 ${
                                        createMode === "manual" ? "bg-white dark:bg-gray-900 border border-primary-300 dark:border-primary-800" : "border border-transparent"
                                    }`}
                                    activeOpacity={0.85}
                                    accessibilityRole="button"
                                    accessibilityLabel={t("create_deck.a11y_mode_manual")}
                                    accessibilityState={{ selected: createMode === "manual" }}
                                >
                                    <Ionicons
                                        name="create-outline"
                                        size={18}
                                        color={createMode === "manual" ? (isDark ? "#B7A8C6" : "#5F4F73") : "#8E8496"}
                                    />
                                    <Text
                                        className={`font-bold text-base ${
                                            createMode === "manual" ? "text-primary-800 dark:text-primary-300" : "text-gray-500 dark:text-gray-400"
                                        }`}
                                    >
                                        {t("create_deck.mode_manual")}
                                    </Text>
                                </TouchableOpacity>

                                <TouchableOpacity
                                    onPress={() => setCreateMode("ai")}
                                    className={`flex-1 min-h-[46px] rounded-md items-center flex-row justify-center gap-2 ${
                                        createMode === "ai" ? "bg-white dark:bg-gray-900 border border-primary-300 dark:border-primary-800" : "border border-transparent"
                                    }`}
                                    activeOpacity={0.85}
                                    accessibilityRole="button"
                                    accessibilityLabel={t("create_deck.a11y_mode_ai")}
                                    accessibilityState={{ selected: createMode === "ai" }}
                                >
                                    <Ionicons
                                        name="sparkles-outline"
                                        size={18}
                                        color={createMode === "ai" ? (isDark ? "#B7A8C6" : "#5F4F73") : "#8E8496"}
                                    />
                                    <Text
                                        className={`font-bold text-base ${
                                            createMode === "ai" ? "text-primary-800 dark:text-primary-300" : "text-gray-500 dark:text-gray-400"
                                        }`}
                                    >
                                        {t("create_deck.mode_ai")}
                                    </Text>
                                </TouchableOpacity>
                            </View>

                            <Text className="text-primary-900 dark:text-primary-400 text-base font-bold mb-2">{t("create_deck.deck_name")}</Text>
                            <TextInput
                                className="bg-gray-100 dark:bg-gray-800 rounded-lg px-4 py-3 text-base text-gray-800 dark:text-white mb-4"
                                placeholder={t("create_deck.deck_name_ph")}
                                placeholderTextColor={isDark ? "#B4ACBE" : "#8E8496"}
                                value={newDeckTitle}
                                onChangeText={setNewDeckTitle}
                                accessibilityLabel={t("create_deck.a11y_deck_name")}
                            />

                            {createMode === "ai" && (
                                <View className="mb-2">
                                    <Text className="text-primary-900 dark:text-primary-400 text-base font-bold mb-2">{t("create_deck.instructions")}</Text>
                                    <TextInput
                                        className="bg-gray-100 dark:bg-gray-800 rounded-lg px-4 py-3 text-base text-gray-800 dark:text-white mb-4 min-h-[90px]"
                                        placeholder={t("create_deck.instructions_ph")}
                                        placeholderTextColor={isDark ? "#B4ACBE" : "#8E8496"}
                                        multiline
                                        textAlignVertical="top"
                                        value={aiPrompt}
                                        onChangeText={setAiPrompt}
                                        accessibilityLabel={t("create_deck.a11y_instructions")}
                                    />

                                    <Text className="text-primary-900 dark:text-primary-400 text-base font-bold mb-2">{t("create_deck.card_count")}</Text>
                                    <View className="flex-row items-center justify-between bg-gray-100 dark:bg-gray-800 rounded-lg p-2 mb-4">
                                        <TouchableOpacity
                                            onPress={() => updateCardCount(cardCount - 1)}
                                            accessibilityRole="button"
                                            accessibilityLabel={t("create_deck.a11y_fewer")}
                                            className="w-12 h-12 bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-lg items-center justify-center"
                                        >
                                            <Ionicons name="remove" size={18} color={isDark ? "#B7A8C6" : "#5F4F73"} />
                                        </TouchableOpacity>
                                        <TextInput
                                            className="flex-1 text-center text-base font-bold text-gray-900 dark:text-white"
                                            keyboardType="numeric"
                                            value={cardCountInput}
                                            onChangeText={handleCardCountTextChange}
                                            onBlur={handleCardCountBlur}
                                            accessibilityLabel={t("create_deck.a11y_card_count")}
                                        />
                                        <TouchableOpacity
                                            onPress={() => updateCardCount(cardCount + 1)}
                                            accessibilityRole="button"
                                            accessibilityLabel={t("create_deck.a11y_more")}
                                            className="w-12 h-12 bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-lg items-center justify-center"
                                        >
                                            <Ionicons name="add" size={18} color={isDark ? "#B7A8C6" : "#5F4F73"} />
                                        </TouchableOpacity>
                                    </View>

                                    <Text className="text-primary-900 dark:text-primary-400 text-base font-bold mb-2">{t("create_deck.attachment")}</Text>
                                    {attachment ? (
                                        <View className="bg-primary-50 dark:bg-primary-950/60 border border-primary-200 dark:border-primary-900 rounded-xl p-3.5 flex-row justify-between items-center mb-4">
                                            <View className="flex-row items-center flex-1 pr-2">
                                                <Ionicons
                                                    name={isPowerPointAttachment(attachment) ? "easel" : "document-text-outline"}
                                                    size={20}
                                                    color={isDark ? "#B7A8C6" : "#5F4F73"}
                                                />
                                                <Text className="text-primary-800 dark:text-primary-300 font-bold text-base ml-2.5 flex-1" numberOfLines={1}>
                                                    {attachment.name}
                                                </Text>
                                            </View>
                                            <TouchableOpacity
                                                onPress={handleRemoveAttachment}
                                                className="w-9 h-9 items-center justify-center"
                                                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                                                accessibilityRole="button"
                                                accessibilityLabel={t("create_deck.a11y_remove_attachment")}
                                            >
                                                <Ionicons name="close-circle" size={22} color={isDark ? "#B7A8C6" : "#5F4F73"} />
                                            </TouchableOpacity>
                                        </View>
                                    ) : (
                                        <TouchableOpacity
                                            onPress={handlePickDocument}
                                            className="bg-gray-100 dark:bg-gray-800 border border-dashed border-gray-300 dark:border-gray-700 rounded-xl p-3.5 flex-row items-center justify-center gap-2 mb-4 min-h-[48px]"
                                        accessibilityRole="button"
                                        accessibilityLabel={t("create_deck.a11y_attach_file")}
                                        >
                                            <Ionicons name="attach-outline" size={20} color={isDark ? "#B4ACBE" : "#8E8496"} />
                                            <Text className="text-gray-700 dark:text-gray-300 font-bold text-base">{t("create_deck.attach_file")}</Text>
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
                                    className="flex-1 bg-gray-100 dark:bg-gray-800 py-4 rounded-xl items-center"
                                >
                                    <Text className="text-gray-700 dark:text-gray-300 font-bold text-base">{t("create_deck.cancel")}</Text>
                                </TouchableOpacity>

                                <TouchableOpacity
                                    onPress={handleCreateDeck}
                                    disabled={creating}
                                    className="flex-1 bg-primary-800 active:bg-primary-900 py-4 rounded-xl items-center flex-row justify-center gap-2"
                                    activeOpacity={0.85}
                                >
                                    {creating ? (
                                        <View className="flex-row items-center gap-2">
                                            <ActivityIndicator color="white" size="small" />
                                            <Text className="text-white font-bold text-sm">
                                                {creatingStatus || t("create_deck.creating")}
                                            </Text>
                                        </View>
                                    ) : (
                                        <Text className="text-white font-bold text-base">
                                            {createMode === "ai" ? t("create_deck.generate_count").replace("{count}", String(cardCount)) : t("create_deck.create")}
                                        </Text>
                                    )}
                                </TouchableOpacity>
                            </View>
                        </ScrollView>
                </SafeAreaView>
            </Modal>

            <Modal
                visible={isSortModalVisible}
                animationType="fade"
                transparent={true}
                onRequestClose={() => setIsSortModalVisible(false)}
            >
                <View className="flex-1 bg-black/50 justify-center items-center px-6">
                    <View
                        className="bg-white dark:bg-gray-900 rounded-xl p-6 w-full max-w-sm border border-gray-200 dark:border-gray-700"
                        style={{
                            shadowColor: "#000",
                            shadowOpacity: isDark ? 0.5 : 0.16,
                            shadowRadius: 32,
                            shadowOffset: { width: 0, height: 12 },
                            elevation: 16
                        }}
                    >
                        <View className="flex-row justify-between items-center mb-4 border-b border-gray-200 dark:border-gray-700 pb-3">
                            <Text className="text-gray-800 dark:text-gray-100 text-lg font-bold">
                                {t("home.sort_decks")}
                            </Text>
                            <TouchableOpacity
                                hitSlop={10}
                                onPress={() => setIsSortModalVisible(false)}
                                accessibilityRole="button"
                                accessibilityLabel={t("home.close_sort")}
                                className="w-10 h-10 -mr-2 items-center justify-center"
                            >
                                <Ionicons name="close" size={22} color={isDark ? "#B4ACBE" : "#8E8496"} />
                            </TouchableOpacity>
                        </View>

                        <View>
                            <ScrollView showsVerticalScrollIndicator={false} className="mb-3" style={{ maxHeight: 320 }}>
                                <TouchableOpacity
                                    onPress={() => selectSort(null)}
                                    className={`px-4 py-3.5 rounded-lg mb-2 flex-row justify-between items-center border ${
                                        !sortBy
                                            ? "bg-primary-50 dark:bg-primary-950/60 border-primary-200 dark:border-primary-900"
                                            : "bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-700"
                                    }`}
                                >
                                    <Text className={`text-base font-bold ${
                                        !sortBy ? "text-primary-800 dark:text-primary-300" : "text-gray-700 dark:text-gray-300"
                                    }`}>
                                        {t("home.sort_none")}
                                    </Text>
                                    <Ionicons
                                        name={!sortBy ? "radio-button-on" : "radio-button-off"}
                                        size={20}
                                        color={!sortBy ? "#5F4F73" : "#B4ACBE"}
                                    />
                                </TouchableOpacity>
                                {Object.values(SortOption).map((option) => {
                                    const isSelected = sortBy === option;
                                    return (
                                        <TouchableOpacity
                                            key={option}
                                            onPress={() => selectSort(option)}
                                            className={`px-4 py-3.5 rounded-lg mb-2 flex-row justify-between items-center border ${
                                                isSelected
                                                    ? "bg-primary-50 dark:bg-primary-950/60 border-primary-200 dark:border-primary-900"
                                                    : "bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-700"
                                            }`}
                                        >
                                            <Text className={`text-base font-bold ${
                                                isSelected
                                                    ? "text-primary-800 dark:text-primary-300"
                                                    : "text-gray-700 dark:text-gray-300"
                                            }`}>
                                                {getSortOptionLabel(option)}
                                            </Text>
                                            <Ionicons
                                                name={isSelected ? "radio-button-on" : "radio-button-off"}
                                                size={20}
                                                color={isSelected ? "#5F4F73" : "#B4ACBE"}
                                            />
                                        </TouchableOpacity>
                                    );
                                })}
                            </ScrollView>

                            <TouchableOpacity
                                onPress={() => setIsSortModalVisible(false)}
                                className="bg-primary-800 active:bg-primary-900 py-3.5 rounded-xl items-center justify-center mt-1"
                                activeOpacity={0.85}
                            >
                                <Text className="text-white font-bold text-base">{t("home.done")}</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>

            <SyncStatusPanel />
        </SafeAreaView>
    );
}
