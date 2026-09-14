import React, { useEffect, useState, useCallback } from "react";
import {
    View,
    Text,
    TextInput,
    TouchableOpacity,
    ScrollView,
    ActivityIndicator,
    Keyboard,
    Alert,
    Modal
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useRouter } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useAppSettings } from "../db/helpers/app-settings-context";
import {
    getTopTags,
    search,
    TagWithCount,
    DeckSearchResult,
    CardSearchResult
} from "../db/helpers/search";
import { createCustomStudyFromCardIdsLocal } from "../db/helpers/custom-study";

const TAG_ICONS: Record<string, keyof typeof MaterialCommunityIcons.glyphMap> = {
    neurology: "brain",
    musculoskeletal: "bone",
    respiratory: "lungs",
    microbiology: "bacteria-outline",
    anatomy: "human",
    pharmacology: "pill"
};

function iconForTag(name: string): keyof typeof MaterialCommunityIcons.glyphMap {
    return TAG_ICONS[name.toLowerCase()] ?? "tag-outline";
}

const MAX_HISTORY = 5;

interface BrowseContentProps {
    paddingBottom?: number;
}

export const BrowseContent: React.FC<BrowseContentProps> = ({ paddingBottom = 110 }) => {
    const db = useSQLiteContext();
    const router = useRouter();
    const { t } = useAppSettings();

    const [query, setQuery] = useState("");
    const [history, setHistory] = useState<string[]>([]);
    const [topTags, setTopTags] = useState<TagWithCount[]>([]);
    const [tagsLoading, setTagsLoading] = useState(true);

    const [results, setResults] = useState<{
        decks: DeckSearchResult[];
        tags: TagWithCount[];
        cards: CardSearchResult[];
    }>({ decks: [], tags: [], cards: [] });
    const [searching, setSearching] = useState(false);
    const [selectedTagIds, setSelectedTagIds] = useState<string[]>([]);
    const [tagMatchAll, setTagMatchAll] = useState(false);
    const [resultCardIds, setResultCardIds] = useState<string[]>([]);
    const [isTagModalOpen, setIsTagModalOpen] = useState(false);

    const isSearchingActive = query.trim().length > 0 || selectedTagIds.length > 0;

    const loadTopTags = useCallback(async () => {
        setTagsLoading(true);
        try {
            const rows = await getTopTags(db);
            setTopTags(rows);
        } catch (e) {
            console.warn("Failed to load tags", e);
        } finally {
            setTagsLoading(false);
        }
    }, [db]);

    useEffect(() => {
        loadTopTags();
    }, [loadTopTags]);

    const executeSearch = useCallback(
        async (searchQuery: string, tagIds: string[], matchAll: boolean) => {
            const trimmed = searchQuery.trim();
            if (!trimmed && tagIds.length === 0) {
                setResults({ decks: [], tags: [], cards: [] });
                setResultCardIds([]);
                return;
            }
            setSearching(true);
            try {
                const res = await search(db, trimmed, tagIds, matchAll);
                setResults(res);
                setResultCardIds(res.cards.map((c) => c.id));
            } catch (e) {
                console.warn("Search failed", e);
            } finally {
                setSearching(false);
            }
        },
        [db]
    );

    useEffect(() => {
        if (!query.trim() && selectedTagIds.length === 0) {
            setResults({ decks: [], tags: [], cards: [] });
            setResultCardIds([]);
            return;
        }
        const handle = setTimeout(() => {
            executeSearch(query, selectedTagIds, tagMatchAll);
        }, 200);
        return () => clearTimeout(handle);
    }, [query, selectedTagIds, tagMatchAll, executeSearch]);

    const commitSearch = (value: string) => {
        const trimmed = value.trim();
        if (!trimmed) return;
        setHistory((prev) => [trimmed, ...prev.filter((h) => h !== trimmed)].slice(0, MAX_HISTORY));
    };

    const handleSearchPress = () => {
        Keyboard.dismiss();
        if (query.trim()) {
            commitSearch(query);
        }
        executeSearch(query, selectedTagIds, tagMatchAll);
    };

    const clearTextSearch = () => {
        setQuery("");
        if (selectedTagIds.length === 0) {
            setResults({ decks: [], tags: [], cards: [] });
            setResultCardIds([]);
        }
    };

    const handleResetAllSearch = () => {
        setQuery("");
        setSelectedTagIds([]);
        setResults({ decks: [], tags: [], cards: [] });
        setResultCardIds([]);
    };

    const removeHistoryItem = (index: number) => {
        setHistory((prev) => prev.filter((_, i) => i !== index));
    };

    const openDeck = (deck: DeckSearchResult) => {
        if (query.trim()) commitSearch(query);
        router.push({ pathname: "/edit-deck", params: { deckId: deck.id } });
    };

    const openCard = (card: CardSearchResult) => {
        if (query.trim()) commitSearch(query);
        router.push({ pathname: "/create-card", params: { deckId: card.deckId, cardId: card.id } });
    };

    const toggleTagSelect = (tagId: string) => {
        setSelectedTagIds((prev) =>
            prev.includes(tagId) ? prev.filter((id) => id !== tagId) : [...prev, tagId]
        );
    };

    const removeSelectedTag = (tagId: string) => {
        setSelectedTagIds((prev) => prev.filter((id) => id !== tagId));
    };

    const handleSelectTagFromSearch = (tagId: string) => {
        if (!selectedTagIds.includes(tagId)) {
            setSelectedTagIds((prev) => [...prev, tagId]);
        }
    };

    const startTagStudy = async () => {
        if (resultCardIds.length === 0) {
            Alert.alert("No cards", "No cards match the selected tags.");
            return;
        }
        setSearching(true);
        try {
            const customDeckId = await createCustomStudyFromCardIdsLocal(db, resultCardIds);
            router.push({
                pathname: "/review",
                params: { deckId: customDeckId, deckTitle: "Custom Study" }
            });
        } catch (e) {
            console.warn("Failed to start custom study", e);
        } finally {
            setSearching(false);
        }
    };

    const getTagById = (tagId: string) => {
        return topTags.find((t) => t.id === tagId) ?? { id: tagId, name: tagId, noteCount: 0 };
    };

    return (
        <ScrollView
            className="flex-1 px-5 pt-4"
            contentContainerStyle={{ paddingBottom }}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
        >
            <View className="flex-row items-center bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl px-4 h-12 mb-3 shadow-xs">
                {isSearchingActive && (
                    <TouchableOpacity
                        hitSlop={8}
                        onPress={handleResetAllSearch}
                        className="mr-2.5 -ml-1"
                        accessibilityLabel={t("browse.back_to_tags")}
                        accessibilityRole="button"
                    >
                        <Ionicons name="arrow-back" size={22} color="#1e40af" />
                    </TouchableOpacity>
                )}

                <TextInput
                    value={query}
                    onChangeText={setQuery}
                    onSubmitEditing={handleSearchPress}
                    placeholder={t("browse.search_placeholder")}
                    placeholderTextColor="#9CA3AF"
                    className="flex-1 text-base text-gray-900 dark:text-white"
                    returnKeyType="search"
                />

                {query.length > 0 && (
                    <TouchableOpacity hitSlop={8} onPress={clearTextSearch} className="pl-2">
                        <Ionicons name="close-circle" size={18} color="#9CA3AF" />
                    </TouchableOpacity>
                )}

                <TouchableOpacity
                    hitSlop={8}
                    onPress={handleSearchPress}
                    disabled={searching}
                    className="pl-2"
                >
                    {searching ? (
                        <ActivityIndicator size="small" color="#9CA3AF" />
                    ) : (
                        <Ionicons name="search" size={20} color="#6B7280" />
                    )}
                </TouchableOpacity>
            </View>

            {isSearchingActive && (
                <View className="mb-4">
                    <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={{ alignItems: "center", gap: 8 }}
                    >
                        {selectedTagIds.map((tagId) => {
                            const tag = getTagById(tagId);
                            return (
                                <View
                                    key={tagId}
                                    className="flex-row items-center bg-blue-50 dark:bg-blue-950/70 border border-blue-200 dark:border-blue-900 px-3 py-1.5 rounded-full"
                                >
                                    <MaterialCommunityIcons
                                        name={iconForTag(tag.name)}
                                        size={15}
                                        color="#2563eb"
                                        style={{ marginRight: 5 }}
                                    />
                                    <Text className="text-blue-900 dark:text-blue-300 font-extrabold text-xs mr-1.5">
                                        {tag.name}
                                    </Text>
                                    <TouchableOpacity
                                        hitSlop={6}
                                        onPress={() => removeSelectedTag(tagId)}
                                    >
                                        <Ionicons name="close-circle" size={16} color="#3b82f6" />
                                    </TouchableOpacity>
                                </View>
                            );
                        })}

                        <TouchableOpacity
                            onPress={() => setIsTagModalOpen(true)}
                            className="flex-row items-center bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 px-3 py-1.5 rounded-full"
                            activeOpacity={0.7}
                        >
                            <Ionicons name="add" size={16} color="#6B7280" style={{ marginRight: 4 }} />
                            <Text className="text-gray-700 dark:text-gray-300 font-bold text-xs">
                                {t("browse.add_tag")}
                            </Text>
                        </TouchableOpacity>

                        {selectedTagIds.length > 1 && (
                            <TouchableOpacity
                                onPress={() => setTagMatchAll(!tagMatchAll)}
                                className="bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 px-2.5 py-1.5 rounded-full"
                                activeOpacity={0.7}
                            >
                                <Text className="text-gray-600 dark:text-gray-400 font-extrabold text-xs">
                                    {tagMatchAll ? "Match: ALL" : "Match: ANY"}
                                </Text>
                            </TouchableOpacity>
                        )}
                    </ScrollView>
                </View>
            )}

            {isSearchingActive ? (
                <SearchResults
                    results={results}
                    searching={searching}
                    hasActiveFilters={selectedTagIds.length > 0}
                    onBack={handleResetAllSearch}
                    onOpenDeck={openDeck}
                    onOpenCard={openCard}
                    onSelectTag={handleSelectTagFromSearch}
                    onStartStudy={startTagStudy}
                />
            ) : (
                <>
                    {history.length > 0 && (
                        <View className="bg-white dark:bg-gray-900 p-4 rounded-3xl border border-gray-100 dark:border-gray-800 mb-5 shadow-xs">
                            <Text className="text-gray-400 dark:text-gray-500 text-xs font-black uppercase tracking-wider mb-2">
                                Recent Searches
                            </Text>
                            {history.map((item, index) => (
                                <View
                                    key={`${item}-${index}`}
                                    className="flex-row items-center justify-between py-2 border-b border-gray-50 dark:border-gray-800"
                                >
                                    <TouchableOpacity
                                        className="flex-row items-center gap-3 flex-1"
                                        onPress={() => setQuery(item)}
                                    >
                                        <Ionicons name="time-outline" size={18} color="#6B7280" />
                                        <Text className="text-gray-900 dark:text-white font-bold text-sm" numberOfLines={1}>
                                            {item}
                                        </Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity hitSlop={8} onPress={() => removeHistoryItem(index)}>
                                        <Ionicons name="close" size={18} color="#9CA3AF" />
                                    </TouchableOpacity>
                                </View>
                            ))}
                        </View>
                    )}

                    <View className="bg-white dark:bg-gray-900 p-5 rounded-3xl border border-gray-100 dark:border-gray-800 mb-5 shadow-xs">
                        <View className="flex-row items-center justify-between mb-4 pb-2 border-b border-gray-100 dark:border-gray-800">
                            <Text className="text-gray-900 dark:text-white font-black text-sm uppercase tracking-wider">Top Tags</Text>
                            <TouchableOpacity
                                hitSlop={8}
                                onPress={loadTopTags}
                                className="flex-row items-center gap-1"
                            >
                                <Ionicons name="refresh" size={14} color="#9CA3AF" />
                                <Text className="text-gray-400 dark:text-gray-500 text-xs font-bold">Refresh</Text>
                            </TouchableOpacity>
                        </View>

                        {tagsLoading ? (
                            <ActivityIndicator className="my-6" color="#1e40af" />
                        ) : topTags.length === 0 ? (
                            <Text className="text-gray-400 dark:text-gray-500 text-sm text-center my-6">
                                No tags yet — tag a card to see it here.
                            </Text>
                        ) : (
                            <View className="flex-row flex-wrap justify-between">
                                {topTags.map((tag) => {
                                    const isSelected = selectedTagIds.includes(tag.id);
                                    return (
                                        <TouchableOpacity
                                            key={tag.id}
                                            activeOpacity={0.7}
                                            onPress={() => toggleTagSelect(tag.id)}
                                            className={`items-center mb-4 p-2 rounded-2xl border ${
                                                isSelected
                                                    ? "bg-blue-50 dark:bg-blue-950/60 border-blue-200 dark:border-blue-900"
                                                    : "bg-gray-50 dark:bg-gray-950 border-gray-100 dark:border-gray-800"
                                            }`}
                                            style={{ width: "31%" }}
                                        >
                                            <View className="w-12 h-12 bg-white dark:bg-gray-900 rounded-xl items-center justify-center mb-1.5 shadow-2xs">
                                                <MaterialCommunityIcons
                                                    name={iconForTag(tag.name)}
                                                    size={22}
                                                    color="#3b82f6"
                                                />
                                            </View>
                                            <Text
                                                className={`text-xs text-center font-extrabold ${
                                                    isSelected ? "text-blue-900 dark:text-blue-300" : "text-gray-800 dark:text-gray-200"
                                                }`}
                                                numberOfLines={1}
                                            >
                                                {tag.name}
                                            </Text>
                                        </TouchableOpacity>
                                    );
                                })}
                            </View>
                        )}
                    </View>
                </>
            )}

            <Modal
                visible={isTagModalOpen}
                animationType="slide"
                transparent
                onRequestClose={() => setIsTagModalOpen(false)}
            >
                <View className="flex-1 justify-end bg-black/50">
                    <TouchableOpacity
                        className="flex-1"
                        activeOpacity={1}
                        onPress={() => setIsTagModalOpen(false)}
                    />
                    <View className="bg-white dark:bg-gray-900 rounded-t-3xl p-5 max-h-[85%] border-t border-gray-100 dark:border-gray-800">
                        <View className="flex-row items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-800 mb-4">
                            <View className="flex-row items-center gap-2">
                                <Ionicons name="pricetags-outline" size={20} color="#1e40af" />
                                <Text className="text-gray-900 dark:text-white font-black text-base">
                                    {t("browse.filter_by_tags")}
                                </Text>
                            </View>
                            <TouchableOpacity
                                hitSlop={8}
                                onPress={() => setIsTagModalOpen(false)}
                            >
                                <Ionicons name="close" size={22} color="#9CA3AF" />
                            </TouchableOpacity>
                        </View>

                        <View className="flex-row bg-gray-100 dark:bg-gray-800 p-1 rounded-xl border border-gray-200/60 dark:border-gray-700 mb-4">
                            <TouchableOpacity
                                onPress={() => setTagMatchAll(false)}
                                className={`flex-1 py-2 rounded-lg items-center justify-center ${
                                    !tagMatchAll ? "bg-white dark:bg-gray-900 shadow-2xs" : ""
                                }`}
                            >
                                <Text className={!tagMatchAll ? "text-blue-900 dark:text-blue-300 font-extrabold text-xs" : "text-gray-500 font-bold text-xs"}>
                                    {t("browse.match_any")}
                                </Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                onPress={() => setTagMatchAll(true)}
                                className={`flex-1 py-2 rounded-lg items-center justify-center ${
                                    tagMatchAll ? "bg-white dark:bg-gray-900 shadow-2xs" : ""
                                }`}
                            >
                                <Text className={tagMatchAll ? "text-blue-900 dark:text-blue-300 font-extrabold text-xs" : "text-gray-500 font-bold text-xs"}>
                                    {t("browse.match_all")}
                                </Text>
                            </TouchableOpacity>
                        </View>

                        <ScrollView showsVerticalScrollIndicator={false} className="max-h-[380px]">
                            {tagsLoading ? (
                                <ActivityIndicator className="my-6" color="#1e40af" />
                            ) : topTags.length === 0 ? (
                                <Text className="text-gray-400 dark:text-gray-500 text-sm text-center my-6">
                                    No tags available.
                                </Text>
                            ) : (
                                <View className="flex-row flex-wrap justify-between pb-4">
                                    {topTags.map((tag) => {
                                        const isSelected = selectedTagIds.includes(tag.id);
                                        return (
                                            <TouchableOpacity
                                                key={tag.id}
                                                activeOpacity={0.7}
                                                onPress={() => toggleTagSelect(tag.id)}
                                                className={`items-center mb-3 p-2.5 rounded-2xl border ${
                                                    isSelected
                                                        ? "bg-blue-50 dark:bg-blue-950/60 border-blue-300 dark:border-blue-700"
                                                        : "bg-gray-50 dark:bg-gray-950 border-gray-100 dark:border-gray-800"
                                                }`}
                                                style={{ width: "31%" }}
                                            >
                                                <View className="w-12 h-12 bg-white dark:bg-gray-900 rounded-xl items-center justify-center mb-1.5 shadow-2xs">
                                                    <MaterialCommunityIcons
                                                        name={iconForTag(tag.name)}
                                                        size={24}
                                                        color={isSelected ? "#2563eb" : "#3b82f6"}
                                                    />
                                                </View>
                                                <Text
                                                    className={`text-xs text-center font-extrabold ${
                                                        isSelected ? "text-blue-900 dark:text-blue-300" : "text-gray-800 dark:text-gray-200"
                                                    }`}
                                                    numberOfLines={1}
                                                >
                                                    {tag.name}
                                                </Text>
                                                <Text className="text-[10px] text-gray-400 font-semibold mt-0.5">
                                                    {tag.noteCount} cards
                                                </Text>
                                            </TouchableOpacity>
                                        );
                                    })}
                                </View>
                            )}
                        </ScrollView>

                        <View className="flex-row gap-3 pt-3 border-t border-gray-100 dark:border-gray-800 mt-2">
                            <TouchableOpacity
                                onPress={() => setSelectedTagIds([])}
                                className="flex-1 bg-gray-100 dark:bg-gray-800 py-3 rounded-xl items-center"
                            >
                                <Text className="text-gray-600 dark:text-gray-300 font-bold text-sm">
                                    {t("browse.clear_all")}
                                </Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                onPress={() => setIsTagModalOpen(false)}
                                className="flex-1 bg-blue-800 py-3 rounded-xl items-center"
                                activeOpacity={0.85}
                            >
                                <Text className="text-white font-bold text-sm">
                                    {t("browse.done")}
                                </Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>
        </ScrollView>
    );
};

function SearchResults({
    results,
    searching,
    hasActiveFilters = false,
    onBack,
    onOpenDeck,
    onOpenCard,
    onSelectTag,
    onStartStudy
}: {
    results: { decks: DeckSearchResult[]; tags: TagWithCount[]; cards: CardSearchResult[] };
    searching: boolean;
    hasActiveFilters?: boolean;
    onBack?: () => void;
    onOpenDeck?: (deck: DeckSearchResult) => void;
    onOpenCard: (card: CardSearchResult) => void;
    onSelectTag?: (tagId: string) => void;
    onStartStudy?: () => void;
}) {
    const { t } = useAppSettings();
    const total = results.cards.length + results.tags.length + results.decks.length;

    if (searching && total === 0) {
        return <ActivityIndicator className="my-8" color="#1e40af" />;
    }

    if (total === 0) {
        return (
            <View className="bg-white dark:bg-gray-900 p-8 rounded-3xl border border-gray-100 dark:border-gray-800 items-center justify-center">
                <Ionicons
                    name={hasActiveFilters ? "pricetags-outline" : "search-outline"}
                    size={40}
                    color="#9ca3af"
                />
                <Text className="text-gray-400 dark:text-gray-500 text-sm text-center font-semibold mt-2 mb-4">
                    {hasActiveFilters
                        ? t("browse.no_decks_for_tags")
                        : t("browse.no_results")}
                </Text>
                {onBack && (
                    <TouchableOpacity
                        onPress={onBack}
                        className="bg-blue-50 dark:bg-blue-950/60 px-4 py-2 rounded-xl border border-blue-200 dark:border-blue-900 flex-row items-center gap-2"
                        activeOpacity={0.7}
                    >
                        <Ionicons name="arrow-back" size={16} color="#1e40af" />
                        <Text className="text-blue-900 dark:text-blue-300 font-bold text-sm">
                            {t("browse.back_to_tags")}
                        </Text>
                    </TouchableOpacity>
                )}
            </View>
        );
    }

    return (
        <View className="space-y-4">
            {results.decks.length > 0 && (
                <View className="bg-white dark:bg-gray-900 p-5 rounded-3xl border border-gray-100 dark:border-gray-800 shadow-xs mb-4">
                    <Text className="text-gray-400 dark:text-gray-500 text-xs font-black uppercase tracking-wider mb-3">
                        {t("browse.decks") || "Decks"} ({results.decks.length})
                    </Text>
                    {results.decks.map((deck) => (
                        <TouchableOpacity
                            key={deck.id}
                            activeOpacity={0.7}
                            onPress={() => onOpenDeck?.(deck)}
                            className="flex-row items-center justify-between py-3 border-b border-gray-50 dark:border-gray-800 last:border-b-0"
                        >
                            <View className="flex-row items-center gap-3 flex-1 pr-2">
                                <View className="w-10 h-10 rounded-2xl bg-blue-50 dark:bg-blue-950/60 items-center justify-center">
                                    <Ionicons name="folder-open" size={20} color="#3b82f6" />
                                </View>
                                <Text
                                    className="text-gray-900 dark:text-white font-extrabold text-base flex-1"
                                    numberOfLines={1}
                                >
                                    {deck.title}
                                </Text>
                            </View>
                            <Ionicons name="chevron-forward" size={18} color="#9ca3af" />
                        </TouchableOpacity>
                    ))}
                </View>
            )}

            {onStartStudy && results.cards.length > 0 && (
                <TouchableOpacity
                    onPress={onStartStudy}
                    disabled={searching}
                    className="bg-blue-800 py-3.5 rounded-2xl items-center flex-row justify-center gap-2 shadow-sm mb-4"
                    activeOpacity={0.85}
                >
                    {searching ? (
                        <ActivityIndicator size="small" color="white" />
                    ) : (
                        <Ionicons name="play-circle-outline" size={20} color="white" />
                    )}
                    <Text className="text-white font-extrabold text-sm uppercase tracking-wider">
                        Start Custom Study
                    </Text>
                </TouchableOpacity>
            )}

            {results.cards.length > 0 && (
                <View className="bg-white dark:bg-gray-900 p-5 rounded-3xl border border-gray-100 dark:border-gray-800 shadow-xs mb-4">
                    <Text className="text-gray-400 dark:text-gray-500 text-xs font-black uppercase tracking-wider mb-3">
                        Cards ({results.cards.length})
                    </Text>
                    {results.cards.map((card) => (
                        <TouchableOpacity
                            key={card.id}
                            activeOpacity={0.7}
                            onPress={() => onOpenCard(card)}
                            className="py-3 border-b border-gray-50 dark:border-gray-800 last:border-b-0"
                        >
                            <Text
                                className="text-gray-900 dark:text-white font-bold text-sm leading-snug"
                                numberOfLines={2}
                            >
                                {card.frontPreview || "(no text)"}
                            </Text>
                            <View className="flex-row items-center mt-1.5">
                                <Ionicons name="folder-open-outline" size={12} color="#9CA3AF" />
                                <Text className="text-gray-400 dark:text-gray-500 text-xs font-semibold ml-1" numberOfLines={1}>
                                    {card.deckTitle}
                                </Text>
                                <View className="bg-gray-100 dark:bg-gray-800 rounded-full px-2 py-0.5 ml-2">
                                    <Text className="text-gray-500 dark:text-gray-400 text-[10px] font-bold">
                                        {card.cardType}
                                    </Text>
                                </View>
                            </View>
                        </TouchableOpacity>
                    ))}
                </View>
            )}

            {results.tags.length > 0 && (
                <View className="bg-white dark:bg-gray-900 p-5 rounded-3xl border border-gray-100 dark:border-gray-800 shadow-xs">
                    <Text className="text-gray-400 dark:text-gray-500 text-xs font-black uppercase tracking-wider mb-3">
                        Tags ({results.tags.length})
                    </Text>
                    {results.tags.map((tag) => (
                        <TouchableOpacity
                            key={tag.id}
                            className="flex-row items-center justify-between py-3 border-b border-gray-50 dark:border-gray-800 last:border-b-0"
                            onPress={() => onSelectTag?.(tag.id)}
                            disabled={!onSelectTag}
                            activeOpacity={0.7}
                        >
                            <Text className="text-gray-900 dark:text-white font-extrabold text-sm">{tag.name}</Text>
                            <View className="bg-blue-50 dark:bg-blue-950/60 px-2.5 py-1 rounded-full flex-row items-center gap-1">
                                <Text className="text-blue-800 dark:text-blue-300 font-bold text-xs">{tag.noteCount} cards</Text>
                                {onSelectTag && <Ionicons name="chevron-forward" size={14} color="#3b82f6" />}
                            </View>
                        </TouchableOpacity>
                    ))}
                </View>
            )}
        </View>
    );
}
