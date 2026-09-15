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
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import Ionicons from "@expo/vector-icons/Ionicons";
import FontAwesome from "@expo/vector-icons/FontAwesome";
import { useColorScheme } from "nativewind";
import { fetchSharedDeckById, incrementSharedDeckDownloadCount, reactToSharedDeck, SharedDeckDetail } from "../../services/sharedDecks";
import { downloadAndImportSharedDeck, syncSharedDeckLocal } from "../../db/helpers/shared-decks-import";
import { useAppSettings } from "../../db/helpers/app-settings-context";

export default function SharedDeckDetailScreen() {
    const db = useSQLiteContext();
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const { id } = useLocalSearchParams<{ id: string }>();
    const { settings } = useAppSettings();
    const { colorScheme } = useColorScheme();
    const isDark = colorScheme === "dark";

    const isSignedIn = Boolean(settings.authToken);

    const [deckDetail, setDeckDetail] = useState<SharedDeckDetail | null>(null);
    const [loading, setLoading] = useState(true);
    const [downloading, setDownloading] = useState(false);
    const [isAlreadyDownloaded, setIsAlreadyDownloaded] = useState(false);
    const [localDeckId, setLocalDeckId] = useState<string | null>(null);
    const [userReaction, setUserReaction] = useState<"like" | "dislike" | null>(null);
    const [isReacting, setIsReacting] = useState(false);
    const [sampleQuery, setSampleQuery] = useState("");
    const [expandedCardIds, setExpandedCardIds] = useState<Record<string, boolean>>({});

    const checkDownloadedStatus = useCallback(async (detail: SharedDeckDetail) => {
        const sampleIds = (detail.sampleCards || []).map((c) => c.id).filter(Boolean);
        if (sampleIds.length === 0) return;

        const placeholders = sampleIds.map(() => "?").join(",");
        const row = await db.getFirstAsync<any>(
            `SELECT d.id AS deck_id FROM cards c ` +
            `JOIN notes n ON c.note_id = n.id ` +
            `JOIN decks d ON n.deck_id = d.id ` +
            `WHERE c.shared_card_id IN (${placeholders}) ` +
            `AND c.is_deleted = 0 ` +
            `AND n.is_deleted = 0 ` +
            `AND d.is_deleted = 0 ` +
            `LIMIT 1`,
            sampleIds
        );

        if (row && row.deck_id) {
            setLocalDeckId(row.deck_id);
            setIsAlreadyDownloaded(true);
        } else {
            setLocalDeckId(null);
            setIsAlreadyDownloaded(false);
        }
    }, [db]);

    const loadDeckDetail = useCallback(async () => {
        if (!id) return;
        setLoading(true);
        const controller = new AbortController();

        try {
            const result = await fetchSharedDeckById(id, settings.authToken, controller.signal);
            setDeckDetail(result);
            if (result) {
                if (result.userReaction !== undefined) {
                    setUserReaction(result.userReaction);
                }
                if (result.sampleCards.length > 0) {
                    setExpandedCardIds({ [result.sampleCards[0].id]: true });
                }
                await checkDownloadedStatus(result);
            }
        } catch (e) {
            console.warn("Failed to load deck details:", e);
        } finally {
            setLoading(false);
        }

        return () => controller.abort();
    }, [id, settings.authToken, checkDownloadedStatus]);

    useEffect(() => {
        loadDeckDetail();
    }, [loadDeckDetail]);

    const toggleExpand = (cardId: string) => {
        setExpandedCardIds((prev) => ({
            ...prev,
            [cardId]: !prev[cardId]
        }));
    };

    const handleReaction = async (type: "like" | "dislike") => {
        if (!deckDetail || isReacting) return;

        if (!isSignedIn) {
            Alert.alert(
                "Sign In Required",
                "You need to sign in to like or dislike shared decks.",
                [
                    { text: "Cancel", style: "cancel" },
                    { text: "Sign In", onPress: () => router.push("/settings/profile" as any) }
                ]
            );
            return;
        }

        setIsReacting(true);

        try {
            const result = await reactToSharedDeck(deckDetail.id, type, settings.authToken);
            if (result.success) {
                setUserReaction(result.userReaction ?? null);
                setDeckDetail((prev) => {
                    if (!prev) return null;
                    return {
                        ...prev,
                        likes: result.likes ?? prev.likes,
                        dislikes: result.dislikes ?? prev.dislikes
                    };
                });
            } else {
                Alert.alert("Reaction Failed", result.error || "Could not record reaction. Please try again.");
            }
        } catch (e: any) {
            console.warn("Failed to record reaction:", e);
            Alert.alert("Error", e?.message || "Failed to record reaction");
        } finally {
            setIsReacting(false);
        }
    };

    const handleDownloadOrSync = async () => {
        if (!deckDetail) return;
        setDownloading(true);

        try {
            if (isAlreadyDownloaded && localDeckId) {
                const { updated, added } = await syncSharedDeckLocal(db, localDeckId, deckDetail);

                if (updated > 0 || added > 0) {
                    Alert.alert(
                        "Deck Updated!",
                        `Updated content for ${updated} cards and added ${added} new cards from the author.`,
                        [
                            {
                                text: "View My Decks",
                                onPress: () => router.push("/" as any)
                            }
                        ]
                    );
                } else {
                    Alert.alert("Up to Date", "Your local deck is already up to date with the latest author cards.");
                }
            } else {
                const newDeckId = await downloadAndImportSharedDeck(db, deckDetail);
                setLocalDeckId(newDeckId);
                setIsAlreadyDownloaded(true);

                const newCount = await incrementSharedDeckDownloadCount(deckDetail.id);
                if (newCount !== null) {
                    setDeckDetail((prev) => prev ? { ...prev, downloadCount: newCount } : null);
                }

                Alert.alert(
                    "Deck Downloaded!",
                    `"${deckDetail.title}" has been successfully imported into your decks database.`,
                    [
                        {
                            text: "View My Decks",
                            onPress: () => router.push("/" as any)
                        }
                    ]
                );
            }
        } catch (e) {
            console.warn("Failed to download or sync deck:", e);
            Alert.alert("Download Error", "Could not process shared deck in SQLite database.");
        } finally {
            setDownloading(false);
        }
    };

    if (loading) {
        return (
            <SafeAreaView className="flex-1 bg-white dark:bg-gray-950" edges={["bottom", "left", "right"]}>
                <Stack.Screen options={{ title: "Shared Decks", headerShadowVisible: false }} />
                <View className="flex-1 justify-center items-center">
                    <ActivityIndicator size="large" color="#00d8f6" />
                    <Text className="text-gray-400 dark:text-gray-500 text-sm mt-3 font-semibold">Loading deck details...</Text>
                </View>
            </SafeAreaView>
        );
    }

    if (!deckDetail) {
        return (
            <SafeAreaView className="flex-1 bg-white dark:bg-gray-950" edges={["bottom", "left", "right"]}>
                <Stack.Screen options={{ title: "Shared Decks", headerShadowVisible: false }} />
                <View className="flex-1 justify-center items-center px-6">
                    <Text className="text-gray-900 dark:text-white text-lg font-black">Deck Not Found</Text>
                    <Text className="text-gray-400 dark:text-gray-500 text-sm text-center mt-2 font-medium">
                        Unable to load deck details. Please check your connection and try again.
                    </Text>
                    <View className="flex-row gap-3 mt-5">
                        <TouchableOpacity onPress={() => router.back()} className="bg-gray-100 dark:bg-gray-800 px-6 py-2.5 rounded-xl">
                            <Text className="text-gray-700 dark:text-gray-300 font-bold">Go Back</Text>
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => loadDeckDetail()} className="bg-blue-600 px-6 py-2.5 rounded-xl">
                            <Text className="text-white font-bold">Retry</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </SafeAreaView>
        );
    }

    const filteredSamples = deckDetail.sampleCards.filter((card) => {
        if (!sampleQuery.trim()) return true;
        const q = sampleQuery.toLowerCase();
        const payloadStr = JSON.stringify(card.payload || {}).toLowerCase();
        return payloadStr.includes(q);
    });

    return (
        <SafeAreaView className="flex-1 bg-white dark:bg-gray-950" edges={["bottom", "left", "right"]}>
            <Stack.Screen options={{ title: "Shared Decks", headerShadowVisible: false }} />

            <ScrollView className="flex-1 px-5 pt-2" contentContainerStyle={{ paddingBottom: 80 + Math.max(insets.bottom, 16) }} showsVerticalScrollIndicator={false}>
                <View className="flex-row justify-between items-start mb-2">
                    <View className="flex-1 pr-3">
                        <Text className="text-gray-900 dark:text-white text-2xl font-black">{deckDetail.title}</Text>
                        <Text className="text-gray-500 dark:text-gray-400 text-sm font-semibold mt-0.5">
                            {deckDetail.fileSizeMb ? `${deckDetail.fileSizeMb} MB ` : ""}
                            {deckDetail.cardCount} Cards
                        </Text>
                    </View>

                    <View className="flex-row items-center gap-4 pt-1">
                        <TouchableOpacity
                            hitSlop={8}
                            onPress={() => handleReaction("like")}
                            disabled={isReacting}
                            className="items-center"
                        >
                            <FontAwesome
                                name="thumbs-up"
                                size={24}
                                color={userReaction === "like" ? "#16a34a" : "#9ca3af"}
                            />
                            <Text className={`font-black text-xs mt-0.5 ${userReaction === "like" ? "text-emerald-600 dark:text-emerald-400" : "text-gray-400 dark:text-gray-500"}`}>
                                {deckDetail.likes ?? 0}
                            </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            hitSlop={8}
                            onPress={() => handleReaction("dislike")}
                            disabled={isReacting}
                            className="items-center"
                        >
                            <FontAwesome
                                name="thumbs-down"
                                size={24}
                                color={userReaction === "dislike" ? "#dc2626" : "#9ca3af"}
                            />
                            <Text className={`font-black text-xs mt-0.5 ${userReaction === "dislike" ? "text-red-500 dark:text-red-400" : "text-gray-400 dark:text-gray-500"}`}>
                                {deckDetail.dislikes ?? 0}
                            </Text>
                        </TouchableOpacity>
                    </View>
                </View>

                <View className="mb-6">
                    <Text className="text-gray-900 dark:text-white font-extrabold text-sm mb-1">Description</Text>
                    <Text className="text-gray-600 dark:text-gray-300 text-sm leading-relaxed">
                        {deckDetail.description}
                    </Text>
                </View>

                <View className="flex-row justify-between items-center mb-3">
                    <Text className="text-gray-900 dark:text-white font-black text-base">Sample</Text>
                    <Ionicons name="search-outline" size={18} color={isDark ? "#94a3b8" : "#374151"} />
                </View>

                {filteredSamples.map((sample) => {
                    const isExpanded = Boolean(expandedCardIds[sample.id]);
                    const payload = sample.payload || {};
                    const frontText = payload.front || payload.question || "Sample Front Content";
                    const backText = payload.back || payload.answer || "Sample Back Content";

                    return (
                        <View key={sample.id} className="bg-gray-200/80 dark:bg-gray-900 dark:border dark:border-gray-800 rounded-2xl p-4 mb-3">
                            <TouchableOpacity
                                activeOpacity={0.8}
                                onPress={() => toggleExpand(sample.id)}
                                className="flex-row justify-between items-start"
                            >
                                <View className="flex-1 pr-3 flex-row gap-2">
                                    <Text className="text-gray-900 dark:text-white font-black text-sm">Front</Text>
                                    <Text className="text-gray-800 dark:text-gray-200 text-sm flex-1 font-medium" numberOfLines={isExpanded ? undefined : 2}>
                                        {frontText}
                                    </Text>
                                </View>
                                <Ionicons
                                    name={isExpanded ? "chevron-up" : "chevron-down"}
                                    size={20}
                                    color={isDark ? "#94a3b8" : "#374151"}
                                />
                            </TouchableOpacity>

                            {isExpanded && (
                                <View className="mt-3 pt-3 border-t border-gray-300/60 dark:border-gray-800 flex-row gap-2">
                                    <Text className="text-gray-900 dark:text-white font-black text-sm">Back</Text>
                                    <Text className="text-gray-800 dark:text-gray-200 text-sm flex-1 font-medium">
                                        {backText}
                                    </Text>
                                </View>
                            )}
                        </View>
                    );
                })}
            </ScrollView>

            <View
                style={{ bottom: Math.max(insets.bottom, 16) }}
                className="absolute left-6 right-6 z-50"
            >
                <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={handleDownloadOrSync}
                    disabled={downloading}
                    className={`py-4 rounded-2xl items-center justify-center shadow-lg ${
                        isAlreadyDownloaded
                            ? "bg-blue-800 border border-blue-900"
                            : "bg-cyan-400 border border-cyan-300"
                    }`}
                >
                    {downloading ? (
                        <ActivityIndicator color="white" />
                    ) : (
                        <Text className="text-white font-black text-base">
                            {isAlreadyDownloaded ? "Update Deck" : "Download"}
                        </Text>
                    )}
                </TouchableOpacity>
            </View>
        </SafeAreaView>
    );
}
