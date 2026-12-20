import React, { useEffect, useRef, useState, useCallback } from "react";
import {
    View,
    Text,
    TextInput,
    TouchableOpacity,
    ScrollView,
    ActivityIndicator,
    Keyboard,
    Alert
} from "react-native";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useColorScheme } from "nativewind";
import { useAppSettings } from "../db/helpers/app-settings-context";
import { consumePendingBrowseTagFilter } from "../utils/browseTagFilterBus";
import {
    getTopTags,
    search,
    TagWithCount,
    DeckSearchResult,
    CardSearchResult
} from "../db/helpers/search";
import { createCustomStudyFromCardIdsLocal } from "../db/helpers/custom-study";

const MAX_HISTORY = 5;

interface BrowseContentProps {
    paddingBottom?: number;
}

export const BrowseContent: React.FC<BrowseContentProps> = ({ paddingBottom = 110 }) => {
    const db = useSQLiteContext();
    const router = useRouter();
    const tagFilterParams = useLocalSearchParams<{ selected?: string; matchAll?: string }>();
    const { t } = useAppSettings();
    const { colorScheme } = useColorScheme();
    const isDark = colorScheme === "dark";
    const mutedIcon = isDark ? "#B4ACBE" : "#8E8496";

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

    useFocusEffect(
        useCallback(() => {
            const pending = consumePendingBrowseTagFilter();
            if (pending) {
                setSelectedTagIds(pending.selected);
                setTagMatchAll(pending.matchAll);
            }
            loadTopTags();
        }, [loadTopTags])
    );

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

    const appliedTagFilterRef = useRef<string | null>(null);
    useEffect(() => {
        const raw = tagFilterParams.selected;
        if (raw === undefined) return;
        const key = `${raw}|${tagFilterParams.matchAll ?? ""}`;
        if (appliedTagFilterRef.current === key) return;
        appliedTagFilterRef.current = key;
        setSelectedTagIds(raw ? raw.split(",").filter(Boolean) : []);
        if (tagFilterParams.matchAll !== undefined) {
            setTagMatchAll(tagFilterParams.matchAll === "true");
        }
    }, [tagFilterParams.selected, tagFilterParams.matchAll]);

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
            Alert.alert(t("browse.no_cards_title"), t("browse.no_decks_for_tags"));
            return;
        }
        setSearching(true);
        try {
            const customDeckId = await createCustomStudyFromCardIdsLocal(db, resultCardIds);
            router.push({
                pathname: "/review",
                params: { deckId: customDeckId, deckTitle: t("browse.custom_study") }
            });
        } catch (e) {
            console.warn("Failed to start custom study", e);
        } finally {
            setSearching(false);
        }
    };

    const getTagById = (tagId: string) => {
        return topTags.find((tag) => tag.id === tagId) ?? { id: tagId, name: tagId, noteCount: 0 };
    };

    return (
        <ScrollView
            className="flex-1 px-6 pt-6"
            contentContainerStyle={{ paddingBottom }}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
        >
            <View className="flex-row items-center bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg px-4 h-12 mb-4">
                {isSearchingActive && (
                    <TouchableOpacity
                        hitSlop={8}
                        onPress={handleResetAllSearch}
                        className="mr-2.5 -ml-1"
                        accessibilityLabel={t("browse.back_to_tags")}
                        accessibilityRole="button"
                    >
                        <MaterialIcons name="arrow-back" size={22} color={isDark ? "#B7A8C6" : "#5F4F73"} />
                    </TouchableOpacity>
                )}

                <TextInput
                    value={query}
                    onChangeText={setQuery}
                    onSubmitEditing={handleSearchPress}
                    placeholder={t("browse.search_placeholder")}
                    placeholderTextColor="#8E8496"
                    className="flex-1 text-base text-gray-900 dark:text-white"
                    returnKeyType="search"
                />

                {query.length > 0 && (
                    <TouchableOpacity hitSlop={8} onPress={clearTextSearch} className="pl-2" accessibilityRole="button" accessibilityLabel={t("browse.clear_all")}>
                        <MaterialIcons name="cancel" size={18} color={mutedIcon} />
                    </TouchableOpacity>
                )}

                <TouchableOpacity
                    hitSlop={8}
                    onPress={handleSearchPress}
                    disabled={searching}
                    accessibilityRole="button"
                    accessibilityLabel={t("browse.search_placeholder")}
                    className="pl-2"
                >
                    {searching ? (
                        <ActivityIndicator size="small" color={isDark ? "#B7A8C6" : "#5F4F73"} />
                    ) : (
                        <MaterialIcons name="search" size={20} color={mutedIcon} />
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
                                    className="flex-row items-center bg-primary-50 dark:bg-primary-950/70 border border-primary-200 dark:border-primary-900 px-3.5 py-2 rounded-lg"
                                >
                                    <Text className="text-primary-800 dark:text-primary-300 font-bold text-sm mr-1.5">
                                        {tag.name}
                                    </Text>
                                    <TouchableOpacity
                                        hitSlop={6}
                                        onPress={() => removeSelectedTag(tagId)}
                                        accessibilityRole="button"
                                        accessibilityLabel={`${t("browse.clear_all")} ${tag.name}`}
                                    >
                                        <MaterialIcons name="cancel" size={16} color={isDark ? "#CBC5EA" : "#73628A"} />
                                    </TouchableOpacity>
                                </View>
                            );
                        })}

                        <TouchableOpacity
                            onPress={() =>
                                router.push({
                                    pathname: "/browse-tags",
                                    params: {
                                        selected: selectedTagIds.join(","),
                                        matchAll: String(tagMatchAll)
                                    }
                                } as any)
                            }
                            accessibilityRole="button"
                            className="flex-row items-center bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 px-3.5 py-2.5 rounded-lg"
                            activeOpacity={0.7}
                        >
                            <MaterialIcons name="add" size={16} color={isDark ? "#B7A8C6" : "#5F4F73"} style={{ marginRight: 6 }} />
                            <Text className="text-gray-800 dark:text-gray-100 font-bold text-sm">
                                {t("browse.add_tag")}
                            </Text>
                        </TouchableOpacity>

                        {selectedTagIds.length > 1 && (
                            <TouchableOpacity
                                onPress={() => setTagMatchAll(!tagMatchAll)}
                                accessibilityRole="button"
                                accessibilityState={{ selected: tagMatchAll }}
                                className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 px-3.5 py-2.5 rounded-lg"
                                activeOpacity={0.7}
                            >
                                <Text className="text-gray-700 dark:text-gray-300 font-bold text-sm">
                                    {t("browse.match_mode").replace("{mode}", tagMatchAll ? t("browse.mode_all") : t("browse.mode_any"))}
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
                        <View className="bg-white dark:bg-gray-900 p-4 rounded-xl border border-gray-200 dark:border-gray-700 mb-5">
                            <Text className="text-gray-500 dark:text-gray-400 text-sm font-bold mb-1">
                                {t("browse.recent_searches")}
                            </Text>
                            {history.map((item, index) => (
                                <View
                                    key={`${item}-${index}`}
                                    className={`flex-row items-center justify-between ${index < history.length - 1 ? "border-b border-gray-200 dark:border-gray-700" : ""}`}
                                >
                                    <TouchableOpacity
                                        className="flex-row items-center gap-3 flex-1 py-3"
                                        onPress={() => setQuery(item)}
                                        accessibilityRole="button"
                                    >
                                        <MaterialIcons name="schedule" size={18} color={mutedIcon} />
                                        <Text className="text-gray-800 dark:text-gray-100 font-medium text-base flex-1" numberOfLines={1}>
                                            {item}
                                        </Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                        hitSlop={8}
                                        onPress={() => removeHistoryItem(index)}
                                        accessibilityRole="button"
                                        accessibilityLabel={`${t("browse.clear_all")} ${item}`}
                                    >
                                        <MaterialIcons name="close" size={18} color={mutedIcon} />
                                    </TouchableOpacity>
                                </View>
                            ))}
                        </View>
                    )}

                    <View className="bg-white dark:bg-gray-900 p-4 rounded-xl border border-gray-200 dark:border-gray-700 mb-5">
                        <View className="flex-row items-center justify-between mb-1">
                            <Text className="text-gray-700 dark:text-gray-200 text-sm font-bold">
                                {t("browse.top_tags")}
                            </Text>
                            <TouchableOpacity
                                hitSlop={8}
                                onPress={loadTopTags}
                                accessibilityRole="button"
                                className="flex-row items-center gap-1.5 py-1"
                            >
                                <MaterialIcons name="refresh" size={15} color={mutedIcon} />
                                <Text className="text-gray-500 dark:text-gray-400 text-sm font-medium">{t("browse.refresh")}</Text>
                            </TouchableOpacity>
                        </View>
                        <Text className="text-gray-500 dark:text-gray-400 text-xs mb-3">
                            {t("browse.top_tags_sub")}
                        </Text>

                        {tagsLoading ? (
                            <ActivityIndicator className="my-6" color={isDark ? "#B7A8C6" : "#5F4F73"} />
                        ) : topTags.length === 0 ? (
                            <View className="bg-gray-50 dark:bg-gray-800/70 border border-gray-200 dark:border-gray-700 rounded-xl p-4 my-1 flex-row items-start gap-2.5">
                                <MaterialIcons
                                    name="sell"
                                    size={18}
                                    color={isDark ? "#B7A8C6" : "#5F4F73"}
                                    style={{ marginTop: 2 }}
                                />
                                <Text className="text-gray-700 dark:text-gray-200 text-sm leading-5 flex-1">
                                    {t("browse.no_tags_yet")}
                                </Text>
                            </View>
                        ) : (
                            <View className="flex-row flex-wrap">
                                {topTags.map((tag) => {
                                    const isSelected = selectedTagIds.includes(tag.id);
                                    return (
                                        <TouchableOpacity
                                            key={tag.id}
                                            activeOpacity={0.7}
                                            onPress={() => toggleTagSelect(tag.id)}
                                            accessibilityRole="button"
                                            accessibilityState={{ selected: isSelected }}
                                            className={`flex-row items-center px-4 py-2.5 mr-2 mb-2 rounded-lg border ${
                                                isSelected
                                                    ? "bg-primary-50 dark:bg-primary-950/60 border-primary-200 dark:border-primary-900"
                                                    : "bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-700"
                                            }`}
                                        >
                                            <Text
                                                className={`text-sm font-bold ${
                                                    isSelected
                                                        ? "text-primary-800 dark:text-primary-300"
                                                        : "text-gray-700 dark:text-gray-300"
                                                }`}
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
    const { colorScheme } = useColorScheme();
    const isDark = colorScheme === "dark";
    const mutedIcon = isDark ? "#B4ACBE" : "#8E8496";
    const total = results.cards.length + results.tags.length + results.decks.length;

    const getCardTypeLabel = (cardType: string): string => {
        if (cardType === "Question and Answer") return t("edit_deck.type_qna");
        if (cardType === "Cloze Deletion") return t("edit_deck.type_cloze");
        if (cardType === "Image Occlusion") return t("edit_deck.type_image");
        return cardType;
    };

    if (searching && total === 0) {
        return <ActivityIndicator className="my-8" color={isDark ? "#B7A8C6" : "#5F4F73"} />;
    }

    if (total === 0) {
        return (
            <View className="bg-white dark:bg-gray-900 p-6 rounded-xl border border-gray-200 dark:border-gray-700">
                <View className="flex-row items-center gap-2.5">
                    <Text className="text-gray-700 dark:text-gray-200 text-base">
                        {hasActiveFilters
                            ? t("browse.no_decks_for_tags")
                            : t("browse.no_results")}
                    </Text>
                </View>
                {onBack && (
                    <TouchableOpacity
                        onPress={onBack}
                        accessibilityRole="button"
                        className="bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 px-4 py-3 rounded-xl flex-row items-center gap-2 mt-4 self-start"
                        activeOpacity={0.7}
                    >
                        <MaterialIcons name="arrow-back" size={16} color={isDark ? "#B7A8C6" : "#5F4F73"} />
                        <Text className="text-gray-800 dark:text-gray-100 font-bold text-sm">
                            {t("browse.back_to_tags")}
                        </Text>
                    </TouchableOpacity>
                )}
            </View>
        );
    }

    return (
        <View>
            {results.decks.length > 0 && (
                <View className="bg-white dark:bg-gray-900 p-4 rounded-xl border border-gray-200 dark:border-gray-700 mb-4">
                    <Text className="text-gray-500 dark:text-gray-400 text-sm font-bold mb-1">
                        {t("browse.decks")} ({results.decks.length})
                    </Text>
                    {results.decks.map((deck) => (
                        <TouchableOpacity
                            key={deck.id}
                            activeOpacity={0.7}
                            onPress={() => onOpenDeck?.(deck)}
                            accessibilityRole="button"
                            className="flex-row items-center justify-between py-3.5 border-b border-gray-200 dark:border-gray-700 last:border-b-0"
                        >
                            <Text
                                className="text-gray-800 dark:text-gray-100 font-medium text-base flex-1 pr-2"
                                numberOfLines={1}
                            >
                                {deck.title}
                            </Text>
                            <MaterialIcons name="chevron-right" size={18} color={mutedIcon} />
                        </TouchableOpacity>
                    ))}
                </View>
            )}

            {onStartStudy && results.cards.length > 0 && (
                <TouchableOpacity
                    onPress={onStartStudy}
                    disabled={searching}
                    accessibilityRole="button"
                    accessibilityState={{ disabled: searching }}
                    className="bg-primary-800 active:bg-primary-900 py-4 rounded-xl mb-4 items-center flex-row justify-center gap-2"
                    activeOpacity={0.85}
                >
                    {searching ? (
                        <ActivityIndicator size="small" color="white" />
                    ) : (
                        <MaterialIcons name="play-arrow" size={18} color="white" />
                    )}
                    <Text className="text-white font-bold text-base">
                        {t("browse.start_custom_study")}
                    </Text>
                </TouchableOpacity>
            )}

            {results.cards.length > 0 && (
                <View className="bg-white dark:bg-gray-900 p-4 rounded-xl border border-gray-200 dark:border-gray-700 mb-4">
                    <Text className="text-gray-500 dark:text-gray-400 text-sm font-bold mb-1">
                        {t("browse.cards")} ({results.cards.length})
                    </Text>
                    {results.cards.map((card) => (
                        <TouchableOpacity
                            key={card.id}
                            activeOpacity={0.7}
                            onPress={() => onOpenCard(card)}
                            accessibilityRole="button"
                            className="py-3.5 border-b border-gray-200 dark:border-gray-700 last:border-b-0"
                        >
                            <Text
                                className="text-gray-800 dark:text-gray-100 font-medium text-base"
                                numberOfLines={2}
                            >
                                {card.frontPreview || t("browse.no_text")}
                            </Text>
                            <View className="flex-row items-center mt-2">
                                <MaterialIcons name="folder-open" size={14} color={mutedIcon} />
                                <Text className="text-gray-500 dark:text-gray-400 text-sm ml-1.5 flex-1" numberOfLines={1}>
                                    {card.deckTitle}
                                </Text>
                                <Text className="text-gray-500 dark:text-gray-400 text-sm">
                                    {getCardTypeLabel(card.cardType)}
                                </Text>
                            </View>
                        </TouchableOpacity>
                    ))}
                </View>
            )}

            {results.tags.length > 0 && (
                <View className="bg-white dark:bg-gray-900 p-4 rounded-xl border border-gray-200 dark:border-gray-700">
                    <Text className="text-gray-500 dark:text-gray-400 text-sm font-bold mb-1">
                        {t("browse.tags")} ({results.tags.length})
                    </Text>
                    {results.tags.map((tag) => (
                        <TouchableOpacity
                            key={tag.id}
                            className="flex-row items-center justify-between py-3.5 border-b border-gray-200 dark:border-gray-700 last:border-b-0"
                            onPress={() => onSelectTag?.(tag.id)}
                            disabled={!onSelectTag}
                            activeOpacity={0.7}
                            accessibilityRole="button"
                            accessibilityState={{ disabled: !onSelectTag }}
                        >
                            <Text className="text-gray-800 dark:text-gray-100 font-medium text-base">{tag.name}</Text>
                            {onSelectTag && <MaterialIcons name="add-circle-outline" size={18} color={isDark ? "#B7A8C6" : "#5F4F73"} />}
                        </TouchableOpacity>
                    ))}
                </View>
            )}
        </View>
    );
}
