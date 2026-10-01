import React, { useEffect, useState } from "react";
import {
    View,
    Text,
    TextInput,
    TouchableOpacity,
    ScrollView,
    Alert,
    ActivityIndicator,
    Modal,
    useColorScheme
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Stack, useLocalSearchParams, useRouter, useFocusEffect } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import Ionicons from "@expo/vector-icons/Ionicons";
import Entypo from "@expo/vector-icons/Entypo";
import Fontisto from "@expo/vector-icons/Fontisto";
import FormInput from "@/components/form-input";
import { EnrichedMarkdownText } from "react-native-enriched-markdown";
import { QnaCardView, ClozeCardView, ImageOcclusionCardView } from "@/components/CardViewers";
import { CardInfoModal } from "@/components/CardInfoModal";
import { getMarkdownThemeStyle } from "@/constants/theme";
import { Card, Deck } from "../types";
import { getCardsLocal, deleteCardLocal } from "../db/helpers/cards";
import { getDecksLocal, updateDeckTitleLocal, updateDeckMetadataLocal } from "../db/helpers/decks";
import { updateSharedDeckMetadata } from "../services/sharedDecks";
import { useAppSettings } from "../db/helpers/app-settings-context";

export default function EditDeckScreen() {
    const { deckId } = useLocalSearchParams<{ deckId: string }>();
    const db = useSQLiteContext();
    const router = useRouter();
    const { settings, t } = useAppSettings();

    const [deck, setDeck] = useState<Deck | null>(null);
    const [cards, setCards] = useState<Card[]>([]);
    const [loading, setLoading] = useState(true);

    const [titleInput, setTitleInput] = useState("");
    const [descriptionText, setDescriptionText] = useState("");
    const [searchQuery, setSearchQuery] = useState("");
    const [isSearchVisible, setIsSearchVisible] = useState(false);
    const [expandedCardIds, setExpandedCardIds] = useState<Record<string, boolean>>({});
    const [activeMenuCardId, setActiveMenuCardId] = useState<string | null>(null);

    const [previewCard, setPreviewCard] = useState<Card | null>(null);
    const [isPreviewModalVisible, setIsPreviewModalVisible] = useState(false);
    const [isPreviewShowAnswer, setIsPreviewShowAnswer] = useState(false);

    const [infoModalCardId, setInfoModalCardId] = useState<string | null>(null);
    const [isInfoModalVisible, setIsInfoModalVisible] = useState(false);

    const [isSavingListing, setIsSavingListing] = useState(false);

    useFocusEffect(
        React.useCallback(() => {
            loadData();
        }, [db, deckId])
    );

    const loadData = async () => {
        try {
            const allDecks = await getDecksLocal(db);
            const foundDeck = allDecks.find((d) => 
                d.id === deckId || 
                d.title === deckId || 
                d.id.trim().toLowerCase() === String(deckId).trim().toLowerCase() ||
                d.title.trim().toLowerCase() === String(deckId).trim().toLowerCase()
            );

            if (foundDeck) {
                setDeck(foundDeck);
                setTitleInput(foundDeck.title);
                setDescriptionText(foundDeck.description || "");
            }

            const allCards = await getCardsLocal(db);
            const targetId = foundDeck ? foundDeck.id.trim().toLowerCase() : String(deckId).trim().toLowerCase();
            const targetTitle = foundDeck ? foundDeck.title.trim().toLowerCase() : "";

            let filteredCards = allCards.filter((c) => {
                const cDeckId = c.deckId ? c.deckId.trim().toLowerCase() : "";
                return cDeckId === targetId || (targetTitle !== "" && cDeckId === targetTitle);
            });

            if (filteredCards.length === 0 && allDecks.length === 1) {
                filteredCards = allCards;
            }

            setCards(filteredCards);
        } catch (e: any) {
            Alert.alert("Error", "Failed to load deck details.");
        } finally {
            setLoading(false);
        }
    };

    const handleSaveDeck = async () => {
        if (!titleInput.trim() || !deck) {
            Alert.alert(t("shared_decks.input_required_title"), t("shared_decks.deck_name_required_msg"));
            return;
        }
        try {
            await updateDeckTitleLocal(db, deck.id, titleInput.trim());
            Alert.alert(t("shared_decks.deck_updated_title"), t("shared_decks.deck_updated_msg"), [
                { text: "OK", onPress: () => router.back() }
            ]);
        } catch (e: any) {
            Alert.alert("Error", "Failed to update deck name.");
        }
    };

    const handleSaveListing = async () => {
        if (!deck?.publishedDeckId) return;

        if (!titleInput.trim()) {
            Alert.alert(t("shared_decks.input_required_title"), t("shared_decks.deck_name_required_msg"));
            return;
        }

        if (!settings.authToken) {
            Alert.alert(
                t("shared_decks.sign_in_required_title"),
                t("shared_decks.sign_in_required_msg"),
                [
                    { text: t("shared_decks.cancel"), style: "cancel" },
                    { text: t("shared_decks.sign_in"), onPress: () => router.push("/settings/profile" as any) }
                ]
            );
            return;
        }

        setIsSavingListing(true);
        try {
            const listingTitle = titleInput.trim();
            const listingDescription = descriptionText.trim();

            const result = await updateSharedDeckMetadata(
                deck.publishedDeckId,
                listingTitle,
                listingDescription,
                settings.authToken
            );

            if (!result.success) {
                Alert.alert(t("shared_decks.update_failed_title"), result.error || t("shared_decks.update_failed_msg"));
                return;
            }

            await updateDeckMetadataLocal(db, deck.id, listingTitle, listingDescription);

            Alert.alert(t("shared_decks.update_success_title"), t("shared_decks.update_success_msg"));
        } catch (e: any) {
            console.warn("Failed to update shared deck listing:", e);
            Alert.alert(t("shared_decks.update_failed_title"), e?.message || t("shared_decks.update_failed_msg"));
        } finally {
            setIsSavingListing(false);
        }
    };

    const handleToggleCardExpand = (id: string) => {
        setExpandedCardIds((prev) => ({
            ...prev,
            [id]: !prev[id]
        }));
    };

    const handlePreviewCard = (card: Card) => {
        setActiveMenuCardId(null);
        setPreviewCard(card);
        setIsPreviewShowAnswer(false);
        setIsPreviewModalVisible(true);
    };

    const handleOpenCardInfo = (card: Card) => {
        setActiveMenuCardId(null);
        setInfoModalCardId(card.id);
        setIsInfoModalVisible(true);
    };

    const handleEditCard = (card: Card) => {
        setActiveMenuCardId(null);
        router.push({ pathname: "/create-card", params: { deckId: deck?.id || deckId, cardId: card.id } });
    };

    const handleDeleteCard = async (cardId: string) => {
        setActiveMenuCardId(null);
        try {
            await deleteCardLocal(db, cardId);
            loadData();
        } catch (e: any) {
            Alert.alert("Error", "Failed to delete card.");
        }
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

    const colorScheme = useColorScheme();
    const isDark = colorScheme === "dark";

    if (loading) {
        return (
            <View className="flex-1 justify-center items-center bg-gray-50 dark:bg-gray-950">
                <ActivityIndicator size="large" color={isDark ? "#60a5fa" : "#1e40af"} />
            </View>
        );
    }

    return (
        <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950" edges={["bottom", "left", "right"]}>
            <Stack.Screen
                options={{
                    title: "Edit Deck",
                    headerRight: () => (
                        <View className="flex-row items-center gap-3">
                            <TouchableOpacity onPress={() => setIsSearchVisible(!isSearchVisible)}>
                                <Ionicons name="search-outline" size={22} color={isDark ? "#60a5fa" : "#1e40af"} />
                            </TouchableOpacity>
                            <TouchableOpacity onPress={handleSaveDeck}>
                                <Ionicons name="checkmark-sharp" size={24} color={isDark ? "#60a5fa" : "#1e40af"} />
                            </TouchableOpacity>
                        </View>
                    ),
                }}
            />

            <ScrollView className="flex-1 px-4 pt-4" showsVerticalScrollIndicator={false}>
                <FormInput
                    label="Deck Name"
                    value={titleInput}
                    onChangeText={setTitleInput}
                    placeholder="Enter deck name"
                />

                <FormInput
                    label="Description"
                    value={descriptionText}
                    onChangeText={setDescriptionText}
                    placeholder="Enter deck description"
                />

                {deck?.publishedDeckId ? (
                    <View className="bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 rounded-2xl p-4 mb-4">
                        <View className="flex-row items-center mb-1.5">
                            <Ionicons name="cloud-upload-outline" size={18} color={colorScheme === "dark" ? "#60a5fa" : "#1e40af"} />
                            <Text className="text-blue-900 dark:text-blue-300 text-xs font-black uppercase tracking-wider ml-2">
                                {t("shared_decks.edit_listing")}
                            </Text>
                        </View>
                        <Text className="text-blue-800 dark:text-blue-200 text-xs font-medium mb-3">
                            {t("shared_decks.edit_listing_sub")}
                        </Text>
                        <TouchableOpacity
                            className="bg-blue-800 flex-row items-center justify-center py-3.5 rounded-2xl"
                            activeOpacity={0.85}
                            onPress={handleSaveListing}
                            disabled={isSavingListing}
                        >
                            {isSavingListing ? (
                                <ActivityIndicator color="white" />
                            ) : (
                                <Text className="text-white font-extrabold text-sm uppercase tracking-wider">
                                    {t("shared_decks.save_listing")}
                                </Text>
                            )}
                        </TouchableOpacity>
                    </View>
                ) : null}

                {isSearchVisible && (
                    <View className="mb-4">
                        <Text className="text-blue-900 dark:text-blue-400 text-xs font-bold mb-1.5">
                            Search Cards
                        </Text>
                        <View className="bg-gray-100 dark:bg-gray-800 rounded-xl flex-row items-center px-4 py-3">
                            <Ionicons name="search" size={20} color="#9CA3AF" />
                            <TextInput
                                className="text-base text-gray-900 dark:text-white flex-1 ml-2 p-0"
                                value={searchQuery}
                                onChangeText={setSearchQuery}
                                placeholder="Filter cards in deck..."
                                placeholderTextColor="#9CA3AF"
                                autoFocus
                            />
                            {searchQuery.length > 0 && (
                                <TouchableOpacity onPress={() => setSearchQuery("")}>
                                    <Ionicons name="close-circle" size={20} color="#9CA3AF" />
                                </TouchableOpacity>
                            )}
                        </View>
                    </View>
                )}

                <TouchableOpacity
                    className="bg-blue-800 flex-row items-center justify-center py-4 rounded-2xl mt-2 mb-6"
                    activeOpacity={0.85}
                    onPress={() => router.push({ pathname: "/create-card", params: { deckId: deck?.id || deckId } })}
                >
                    <Ionicons name="add-circle" size={22} color="white" />
                    <Text className="text-white font-extrabold text-base ml-2">Add New Card</Text>
                </TouchableOpacity>

                <View className="flex-row justify-between items-center mb-3">
                    <Text className="text-blue-900 dark:text-blue-400 text-xs font-bold">
                        CARDS IN DECK ({displayCards.length})
                    </Text>
                </View>

                <View className="space-y-3 pb-24">
                    {displayCards.length === 0 ? (
                        <View className="py-12 items-center justify-center bg-gray-100 dark:bg-gray-800/80 rounded-2xl">
                            <Text className="text-gray-400 dark:text-gray-500 text-base font-medium">No cards in this deck</Text>
                        </View>
                    ) : (
                        displayCards.map((card, idx) => {
                            const isExpanded = !!expandedCardIds[card.id];
                            const isMenuOpen = activeMenuCardId === card.id;
                            const frontText = getFrontText(card);
                            const backText = getBackText(card);

                            return (
                                <View key={card.id} className="bg-gray-100 dark:bg-gray-800/80 rounded-xl p-4 mb-3 relative">
                                    <View className="flex-row justify-between items-center mb-2 pb-2 border-b border-gray-200 dark:border-gray-700">
                                        <Text className="text-blue-900 dark:text-blue-400 text-xs font-bold">
                                            {card.cardType.toUpperCase()} #{idx + 1}
                                        </Text>

                                        <TouchableOpacity 
                                            onPress={() => setActiveMenuCardId(isMenuOpen ? null : card.id)} 
                                            activeOpacity={0.7}
                                            className="p-1"
                                        >
                                            <Ionicons name="ellipsis-vertical" size={18} color={isDark ? "#94a3b8" : "#1e293b"} />
                                        </TouchableOpacity>
                                    </View>

                                    {isMenuOpen && (
                                        <View className="absolute right-3 top-10 z-50 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl shadow-lg p-1.5 w-36">
                                            <TouchableOpacity 
                                                onPress={() => handleOpenCardInfo(card)} 
                                                className="flex-row items-center gap-2 px-3 py-2 rounded-lg"
                                            >
                                                <Ionicons name="stats-chart-outline" size={14} color={isDark ? "#60a5fa" : "#1e40af"} />
                                                <Text className="text-blue-900 dark:text-blue-300 text-xs font-bold">Info & Stats</Text>
                                            </TouchableOpacity>

                                            <TouchableOpacity 
                                                onPress={() => handlePreviewCard(card)} 
                                                className="flex-row items-center gap-2 px-3 py-2 rounded-lg"
                                            >
                                                <Fontisto name="eye" size={14} color={isDark ? "#94a3b8" : "#1e293b"} />
                                                <Text className="text-gray-900 dark:text-white text-xs font-bold">Preview</Text>
                                            </TouchableOpacity>

                                            <TouchableOpacity 
                                                onPress={() => handleEditCard(card)} 
                                                className="flex-row items-center gap-2 px-3 py-2 rounded-lg"
                                            >
                                                <Ionicons name="pencil" size={14} color={isDark ? "#94a3b8" : "#1e293b"} />
                                                <Text className="text-gray-900 dark:text-white text-xs font-bold">Edit</Text>
                                            </TouchableOpacity>

                                            <View className="h-[1px] bg-gray-100 dark:bg-gray-800 my-1" />

                                            <TouchableOpacity 
                                                onPress={() => handleDeleteCard(card.id)} 
                                                className="flex-row items-center gap-2 px-3 py-2 rounded-lg"
                                            >
                                                <Ionicons name="trash-outline" size={14} color="#ef4444" />
                                                <Text className="text-rose-600 dark:text-rose-400 text-xs font-bold">Delete</Text>
                                            </TouchableOpacity>
                                        </View>
                                    )}

                                    <TouchableOpacity activeOpacity={0.8} onPress={() => handleToggleCardExpand(card.id)}>
                                        <Text className="text-blue-900 dark:text-blue-400 text-xs font-bold mb-1">
                                            FRONT
                                        </Text>
                                        <View className="mb-2">
                                            <EnrichedMarkdownText flavor="github" markdown={frontText} markdownStyle={getMarkdownThemeStyle(isDark)} />
                                        </View>

                                        {isExpanded && (
                                            <View className="mt-2 pt-2 border-t border-gray-200 dark:border-gray-700">
                                                <Text className="text-blue-900 dark:text-blue-400 text-xs font-bold mb-1">
                                                    BACK
                                                </Text>
                                                <EnrichedMarkdownText flavor="github" markdown={backText} markdownStyle={getMarkdownThemeStyle(isDark)} />
                                            </View>
                                        )}

                                        <View className="flex-row items-center justify-end mt-2">
                                            {isExpanded ? (
                                                <Entypo name="chevron-up" size={20} color={isDark ? "#94a3b8" : "#1e293b"} />
                                            ) : (
                                                <Entypo name="chevron-down" size={20} color={isDark ? "#94a3b8" : "#1e293b"} />
                                            )}
                                        </View>
                                    </TouchableOpacity>
                                </View>
                            );
                        })
                    )}
                </View>
            </ScrollView>

            <Modal
                visible={isPreviewModalVisible}
                animationType="slide"
                transparent={false}
                onRequestClose={() => setIsPreviewModalVisible(false)}
            >
                <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950">
                    <View className="px-6 py-4 flex-row justify-between items-center bg-white dark:bg-gray-900 border-b border-gray-100 dark:border-gray-800">
                        <Text className="text-gray-900 dark:text-white text-lg font-black uppercase tracking-wider">
                            Card Preview
                        </Text>
                        <TouchableOpacity onPress={() => setIsPreviewModalVisible(false)} className="p-1">
                            <Ionicons name="close" size={26} color={isDark ? "#94a3b8" : "#1e293b"} />
                        </TouchableOpacity>
                    </View>

                    <View className="flex-1 px-6 pt-6 pb-24 justify-center">
                        <View className="bg-white dark:bg-gray-900 rounded-3xl p-6 border border-gray-100 dark:border-gray-800 flex-1 justify-center items-center">
                            {previewCard?.cardType === "Question and Answer" && (
                                <ScrollView className="flex-1 w-full" contentContainerStyle={{ flexGrow: 1, justifyContent: "center" }}>
                                    <QnaCardView
                                        payload={previewCard.payload as any}
                                        showAnswer={isPreviewShowAnswer}
                                    />
                                </ScrollView>
                            )}

                            {previewCard?.cardType === "Cloze Deletion" && (
                                <ScrollView className="flex-1 w-full" contentContainerStyle={{ flexGrow: 1, justifyContent: "center" }}>
                                    <ClozeCardView
                                        payload={previewCard.payload as any}
                                        activeIdx={previewCard.activeClozeIndex || 1}
                                        showAnswer={isPreviewShowAnswer}
                                    />
                                </ScrollView>
                            )}

                            {previewCard?.cardType === "Image Occlusion" && (
                                <ImageOcclusionCardView
                                    payload={previewCard.payload as any}
                                    activeIdx={previewCard.activeClozeIndex || 0}
                                    showAnswer={isPreviewShowAnswer}
                                />
                            )}

                            {!isPreviewShowAnswer && (
                                <TouchableOpacity
                                    activeOpacity={0.8}
                                    onPress={() => setIsPreviewShowAnswer(true)}
                                    className="bg-[#98FDFF] border border-[#68e0e2] px-10 py-4 rounded-full mt-6 items-center justify-center"
                                >
                                    <Text className="text-blue-950 font-black text-base uppercase tracking-wider">
                                        Show Answer
                                    </Text>
                                </TouchableOpacity>
                            )}
                        </View>
                    </View>
                </SafeAreaView>
            </Modal>

            <CardInfoModal
                visible={isInfoModalVisible}
                cardId={infoModalCardId}
                onClose={() => setIsInfoModalVisible(false)}
            />
        </SafeAreaView>
    );
}
