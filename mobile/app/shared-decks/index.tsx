import React, { useEffect, useState, useCallback } from "react";
import {
    View,
    Text,
    TextInput,
    TouchableOpacity,
    ScrollView,
    ActivityIndicator,
    Alert
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Stack, useRouter } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { fetchSharedDecks, SharedDeckSummary } from "../../services/sharedDecks";

export default function SharedDecksSearchScreen() {
    const router = useRouter();
    const [query, setQuery] = useState("");
    const [decks, setDecks] = useState<SharedDeckSummary[]>([]);
    const [loading, setLoading] = useState(true);

    const loadDecks = useCallback(async (searchQuery: string) => {
        setLoading(true);
        const controller = new AbortController();

        try {
            const results = await fetchSharedDecks({ query: searchQuery }, controller.signal);
            setDecks(results);
        } catch (e) {
            console.warn("Failed to load shared decks:", e);
        } finally {
            setLoading(false);
        }

        return () => controller.abort();
    }, []);

    useEffect(() => {
        const handler = setTimeout(() => {
            loadDecks(query);
        }, 300);

        return () => clearTimeout(handler);
    }, [query, loadDecks]);

    return (
        <SafeAreaView className="flex-1 bg-white dark:bg-gray-950" edges={["bottom", "left", "right"]}>
            <Stack.Screen
                options={{
                    title: "Shared Decks",
                    headerShadowVisible: false
                }}
            />

            <View className="flex-1 px-5 pt-2">
                <View className="flex-row items-center bg-gray-50 dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-2xl px-4 h-12 mb-5">
                    <TextInput
                        value={query}
                        onChangeText={setQuery}
                        placeholder="Search"
                        placeholderTextColor="#9CA3AF"
                        className="flex-1 text-base text-gray-900 dark:text-white"
                        returnKeyType="search"
                    />
                    {query.length > 0 && (
                        <TouchableOpacity hitSlop={8} onPress={() => setQuery("")} className="mr-2">
                            <Ionicons name="close-circle" size={18} color="#9CA3AF" />
                        </TouchableOpacity>
                    )}
                    <Ionicons name="search-outline" size={20} color="#6B7280" />
                </View>

                <View className="flex-row justify-between items-center px-4 mb-3">
                    <Text className="text-gray-900 dark:text-gray-200 font-extrabold text-sm flex-1">Title</Text>
                    <Text className="text-gray-900 dark:text-gray-200 font-extrabold text-sm w-24 text-right">Downloads</Text>
                    <Text className="text-gray-900 dark:text-gray-200 font-extrabold text-sm w-20 text-right">Cards</Text>
                </View>

                {loading && decks.length === 0 ? (
                    <View className="flex-1 justify-center items-center">
                        <ActivityIndicator size="large" color="#00d8f6" />
                        <Text className="text-gray-400 dark:text-gray-500 text-sm mt-3 font-semibold">
                            Searching community decks...
                        </Text>
                    </View>
                ) : decks.length === 0 ? (
                    <View className="flex-1 justify-center items-center px-6">
                        <View className="bg-gray-50 dark:bg-gray-900 p-8 rounded-3xl border border-gray-100 dark:border-gray-800 items-center w-full max-w-sm">
                            <Ionicons name="cloud-offline-outline" size={56} color="#94a3b8" />
                            <Text className="text-gray-900 dark:text-white text-xl font-black mt-4 text-center">
                                No Shared Decks Found
                            </Text>
                            <Text className="text-gray-400 dark:text-gray-500 text-sm text-center mt-2 font-medium">
                                Try searching for another keyword or topic.
                            </Text>
                        </View>
                    </View>
                ) : (
                    <ScrollView showsVerticalScrollIndicator={false} className="flex-1">
                        {decks.map((deck) => (
                            <TouchableOpacity
                                key={deck.id}
                                activeOpacity={0.8}
                                onPress={() => router.push(`/shared-decks/${deck.id}` as any)}
                                className="bg-gray-200/80 dark:bg-gray-900 dark:border dark:border-gray-800 p-4 rounded-2xl mb-3 flex-row justify-between items-center"
                            >
                                <Text className="text-gray-900 dark:text-white font-bold text-base flex-1 pr-2" numberOfLines={1}>
                                    {deck.title}
                                </Text>
                                <Text className="text-gray-900 dark:text-gray-300 font-bold text-base w-24 text-right">
                                    {deck.downloadCount}
                                </Text>
                                <Text className="text-gray-900 dark:text-gray-300 font-bold text-base w-20 text-right">
                                    {deck.cardCount}
                                </Text>
                            </TouchableOpacity>
                        ))}
                    </ScrollView>
                )}
            </View>

            <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => router.push("/shared-decks/upload" as any)}
                className="absolute bottom-8 right-6 w-16 h-16 bg-cyan-400 rounded-full justify-center items-center shadow-lg border-2 border-white dark:border-gray-900"
            >
                <Ionicons name="cloud-upload-outline" size={28} color="white" />
            </TouchableOpacity>
        </SafeAreaView>
    );
}
