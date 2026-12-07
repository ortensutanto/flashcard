import React, { useState } from "react";
import {
    View,
    Text,
    TextInput,
    TouchableOpacity,
    ScrollView,
    Alert,
    ActivityIndicator,
    Modal,
    KeyboardAvoidingView,
    Platform,
    Image,

} from "react-native";
import { useColorScheme } from "nativewind";
import { SafeAreaView } from "react-native-safe-area-context";
import { Stack, useLocalSearchParams, useRouter, useFocusEffect, useNavigation } from "expo-router";
import { usePreventRemove, type NavigationAction } from "@react-navigation/native";
import { useSQLiteContext } from "expo-sqlite";
import Ionicons from "@expo/vector-icons/Ionicons";
import Entypo from "@expo/vector-icons/Entypo";
import Fontisto from "@expo/vector-icons/Fontisto";
import FormInput from "@/components/form-input";
import { EnrichedMarkdownText } from "react-native-enriched-markdown";
import { QnaCardView, ClozeCardView, ImageOcclusionCardView } from "@/components/CardViewers";
import { CardInfoModal } from "@/components/CardInfoModal";
import { DeckUpdatedModal, UnsavedDeckChangesModal } from "@/components/EditDeckModals";
import { getMarkdownThemeStyle } from "@/constants/theme";
import { Card, Deck } from "../types";
import { getCardsLocal, deleteCardLocal } from "../db/helpers/cards";
import { getDecksLocal, updateDeckMetadataLocal } from "../db/helpers/decks";
import { updateSharedDeckMetadata } from "../services/sharedDecks";
import { useAppSettings } from "../db/helpers/app-settings-context";
import { isUnreachableLocalImageUriOnWeb, normalizeImageUri } from "../utils/imageOcclusion";

export default function EditDeckScreen() {
    const { deckId } = useLocalSearchParams<{ deckId: string }>();
    const db = useSQLiteContext();
    const router = useRouter();
    const navigation = useNavigation();
    const { settings, t } = useAppSettings();

    const [deck, setDeck] = useState<Deck | null>(null);
    const [cards, setCards] = useState<Card[]>([]);
    const [loading, setLoading] = useState(true);

    const [titleInput, setTitleInput] = useState("");
    const [descriptionText, setDescriptionText] = useState("");
    const [savedValues, setSavedValues] = useState<{ title: string; description: string }>({
        title: "",
        description: ""
    });
    const [searchQuery, setSearchQuery] = useState("");
    const [isSearchVisible, setIsSearchVisible] = useState(false);
    const [expandedCardIds, setExpandedCardIds] = useState<Record<string, boolean>>({});
    const [activeMenuCardId, setActiveMenuCardId] = useState<string | null>(null);

    const [previewCard, setPreviewCard] = useState<Card | null>(null);
    const [isPreviewModalVisible, setIsPreviewModalVisible] = useState(false);
    const [isPreviewShowAnswer, setIsPreviewShowAnswer] = useState(false);

    const [infoModalCardId, setInfoModalCardId] = useState<string | null>(null);
    const [isInfoModalVisible, setIsInfoModalVisible] = useState(false);

    const [isSavingDeck, setIsSavingDeck] = useState(false);
    const [isSavedModalVisible, setIsSavedModalVisible] = useState(false);
    const [savedDeckTitleForModal, setSavedDeckTitleForModal] = useState("");
    const [isUnsavedModalVisible, setIsUnsavedModalVisible] = useState(false);
    const [allowExit, setAllowExit] = useState(false);
    const pendingExitActionRef = React.useRef<NavigationAction | null>(null);
    const savedModalTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

    React.useEffect(() => {
        return () => {
            if (savedModalTimerRef.current) {
                clearTimeout(savedModalTimerRef.current);
            }
        };
    }, []);

    const [isSavingListing, setIsSavingListing] = useState(false);

    const { colorScheme } = useColorScheme();
    const isDark = colorScheme === "dark";

    const getCardTypeLabel = (cardType: string): string => {
        if (cardType === "Question and Answer") return t("edit_deck.type_qna");
        if (cardType === "Cloze Deletion") return t("edit_deck.type_cloze");
        if (cardType === "Image Occlusion") return t("edit_deck.type_image");
        return cardType;
    };

    const hydratedDeckIdRef = React.useRef<string | null>(null);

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
                if (hydratedDeckIdRef.current !== foundDeck.id) {
                    hydratedDeckIdRef.current = foundDeck.id;
                    const initialTitle = foundDeck.title || "";
                    const initialDesc = foundDeck.description || "";
                    setTitleInput(initialTitle);
                    setDescriptionText(initialDesc);
                    setSavedValues({ title: initialTitle, description: initialDesc });
                }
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
            Alert.alert(t("edit_deck.error_title"), t("edit_deck.error_load"));
        } finally {
            setLoading(false);
        }
    };

    const hasUnsavedChanges = Boolean(
        deck &&
        (titleInput.trim() !== savedValues.title.trim() ||
            descriptionText.trim() !== savedValues.description.trim())
    );

    usePreventRemove(hasUnsavedChanges && !allowExit, ({ data }) => {
        pendingExitActionRef.current = data.action;
        setIsUnsavedModalVisible(true);
    });

    React.useEffect(() => {
        if (!allowExit) return;
        const timer = setTimeout(() => {
            const action = pendingExitActionRef.current;
            pendingExitActionRef.current = null;
            if (action) {
                navigation.dispatch(action);
            } else if (navigation.canGoBack()) {
                navigation.goBack();
            } else {
                router.replace("/");
            }
        }, 0);
        return () => clearTimeout(timer);
    }, [allowExit, navigation, router]);

    const performSaveDeck = async (): Promise<boolean> => {
        if (isSavingDeck) return false;
        if (!titleInput.trim() || !deck) {
            Alert.alert(t("shared_decks.input_required_title"), t("shared_decks.deck_name_required_msg"));
            return false;
        }
        const trimmedTitle = titleInput.trim();
        const trimmedDesc = descriptionText.trim();
        setIsSavingDeck(true);
        try {
            await updateDeckMetadataLocal(db, deck.id, trimmedTitle, trimmedDesc);
            setDeck((prev) => (prev ? { ...prev, title: trimmedTitle, description: trimmedDesc } : prev));
            setTitleInput(trimmedTitle);
            setDescriptionText(trimmedDesc);
            setSavedValues({ title: trimmedTitle, description: trimmedDesc });
            setSavedDeckTitleForModal(trimmedTitle);
            return true;
        } catch {
            Alert.alert(t("edit_deck.error_title"), t("edit_deck.error_update_name"));
            return false;
        } finally {
            setIsSavingDeck(false);
        }
    };

    const handleSaveDeck = async () => {
        pendingExitActionRef.current = null;
        const saved = await performSaveDeck();
        if (saved) {
            setIsSavedModalVisible(true);
        }
    };

    const handleUnsavedSave = async () => {
        const saved = await performSaveDeck();
        setIsUnsavedModalVisible(false);
        if (saved) {
            if (savedModalTimerRef.current) {
                clearTimeout(savedModalTimerRef.current);
            }
            savedModalTimerRef.current = setTimeout(() => {
                setIsSavedModalVisible(true);
            }, 120);
        } else {
            pendingExitActionRef.current = null;
        }
    };

    const handleUnsavedDiscard = () => {
        setIsUnsavedModalVisible(false);
        setAllowExit(true);
    };

    const handleUnsavedCancel = () => {
        pendingExitActionRef.current = null;
        setIsUnsavedModalVisible(false);
    };

    const handleSavedBackToDecks = () => {
        setIsSavedModalVisible(false);
        setAllowExit(true);
    };

    const handleSavedKeepEditing = () => {
        pendingExitActionRef.current = null;
        setIsSavedModalVisible(false);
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
            setDeck((prev) => (prev ? { ...prev, title: listingTitle, description: listingDescription } : prev));
            setTitleInput(listingTitle);
            setDescriptionText(listingDescription);
            setSavedValues({ title: listingTitle, description: listingDescription });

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
            Alert.alert(t("edit_deck.error_title"), t("edit_deck.error_delete_card"));
        }
    };

    const getFrontText = (card: Card): string => {
        if (card.cardType === "Question and Answer") {
            return (card.payload as any).front || "";
        } else if (card.cardType === "Cloze Deletion") {
            return (card.payload as any).text || "";
        } else if (card.cardType === "Image Occlusion") {
            return t("edit_deck.image_occlusion_boxes").replace("{count}", String((card.payload as any).boxes?.length || 0));
        }
        return "";
    };

    const getBackText = (card: Card): string => {
        if (card.cardType === "Question and Answer") {
            return (card.payload as any).back || "";
        } else if (card.cardType === "Cloze Deletion") {
            return t("edit_deck.cloze_active");
        } else if (card.cardType === "Image Occlusion") {
            return t("edit_deck.occlusion_mask");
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
            <View className="flex-1 justify-center items-center bg-gray-50 dark:bg-gray-950">
                <ActivityIndicator size="large" color={isDark ? "#B7A8C6" : "#5F4F73"} />
            </View>
        );
    }

    return (
        <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950" edges={["bottom", "left", "right"]}>
            <Stack.Screen
                options={{
                    title: t("edit_deck.title"),
                    headerShadowVisible: false,
                    headerBackTitle: '',
                    headerStyle: {
                        backgroundColor: isDark ? "#0B0A0C" : "#F8F0FB"
                    },
                    headerTitleStyle: {
                        fontSize: 20,
                        fontWeight: '700',
                        color: isDark ? "#DCD3E4" : "#544A5E"
                    },
                    headerRight: () => (
                        <View className="flex-row items-center gap-1">
                            <TouchableOpacity
                                onPress={() => setIsSearchVisible(!isSearchVisible)}
                                accessibilityRole="button"
                                accessibilityLabel={t("edit_deck.search_cards")}
                                className="w-11 h-11 rounded-lg items-center justify-center"
                                activeOpacity={0.7}
                            >
                                <Ionicons name="search-outline" size={22} color={isDark ? "#DCD3E4" : "#544A5E"} />
                            </TouchableOpacity>
                            <TouchableOpacity
                                onPress={handleSaveDeck}
                                disabled={isSavingDeck}
                                accessibilityRole="button"
                                accessibilityState={{ disabled: isSavingDeck }}
                                accessibilityLabel={t("create_card.a11y_save")}
                                className="w-11 h-11 rounded-lg items-center justify-center"
                                activeOpacity={0.7}
                            >
                                {isSavingDeck ? (
                                    <ActivityIndicator size="small" color={isDark ? "#DCD3E4" : "#544A5E"} />
                                ) : (
                                    <Ionicons name="checkmark-sharp" size={24} color={isDark ? "#ffffff" : "black"} />
                                )}
                            </TouchableOpacity>
                        </View>
                    ),
                }}
            />

            <KeyboardAvoidingView
                behavior={Platform.OS === "ios" ? "padding" : "height"}
                className="flex-1"
                keyboardVerticalOffset={Platform.OS === "ios" ? 90 : 0}
            >
            <ScrollView className="flex-1 px-4 pt-4" showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                <FormInput
                    label={t("edit_deck.deck_name")}
                    value={titleInput}
                    onChangeText={setTitleInput}
                    placeholder={t("edit_deck.deck_name_ph")}
                />

                <FormInput
                    label={t("edit_deck.description")}
                    value={descriptionText}
                    onChangeText={setDescriptionText}
                    placeholder={t("edit_deck.description_ph")}
                />

                {deck?.publishedDeckId ? (
                    <View className="bg-primary-50 dark:bg-primary-950/40 border border-primary-200 dark:border-primary-900 rounded-xl p-4 mb-4">
                        <Text className="text-primary-900 dark:text-primary-300 text-base font-bold mb-1">
                            {t("shared_decks.edit_listing")}
                        </Text>
                        <Text className="text-primary-800 dark:text-primary-200 text-base mb-3">
                            {t("shared_decks.edit_listing_sub")}
                        </Text>
                        <TouchableOpacity
                            className="bg-primary-800 flex-row items-center justify-center py-4 rounded-xl"
                            activeOpacity={0.85}
                            onPress={handleSaveListing}
                            disabled={isSavingListing}
                        >
                            {isSavingListing ? (
                                <ActivityIndicator color="white" />
                            ) : (
                                <Text className="text-white font-bold text-base">
                                    {t("shared_decks.save_listing")}
                                </Text>
                            )}
                        </TouchableOpacity>
                    </View>
                ) : null}

                {isSearchVisible && (
                    <View className="mb-4">
                        <Text className="text-gray-500 dark:text-gray-400 text-base mb-2">
                            {t("edit_deck.search_cards")}
                        </Text>
                        <View className="bg-gray-100 dark:bg-gray-800 rounded-lg flex-row items-center px-4 py-3">
                            <Ionicons name="search" size={22} color={isDark ? "#B4ACBE" : "#8E8496"} />
                            <TextInput
                                className="text-xl text-gray-700 dark:text-gray-300 flex-1 ml-2 p-0"
                                value={searchQuery}
                                onChangeText={setSearchQuery}
                                placeholder={t("edit_deck.search_cards_ph")}
                                placeholderTextColor={isDark ? "#B4ACBE" : "#8E8496"}
                                autoFocus
                            />
                            {searchQuery.length > 0 && (
                                <TouchableOpacity onPress={() => setSearchQuery("")} className="p-1">
                                    <Ionicons name="close-circle" size={20} color={isDark ? "#B4ACBE" : "#8E8496"} />
                                </TouchableOpacity>
                            )}
                        </View>
                    </View>
                )}

                <TouchableOpacity
                    className="bg-primary-800 flex-row items-center justify-center py-4 rounded-xl mt-2 mb-6"
                    activeOpacity={0.85}
                    onPress={() => router.push({ pathname: "/create-card", params: { deckId: deck?.id || deckId } })}
                >
                    <Ionicons name="add-circle" size={22} color="white" />
                    <Text className="text-white font-bold text-base ml-2">{t("edit_deck.add_new_card")}</Text>
                </TouchableOpacity>

                <Text className="text-gray-700 dark:text-gray-200 text-xl font-bold mb-3">
                    {t("edit_deck.cards_in_deck").replace("{count}", String(displayCards.length))}
                </Text>

                <View className="pb-24">
                    {displayCards.length === 0 ? (
                        <View className="py-12 items-center justify-center bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700">
                            <Text className="text-gray-500 dark:text-gray-400 text-base">{t("edit_deck.no_cards")}</Text>
                        </View>
                    ) : (
                        displayCards.map((card, idx) => {
                            const isExpanded = !!expandedCardIds[card.id];
                            const isMenuOpen = activeMenuCardId === card.id;
                            const frontText = getFrontText(card);
                            const backText = getBackText(card);

                            return (
                                <View
                                    key={card.id}
                                    className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 p-4 mb-3 relative"
                                >
                                    <View className="flex-row justify-between items-center mb-3">
                                        <Text className="text-gray-700 dark:text-gray-300 text-sm font-bold">
                                            {getCardTypeLabel(card.cardType)} #{idx + 1}
                                        </Text>

                                        <TouchableOpacity
                                            onPress={() => setActiveMenuCardId(isMenuOpen ? null : card.id)}
                                            activeOpacity={0.7}
                                            className="p-1"
                                        >
                                            <Ionicons name="ellipsis-vertical" size={18} color={isDark ? "#B4ACBE" : "#544A5E"} />
                                        </TouchableOpacity>
                                    </View>

                                    {isMenuOpen && (
                                        <View className="absolute right-3 top-10 z-50 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg p-1.5 w-44">
                                            <TouchableOpacity
                                                onPress={() => handleOpenCardInfo(card)}
                                                className="flex-row items-center gap-2 px-3 py-3 rounded-md"
                                            >
                                                <Ionicons name="stats-chart-outline" size={16} color={isDark ? "#B4ACBE" : "#544A5E"} />
                                                <Text className="text-gray-700 dark:text-gray-300 text-sm font-bold">{t("edit_deck.info_stats")}</Text>
                                            </TouchableOpacity>

                                            <TouchableOpacity
                                                onPress={() => handlePreviewCard(card)}
                                                className="flex-row items-center gap-2 px-3 py-3 rounded-md"
                                            >
                                                <Fontisto name="eye" size={16} color={isDark ? "#B4ACBE" : "#544A5E"} />
                                                <Text className="text-gray-700 dark:text-gray-300 text-sm font-bold">{t("edit_deck.preview")}</Text>
                                            </TouchableOpacity>

                                            <TouchableOpacity
                                                onPress={() => handleEditCard(card)}
                                                className="flex-row items-center gap-2 px-3 py-3 rounded-md"
                                            >
                                                <Ionicons name="pencil" size={16} color={isDark ? "#B4ACBE" : "#544A5E"} />
                                                <Text className="text-gray-700 dark:text-gray-300 text-sm font-bold">{t("edit_deck.edit")}</Text>
                                            </TouchableOpacity>

                                            <View className="h-[1px] bg-gray-200 dark:border-gray-700 my-1" />

                                            <TouchableOpacity
                                                onPress={() => handleDeleteCard(card.id)}
                                                className="flex-row items-center gap-2 px-3 py-3 rounded-md"
                                            >
                                                <Ionicons name="trash-outline" size={16} color="#dc2626" />
                                                <Text className="text-rose-600 dark:text-rose-400 text-sm font-bold">{t("edit_deck.delete")}</Text>
                                            </TouchableOpacity>
                                        </View>
                                    )}

                                    <TouchableOpacity activeOpacity={0.8} onPress={() => handleToggleCardExpand(card.id)}>
                                        <Text className="text-gray-500 dark:text-gray-400 text-sm mb-1">
                                            {t("edit_deck.front")}
                                        </Text>
                                        <View className="mb-2">
                                            <EnrichedMarkdownText flavor="github" markdown={frontText} markdownStyle={getMarkdownThemeStyle(isDark)} />
                                        </View>

                                        {card.cardType === "Image Occlusion" && (() => {
                                            const rawUri = normalizeImageUri((card.payload as any)?.imageUri || (card.payload as any)?.ocrImage);
                                            if (rawUri && !isUnreachableLocalImageUriOnWeb(rawUri)) {
                                                return (
                                                    <View className="w-full h-40 rounded-lg overflow-hidden bg-black mt-2 mb-1 items-center justify-center">
                                                        <Image
                                                            source={{ uri: rawUri }}
                                                            style={{ width: "100%", height: "100%" }}
                                                            resizeMode="contain"
                                                        />
                                                    </View>
                                                );
                                            }
                                            return null;
                                        })()}

                                        {isExpanded && (
                                            <View className="mt-4">
                                                <Text className="text-gray-500 dark:text-gray-400 text-sm mb-1">
                                                    {t("edit_deck.back")}
                                                </Text>
                                                <EnrichedMarkdownText flavor="github" markdown={backText} markdownStyle={getMarkdownThemeStyle(isDark)} />
                                            </View>
                                        )}

                                        <View className="flex-row items-center justify-end mt-2">
                                            {isExpanded ? (
                                                <Entypo name="chevron-up" size={20} color={isDark ? "#B4ACBE" : "#544A5E"} />
                                            ) : (
                                                <Entypo name="chevron-down" size={20} color={isDark ? "#B4ACBE" : "#544A5E"} />
                                            )}
                                        </View>
                                    </TouchableOpacity>
                                </View>
                            );
                        })
                    )}
                </View>
            </ScrollView>
            </KeyboardAvoidingView>

            <Modal
                visible={isPreviewModalVisible}
                animationType="slide"
                transparent={false}
                onRequestClose={() => setIsPreviewModalVisible(false)}
            >
                <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950">
                    <View className="px-6 py-4 flex-row items-center bg-gray-50 dark:bg-gray-950">
                        <TouchableOpacity
                            onPress={() => setIsPreviewModalVisible(false)}
                            className="w-11 h-11 -ml-2 items-center justify-center"
                            activeOpacity={0.7}
                        >
                            <Ionicons name="arrow-back" size={24} color={isDark ? "#DCD3E4" : "#544A5E"} />
                        </TouchableOpacity>
                        <Text className="text-gray-700 dark:text-gray-200 text-xl font-bold flex-1 ml-3">
                            {t("edit_deck.card_preview")}
                        </Text>
                        <TouchableOpacity
                            onPress={() => setIsPreviewModalVisible(false)}
                            className="w-11 h-11 -mr-2 items-center justify-center"
                            activeOpacity={0.7}
                        >
                            <Ionicons name="close" size={26} color={isDark ? "#DCD3E4" : "#544A5E"} />
                        </TouchableOpacity>
                    </View>

                    <View className="flex-1 min-h-0 px-6 pt-6 pb-10 justify-center">
                        <View className="bg-white dark:bg-gray-900 rounded-xl p-6 border border-gray-200 dark:border-gray-700 flex-1 min-h-0 justify-center items-center">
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
                                    className="shrink-0 bg-white dark:bg-gray-900 border-2 border-primary-800 dark:border-primary-400 px-10 py-3.5 rounded-full mt-5 items-center justify-center"
                                >
                                    <Text className="text-primary-800 dark:text-primary-300 font-bold text-base">
                                        {t("edit_deck.show_answer")}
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

            <DeckUpdatedModal
                visible={isSavedModalVisible}
                deckTitle={savedDeckTitleForModal || titleInput.trim()}
                onBackToDecks={handleSavedBackToDecks}
                onKeepEditing={handleSavedKeepEditing}
            />

            <UnsavedDeckChangesModal
                visible={isUnsavedModalVisible}
                saving={isSavingDeck}
                onSave={handleUnsavedSave}
                onDiscard={handleUnsavedDiscard}
                onCancel={handleUnsavedCancel}
            />
        </SafeAreaView>
    );
}
