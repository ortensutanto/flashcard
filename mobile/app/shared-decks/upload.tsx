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
import { useSQLiteContext } from "expo-sqlite";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Deck, Card } from "../../types";
import { getDecksLocal } from "../../db/helpers/decks";
import { getCardsLocal } from "../../db/helpers/cards";

interface DeckWithCardCount extends Deck {
    cardCount: number;
}

const api_url = process.env.EXPO_PUBLIC_API_URL || "http://localhost:4000";

export default function UploadSharedDeckScreen() {
    const db = useSQLiteContext();
    const router = useRouter();

    const [userDecks, setUserDecks] = useState<DeckWithCardCount[]>([]);
    const [allCards, setAllCards] = useState<Card[]>([]);
    const [selectedDeckId, setSelectedDeckId] = useState<string | null>(null);
    const [description, setDescription] = useState("");
    const [deckDescriptions, setDeckDescriptions] = useState<Record<string, string>>({});
    const [loadingDecks, setLoadingDecks] = useState(true);
    const [uploading, setUploading] = useState(false);

    const loadUserDecks = useCallback(async () => {
        setLoadingDecks(true);
        try {
            const fetchedDecks = await getDecksLocal(db);
            const fetchedCards = await getCardsLocal(db);
            setAllCards(fetchedCards);

            const decksWithCounts = fetchedDecks.map((d) => {
                const count = fetchedCards.filter((c) => c.deckId === d.id).length;
                return { ...d, cardCount: count };
            });

            setUserDecks(decksWithCounts);
            if (decksWithCounts.length > 0) {
                const firstDeck = decksWithCounts[0];
                setSelectedDeckId(firstDeck.id);
                setDescription(firstDeck.description || "");

                const initialDescs: Record<string, string> = {};
                for (const d of decksWithCounts) {
                    initialDescs[d.id] = d.description || "";
                }
                setDeckDescriptions(initialDescs);
            }
        } catch (e) {
            console.warn("Failed to load local decks for upload:", e);
        } finally {
            setLoadingDecks(false);
        }
    }, [db]);

    useEffect(() => {
        loadUserDecks();
    }, [loadUserDecks]);

    const handleSelectDeck = (deck: DeckWithCardCount) => {
        setSelectedDeckId(deck.id);
        const currentDesc = deckDescriptions[deck.id] !== undefined ? deckDescriptions[deck.id] : (deck.description || "");
        setDescription(currentDesc);
    };

    const handleDescriptionChange = (text: string) => {
        setDescription(text);
        if (selectedDeckId) {
            setDeckDescriptions((prev) => ({
                ...prev,
                [selectedDeckId]: text
            }));
        }
    };

    const handleUpload = async () => {
        if (!selectedDeckId) {
            Alert.alert("Selection Required", "Please select a deck to upload.");
            return;
        }

        const targetDeck = userDecks.find((d) => d.id === selectedDeckId);
        if (!targetDeck) return;

        const deckCards = allCards.filter((c) => c.deckId === selectedDeckId);
        if (deckCards.length === 0) {
            Alert.alert("Empty Deck", "Cannot upload an empty deck. Please add cards first.");
            return;
        }

        setUploading(true);
        try {
            const sampleCards = deckCards.map((c) => ({
                id: c.id,
                cardType: c.cardType,
                payload: c.payload
            }));

            const payload = {
                title: targetDeck.title,
                description: description.trim() || `Community deck created with ${targetDeck.cardCount} cards.`,
                cards: sampleCards,
                cardCount: targetDeck.cardCount
            };

            const res = await fetch(`${api_url}/api/shared-decks`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload)
            });

            if (!res.ok) {
                throw new Error(`HTTP error ${res.status}`);
            }

            Alert.alert(
                "Success!",
                `"${targetDeck.title}" has been uploaded to Shared Decks!`,
                [
                    {
                        text: "OK",
                        onPress: () => router.push("/shared-decks/" as any)
                    }
                ]
            );
        } catch (e) {
            console.warn("Failed to upload deck:", e);
            Alert.alert("Upload Failed", "Could not connect to shared deck repository server.");
        } finally {
            setUploading(false);
        }
    };

    return (
        <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950" edges={["bottom", "left", "right"]}>
            <Stack.Screen
                options={{
                    title: "Upload Shared Deck",
                    headerShadowVisible: false
                }}
            />

            <ScrollView className="flex-1 px-5 pt-4" contentContainerStyle={{ paddingBottom: 110 }} showsVerticalScrollIndicator={false}>
                <View className="bg-white dark:bg-gray-900 p-5 rounded-3xl border border-gray-100 dark:border-gray-800 mb-5 shadow-xs">
                    <Text className="text-gray-900 dark:text-white text-lg font-black mb-1">Select a Deck</Text>
                    <Text className="text-gray-400 dark:text-gray-500 text-xs font-semibold mb-4">
                        Choose which deck from your collection to share with the community.
                    </Text>

                    {loadingDecks ? (
                        <View className="py-8 items-center">
                            <ActivityIndicator size="large" color="#1e40af" />
                            <Text className="text-gray-400 dark:text-gray-500 text-xs mt-2 font-bold">Loading your decks...</Text>
                        </View>
                    ) : userDecks.length === 0 ? (
                        <View className="py-8 items-center bg-gray-50 dark:bg-gray-950 rounded-2xl border border-gray-100 dark:border-gray-800">
                            <Ionicons name="folder-open-outline" size={40} color="#94a3b8" />
                            <Text className="text-gray-900 dark:text-white text-base font-bold mt-2">No Local Decks Found</Text>
                            <Text className="text-gray-400 dark:text-gray-500 text-xs mt-1">Create a deck first before uploading.</Text>
                        </View>
                    ) : (
                        <View>
                            {userDecks.map((deck) => {
                                const isSelected = selectedDeckId === deck.id;
                                return (
                                    <TouchableOpacity
                                        key={deck.id}
                                        activeOpacity={0.8}
                                        onPress={() => handleSelectDeck(deck)}
                                        className={`flex-row justify-between items-center p-4 rounded-2xl border mb-2.5 ${
                                            isSelected
                                                ? "bg-blue-50 dark:bg-blue-950/60 border-blue-200 dark:border-blue-900"
                                                : "bg-gray-50 dark:bg-gray-950 border-gray-100 dark:border-gray-800"
                                        }`}
                                    >
                                        <View className="flex-1 pr-3">
                                            <Text className="text-gray-900 dark:text-white text-base font-black" numberOfLines={1}>
                                                {deck.title}
                                            </Text>
                                            <Text className="text-gray-400 dark:text-gray-500 text-xs font-semibold mt-0.5">
                                                {deck.cardCount} {deck.cardCount === 1 ? "card" : "cards"}
                                            </Text>
                                        </View>

                                        <Ionicons
                                            name={isSelected ? "checkmark-circle" : "ellipse-outline"}
                                            size={22}
                                            color={isSelected ? "#1e40af" : "#cbd5e1"}
                                        />
                                    </TouchableOpacity>
                                );
                            })}
                        </View>
                    )}
                </View>

                <View className="bg-white dark:bg-gray-900 p-5 rounded-3xl border border-gray-100 dark:border-gray-800 mb-6 shadow-xs">
                    <Text className="text-gray-900 dark:text-white text-lg font-black mb-1">Deck Description</Text>
                    <Text className="text-gray-400 dark:text-gray-500 text-xs font-semibold mb-3">
                        Describe what learners will gain from studying this deck.
                    </Text>

                    <TextInput
                        value={description}
                        onChangeText={handleDescriptionChange}
                        placeholder="Add deck description..."
                        placeholderTextColor="#9CA3AF"
                        multiline
                        numberOfLines={4}
                        className="bg-gray-50 dark:bg-gray-950 border border-gray-100 dark:border-gray-800 rounded-2xl p-4 text-sm text-gray-900 dark:text-white text-align-vertical-top min-h-[100px]"
                    />
                </View>

                <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={handleUpload}
                    disabled={uploading || userDecks.length === 0}
                    className={`py-4 rounded-2xl items-center justify-center shadow-md ${
                        userDecks.length === 0 ? "bg-gray-300 dark:bg-gray-800" : "bg-blue-800"
                    }`}
                >
                    {uploading ? (
                        <ActivityIndicator color="white" />
                    ) : (
                        <Text className="text-white font-black text-base">Upload</Text>
                    )}
                </TouchableOpacity>
            </ScrollView>
        </SafeAreaView>
    );
}
