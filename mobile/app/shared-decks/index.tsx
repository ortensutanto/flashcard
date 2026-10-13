import React, { useCallback, useEffect, useRef, useState } from "react";
import {
    View,
    Text,
    TextInput,
    TouchableOpacity,
    ActivityIndicator,
    FlatList,
    RefreshControl
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { Stack, useRouter } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useAppSettings } from "../../db/helpers/app-settings-context";
import { useColorScheme } from "nativewind";
import { fetchSharedDecks, SharedDeckSummary } from "../../services/sharedDecks";

const SEARCH_DEBOUNCE_MS = 300;
const CONTENT_MAX_WIDTH = 640;

export default function SharedDecksSearchScreen() {
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const { t } = useAppSettings();
    const { colorScheme } = useColorScheme();
    const isDark = colorScheme === "dark";

const [query, setQuery] = useState("");
    const [decks, setDecks] = useState<SharedDeckSummary[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [hasError, setHasError] = useState(false);

const requestIdRef = useRef(0);
    const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

const loadDecks = useCallback(
        async (searchQuery: string, mode: "initial" | "refresh" = "initial") => {
            const requestId = ++requestIdRef.current;

if (mode === "refresh") {
                setRefreshing(true);
            } else {
                setLoading(true);
            }
            setHasError(false);

const controller = new AbortController();

try {
                const results = await fetchSharedDecks({ query: searchQuery }, controller.signal);

if (requestId === requestIdRef.current) {
                    setDecks(results);
                }
            } catch (e) {
                if (controller.signal.aborted) {
                    return;
                }
                console.warn("Failed to load shared decks:", e);
                if (requestId === requestIdRef.current) {
                    setHasError(true);
                }
            } finally {
                if (requestId === requestIdRef.current) {
                    setLoading(false);
                    setRefreshing(false);
                }
            }
        },
        []
    );

useEffect(() => {
        if (debounceRef.current) {
            clearTimeout(debounceRef.current);
        }

debounceRef.current = setTimeout(() => {
            loadDecks(query);
        }, SEARCH_DEBOUNCE_MS);

return () => {
            if (debounceRef.current) {
                clearTimeout(debounceRef.current);
            }
        };
    }, [query, loadDecks]);

const renderDeck = useCallback(
        ({ item }: { item: SharedDeckSummary }) => {
            return (
                <TouchableOpacity
                    activeOpacity={0.7}
                    accessibilityRole="button"
                    accessibilityLabel={t("shared_decks.row_label")
                        .replace("{title}", item.title)
                        .replace("{cards}", String(item.cardCount))
                        .replace("{downloads}", String(item.downloadCount))}
                    onPress={() => router.push(`/shared-decks/${item.id}` as any)}
                    className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl px-4 py-3.5 mb-2 flex-row items-center gap-3"
                >
                    <Text
                        className="flex-1 text-base font-medium text-gray-800 dark:text-gray-100"
                        numberOfLines={2}
                    >
                        {item.title}
                    </Text>
                    <View className="items-end">
                        <Text className="text-sm font-bold text-gray-800 dark:text-gray-100">
                            {item.downloadCount}
                        </Text>
                        <Text className="text-xs text-gray-500 dark:text-gray-400">
                            {t("shared_decks.col_downloads")}
                        </Text>
                    </View>
                    <View className="items-end">
                        <Text className="text-sm font-bold text-gray-800 dark:text-gray-100">
                            {item.cardCount}
                        </Text>
                        <Text className="text-xs text-gray-500 dark:text-gray-400">
                            {t("shared_decks.col_cards")}
                        </Text>
                    </View>
                </TouchableOpacity>
            );
        },
        [router, t]
    );

const showEmptyState = !loading && !hasError && decks.length === 0;

return (
        <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950" edges={["bottom", "left", "right"]}>
            <Stack.Screen
                options={{
                    title: t("shared_decks.title"),
                    headerShadowVisible: false
                }}
            />

<View className="flex-1 w-full self-center" style={{ maxWidth: CONTENT_MAX_WIDTH }}>
                <View className="flex-1 px-6">
                    <View className="flex-row items-center bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg px-3.5 h-12 mt-2">
                        <Ionicons
                            name="search-outline"
                            size={18}
                            color={isDark ? "#B4ACBE" : "#8E8496"}
                            style={{ marginRight: 8 }}
                        />
                        <TextInput
                            value={query}
                            onChangeText={setQuery}
                            placeholder={t("shared_decks.search_placeholder")}
                            placeholderTextColor={isDark ? "#B4ACBE" : "#8E8496"}
                            accessibilityLabel={t("shared_decks.search_label")}
                            returnKeyType="search"
                            autoCorrect={false}
                            className="flex-1 text-base text-gray-900 dark:text-white"
                        />
                        {query.length > 0 ? (
                            <TouchableOpacity
                                activeOpacity={0.7}
                                hitSlop={12}
                                accessibilityRole="button"
                                accessibilityLabel={t("browse.clear_all")}
                                onPress={() => setQuery("")}
                            >
                                <Ionicons name="close-circle" size={20} color={isDark ? "#B4ACBE" : "#8E8496"} />
                            </TouchableOpacity>
                        ) : null}
                    </View>

<FlatList
                        data={decks}
                        keyExtractor={(item) => item.id}
                        renderItem={renderDeck}
                        className="mt-4"
                        contentContainerStyle={{ paddingBottom: insets.bottom + 96 }}
                        keyboardShouldPersistTaps="handled"
                        showsVerticalScrollIndicator={false}
                        refreshControl={
                            <RefreshControl
                                refreshing={refreshing}
                                onRefresh={() => loadDecks(query, "refresh")}
                                tintColor="#5F4F73"
                            />
                        }
                        ListHeaderComponent={
                            loading && decks.length === 0 ? (
                                <View className="items-center py-16">
                                    <ActivityIndicator size="large" color="#5F4F73" />
                                    <Text className="text-gray-500 dark:text-gray-400 text-sm mt-3">
                                        {t("shared_decks.searching")}
                                    </Text>
                                </View>
                            ) : null
                        }
                        ListEmptyComponent={
                            hasError ? (
                                <View className="items-center py-16 px-2">
                                    <Ionicons name="cloud-offline-outline" size={40} color="#ef4444" />
                                    <Text className="text-lg font-bold text-gray-800 dark:text-gray-100 mt-3 text-center">
                                        {t("shared_decks.connection_error_title")}
                                    </Text>
                                    <Text className="text-base text-gray-500 dark:text-gray-400 text-center mt-1.5">
                                        {t("shared_decks.connection_error_msg")}
                                    </Text>
                                    <TouchableOpacity
                                        activeOpacity={0.85}
                                        accessibilityRole="button"
                                        onPress={() => loadDecks(query)}
                                        className="mt-5 h-12 px-6 items-center justify-center rounded-xl bg-primary-800"
                                    >
                                        <Text className="text-white font-bold text-base">
                                            {t("shared_decks.retry")}
                                        </Text>
                                    </TouchableOpacity>
                                </View>
                            ) : showEmptyState ? (
                                <View className="items-center py-16 px-2">
                                    <Ionicons name="folder-open-outline" size={40} color={isDark ? "#B4ACBE" : "#8E8496"} />
                                    <Text className="text-lg font-bold text-gray-800 dark:text-gray-100 mt-3 text-center">
                                        {t("shared_decks.no_results_title")}
                                    </Text>
                                    <Text className="text-base text-gray-500 dark:text-gray-400 text-center mt-1.5">
                                        {t("shared_decks.no_results_msg")}
                                    </Text>
                                </View>
                            ) : null
                        }
                    />
                </View>

<TouchableOpacity
                    activeOpacity={0.85}
                    accessibilityRole="button"
                    accessibilityLabel={t("shared_decks.publish_a_deck")}
                    onPress={() => router.push("/shared-decks/upload" as any)}
                    style={{ bottom: insets.bottom + 16 }}
                    className="absolute right-6 w-14 h-14 rounded-full bg-primary-800 items-center justify-center shadow-lg"
                >
                    <Ionicons name="cloud-upload-outline" size={26} color="#ffffff" />
                </TouchableOpacity>
            </View>
        </SafeAreaView>
    );
}