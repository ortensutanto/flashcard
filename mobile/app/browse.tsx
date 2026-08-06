import React, { useEffect, useState, useCallback } from "react";
import {
    View,
    Text,
    TextInput,
    TouchableOpacity,
    ScrollView,
    SafeAreaView,
    ActivityIndicator,
    Keyboard,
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
    DeckSearchResult,
} from "../db/helpers/search";

// Maps common tag names to an icon. Anything not listed here falls back
// to a generic tag icon, so this is safe to leave partial as new tags
// get created by the user.
const TAG_ICONS: Record<string, keyof typeof MaterialCommunityIcons.glyphMap> = {
    neurology: "brain",
    musculoskeletal: "bone",
    respiratory: "lungs",
    microbiology: "bacteria-outline",
    anatomy: "human",
    pharmacology: "pill",
};

function iconForTag(name: string): keyof typeof MaterialCommunityIcons.glyphMap {
    return TAG_ICONS[name.toLowerCase()] ?? "tag-outline";
}

const MAX_HISTORY = 5;

export default function BrowseScreen() {
    const db = useSQLiteContext();
    const router = useRouter();

    const [query, setQuery] = useState("");
    // In-memory only for now — move to a small AsyncStorage/db-backed
    // store if you want history to survive an app restart.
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

    // Debounced live search while typing.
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

    // Tombol search: dismiss keyboard, catat ke history, dan pastikan
    // hasil pencarian langsung tampil (tidak perlu nunggu debounce).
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
        <View className="flex-1 bg-gray-50">
            <SafeAreaView className="bg-gray-50">
                <View className="px-5 pt-2 pb-4">
                    <Text className="text-gray-400 text-base font-bold">Browse</Text>
                </View>
            </SafeAreaView>

            <View className="flex-1 bg-white rounded-t-3xl px-5 pt-5">
                <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                    {/* Search bar */}
                    <View className="flex-row items-center bg-gray-50 border border-gray-100 rounded-2xl px-4 h-12 mb-5">
                        <TextInput
                            value={query}
                            onChangeText={setQuery}
                            onSubmitEditing={handleSearchPress}
                            placeholder="Search decks or tags"
                            placeholderTextColor="#9CA3AF"
                            className="flex-1 text-base text-gray-900"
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
                                <Ionicons name="search" size={20} color="#374151" />
                            )}
                        </TouchableOpacity>
                    </View>

                    {showingResults ? (
                        <SearchResults results={results} searching={searching} onOpenDeck={openDeck} />
                    ) : (
                        <>
                            {history.length > 0 && (
                                <View className="mb-2">
                                    {history.map((item, index) => (
                                        <View
                                            key={`${item}-${index}`}
                                            className="flex-row items-center justify-between py-3"
                                        >
                                            <TouchableOpacity
                                                className="flex-row items-center gap-3 flex-1"
                                                onPress={() => setQuery(item)}
                                            >
                                                <Ionicons name="time-outline" size={18} color="#374151" />
                                                <Text className="text-gray-900 text-[15px]" numberOfLines={1}>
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

                            <View className="flex-row items-center justify-between mt-2 mb-1">
                                <Text className="text-gray-900 font-black text-[15px]">Top Tags</Text>
                                <TouchableOpacity
                                    hitSlop={8}
                                    onPress={loadTopTags}
                                    className="flex-row items-center gap-1"
                                >
                                    <Ionicons name="refresh" size={14} color="#9CA3AF" />
                                    <Text className="text-gray-400 text-xs font-bold">Refresh</Text>
                                </TouchableOpacity>
                            </View>

                            {!tagsLoading && (
                                <View className="mb-2">
                                    {topTags.slice(0, 3).map((tag) => (
                                        <TouchableOpacity
                                            key={tag.id}
                                            className="flex-row items-center justify-between py-3"
                                            onPress={() => openTag(tag)}
                                        >
                                            <Text className="text-gray-900 text-[15px]">{tag.name}</Text>
                                            <Ionicons name="search" size={16} color="#9CA3AF" />
                                        </TouchableOpacity>
                                    ))}
                                </View>
                            )}

                            <View className="flex-row items-center justify-end mt-4 mb-3">
                                <TouchableOpacity hitSlop={8}>
                                    <Text className="text-gray-400 text-xs font-bold">See all tags</Text>
                                </TouchableOpacity>
                            </View>

                            {tagsLoading ? (
                                <ActivityIndicator className="my-8" color="#9CA3AF" />
                            ) : topTags.length === 0 ? (
                                <Text className="text-gray-400 text-sm text-center my-8">
                                    No tags yet — tag a card to see it here.
                                </Text>
                            ) : (
                                <View className="flex-row flex-wrap justify-between mb-8">
                                    {topTags.map((tag) => (
                                        <TouchableOpacity
                                            key={tag.id}
                                            activeOpacity={0.7}
                                            onPress={() => openTag(tag)}
                                            className="items-center mb-5"
                                            style={{ width: "31%" }}
                                        >
                                            <View className="w-16 h-16 bg-gray-50 border border-gray-100 rounded-2xl items-center justify-center mb-2">
                                                <MaterialCommunityIcons
                                                    name={iconForTag(tag.name)}
                                                    size={26}
                                                    color="#374151"
                                                />
                                            </View>
                                            <Text
                                                className="text-gray-600 text-xs text-center font-bold"
                                                numberOfLines={1}
                                            >
                                                {tag.name}
                                            </Text>
                                        </TouchableOpacity>
                                    ))}
                                </View>
                            )}
                        </>
                    )}
                </ScrollView>
            </View>
        </View>
    );
}

function SearchResults({
    results,
    searching,
    onOpenDeck,
}: {
    results: { decks: DeckSearchResult[]; tags: TagWithCount[] };
    searching: boolean;
    onOpenDeck: (deck: DeckSearchResult) => void;
}) {
    if (searching && results.decks.length === 0 && results.tags.length === 0) {
        return <ActivityIndicator className="my-8" color="#9CA3AF" />;
    }

    if (results.decks.length === 0 && results.tags.length === 0) {
        return (
            <Text className="text-gray-400 text-sm text-center my-8">
                No decks or tags match that search.
            </Text>
        );
    }

    return (
        <View>
            {results.decks.length > 0 && (
                <View className="mb-4">
                    <Text className="text-gray-400 text-xs font-bold uppercase tracking-wider mb-1">
                        Decks
                    </Text>
                    {results.decks.map((deck) => (
                        <TouchableOpacity
                            key={deck.id}
                            className="flex-row items-center justify-between py-3"
                            onPress={() => onOpenDeck(deck)}
                        >
                            <Text className="text-gray-900 text-[15px] flex-1 pr-2" numberOfLines={1}>
                                {deck.title}
                            </Text>
                            <Ionicons name="chevron-forward" size={16} color="#9CA3AF" />
                        </TouchableOpacity>
                    ))}
                </View>
            )}

            {results.tags.length > 0 && (
                <View className="mb-4">
                    <Text className="text-gray-400 text-xs font-bold uppercase tracking-wider mb-1">
                        Tags
                    </Text>
                    {results.tags.map((tag) => (
                        <View key={tag.id} className="flex-row items-center justify-between py-3">
                            <Text className="text-gray-900 text-[15px]">{tag.name}</Text>
                            <Text className="text-gray-400 text-xs">{tag.noteCount} cards</Text>
                        </View>
                    ))}
                </View>
            )}
        </View>
    );
}
