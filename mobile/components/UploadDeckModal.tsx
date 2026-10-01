import React, { useEffect, useState, useCallback } from "react";
import {
    View,
    Text,
    TextInput,
    TouchableOpacity,
    ScrollView,
    Modal,
    ActivityIndicator,
    Alert
} from "react-native";
import { useSQLiteContext } from "expo-sqlite";
import { useColorScheme } from "nativewind";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Deck, Card } from "../types";
import { getDecksLocal, setDeckPublishedDeckIdLocal } from "../db/helpers/decks";
import { getCardsLocal } from "../db/helpers/cards";
import { publishSharedDeck, updateSharedDeckMetadata } from "../services/sharedDecks";
import { useAppSettings } from "../db/helpers/app-settings-context";

interface UploadDeckModalProps {
    visible: boolean;
    onClose: () => void;
    onSuccess?: () => void;
}

interface DeckWithCardCount extends Deck {
    cardCount: number;
}

export const UploadDeckModal: React.FC<UploadDeckModalProps> = ({ visible, onClose, onSuccess }) => {
    const db = useSQLiteContext();
    const { settings, t } = useAppSettings();
    const { colorScheme } = useColorScheme();
    const isDark = colorScheme === "dark";

    const [userDecks, setUserDecks] = useState<DeckWithCardCount[]>([]);
    const [allCards, setAllCards] = useState<Card[]>([]);
    const [selectedDeckId, setSelectedDeckId] = useState<string | null>(null);
    const [description, setDescription] = useState("");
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
            if (decksWithCounts.length > 0 && !selectedDeckId) {
                setSelectedDeckId(decksWithCounts[0].id);
            }
        } catch (e) {
            console.warn("Failed to load local decks for upload:", e);
        } finally {
            setLoadingDecks(false);
        }
    }, [db, selectedDeckId]);

    useEffect(() => {
        if (visible) {
            loadUserDecks();
        }
    }, [visible, loadUserDecks]);

    const getPublishPayload = () => {
        const targetDeck = userDecks.find((d) => d.id === selectedDeckId);
        const deckCards = allCards.filter((c) => c.deckId === selectedDeckId);

        return {
            deckId: selectedDeckId as string,
            title: targetDeck?.title || "",
            description: description.trim() || `Community deck created with ${targetDeck?.cardCount ?? 0} cards.`,
            cards: deckCards.map((c) => ({
                id: c.id,
                cardType: c.cardType,
                payload: c.payload
            }))
        };
    };

    const requirePublishPrerequisites = (): boolean => {
        if (!selectedDeckId) {
            Alert.alert(t("shared_decks.selection_required_title"), t("shared_decks.selection_required_msg"));
            return false;
        }

        if (!settings.authToken) {
            Alert.alert(
                t("shared_decks.sign_in_required_title"),
                t("shared_decks.sign_in_required_msg"),
                [
                    { text: t("shared_decks.cancel"), style: "cancel" },
                    { text: t("shared_decks.sign_in"), onPress: () => close() }
                ]
            );
            return false;
        }

        if (getPublishPayload().cards.length === 0) {
            Alert.alert(t("shared_decks.empty_deck_title"), t("shared_decks.empty_deck_msg"));
            return false;
        }

        return true;
    };

    const close = () => {
        onClose();
        if (onSuccess) onSuccess();
    };

    const promptExistingDeck = (existingDeckId: string, payload: ReturnType<typeof getPublishPayload>) => {
        Alert.alert(
            t("shared_decks.duplicate_title"),
            t("shared_decks.duplicate_msg").replace("{title}", payload.title),
            [
                { text: t("shared_decks.cancel"), style: "cancel" },
                {
                    text: t("shared_decks.duplicate_update_existing"),
                    onPress: () => updateExistingListing(existingDeckId)
                },
                {
                    text: t("shared_decks.duplicate_publish_new"),
                    style: "destructive",
                    onPress: () => publishListing(payload, true)
                }
            ]
        );
    };

    const publishListing = async (payload: ReturnType<typeof getPublishPayload>, force: boolean) => {
        setUploading(true);
        try {
            const result = await publishSharedDeck({
                title: payload.title,
                description: payload.description,
                cards: payload.cards,
                token: settings.authToken,
                force
            });

            if (result.existingDeckId) {
                setUploading(false);
                promptExistingDeck(result.existingDeckId, payload);
                return;
            }

            if (!result.success || !result.deckId) {
                Alert.alert(t("shared_decks.upload_failed_title"), result.error || t("shared_decks.upload_failed_msg"));
                return;
            }

            await setDeckPublishedDeckIdLocal(db, payload.deckId, result.deckId);

            Alert.alert(
                t("shared_decks.upload_success_title"),
                t("shared_decks.upload_success_msg").replace("{title}", payload.title),
                [{ text: "OK", onPress: close }]
            );
        } catch (e: any) {
            console.warn("Failed to publish shared deck:", e);
            Alert.alert(t("shared_decks.upload_failed_title"), e?.message || t("shared_decks.upload_failed_msg"));
        } finally {
            setUploading(false);
        }
    };

    const updateExistingListing = async (existingDeckId: string) => {
        if (!requirePublishPrerequisites()) return;

        const payload = getPublishPayload();
        setUploading(true);
        try {
            const result = await updateSharedDeckMetadata(
                existingDeckId,
                payload.title,
                payload.description,
                settings.authToken
            );

            if (!result.success) {
                Alert.alert(t("shared_decks.update_failed_title"), result.error || t("shared_decks.update_failed_msg"));
                return;
            }

            await setDeckPublishedDeckIdLocal(db, payload.deckId, existingDeckId);

            Alert.alert(
                t("shared_decks.update_success_title"),
                t("shared_decks.update_success_msg"),
                [{ text: "OK", onPress: close }]
            );
        } catch (e: any) {
            console.warn("Failed to update shared deck listing:", e);
            Alert.alert(t("shared_decks.update_failed_title"), e?.message || t("shared_decks.update_failed_msg"));
        } finally {
            setUploading(false);
        }
    };

    const handleUpload = () => {
        if (!requirePublishPrerequisites()) return;
        publishListing(getPublishPayload(), false);
    };

    return (
        <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
            <View className="flex-1 bg-black/50 justify-end">
                <View className="bg-white dark:bg-gray-900 rounded-t-[32px] p-6 max-h-[85%] border-t border-gray-100 dark:border-gray-800 shadow-2xl">
                    <View className="w-12 h-1 bg-gray-200 dark:bg-gray-700 rounded-full align-self-center mb-4 mx-auto" />

                    <View className="flex-row justify-between items-center mb-2">
                        <Text className="text-blue-900 dark:text-blue-400 text-2xl font-black">Upload Shared Deck</Text>
                        <TouchableOpacity hitSlop={8} onPress={onClose}>
                            <Ionicons name="close-circle" size={24} color={isDark ? "#94a3b8" : "#9CA3AF"} />
                        </TouchableOpacity>
                    </View>

                    <Text className="text-gray-400 dark:text-gray-400 text-xs font-semibold mb-4">
                        Select a deck from your collection to share with the community.
                    </Text>

                    {loadingDecks ? (
                        <View className="py-12 items-center">
                            <ActivityIndicator size="large" color="#1e40af" />
                            <Text className="text-gray-400 dark:text-gray-400 text-xs mt-2 font-bold">Loading your decks...</Text>
                        </View>
                    ) : userDecks.length === 0 ? (
                        <View className="py-8 items-center bg-gray-50 dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 mb-4">
                            <Ionicons name="folder-open-outline" size={40} color="#94a3b8" />
                            <Text className="text-gray-900 dark:text-white text-base font-bold mt-2">No Local Decks Available</Text>
                            <Text className="text-gray-400 dark:text-gray-400 text-xs mt-1">Create a deck first before uploading.</Text>
                        </View>
                    ) : (
                        <ScrollView showsVerticalScrollIndicator={false} className="mb-4 max-h-56">
                            {userDecks.map((deck) => {
                                const isSelected = selectedDeckId === deck.id;
                                return (
                                    <TouchableOpacity
                                        key={deck.id}
                                        activeOpacity={0.8}
                                        onPress={() => setSelectedDeckId(deck.id)}
                                        className={`flex-row justify-between items-center p-4 rounded-2xl border mb-2.5 ${
                                            isSelected
                                                ? "bg-blue-50 dark:bg-blue-950/60 border-blue-200 dark:border-blue-900"
                                                : "bg-gray-50 dark:bg-gray-800/70 border-gray-100 dark:border-gray-700"
                                        }`}
                                    >
                                        <View className="flex-1 pr-2">
                                            <Text
                                                className={`text-base font-black ${
                                                    isSelected ? "text-blue-900 dark:text-blue-300" : "text-gray-900 dark:text-white"
                                                }`}
                                                numberOfLines={1}
                                            >
                                                {deck.title}
                                            </Text>
                                            <Text
                                                className={`text-xs font-semibold mt-0.5 ${
                                                    isSelected ? "text-blue-700 dark:text-blue-400" : "text-gray-400 dark:text-gray-400"
                                                }`}
                                            >
                                                {deck.cardCount} {deck.cardCount === 1 ? "card" : "cards"}
                                            </Text>
                                        </View>

                                        <Ionicons
                                            name={isSelected ? "checkmark-circle" : "ellipse-outline"}
                                            size={22}
                                            color={isSelected ? (isDark ? "#60a5fa" : "#1e40af") : (isDark ? "#4b5563" : "#cbd5e1")}
                                        />
                                    </TouchableOpacity>
                                );
                            })}
                        </ScrollView>
                    )}

                    <Text className="text-gray-900 dark:text-gray-200 font-extrabold text-sm mb-1">Description (Optional)</Text>
                    <TextInput
                        value={description}
                        onChangeText={setDescription}
                        placeholder="Add a brief description about this deck..."
                        placeholderTextColor="#9CA3AF"
                        multiline
                        numberOfLines={3}
                        className="bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-2xl p-3.5 text-sm text-gray-900 dark:text-white mb-6 text-align-vertical-top min-h-[80px]"
                    />

                    <TouchableOpacity
                        activeOpacity={0.85}
                        onPress={handleUpload}
                        disabled={uploading || userDecks.length === 0}
                        className={`py-4 rounded-2xl items-center justify-center shadow-md mb-2 ${
                            userDecks.length === 0 ? "bg-gray-300 dark:bg-gray-800" : "bg-blue-800"
                        }`}
                    >
                        {uploading ? (
                            <ActivityIndicator color="white" />
                        ) : (
                            <Text className="text-white font-black text-base">Upload</Text>
                        )}
                    </TouchableOpacity>
                </View>
            </View>
        </Modal>
    );
};
