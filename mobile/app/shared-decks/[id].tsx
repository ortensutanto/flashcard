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
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import Ionicons from "@expo/vector-icons/Ionicons";
import FontAwesome from "@expo/vector-icons/FontAwesome";
import { fetchSharedDeckById, SharedDeckDetail } from "../../services/sharedDecks";
import { downloadAndImportSharedDeck } from "../../db/helpers/shared-decks-import";

export default function SharedDeckDetailScreen() {
    const db = useSQLiteContext();
    const router = useRouter();
    const { id } = useLocalSearchParams<{ id: string }>();

    const [deckDetail, setDeckDetail] = useState<SharedDeckDetail | null>(null);
    const [loading, setLoading] = useState(true);
    const [downloading, setDownloading] = useState(false);
    const [sampleQuery, setSampleQuery] = useState("");
    const [expandedCardIds, setExpandedCardIds] = useState<Record<string, boolean>>({});

    const loadDeckDetail = useCallback(async () => {
        if (!id) return;
        setLoading(true);
        const controller = new AbortController();

        try {
            const result = await fetchSharedDeckById(id, controller.signal);
            setDeckDetail(result);
            if (result && result.sampleCards.length > 0) {
                setExpandedCardIds({ [result.sampleCards[0].id]: true });
            }
        } catch (e) {
            console.warn("Failed to load deck details:", e);
        } finally {
            setLoading(false);
        }

        return () => controller.abort();
    }, [id]);

    useEffect(() => {
        loadDeckDetail();
    }, [loadDeckDetail]);

    const toggleExpand = (cardId: string) => {
        setExpandedCardIds((prev) => ({
            ...prev,
            [cardId]: !prev[cardId]
        }));
    };

    const handleDownload = async () => {
        if (!deckDetail) return;
        setDownloading(true);

        try {
            await downloadAndImportSharedDeck(db, deckDetail);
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
        } catch (e) {
            console.warn("Failed to download deck:", e);
            Alert.alert("Download Error", "Could not import shared deck into SQLite database.");
        } finally {
            setDownloading(false);
        }
    };

    if (loading) {
        return (
            <SafeAreaView style={{ flex: 1, backgroundColor: "#FFFFFF" }} edges={["bottom", "left", "right"]}>
                <Stack.Screen options={{ title: "Shared Decks", headerShadowVisible: false }} />
                <View className="flex-1 justify-center items-center">
                    <ActivityIndicator size="large" color="#00d8f6" />
                    <Text className="text-gray-400 text-sm mt-3 font-semibold">Loading deck details...</Text>
                </View>
            </SafeAreaView>
        );
    }

    if (!deckDetail) {
        return (
            <SafeAreaView style={{ flex: 1, backgroundColor: "#FFFFFF" }} edges={["bottom", "left", "right"]}>
                <Stack.Screen options={{ title: "Shared Decks", headerShadowVisible: false }} />
                <View className="flex-1 justify-center items-center px-6">
                    <Text className="text-gray-900 text-lg font-black">Deck Not Found</Text>
                    <TouchableOpacity onPress={() => router.back()} className="mt-4 bg-gray-100 px-6 py-2.5 rounded-xl">
                        <Text className="text-gray-700 font-bold">Go Back</Text>
                    </TouchableOpacity>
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
        <SafeAreaView style={{ flex: 1, backgroundColor: "#FFFFFF" }} edges={["bottom", "left", "right"]}>
            <Stack.Screen options={{ title: "Shared Decks", headerShadowVisible: false }} />

            <ScrollView className="flex-1 px-5 pt-2" contentContainerStyle={{ paddingBottom: 110 }} showsVerticalScrollIndicator={false}>
                <View className="flex-row justify-between items-start mb-2">
                    <View className="flex-1 pr-3">
                        <Text className="text-gray-900 text-2xl font-black">{deckDetail.title}</Text>
                        <Text className="text-gray-500 text-sm font-semibold mt-0.5">
                            {deckDetail.fileSizeMb ? `${deckDetail.fileSizeMb} MB ` : ""}
                            {deckDetail.cardCount} Cards
                        </Text>
                    </View>

                    <View className="flex-row items-center gap-4 pt-1">
                        <View className="items-center">
                            <FontAwesome name="thumbs-up" size={24} color="#22c55e" />
                            <Text className="text-emerald-600 font-black text-xs mt-0.5">
                                {deckDetail.likes ?? 90}
                            </Text>
                        </View>
                        <View className="items-center">
                            <FontAwesome name="thumbs-down" size={24} color="#ef4444" />
                            <Text className="text-red-500 font-black text-xs mt-0.5">
                                {deckDetail.dislikes ?? 10}
                            </Text>
                        </View>
                    </View>
                </View>

                <View className="mb-6">
                    <Text className="text-gray-900 font-extrabold text-sm mb-1">Description</Text>
                    <Text className="text-gray-600 text-sm leading-relaxed">
                        {deckDetail.description}
                    </Text>
                </View>

                <View className="flex-row justify-between items-center mb-3">
                    <Text className="text-gray-900 font-black text-base">Sample</Text>
                    <Ionicons name="search-outline" size={18} color="#374151" />
                </View>

                {filteredSamples.map((sample) => {
                    const isExpanded = Boolean(expandedCardIds[sample.id]);
                    const payload = sample.payload || {};
                    const frontText = payload.front || payload.question || "Sample Front Content";
                    const backText = payload.back || payload.answer || "Sample Back Content";

                    return (
                        <View key={sample.id} className="bg-gray-200/80 rounded-2xl p-4 mb-3">
                            <TouchableOpacity
                                activeOpacity={0.8}
                                onPress={() => toggleExpand(sample.id)}
                                className="flex-row justify-between items-start"
                            >
                                <View className="flex-1 pr-3 flex-row gap-2">
                                    <Text className="text-gray-900 font-black text-sm">Front</Text>
                                    <Text className="text-gray-800 text-sm flex-1 font-medium" numberOfLines={isExpanded ? undefined : 2}>
                                        {frontText}
                                    </Text>
                                </View>
                                <Ionicons
                                    name={isExpanded ? "chevron-up" : "chevron-down"}
                                    size={20}
                                    color="#374151"
                                />
                            </TouchableOpacity>

                            {isExpanded && (
                                <View className="mt-3 pt-3 border-t border-gray-300/60 flex-row gap-2">
                                    <Text className="text-gray-900 font-black text-sm">Back</Text>
                                    <Text className="text-gray-800 text-sm flex-1 font-medium">
                                        {backText}
                                    </Text>
                                </View>
                            )}
                        </View>
                    );
                })}
            </ScrollView>

            <View className="absolute bottom-6 left-6 right-6 z-50">
                <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={handleDownload}
                    disabled={downloading}
                    className="bg-cyan-400 py-4 rounded-2xl items-center justify-center shadow-lg border border-cyan-300"
                >
                    {downloading ? (
                        <ActivityIndicator color="white" />
                    ) : (
                        <Text className="text-white font-black text-base">Download</Text>
                    )}
                </TouchableOpacity>
            </View>
        </SafeAreaView>
    );
}
