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
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { useAppSettings } from "../../db/helpers/app-settings-context";
import { useColorScheme } from "nativewind";
import { fetchSharedDecks, SharedDeckSummary } from "../../services/sharedDecks";
import { palette, controlTokens } from "../../constants/theme";

const SEARCH_DEBOUNCE_MS = 300;
const CONTENT_MAX_WIDTH = 640;

export default function SharedDecksSearchScreen() {
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const { t } = useAppSettings();
    const { colorScheme } = useColorScheme();
    const isDark = colorScheme === "dark";
    const mode = isDark ? "dark" : "light";
    const tokens = controlTokens(isDark);
    const canvasBg = palette.canvas[mode];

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

    const cardSurface = {
        backgroundColor: tokens.controlFill,
        borderRadius: tokens.controlRadius,
        ...tokens.controlShadow.card
    };
    const raisedSurface = {
        backgroundColor: tokens.controlFillRaise,
        borderRadius: tokens.controlRadius,
        ...tokens.controlShadow.chip
    };
    const fieldSurface = {
        backgroundColor: tokens.controlFill,
        borderRadius: tokens.controlRadius,
        ...tokens.controlShadow.chip
    };

    const renderDeck = ({ item }: { item: SharedDeckSummary }) => {
        return (
            <TouchableOpacity
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel={t("shared_decks.row_label")
                    .replace("{title}", item.title)
                    .replace("{cards}", String(item.cardCount))
                    .replace("{downloads}", String(item.downloadCount))}
                onPress={() => router.push(`/shared-decks/${item.id}` as any)}
                style={cardSurface}
                className="mb-3.5 min-h-[64px] flex-row items-center gap-3 px-4 py-3.5"
            >
                <Text
                    style={{ color: tokens.title }}
                    className="flex-1 text-[17px] leading-[23px]"
                    numberOfLines={2}
                >
                    {item.title}
                </Text>
                <View className="items-end min-w-[64px]">
                    <Text style={{ color: tokens.emphasisText }} className="text-[15px] font-medium">
                        {item.downloadCount}
                    </Text>
                    <Text style={{ color: tokens.secondaryText }} className="text-[13px]">
                        {t("shared_decks.col_downloads")}
                    </Text>
                </View>
                <View className="items-end min-w-[48px]">
                    <Text style={{ color: tokens.emphasisText }} className="text-[15px] font-medium">
                        {item.cardCount}
                    </Text>
                    <Text style={{ color: tokens.secondaryText }} className="text-[13px]">
                        {t("shared_decks.col_cards")}
                    </Text>
                </View>
            </TouchableOpacity>
        );
    };

    const showEmptyState = !loading && !hasError && decks.length === 0;

    return (
        <SafeAreaView
            style={{ flex: 1, backgroundColor: canvasBg }}
            edges={["bottom", "left", "right"]}
        >
            <Stack.Screen
                options={{
                    title: t("shared_decks.title"),
                    headerShadowVisible: false,
                    headerTintColor: tokens.primaryText,
                    headerStyle: {
                        backgroundColor: canvasBg
                    },
                    headerTitleStyle: {
                        fontSize: 20,
                        fontWeight: "700",
                        color: tokens.title
                    }
                }}
            />

            <View className="flex-1 w-full self-center" style={{ maxWidth: CONTENT_MAX_WIDTH }}>
                <View className="flex-1 px-6">
                    <View
                        style={fieldSurface}
                        className="flex-row items-center pl-4 pr-1 h-[52px] mt-3 mb-4"
                    >
                        <MaterialIcons
                            name="search"
                            size={18}
                            color={tokens.secondaryText}
                            style={{ marginRight: 10 }}
                        />
                        <TextInput
                            style={{ color: tokens.primaryText }}
                            value={query}
                            onChangeText={setQuery}
                            placeholder={t("shared_decks.search_placeholder")}
                            placeholderTextColor={tokens.secondaryText}
                            selectionColor={tokens.highlight}
                            accessibilityLabel={t("shared_decks.search_label")}
                            returnKeyType="search"
                            autoCorrect={false}
                            className="flex-1 text-[17px] p-0"
                        />
                        {query.length > 0 ? (
                            <TouchableOpacity
                                activeOpacity={0.7}
                                accessibilityRole="button"
                                accessibilityLabel={t("browse.clear_all")}
                                onPress={() => setQuery("")}
                                className="h-11 w-11 items-center justify-center"
                            >
                                <MaterialIcons name="cancel" size={20} color={tokens.secondaryText} />
                            </TouchableOpacity>
                        ) : null}
                    </View>

                    <FlatList
                        data={decks}
                        keyExtractor={(item) => item.id}
                        renderItem={renderDeck}
                        contentContainerStyle={{ paddingBottom: insets.bottom + 96 }}
                        keyboardShouldPersistTaps="handled"
                        showsVerticalScrollIndicator={false}
                        refreshControl={
                            <RefreshControl
                                refreshing={refreshing}
                                onRefresh={() => loadDecks(query, "refresh")}
                                tintColor={tokens.highlight}
                            />
                        }
                        ListHeaderComponent={
                            loading && decks.length === 0 ? (
                                <View className="items-center py-16">
                                    <ActivityIndicator size="large" color={tokens.highlight} />
                                    <Text style={{ color: tokens.secondaryText }} className="text-[13px] mt-3">
                                        {t("shared_decks.searching")}
                                    </Text>
                                </View>
                            ) : null
                        }
                        ListEmptyComponent={
                            hasError ? (
                                <View className="items-center py-16 px-2">
                                    <MaterialIcons name="cloud-off" size={32} color={tokens.secondaryText} />
                                    <Text
                                        style={{ color: tokens.emphasisText }}
                                        className="text-[17px] font-medium mt-3 text-center"
                                    >
                                        {t("shared_decks.connection_error_title")}
                                    </Text>
                                    <Text
                                        style={{ color: tokens.secondaryText }}
                                        className="text-[15px] leading-[21px] text-center mt-1.5"
                                    >
                                        {t("shared_decks.connection_error_msg")}
                                    </Text>
                                    <TouchableOpacity
                                        activeOpacity={0.85}
                                        accessibilityRole="button"
                                        onPress={() => loadDecks(query)}
                                        style={raisedSurface}
                                        className="mt-5 min-h-[44px] px-6 items-center justify-center"
                                    >
                                        <Text style={{ color: tokens.primaryText }} className="text-[15px] font-medium">
                                            {t("shared_decks.retry")}
                                        </Text>
                                    </TouchableOpacity>
                                </View>
                            ) : showEmptyState ? (
                                <View className="items-center py-16 px-2">
                                    <MaterialIcons name="folder-open" size={32} color={tokens.secondaryText} />
                                    <Text
                                        style={{ color: tokens.emphasisText }}
                                        className="text-[17px] font-medium mt-3 text-center"
                                    >
                                        {t("shared_decks.no_results_title")}
                                    </Text>
                                    <Text
                                        style={{ color: tokens.secondaryText }}
                                        className="text-[15px] leading-[21px] text-center mt-1.5"
                                    >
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
                    style={{
                        bottom: insets.bottom + 16,
                        backgroundColor: tokens.highlight,
                        borderRadius: 26,
                        ...tokens.controlShadow.card
                    }}
                    className="absolute right-6 h-[52px] w-[52px] items-center justify-center"
                >
                    <MaterialIcons name="cloud-upload" size={24} color={tokens.highlightInk} />
                </TouchableOpacity>
            </View>
        </SafeAreaView>
    );
}
