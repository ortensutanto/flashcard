import React, { useEffect, useState, useCallback } from "react";
import {
    View,
    Text,
    TextInput,
    TouchableOpacity,
    ScrollView,
    ActivityIndicator,
    Keyboard
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useRouter } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import {
    getTopTags,
    searchDecksAndTags,
    getDecksForTag,
    TagWithCount,
    DeckSearchResult
} from "../db/helpers/search";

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

    const [query, setQuery] = useState("");
    const [history, setHistory] = useState<string[]>([]);
    const [topTags, setTopTags] = useState<TagWithCount[]>([]);
    const [tagsLoading, setTagsLoading] = useState(true);

    const [results, setResults] = useState<{
        decks: DeckSearchResult[];
        tags: TagWithCount[];
    }>({ decks: [], tags: [] });
    const [searching, setSearching] = useState(false);

    const loadTopTags = useCallback(async () => {
        setTagsLoading(true);
        try {
            const rows = await getTopTags(db, 6);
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

    const runSearch = useCallback(
        async (value: string) => {
            const trimmed = value.trim();
            if (!trimmed) {
                setResults({ decks: [], tags: [] });
                return;
            }
            setSearching(true);
            try {
                const res = await searchDecksAndTags(db, trimmed);
                setResults(res);
            } catch (e) {
                console.warn("Search failed", e);
            } finally {
                setSearching(false);
            }
        },
        [db]
    );

    useEffect(() => {
        if (query.trim().length === 0) {
            setResults({ decks: [], tags: [] });
            return;
        }
        const handle = setTimeout(() => runSearch(query), 250);
        return () => clearTimeout(handle);
    }, [query, runSearch]);

    const commitSearch = (value: string) => {
        const trimmed = value.trim();
        if (!trimmed) return;
        setHistory((prev) => [trimmed, ...prev.filter((h) => h !== trimmed)].slice(0, MAX_HISTORY));
    };

    const handleSearchPress = () => {
        Keyboard.dismiss();
        if (!query.trim()) return;
        commitSearch(query);
        runSearch(query);
    };

    const clearSearch = () => {
        setQuery("");
        setResults({ decks: [], tags: [] });
    };

    const removeHistoryItem = (index: number) => {
        setHistory((prev) => prev.filter((_, i) => i !== index));
    };

    const openDeck = (deck: DeckSearchResult) => {
        commitSearch(query);
        router.push({ pathname: "/deck-options", params: { deckId: deck.id } });
    };

    const openTag = async (tag: TagWithCount) => {
        commitSearch(tag.name);
        try {
            const decks = await getDecksForTag(db, tag.id);
            setResults({ decks, tags: [] });
            setQuery(tag.name);
        } catch (e) {
            console.warn("Failed to load decks for tag", e);
        }
    };

    const showingResults = query.trim().length > 0;

    return (
        <ScrollView
            className="flex-1 px-5 pt-4"
            contentContainerStyle={{ paddingBottom }}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
        >
            <View className="flex-row items-center bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl px-4 h-12 mb-5 shadow-xs">
                <TextInput
                    value={query}
                    onChangeText={setQuery}
                    onSubmitEditing={handleSearchPress}
                    placeholder="Search decks or tags..."
                    placeholderTextColor="#9CA3AF"
                    className="flex-1 text-base text-gray-900 dark:text-white"
                    returnKeyType="search"
                />

                {query.length > 0 && (
                    <TouchableOpacity hitSlop={8} onPress={clearSearch} className="pl-2">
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

            {showingResults ? (
                <SearchResults results={results} searching={searching} onOpenDeck={openDeck} />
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
                                {topTags.map((tag) => (
                                    <TouchableOpacity
                                        key={tag.id}
                                        activeOpacity={0.7}
                                        onPress={() => openTag(tag)}
                                        className="items-center mb-4 p-2 bg-gray-50 dark:bg-gray-950 rounded-2xl border border-gray-100 dark:border-gray-800"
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
                                            className="text-gray-800 dark:text-gray-200 text-xs text-center font-extrabold"
                                            numberOfLines={1}
                                        >
                                            {tag.name}
                                        </Text>
                                    </TouchableOpacity>
                                ))}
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
    onOpenDeck
}: {
    results: { decks: DeckSearchResult[]; tags: TagWithCount[] };
    searching: boolean;
    onOpenDeck: (deck: DeckSearchResult) => void;
}) {
    if (searching && results.decks.length === 0 && results.tags.length === 0) {
        return <ActivityIndicator className="my-8" color="#1e40af" />;
    }

    if (results.decks.length === 0 && results.tags.length === 0) {
        return (
            <View className="bg-white dark:bg-gray-900 p-8 rounded-3xl border border-gray-100 dark:border-gray-800 items-center justify-center">
                <Text className="text-gray-400 dark:text-gray-500 text-sm text-center font-semibold">
                    No decks or tags match that search.
                </Text>
            </View>
        );
    }

    return (
        <View className="space-y-4">
            {results.decks.length > 0 && (
                <View className="bg-white dark:bg-gray-900 p-5 rounded-3xl border border-gray-100 dark:border-gray-800 shadow-xs mb-4">
                    <Text className="text-gray-400 dark:text-gray-500 text-xs font-black uppercase tracking-wider mb-3">
                        Matching Decks ({results.decks.length})
                    </Text>
                    {results.decks.map((deck) => (
                        <TouchableOpacity
                            key={deck.id}
                            className="flex-row items-center justify-between py-3 border-b border-gray-50 dark:border-gray-800"
                            onPress={() => onOpenDeck(deck)}
                        >
                            <Text className="text-gray-900 dark:text-white font-extrabold text-sm flex-1 pr-2" numberOfLines={1}>
                                {deck.title}
                            </Text>
                            <Ionicons name="chevron-forward" size={18} color="#9CA3AF" />
                        </TouchableOpacity>
                    ))}
                </View>
            )}

            {results.tags.length > 0 && (
                <View className="bg-white dark:bg-gray-900 p-5 rounded-3xl border border-gray-100 dark:border-gray-800 shadow-xs">
                    <Text className="text-gray-400 dark:text-gray-500 text-xs font-black uppercase tracking-wider mb-3">
                        Matching Tags ({results.tags.length})
                    </Text>
                    {results.tags.map((tag) => (
                        <View key={tag.id} className="flex-row items-center justify-between py-3 border-b border-gray-50 dark:border-gray-800">
                            <Text className="text-gray-900 dark:text-white font-extrabold text-sm">{tag.name}</Text>
                            <View className="bg-blue-50 dark:bg-blue-950/60 px-2.5 py-1 rounded-full">
                                <Text className="text-blue-800 dark:text-blue-300 font-bold text-xs">{tag.noteCount} cards</Text>
                            </View>
                        </View>
                    ))}
                </View>
            )}
        </View>
    );
}
