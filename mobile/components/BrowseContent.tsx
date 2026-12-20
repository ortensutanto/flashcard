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
import { controlTokens } from "../constants/theme";

const MAX_HISTORY = 5;

interface BrowseContentProps {
    paddingBottom?: number;
}

function formatCardPreview(raw: string): string {
    return raw
        .replace(/\{\{c\d+::(.*?)(?:::(.*?))?\}\}/gi, "$1")
        .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
        .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
        .replace(/(^|\n)\s{0,3}(?:#{1,6}\s+|>\s+)/g, "$1")
        .replace(/(\*\*|__|~~|`)(.*?)\1/g, "$2")
        .replace(/(^|[^\w*])\*([^*\n]+)\*(?=[^\w*]|$)/g, "$1$2")
        .replace(/\s+/g, " ")
        .trim();
}

export const BrowseContent: React.FC<BrowseContentProps> = ({ paddingBottom = 110 }) => {
    const db = useSQLiteContext();
    const router = useRouter();
    const tagFilterParams = useLocalSearchParams<{ selected?: string; matchAll?: string }>();
    const { t } = useAppSettings();
    const { colorScheme } = useColorScheme();
    const {
        controlFill,
        controlFillRaise,
        controlFillSelected,
        controlRadius,
        controlShadow,
        primaryText,
        secondaryText,
        mutedText,
        highlight: highlightColor,
        hairline,
        title
    } = controlTokens(colorScheme === "dark");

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
            className="flex-1 px-6 pt-4"
            contentContainerStyle={{ paddingBottom }}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
        >
            <View
                style={{
                    backgroundColor: controlFill,
                    borderRadius: controlRadius,
                    ...controlShadow.chip
                }}
                className="flex-row items-center h-12 px-4 mb-6"
            >
                <MaterialIcons name="search" size={20} color={secondaryText} />
                <TextInput
                    value={query}
                    onChangeText={setQuery}
                    onSubmitEditing={handleSearchPress}
                    placeholder={t("browse.search_placeholder")}
                    placeholderTextColor={mutedText}
                    selectionColor={highlightColor}
                    style={{ color: primaryText }}
                    className="text-base flex-1 ml-2.5 p-0"
                    returnKeyType="search"
                />

                {searching ? (
                    <ActivityIndicator size="small" color={highlightColor} className="mr-2.5" />
                ) : null}

                {query.length > 0 ? (
                    <TouchableOpacity
                        hitSlop={10}
                        onPress={clearTextSearch}
                        accessibilityRole="button"
                        accessibilityLabel={t("browse.clear_all")}
                    >
                        <MaterialIcons name="cancel" size={18} color={secondaryText} />
                    </TouchableOpacity>
                ) : null}
            </View>

            {isSearchingActive ? (
                <>
                    <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={{ alignItems: "center", gap: 10, paddingRight: 8 }}
                        className="mb-5"
                    >
                        {selectedTagIds.map((tagId) => {
                            const tag = getTagById(tagId);
                            return (
                                <View
                                    key={tagId}
                                    style={{
                                        backgroundColor: controlFillSelected,
                                        borderRadius: controlRadius,
                                        ...controlShadow.chip
                                    }}
                                    className="flex-row items-center gap-2 px-4 py-2"
                                >
                                    <Text style={{ color: highlightColor }} className="text-sm font-bold">
                                        {tag.name}
                                    </Text>
                                    <TouchableOpacity
                                        hitSlop={8}
                                        onPress={() => removeSelectedTag(tagId)}
                                        accessibilityRole="button"
                                        accessibilityLabel={`${t("browse.clear_all")} ${tag.name}`}
                                    >
                                        <MaterialIcons
                                            name="cancel"
                                            size={16}
                                            color={highlightColor}
                                        />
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
                            activeOpacity={0.75}
                            style={{
                                backgroundColor: controlFill,
                                borderRadius: controlRadius,
                                ...controlShadow.chip
                            }}
                            className="px-5 py-2"
                        >
                            <Text style={{ color: primaryText }} className="text-sm font-bold">
                                {t("browse.add_tag")}
                            </Text>
                        </TouchableOpacity>

                        {selectedTagIds.length > 1 && (
                            <TouchableOpacity
                                onPress={() => setTagMatchAll(!tagMatchAll)}
                                accessibilityRole="button"
                                accessibilityState={{ selected: tagMatchAll }}
                                activeOpacity={0.75}
                                style={{
                                    backgroundColor: tagMatchAll ? controlFillSelected : controlFill,
                                    borderRadius: controlRadius,
                                    ...controlShadow.chip
                                }}
                                className="px-5 py-2"
                            >
                                <Text
                                    style={{ color: tagMatchAll ? highlightColor : primaryText }}
                                    className="text-sm font-bold"
                                >
                                    {t("browse.match_mode").replace(
                                        "{mode}",
                                        tagMatchAll ? t("browse.mode_all") : t("browse.mode_any")
                                    )}
                                </Text>
                            </TouchableOpacity>
                        )}
                    </ScrollView>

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
                </>
            ) : (
                <>
                    {history.length > 0 && (
                        <View
                            style={{
                                backgroundColor: controlFill,
                                borderRadius: controlRadius,
                                ...controlShadow.card
                            }}
                            className="px-4 py-2 mb-6"
                        >
                            <Text
                                style={{ color: secondaryText }}
                                className="text-xs font-medium pt-2 pb-1"
                            >
                                {t("browse.recent_searches")}
                            </Text>
                            {history.map((item, index) => (
                                <View
                                    key={`${item}-${index}`}
                                    style={{
                                        borderBottomWidth: index < history.length - 1 ? 1 : 0,
                                        borderBottomColor: hairline
                                    }}
                                    className="flex-row items-center"
                                >
                                    <TouchableOpacity
                                        className="flex-row items-center gap-3 flex-1 py-3.5"
                                        onPress={() => setQuery(item)}
                                        accessibilityRole="button"
                                    >
                                        <MaterialIcons
                                            name="schedule"
                                            size={18}
                                            color={secondaryText}
                                        />
                                        <Text
                                            style={{ color: primaryText }}
                                            className="text-sm flex-1"
                                            numberOfLines={1}
                                        >
                                            {item}
                                        </Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                        hitSlop={10}
                                        onPress={() => removeHistoryItem(index)}
                                        accessibilityRole="button"
                                        accessibilityLabel={`${t("browse.clear_all")} ${item}`}
                                    >
                                        <MaterialIcons name="close" size={18} color={secondaryText} />
                                    </TouchableOpacity>
                                </View>
                            ))}
                        </View>
                    )}

                    <View
                        style={{
                            backgroundColor: controlFill,
                            borderRadius: controlRadius,
                            ...controlShadow.card
                        }}
                        className="px-4 py-4"
                    >
                        <View className="flex-row items-center justify-between">
                            <Text style={{ color: title }} className="text-lg font-bold">
                                {t("browse.top_tags")}
                            </Text>
                            <TouchableOpacity
                                hitSlop={10}
                                onPress={loadTopTags}
                                accessibilityRole="button"
                                accessibilityLabel={t("browse.refresh")}
                                className="-mr-2 w-8 h-8 items-center justify-center"
                            >
                                <MaterialIcons name="refresh" size={18} color={secondaryText} />
                            </TouchableOpacity>
                        </View>

                        {tagsLoading ? (
                            <ActivityIndicator className="my-6" color={highlightColor} />
                        ) : topTags.length === 0 ? (
                            <View
                                style={{
                                    backgroundColor: controlFillRaise,
                                    borderRadius: controlRadius,
                                    ...controlShadow.chip
                                }}
                                className="p-4 flex-row items-start gap-3 mt-4"
                            >
                                <MaterialIcons name="sell" size={18} color={highlightColor} />
                                <Text
                                    style={{ color: secondaryText }}
                                    className="text-sm flex-1"
                                >
                                    {t("browse.no_tags_yet")}
                                </Text>
                            </View>
                        ) : (
                            <View className="flex-row flex-wrap gap-2.5 mt-4">
                                {topTags.map((tag) => {
                                    const isSelected = selectedTagIds.includes(tag.id);
                                    return (
                                        <TouchableOpacity
                                            key={tag.id}
                                            activeOpacity={0.75}
                                            onPress={() => toggleTagSelect(tag.id)}
                                            accessibilityRole="button"
                                            accessibilityState={{ selected: isSelected }}
                                            style={{
                                                backgroundColor: isSelected
                                                    ? controlFillSelected
                                                    : controlFillRaise,
                                                borderRadius: controlRadius,
                                                ...controlShadow.chip
                                            }}
                                            className="px-5 py-2"
                                        >
                                            <Text
                                                style={{
                                                    color: isSelected ? highlightColor : primaryText
                                                }}
                                                className="text-sm font-bold"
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
    const tokens = controlTokens(colorScheme === "dark");
    const {
        controlFill,
        controlFillRaise,
        controlRadius,
        controlShadow,
        primaryText,
        secondaryText,
        mutedText,
        highlight,
        highlightInk,
        hairline
    } = tokens;
    const total = results.cards.length + results.tags.length + results.decks.length;

    const getCardTypeLabel = (cardType: string): string => {
        if (cardType === "Question and Answer") return t("edit_deck.type_qna");
        if (cardType === "Cloze Deletion") return t("edit_deck.type_cloze");
        if (cardType === "Image Occlusion") return t("edit_deck.type_image");
        return cardType;
    };

    if (searching && total === 0) {
        return <ActivityIndicator className="my-8" color={highlight} />;
    }

    if (total === 0) {
        return (
            <View
                style={{
                    backgroundColor: controlFill,
                    borderRadius: controlRadius,
                    ...controlShadow.card
                }}
                className="p-6"
            >
                <MaterialIcons name="search-off" size={20} color={secondaryText} />
                <Text style={{ color: secondaryText }} className="text-base mt-3">
                    {hasActiveFilters ? t("browse.no_decks_for_tags") : t("browse.no_results")}
                </Text>
                {onBack && (
                    <TouchableOpacity
                        onPress={onBack}
                        accessibilityRole="button"
                        activeOpacity={0.75}
                        style={{
                            backgroundColor: controlFillRaise,
                            borderRadius: controlRadius,
                            ...controlShadow.chip
                        }}
                        className="flex-row items-center gap-2 px-4 py-2.5 mt-5 self-start"
                    >
                        <MaterialIcons name="arrow-back" size={16} color={primaryText} />
                        <Text style={{ color: primaryText }} className="text-sm font-medium">
                            {t("browse.back_to_tags")}
                        </Text>
                    </TouchableOpacity>
                )}
            </View>
        );
    }

    const SectionLabel = ({ label, count }: { label: string; count: number }) => (
        <View className="flex-row items-center justify-between py-3">
            <Text style={{ color: primaryText }} className="text-sm font-bold">
                {label}
            </Text>
            <Text style={{ color: mutedText }} className="text-xs">
                {String(count)}
            </Text>
        </View>
    );

    return (
        <View>
            {onStartStudy && results.cards.length > 0 && (
                <TouchableOpacity
                    onPress={onStartStudy}
                    disabled={searching}
                    accessibilityRole="button"
                    accessibilityState={{ disabled: searching }}
                    activeOpacity={0.85}
                    style={{
                        backgroundColor: highlight,
                        borderRadius: controlRadius,
                        opacity: searching ? 0.6 : 1
                    }}
                    className="flex-row items-center justify-center gap-2 py-3.5 mb-6"
                >
                    {searching ? (
                        <ActivityIndicator size="small" color={highlightInk} />
                    ) : (
                        <MaterialIcons name="play-arrow" size={18} color={highlightInk} />
                    )}
                    <Text style={{ color: highlightInk }} className="text-sm font-medium">
                        {t("browse.start_custom_study")}
                    </Text>
                </TouchableOpacity>
            )}

            <View
                style={{
                    backgroundColor: controlFill,
                    borderRadius: controlRadius,
                    ...controlShadow.card
                }}
                className="px-4 py-1 mb-6"
            >
                {results.decks.length > 0 && (
                    <View>
                        <SectionLabel label={t("browse.decks")} count={results.decks.length} />
                        {results.decks.map((deck, index) => (
                            <TouchableOpacity
                                key={deck.id}
                                activeOpacity={0.75}
                                onPress={() => onOpenDeck?.(deck)}
                                accessibilityRole="button"
                                style={{
                                    borderBottomWidth: index < results.decks.length - 1 ? 1 : 0,
                                    borderBottomColor: hairline
                                }}
                                className="flex-row items-center justify-between py-3.5"
                            >
                                <Text
                                    style={{ color: tokens.title }}
                                    className="text-base flex-1 pr-2"
                                    numberOfLines={1}
                                >
                                    {deck.title}
                                </Text>
                                <MaterialIcons
                                    name="chevron-right"
                                    size={18}
                                    color={secondaryText}
                                />
                            </TouchableOpacity>
                        ))}
                    </View>
                )}

                {results.cards.length > 0 && (
                    <View
                        style={{
                            borderTopWidth: results.decks.length > 0 ? 1 : 0,
                            borderTopColor: hairline
                        }}
                    >
                        <SectionLabel label={t("browse.cards")} count={results.cards.length} />
                        {results.cards.map((card, index) => (
                            <TouchableOpacity
                                key={card.id}
                                activeOpacity={0.75}
                                onPress={() => onOpenCard(card)}
                                accessibilityRole="button"
                                style={{
                                    borderBottomWidth: index < results.cards.length - 1 ? 1 : 0,
                                    borderBottomColor: hairline
                                }}
                                className="py-3.5"
                            >
                                <Text
                                    style={{ color: primaryText }}
                                    className="text-base"
                                    numberOfLines={2}
                                >
                                    {formatCardPreview(card.frontPreview) || t("browse.no_text")}
                                </Text>
                                <View className="flex-row items-center mt-2">
                                    <MaterialIcons
                                        name="folder-open"
                                        size={14}
                                        color={secondaryText}
                                    />
                                    <Text
                                        style={{ color: secondaryText }}
                                        className="text-xs ml-1.5 flex-1"
                                        numberOfLines={1}
                                    >
                                        {card.deckTitle}
                                    </Text>
                                    <Text style={{ color: mutedText }} className="text-xs">
                                        {getCardTypeLabel(card.cardType)}
                                    </Text>
                                </View>
                            </TouchableOpacity>
                        ))}
                    </View>
                )}

                {results.tags.length > 0 && (
                    <View
                        style={{
                            borderTopWidth:
                                results.decks.length > 0 || results.cards.length > 0 ? 1 : 0,
                            borderTopColor: hairline
                        }}
                    >
                        <SectionLabel label={t("browse.tags")} count={results.tags.length} />
                        {results.tags.map((tag, index) => (
                            <TouchableOpacity
                                key={tag.id}
                                onPress={() => onSelectTag?.(tag.id)}
                                disabled={!onSelectTag}
                                activeOpacity={0.75}
                                accessibilityRole="button"
                                accessibilityState={{ disabled: !onSelectTag }}
                                style={{
                                    borderBottomWidth: index < results.tags.length - 1 ? 1 : 0,
                                    borderBottomColor: hairline
                                }}
                                className="flex-row items-center justify-between py-3.5"
                            >
                                <Text style={{ color: primaryText }} className="text-sm">
                                    {tag.name}
                                </Text>
                                {onSelectTag && (
                                    <MaterialIcons
                                        name="add-circle"
                                        size={18}
                                        color={highlight}
                                    />
                                )}
                            </TouchableOpacity>
                        ))}
                    </View>
                )}
            </View>
        </View>
    );
}
