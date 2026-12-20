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
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import FormInput from "@/components/form-input";
import { EnrichedMarkdownText } from "react-native-enriched-markdown";
import { QnaCardView, ClozeCardView, ImageOcclusionCardView } from "@/components/CardViewers";
import { CardInfoModal } from "@/components/CardInfoModal";
import { DeckUpdatedModal, UnsavedDeckChangesModal } from "@/components/EditDeckModals";
import { palette, getMarkdownThemeStyle } from "@/constants/theme";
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
    const mode = isDark ? "dark" : "light";
    const canvasBg = palette.canvas[mode];
    const controlFill = palette.control.fill[mode];
    const controlFillRaise = palette.control.fillRaise[mode];
    const controlShadow = palette.control.shadow[mode];
    const controlRadius = palette.control.radius;
    const primaryText = palette.text.primary[mode];
    const secondaryText = palette.text.secondary[mode];
    const mutedText = palette.text.muted[mode];
    const hairline = palette.border[mode];
    const dangerColor = palette.danger[mode];
    // Deck names and screen titles share the client-pinned C9DDBB.
    const deckTitleColor = isDark ? palette.primary.brightDark : palette.primary.bright;
    const highlightColor = isDark ? palette.primary.dark : palette.primary.default;
    const highlightInk = isDark ? palette.primary.inkDark : palette.primary.ink;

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
        setActiveMenuCardId(null);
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
            <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: canvasBg }}>
                <ActivityIndicator size="large" color={highlightColor} />
            </View>
        );
    }

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: canvasBg }} edges={["bottom", "left", "right"]}>
            <Stack.Screen
                options={{
                    title: t("edit_deck.title"),
                    headerShadowVisible: false,
                    headerBackTitle: '',
                    headerTintColor: primaryText,
                    headerStyle: {
                        backgroundColor: canvasBg
                    },
                    headerTitleStyle: {
                        fontSize: 20,
                        fontWeight: '700',
                        color: deckTitleColor
                    },
                    headerRight: () => (
                        <View className="flex-row items-center gap-2">
                            <TouchableOpacity
                                onPress={() => setIsSearchVisible(!isSearchVisible)}
                                accessibilityRole="button"
                                accessibilityLabel={t("edit_deck.search_cards")}
                                accessibilityState={{ expanded: isSearchVisible }}
                                style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center" }}
                                activeOpacity={0.6}
                            >
                                <MaterialIcons
                                    name="search"
                                    size={22}
                                    color={isSearchVisible ? deckTitleColor : primaryText}
                                />
                            </TouchableOpacity>
                            <TouchableOpacity
                                onPress={handleSaveDeck}
                                disabled={isSavingDeck}
                                accessibilityRole="button"
                                accessibilityState={{ disabled: isSavingDeck }}
                                accessibilityLabel={t("create_card.a11y_save")}
                                style={{
                                    width: 40,
                                    height: 40,
                                    borderRadius: controlRadius,
                                    backgroundColor: highlightColor,
                                    alignItems: "center",
                                    justifyContent: "center"
                                }}
                                activeOpacity={0.85}
                            >
                                {isSavingDeck ? (
                                    <ActivityIndicator size="small" color={highlightInk} />
                                ) : (
                                    <MaterialIcons name="check" size={22} color={highlightInk} />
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
                <ScrollView
                    className="flex-1 px-6 pt-4"
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                    contentContainerStyle={{ paddingBottom: 40 }}
                >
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
                        multiline
                    />

                    {deck?.publishedDeckId ? (
                        <View className="mb-6">
                            <Text style={{ color: primaryText }} className="text-sm font-medium mb-1">
                                {t("shared_decks.edit_listing")}
                            </Text>
                            <Text style={{ color: secondaryText }} className="text-xs mb-3">
                                {t("shared_decks.edit_listing_sub")}
                            </Text>
                            <TouchableOpacity
                                style={{
                                    backgroundColor: controlFillRaise,
                                    borderRadius: controlRadius,
                                    ...controlShadow.chip
                                }}
                                className="flex-row items-center justify-center gap-2 py-3.5"
                                activeOpacity={0.85}
                                onPress={handleSaveListing}
                                disabled={isSavingListing}
                                accessibilityRole="button"
                                accessibilityState={{ disabled: isSavingListing }}
                                accessibilityLabel={t("shared_decks.save_listing")}
                            >
                                {isSavingListing ? (
                                    <ActivityIndicator size="small" color={primaryText} />
                                ) : (
                                    <>
                                        <MaterialIcons name="cloud-upload" size={18} color={primaryText} />
                                        <Text style={{ color: primaryText }} className="text-sm font-medium">
                                            {t("shared_decks.save_listing")}
                                        </Text>
                                    </>
                                )}
                            </TouchableOpacity>
                        </View>
                    ) : null}

                    {isSearchVisible && (
                        <View className="mb-5">
                            <View
                                style={{
                                    backgroundColor: controlFill,
                                    borderRadius: controlRadius,
                                    ...controlShadow.chip
                                }}
                                className="flex-row items-center px-4 py-3"
                            >
                                <MaterialIcons name="search" size={20} color={secondaryText} />
                                <TextInput
                                    className="text-base flex-1 ml-2 p-0"
                                    style={{ color: primaryText }}
                                    value={searchQuery}
                                    onChangeText={setSearchQuery}
                                    placeholder={t("edit_deck.search_cards_ph")}
                                    placeholderTextColor={mutedText}
                                    selectionColor={highlightColor}
                                    autoFocus
                                />
                                {searchQuery.length > 0 && (
                                    <TouchableOpacity
                                        onPress={() => setSearchQuery("")}
                                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                                        accessibilityRole="button"
                                        accessibilityLabel={t("edit_deck.search_cards")}
                                    >
                                        <MaterialIcons name="cancel" size={18} color={secondaryText} />
                                    </TouchableOpacity>
                                )}
                            </View>
                        </View>
                    )}

                    <TouchableOpacity
                        style={{ backgroundColor: controlFill, borderRadius: controlRadius, ...controlShadow.card }}
                        className="flex-row items-center justify-center gap-2.5 py-4 mb-7"
                        activeOpacity={0.85}
                        onPress={() => router.push({ pathname: "/create-card", params: { deckId: deck?.id || deckId } })}
                        accessibilityRole="button"
                        accessibilityLabel={t("edit_deck.add_new_card")}
                    >
                        <MaterialIcons name="add-circle" size={20} color={highlightColor} />
                        <Text style={{ color: primaryText }} className="text-sm font-medium">
                            {t("edit_deck.add_new_card")}
                        </Text>
                    </TouchableOpacity>

                    <Text style={{ color: primaryText }} className="text-lg font-bold mb-3">
                        {t("edit_deck.cards_in_deck").replace("{count}", String(displayCards.length))}
                    </Text>

                    <View className="pb-16">
                        {displayCards.length === 0 ? (
                            <View
                                style={{
                                    backgroundColor: controlFill,
                                    borderRadius: controlRadius,
                                    ...controlShadow.card
                                }}
                                className="p-6 items-center"
                            >
                                <Text style={{ color: secondaryText }} className="text-base text-center">
                                    {t("edit_deck.no_cards")}
                                </Text>
                            </View>
                        ) : (
                            displayCards.map((card) => {
                                const isExpanded = !!expandedCardIds[card.id];
                                const isMenuOpen = activeMenuCardId === card.id;
                                const frontText = getFrontText(card);
                                const backText = getBackText(card);
                                const rawImageUri = card.cardType === "Image Occlusion"
                                    ? normalizeImageUri((card.payload as any)?.imageUri || (card.payload as any)?.ocrImage)
                                    : "";

                                return (
                                    <View
                                        key={card.id}
                                        style={[
                                            {
                                                backgroundColor: controlFill,
                                                borderRadius: controlRadius,
                                                ...controlShadow.card
                                            },
                                            isMenuOpen ? { zIndex: 10, elevation: 12 } : null
                                        ]}
                                        className="px-4 pt-2 pb-4 mb-3.5"
                                    >
                                        <View className="flex-row items-center justify-between mb-1">
                                            <Text style={{ color: secondaryText }} className="text-xs font-medium flex-1" numberOfLines={1}>
                                                {getCardTypeLabel(card.cardType)}
                                            </Text>

                                            <View className="flex-row items-center gap-1">
                                                <TouchableOpacity
                                                    onPress={() => handleToggleCardExpand(card.id)}
                                                    activeOpacity={0.6}
                                                    accessibilityRole="button"
                                                    accessibilityState={{ expanded: isExpanded }}
                                                    accessibilityLabel={t("edit_deck.front")}
                                                    hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
                                                    style={{ width: 32, height: 32, alignItems: "center", justifyContent: "center" }}
                                                >
                                                    <MaterialIcons
                                                        name={isExpanded ? "expand-less" : "expand-more"}
                                                        size={20}
                                                        color={secondaryText}
                                                    />
                                                </TouchableOpacity>
                                                <TouchableOpacity
                                                    onPress={() => setActiveMenuCardId(isMenuOpen ? null : card.id)}
                                                    activeOpacity={0.6}
                                                    accessibilityRole="button"
                                                    accessibilityState={{ expanded: isMenuOpen }}
                                                    accessibilityLabel={t("deck_card.options")}
                                                    hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
                                                    style={{ width: 32, height: 32, alignItems: "center", justifyContent: "center" }}
                                                >
                                                    <MaterialIcons name="more-vert" size={20} color={secondaryText} />
                                                </TouchableOpacity>
                                            </View>
                                        </View>

                                        {isMenuOpen && (
                                            <View
                                                style={{
                                                    position: "absolute",
                                                    right: 12,
                                                    top: 52,
                                                    zIndex: 50,
                                                    width: 192,
                                                    backgroundColor: controlFill,
                                                    borderRadius: controlRadius,
                                                    ...controlShadow.card
                                                }}
                                                className="p-3"
                                            >
                                                <TouchableOpacity
                                                    onPress={() => handleOpenCardInfo(card)}
                                                    className="flex-row items-center gap-3 px-3 py-3"
                                                    activeOpacity={0.7}
                                                    accessibilityRole="button"
                                                >
                                                    <MaterialIcons name="bar-chart" size={16} color={secondaryText} />
                                                    <Text style={{ color: primaryText }} className="text-sm font-medium">
                                                        {t("edit_deck.info_stats")}
                                                    </Text>
                                                </TouchableOpacity>

                                                <TouchableOpacity
                                                    onPress={() => handlePreviewCard(card)}
                                                    className="flex-row items-center gap-3 px-3 py-3"
                                                    activeOpacity={0.7}
                                                    accessibilityRole="button"
                                                >
                                                    <MaterialIcons name="visibility" size={16} color={secondaryText} />
                                                    <Text style={{ color: primaryText }} className="text-sm font-medium">
                                                        {t("edit_deck.preview")}
                                                    </Text>
                                                </TouchableOpacity>

                                                <TouchableOpacity
                                                    onPress={() => handleEditCard(card)}
                                                    className="flex-row items-center gap-3 px-3 py-3"
                                                    activeOpacity={0.7}
                                                    accessibilityRole="button"
                                                >
                                                    <MaterialIcons name="edit" size={16} color={secondaryText} />
                                                    <Text style={{ color: primaryText }} className="text-sm font-medium">
                                                        {t("edit_deck.edit")}
                                                    </Text>
                                                </TouchableOpacity>

                                                <View style={{ height: 1, backgroundColor: hairline }} className="my-1.5" />

                                                <TouchableOpacity
                                                    onPress={() => handleDeleteCard(card.id)}
                                                    className="flex-row items-center gap-3 px-3 py-3"
                                                    activeOpacity={0.7}
                                                    accessibilityRole="button"
                                                >
                                                    <MaterialIcons name="delete" size={16} color={dangerColor} />
                                                    <Text style={{ color: dangerColor }} className="text-sm font-medium">
                                                        {t("edit_deck.delete")}
                                                    </Text>
                                                </TouchableOpacity>
                                            </View>
                                        )}

                                        <TouchableOpacity
                                            activeOpacity={0.8}
                                            onPress={() => handleToggleCardExpand(card.id)}
                                            accessibilityRole="button"
                                            accessibilityState={{ expanded: isExpanded }}
                                        >
                                            <Text style={{ color: secondaryText }} className="text-xs font-medium mb-1.5">
                                                {t("edit_deck.front")}
                                            </Text>
                                            <EnrichedMarkdownText
                                                flavor="github"
                                                markdown={frontText}
                                                markdownStyle={getMarkdownThemeStyle(isDark)}
                                            />

                                            {rawImageUri && !isUnreachableLocalImageUriOnWeb(rawImageUri) ? (
                                                <View
                                                    style={{ borderRadius: controlRadius, overflow: "hidden", backgroundColor: canvasBg }}
                                                    className="w-full h-40 mt-3 items-center justify-center"
                                                >
                                                    <Image
                                                        source={{ uri: rawImageUri }}
                                                        style={{ width: "100%", height: "100%" }}
                                                        resizeMode="contain"
                                                    />
                                                </View>
                                            ) : null}
                                        </TouchableOpacity>

                                        {isExpanded && (
                                            <>
                                                <View style={{ height: 1, backgroundColor: hairline }} className="my-3" />
                                                <Text style={{ color: secondaryText }} className="text-xs font-medium mb-1.5">
                                                    {t("edit_deck.back")}
                                                </Text>
                                                <EnrichedMarkdownText
                                                    flavor="github"
                                                    markdown={backText}
                                                    markdownStyle={getMarkdownThemeStyle(isDark)}
                                                />
                                            </>
                                        )}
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
                <SafeAreaView style={{ flex: 1, backgroundColor: canvasBg }}>
                    <View className="px-6 pt-3 pb-2 flex-row items-center">
                        <TouchableOpacity
                            onPress={() => setIsPreviewModalVisible(false)}
                            style={{ width: 44, height: 44, marginLeft: -8, alignItems: "center", justifyContent: "center" }}
                            activeOpacity={0.6}
                            accessibilityRole="button"
                            accessibilityLabel={t("edit_deck.card_preview")}
                        >
                            <MaterialIcons name="arrow-back" size={24} color={primaryText} />
                        </TouchableOpacity>
                        <Text style={{ color: deckTitleColor }} className="text-lg font-bold flex-1 ml-1">
                            {t("edit_deck.card_preview")}
                        </Text>
                        <TouchableOpacity
                            onPress={() => setIsPreviewModalVisible(false)}
                            style={{ width: 44, height: 44, marginRight: -8, alignItems: "center", justifyContent: "center" }}
                            activeOpacity={0.6}
                            accessibilityRole="button"
                            accessibilityLabel={t("shared_decks.cancel")}
                        >
                            <MaterialIcons name="close" size={24} color={primaryText} />
                        </TouchableOpacity>
                    </View>

                    <View className="flex-1 min-h-0 px-6 pt-4 pb-8">
                        <View
                            style={{
                                flex: 1,
                                minHeight: 0,
                                backgroundColor: controlFill,
                                borderRadius: controlRadius,
                                ...controlShadow.card
                            }}
                            className="p-6 justify-center items-center"
                        >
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
                                    activeOpacity={0.85}
                                    onPress={() => setIsPreviewShowAnswer(true)}
                                    style={{ backgroundColor: highlightColor, borderRadius: controlRadius }}
                                    className="self-stretch mt-6 py-3.5 items-center justify-center"
                                    accessibilityRole="button"
                                    accessibilityLabel={t("edit_deck.show_answer")}
                                >
                                    <Text style={{ color: highlightInk }} className="text-sm font-medium">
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
