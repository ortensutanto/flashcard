import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Card, Deck } from "../types";
import { getCardsLocal, deleteCardLocal } from "../db/helpers/cards";
import { getDecksLocal, updateDeckTitleLocal } from "../db/helpers/decks";

export default function EditDeckScreen() {
    const { deckId } = useLocalSearchParams<{ deckId: string }>();
    const db = useSQLiteContext();
    const router = useRouter();

    const [deck, setDeck] = useState<Deck | null>(null);
    const [cards, setCards] = useState<Card[]>([]);
    const [loading, setLoading] = useState(true);

    const [isEditingTitle, setIsEditingTitle] = useState(false);
    const [titleInput, setTitleInput] = useState("");

    const [descriptionText, setDescriptionText] = useState("Lorem ipsum dolor sit amet, consectetur adipiscing elit");
    const [isEditingDescription, setIsEditingDescription] = useState(false);

    const [isSearchVisible, setIsSearchVisible] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const [expandedCardIds, setExpandedCardIds] = useState<Record<string, boolean>>({});

    useEffect(() => {
        loadData();
    }, [db, deckId]);

    const loadData = async () => {
        try {
            const allDecks = await getDecksLocal(db);
            const foundDeck = allDecks.find((d) => d.id === deckId || d.title === deckId);
            if (foundDeck) {
                setDeck(foundDeck);
                setTitleInput(foundDeck.title);
            }

            const allCards = await getCardsLocal(db);
            const targetId = foundDeck ? foundDeck.id : deckId;
            const targetTitle = foundDeck ? foundDeck.title : "";

            const filteredCards = allCards.filter(
                (c) => c.deckId === targetId || (targetTitle && c.deckId === targetTitle)
            );
            setCards(filteredCards);
        } catch (e: any) {
            Alert.alert("Error", "Failed to load deck details.");
        } finally {
            setLoading(false);
        }
    };

    const handleSaveTitle = async () => {
        if (!titleInput.trim() || !deck) return;
        try {
            await updateDeckTitleLocal(db, deck.id, titleInput.trim());
            setDeck({ ...deck, title: titleInput.trim() });
            setIsEditingTitle(false);
        } catch (e: any) {
            Alert.alert("Error", "Failed to update deck name.");
        }
    };

    const handleToggleCardExpand = (id: string) => {
        setExpandedCardIds((prev) => ({
            ...prev,
            [id]: !prev[id]
        }));
    };

    const handleCardMenuPress = (card: Card) => {
        Alert.alert(
            "Card Options",
            "Choose an action for this card",
            [
                {
                    text: "Delete Card",
                    style: "destructive",
                    onPress: async () => {
                        try {
                            await deleteCardLocal(db, card.id);
                            loadData();
                        } catch (e: any) {
                            Alert.alert("Error", "Failed to delete card.");
                        }
                    }
                },
                {
                    text: "Cancel",
                    style: "cancel"
                }
            ]
        );
    };

    const getFrontText = (card: Card): string => {
        if (card.cardType === "Question and Answer") {
            return (card.payload as any).front || "";
        } else if (card.cardType === "Cloze Deletion") {
            return (card.payload as any).text || "";
        } else if (card.cardType === "Image Occlusion") {
            return `Image Occlusion (${(card.payload as any).boxes?.length || 0} boxes)`;
        }
        return "";
    };

    const getBackText = (card: Card): string => {
        if (card.cardType === "Question and Answer") {
            return (card.payload as any).back || "";
        } else if (card.cardType === "Cloze Deletion") {
            return "[Cloze Deletion Active]";
        } else if (card.cardType === "Image Occlusion") {
            return "[Occlusion Mask]";
        }
        return "";
    };

    const displayCards = cards.filter((c) => {
        if (!searchQuery.trim()) return true;
        const front = getFrontText(c).toLowerCase();
        const back = getBackText(c).toLowerCase();
        const q = searchQuery.toLowerCase();
        return front.includes(q) || back.includes(q);
    });

    if (loading) {
        return (
            <View className="flex-1 justify-center items-center bg-white">
                <ActivityIndicator size="large" color="#1e40af" />
            </View>
        );
    }

    return (
        <SafeAreaView className="flex-1 bg-white" edges={["top", "bottom", "left", "right"]}>
            <Stack.Screen options={{ headerShown: false }} />

            {/* Custom Header Bar */}
            <View className="px-5 py-4 flex-row items-center">
                <TouchableOpacity onPress={() => router.back()} className="mr-3 p-1">
                    <Ionicons name="arrow-back" size={30} color="#0f172a" />
                </TouchableOpacity>
                <Text className="text-3xl font-black text-gray-900 tracking-tight">Edit Deck</Text>
            </View>

            <ScrollView className="flex-1 px-5 pt-2" showsVerticalScrollIndicator={false}>
                {/* Deck Name Section */}
                <View className="mb-4">
                    {isEditingTitle ? (
                        <View className="flex-row items-center gap-2">
                            <TextInput
                                className="flex-1 text-xl font-bold text-gray-900 border-b border-blue-600 pb-1"
                                value={titleInput}
                                onChangeText={setTitleInput}
                                autoFocus
                            />
                            <TouchableOpacity onPress={handleSaveTitle} className="bg-blue-600 px-3 py-1.5 rounded-lg">
                                <Text className="text-white font-bold text-xs">Save</Text>
                            </TouchableOpacity>
                        </View>
                    ) : (
                        <View className="flex-row items-center justify-between">
                            <View className="flex-row items-center gap-2 flex-1">
                                <Text className="text-xl font-bold text-gray-900">{deck?.title || "Deck Name"}</Text>
                                <TouchableOpacity onPress={() => setIsEditingTitle(true)}>
                                    <Ionicons name="pencil" size={18} color="#0f172a" />
                                </TouchableOpacity>
                            </View>
                        </View>
                    )}
                    <Text className="text-gray-500 text-xs font-semibold mt-0.5">
                        {cards.length} {cards.length === 1 ? "Card" : "Cards"}
                    </Text>
                </View>

                {/* Description Section */}
                <View className="mb-6">
                    <Text className="text-gray-900 text-sm font-bold mb-1">Description</Text>
                    {isEditingDescription ? (
                        <View className="flex-row items-center gap-2">
                            <TextInput
                                className="flex-1 text-xs text-gray-600 border-b border-blue-600 pb-1"
                                value={descriptionText}
                                onChangeText={setDescriptionText}
                                autoFocus
                            />
                            <TouchableOpacity onPress={() => setIsEditingDescription(false)} className="bg-blue-600 px-3 py-1 rounded-lg">
                                <Text className="text-white font-bold text-xs">Save</Text>
                            </TouchableOpacity>
                        </View>
                    ) : (
                        <View className="flex-row items-start justify-between">
                            <Text className="text-gray-600 text-xs flex-1 pr-2 leading-5">
                                {descriptionText}
                            </Text>
                            <TouchableOpacity onPress={() => setIsEditingDescription(true)} className="pt-0.5">
                                <Ionicons name="pencil" size={16} color="#0f172a" />
                            </TouchableOpacity>
                        </View>
                    )}
                </View>

                {/* Cards Header Bar */}
                <View className="flex-row justify-between items-center mb-3">
                    <Text className="text-xl font-bold text-gray-900">Cards</Text>
                    <View className="flex-row items-center gap-4">
                        <TouchableOpacity onPress={() => router.push({ pathname: "/create-card", params: { deckId } })}>
                            <Ionicons name="add" size={26} color="#0f172a" />
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => setIsSearchVisible(!isSearchVisible)}>
                            <Ionicons name="search-outline" size={22} color="#0f172a" />
                        </TouchableOpacity>
                    </View>
                </View>

                {/* Optional Search Bar */}
                {isSearchVisible && (
                    <View className="bg-gray-100 rounded-2xl px-4 py-2 mb-4 flex-row items-center">
                        <Ionicons name="search" size={18} color="#64748b" />
                        <TextInput
                            className="flex-1 ml-2 text-sm text-gray-900"
                            placeholder="Search cards in deck..."
                            value={searchQuery}
                            onChangeText={setSearchQuery}
                            autoFocus
                        />
                        {searchQuery.length > 0 && (
                            <TouchableOpacity onPress={() => setSearchQuery("")}>
                                <Ionicons name="close-circle" size={18} color="#94a3b8" />
                            </TouchableOpacity>
                        )}
                    </View>
                )}

                {/* Cards List */}
                <View className="space-y-3 pb-24">
                    {displayCards.length === 0 ? (
                        <View className="py-12 items-center justify-center bg-gray-50 rounded-2xl border border-gray-100">
                            <Text className="text-gray-400 text-sm font-medium">No cards found</Text>
                        </View>
                    ) : (
                        displayCards.map((card) => {
                            const isExpanded = !!expandedCardIds[card.id];
                            const frontText = getFrontText(card);
                            const backText = getBackText(card);

                            return (
                                <View key={card.id} className="bg-gray-200/80 rounded-2xl p-4 mb-3">
                                    <View className="flex-row justify-between items-start">
                                        <View className="flex-1 pr-2">
                                            <View className="flex-row items-start mb-1">
                                                <Text className="text-gray-900 font-bold text-xs w-12 pt-0.5">Front</Text>
                                                <Text className="text-gray-900 text-xs font-normal flex-1" numberOfLines={isExpanded ? undefined : 2}>
                                                    {frontText}
                                                </Text>
                                            </View>

                                            {isExpanded && (
                                                <View className="flex-row items-start mt-2 border-t border-gray-300/50 pt-2">
                                                    <Text className="text-gray-900 font-bold text-xs w-12 pt-0.5">Back</Text>
                                                    <Text className="text-gray-900 text-xs font-normal flex-1">
                                                        {backText}
                                                    </Text>
                                                </View>
                                            )}
                                        </View>

                                        <View className="items-center justify-between h-full pl-1">
                                            <TouchableOpacity onPress={() => handleCardMenuPress(card)} className="p-1 mb-2">
                                                <Ionicons name="ellipsis-vertical" size={16} color="#64748b" />
                                            </TouchableOpacity>

                                            <TouchableOpacity onPress={() => handleToggleCardExpand(card.id)} className="p-1">
                                                <Ionicons
                                                    name={isExpanded ? "chevron-up" : "chevron-down"}
                                                    size={18}
                                                    color="#64748b"
                                                />
                                            </TouchableOpacity>
                                        </View>
                                    </View>
                                </View>
                            );
                        })
                    )}
                </View>
            </ScrollView>
        </SafeAreaView>
    );
}
