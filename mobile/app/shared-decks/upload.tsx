import React, { useCallback, useEffect, useState } from "react";
import {
    View,
    Text,
    TextInput,
    TouchableOpacity,
    ScrollView,
    ActivityIndicator,
    Alert,
    Modal,
    Pressable
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Stack, useRouter } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { useColorScheme } from "nativewind";
import { Deck } from "../../types";
import { getDecksLocal, setDeckPublishedDeckIdLocal } from "../../db/helpers/decks";
import { getCardsForDeckLocal, getDeckCardCountsLocal } from "../../db/helpers/cards";
import { publishSharedDeck, updateSharedDeckMetadata } from "../../services/sharedDecks";
import { useAppSettings } from "../../db/helpers/app-settings-context";
import { ensurePortableImageUri, scaleOcclusionBoxes } from "../../utils/imageOcclusion";
import { palette, controlTokens } from "../../constants/theme";

const CONTENT_MAX_WIDTH = 640;

interface DeckWithCardCount extends Deck {
    cardCount: number;
}

interface PublishPayload {
    deckId: string;
    title: string;
    description: string;
    cards: { id: string; cardType: string; payload: any }[];
    cardCount: number;
}

export default function UploadSharedDeckScreen() {
    const db = useSQLiteContext();
    const router = useRouter();
    const { settings, t } = useAppSettings();
    const { colorScheme } = useColorScheme();
    const isDark = colorScheme === "dark";
    const mode = isDark ? "dark" : "light";
    const tokens = controlTokens(isDark);
    const canvasBg = palette.canvas[mode];

    const [userDecks, setUserDecks] = useState<DeckWithCardCount[]>([]);
    const [selectedDeckId, setSelectedDeckId] = useState<string | null>(null);
    const [description, setDescription] = useState("");
    const [deckDescriptions, setDeckDescriptions] = useState<Record<string, string>>({});
    const [loadingDecks, setLoadingDecks] = useState(true);
    const [uploading, setUploading] = useState(false);
    const [descriptionFocused, setDescriptionFocused] = useState(false);
    const [duplicatePrompt, setDuplicatePrompt] = useState<{
        existingDeckId: string;
        payload: PublishPayload;
    } | null>(null);

    const loadUserDecks = useCallback(async () => {
        setLoadingDecks(true);
        try {
            const fetchedDecks = await getDecksLocal(db);
            const counts = await getDeckCardCountsLocal(db);

            const decksWithCounts = fetchedDecks.map((d) => ({
                ...d,
                cardCount: counts[d.id] ?? 0
            }));

            setUserDecks(decksWithCounts);

            const initialDescs: Record<string, string> = {};
            for (const d of decksWithCounts) {
                initialDescs[d.id] = d.description || "";
            }
            setDeckDescriptions(initialDescs);

            setSelectedDeckId((prev) => {
                if (prev && decksWithCounts.some((d) => d.id === prev)) {
                    return prev;
                }
                const firstDeck = decksWithCounts[0];
                setDescription(firstDeck ? firstDeck.description || "" : "");
                return firstDeck ? firstDeck.id : null;
            });
        } catch (e) {
            console.warn("Failed to load local decks for upload:", e);
        } finally {
            setLoadingDecks(false);
        }
    }, [db]);

    useEffect(() => {
        loadUserDecks();
    }, [loadUserDecks]);

    const selectedDeck = userDecks.find((d) => d.id === selectedDeckId) || null;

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

    const getPublishPayload = async (): Promise<PublishPayload> => {
        const deckCards = selectedDeckId ? await getCardsForDeckLocal(db, selectedDeckId) : [];
        const cardCount = deckCards.length;

        const seenNoteIds = new Set<string>();
        const uniqueNoteCards = deckCards.filter((c) => {
            if (c.cardType === "Image Occlusion" || c.cardType === "Cloze Deletion") {
                if (c.noteId && seenNoteIds.has(c.noteId)) {
                    return false;
                }
                if (c.noteId) {
                    seenNoteIds.add(c.noteId);
                }
            }
            return true;
        });

        const imageNoteCount = uniqueNoteCards.filter((c) => c.cardType === "Image Occlusion").length;
        const perImageMaxChars = Math.max(22000, Math.floor(82000 / Math.max(1, imageNoteCount)));
        const perImageMaxDim = imageNoteCount > 2 ? 760 : 960;

        const serializedCards = await Promise.all(
            uniqueNoteCards.map(async (c) => {
                if (c.cardType === "Image Occlusion" && c.payload && typeof c.payload === "object") {
                    const p: any = { ...(c.payload as any) };
                    const origW = Number(p.imageWidth) || 0;
                    const origH = Number(p.imageHeight) || 0;
                    const portable = await ensurePortableImageUri(p.imageUri, perImageMaxDim, perImageMaxChars);

                    if (portable?.uri) {
                        p.imageUri = portable.uri;
                        if (portable.width && portable.height) {
                            if (origW > 0 && origH > 0 && (origW !== portable.width || origH !== portable.height)) {
                                p.boxes = scaleOcclusionBoxes(
                                    Array.isArray(p.boxes) ? p.boxes : [],
                                    origW,
                                    origH,
                                    portable.width,
                                    portable.height
                                );
                            }
                            p.imageWidth = portable.width;
                            p.imageHeight = portable.height;
                        }
                    }

                    return {
                        id: c.id,
                        cardType: c.cardType,
                        payload: p
                    };
                }

                return {
                    id: c.id,
                    cardType: c.cardType,
                    payload: c.payload
                };
            })
        );

        return {
            deckId: selectedDeckId as string,
            title: selectedDeck?.title || "",
            description: description.trim()
                || t("shared_decks.default_description").replace("{count}", String(cardCount)),
            cards: serializedCards,
            cardCount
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
                    { text: t("shared_decks.sign_in"), onPress: () => router.push("/settings/profile" as any) }
                ]
            );
            return false;
        }

        if ((selectedDeck?.cardCount ?? 0) === 0) {
            Alert.alert(t("shared_decks.empty_deck_title"), t("shared_decks.empty_deck_msg"));
            return false;
        }

        return true;
    };

    const confirmPublished = async (deckId: string, localDeckId: string, title: string) => {
        await setDeckPublishedDeckIdLocal(db, localDeckId, deckId);
        Alert.alert(
            t("shared_decks.upload_success_title"),
            t("shared_decks.upload_success_msg").replace("{title}", title),
            [{ text: "OK", onPress: () => router.push("/shared-decks/" as any) }]
        );
    };

    const updateExistingListing = async (existingDeckId: string, payload: PublishPayload) => {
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
                [{ text: "OK", onPress: () => router.push("/shared-decks/" as any) }]
            );
        } catch (e: any) {
            console.warn("Failed to update shared deck listing:", e);
            Alert.alert(t("shared_decks.update_failed_title"), e?.message || t("shared_decks.update_failed_msg"));
        } finally {
            setUploading(false);
        }
    };

    const publishListing = async (payload: PublishPayload, force: boolean) => {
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
                setDuplicatePrompt({ existingDeckId: result.existingDeckId, payload });
                return;
            }

            if (!result.success || !result.deckId) {
                Alert.alert(t("shared_decks.upload_failed_title"), result.error || t("shared_decks.upload_failed_msg"));
                return;
            }

            await confirmPublished(result.deckId, payload.deckId, payload.title);
        } catch (e: any) {
            console.warn("Failed to publish shared deck:", e);
            Alert.alert(t("shared_decks.upload_failed_title"), e?.message || t("shared_decks.upload_failed_msg"));
        } finally {
            setUploading(false);
        }
    };

    const handleUpload = async () => {
        if (!requirePublishPrerequisites()) return;

        setUploading(true);
        try {
            const payload = await getPublishPayload();
            await publishListing(payload, false);
        } catch (e: any) {
            setUploading(false);
            Alert.alert(t("shared_decks.upload_failed_title"), e?.message || t("shared_decks.upload_failed_msg"));
        }
    };

    const cardSurface = {
        backgroundColor: tokens.controlFill,
        borderRadius: tokens.controlRadius,
        ...tokens.controlShadow.card
    };
    const noticeSurface = {
        backgroundColor: tokens.controlFillRaise,
        borderRadius: tokens.controlRadius,
        ...tokens.controlShadow.chip
    };
    const descriptionSurface = {
        backgroundColor: descriptionFocused ? tokens.controlFillSelected : tokens.controlFill,
        borderRadius: tokens.controlRadius,
        ...tokens.controlShadow.chip
    };
    const publishDisabled = uploading || userDecks.length === 0;

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: canvasBg }} edges={["bottom", "left", "right"]}>
            <Stack.Screen
                options={{
                    title: t("shared_decks.upload_title"),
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

            <ScrollView
                className="flex-1"
                contentContainerStyle={{ paddingBottom: 40 }}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
            >
                <View className="w-full self-center px-6" style={{ maxWidth: CONTENT_MAX_WIDTH }}>
                    <Text style={{ color: tokens.secondaryText }} className="text-[13px] font-medium mt-5 mb-2">
                        {t("shared_decks.select_deck")}
                    </Text>

                    {loadingDecks ? (
                        <View className="items-center py-12">
                            <ActivityIndicator size="large" color={tokens.highlight} />
                            <Text style={{ color: tokens.secondaryText }} className="text-[13px] mt-3">
                                {t("shared_decks.loading_decks")}
                            </Text>
                        </View>
                    ) : userDecks.length === 0 ? (
                        <View style={noticeSurface} className="items-center py-10 px-6">
                            <MaterialIcons name="folder-open" size={28} color={tokens.secondaryText} />
                            <Text style={{ color: tokens.emphasisText }} className="text-[17px] font-medium mt-3">
                                {t("shared_decks.no_decks_title")}
                            </Text>
                            <Text
                                style={{ color: tokens.secondaryText }}
                                className="text-[15px] leading-[21px] text-center mt-1.5"
                            >
                                {t("shared_decks.no_decks_msg")}
                            </Text>
                        </View>
                    ) : (
                        <View style={cardSurface}>
                            <View
                                style={{ borderRadius: tokens.controlRadius }}
                                className="overflow-hidden"
                            >
                            {userDecks.map((deck, index) => {
                                const isSelected = selectedDeckId === deck.id;
                                const isLast = index === userDecks.length - 1;

                                return (
                                    <TouchableOpacity
                                        key={deck.id}
                                        activeOpacity={0.7}
                                        accessibilityRole="radio"
                                        accessibilityState={{ selected: isSelected }}
                                        accessibilityLabel={t("shared_decks.deck_row_label")
                                            .replace("{title}", deck.title)
                                            .replace("{cards}", String(deck.cardCount))}
                                        onPress={() => handleSelectDeck(deck)}
                                        style={{
                                            backgroundColor: isSelected
                                                ? tokens.controlFillSelected
                                                : tokens.controlFill,
                                            ...(isLast
                                                ? {}
                                                : {
                                                      borderBottomWidth: 1,
                                                      borderBottomColor: tokens.hairline
                                                  })
                                        }}
                                        className="min-h-[56px] flex-row items-center gap-3 px-4 py-3.5"
                                    >
                                        <View className="flex-1 pr-2">
                                            <Text
                                                style={{ color: tokens.emphasisText }}
                                                className="text-[17px]"
                                                numberOfLines={2}
                                            >
                                                {deck.title}
                                            </Text>
                                            <Text style={{ color: tokens.secondaryText }} className="text-[13px] mt-0.5">
                                                {deck.cardCount === 1
                                                    ? t("shared_decks.card_count").replace("{count}", String(deck.cardCount))
                                                    : t("shared_decks.cards_count").replace("{count}", String(deck.cardCount))}
                                            </Text>
                                        </View>
                                        <MaterialIcons
                                            name={isSelected ? "check-circle" : "radio-button-unchecked"}
                                            size={22}
                                            color={isSelected ? tokens.highlight : tokens.mutedText}
                                        />
                                    </TouchableOpacity>
                                );
                            })}
                            </View>
                        </View>
                    )}

                    <Text style={{ color: tokens.secondaryText }} className="text-[13px] font-medium mt-6 mb-2">
                        {t("shared_decks.deck_description")}
                    </Text>
                    <Text style={{ color: tokens.secondaryText }} className="text-[13px] leading-[18px] mb-2">
                        {t("shared_decks.deck_description_sub")}
                    </Text>
                    <View style={descriptionSurface}>
                        <TextInput
                            style={{ color: tokens.primaryText }}
                            value={description}
                            onChangeText={handleDescriptionChange}
                            onFocus={() => setDescriptionFocused(true)}
                            onBlur={() => setDescriptionFocused(false)}
                            placeholder={t("shared_decks.description_placeholder")}
                            placeholderTextColor={tokens.secondaryText}
                            selectionColor={tokens.highlight}
                            accessibilityLabel={t("shared_decks.deck_description")}
                            multiline
                            textAlignVertical="top"
                            className="p-4 min-h-[120px] text-[17px] leading-[24px]"
                        />
                    </View>

                    <TouchableOpacity
                        activeOpacity={0.85}
                        accessibilityRole="button"
                        accessibilityState={{ disabled: publishDisabled }}
                        onPress={handleUpload}
                        disabled={publishDisabled}
                        style={{
                            backgroundColor: userDecks.length === 0 ? tokens.controlFillRaise : tokens.highlight,
                            borderRadius: tokens.controlRadius
                        }}
                        className="min-h-[52px] items-center justify-center mt-6 mb-6"
                    >
                        {uploading ? (
                            <ActivityIndicator color={tokens.highlightInk} />
                        ) : (
                            <Text
                                style={{ color: userDecks.length === 0 ? tokens.mutedText : tokens.highlightInk }}
                                className="text-[15px] font-medium"
                            >
                                {t("shared_decks.publish_button")}
                            </Text>
                        )}
                    </TouchableOpacity>
                </View>
            </ScrollView>

            <Modal
                visible={Boolean(duplicatePrompt)}
                transparent
                animationType="fade"
                onRequestClose={() => setDuplicatePrompt(null)}
            >
                <View className="flex-1 bg-black/50 justify-center items-center px-6">
                    <Pressable
                        className="absolute inset-0"
                        onPress={() => setDuplicatePrompt(null)}
                        accessible={false}
                    />
                    <View
                        accessibilityViewIsModal
                        style={cardSurface}
                        className="w-full max-w-[380px] p-5"
                    >
                        <View className="flex-row items-center justify-between pb-1">
                            <Text style={{ color: tokens.title }} className="text-[20px] font-bold flex-1 pr-2">
                                {t("shared_decks.duplicate_title")}
                            </Text>
                            <TouchableOpacity
                                onPress={() => setDuplicatePrompt(null)}
                                accessibilityRole="button"
                                accessibilityLabel={t("settings.close")}
                                style={{ width: 44, height: 44, marginRight: -10 }}
                                className="items-center justify-center"
                            >
                                <MaterialIcons name="close" size={22} color={tokens.primaryText} />
                            </TouchableOpacity>
                        </View>

                        <Text
                            style={{ color: tokens.secondaryText }}
                            className="text-[15px] leading-[21px] mt-1 mb-5"
                        >
                            {t("shared_decks.duplicate_msg").replace(
                                "{title}",
                                duplicatePrompt?.payload.title ?? ""
                            )}
                        </Text>

                        <View className="gap-2.5">
                            <TouchableOpacity
                                activeOpacity={0.85}
                                onPress={() => {
                                    if (!duplicatePrompt) return;
                                    const prompt = duplicatePrompt;
                                    setDuplicatePrompt(null);
                                    void updateExistingListing(prompt.existingDeckId, prompt.payload);
                                }}
                                accessibilityRole="button"
                                style={{
                                    backgroundColor: tokens.highlight,
                                    borderRadius: tokens.controlRadius
                                }}
                                className="min-h-[48px] items-center justify-center"
                            >
                                <Text style={{ color: tokens.highlightInk }} className="text-[15px] font-medium">
                                    {t("shared_decks.duplicate_update_existing")}
                                </Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                activeOpacity={0.85}
                                onPress={() => {
                                    if (!duplicatePrompt) return;
                                    const prompt = duplicatePrompt;
                                    setDuplicatePrompt(null);
                                    void publishListing(prompt.payload, true);
                                }}
                                accessibilityRole="button"
                                style={{
                                    backgroundColor: tokens.controlFillRaise,
                                    borderRadius: tokens.controlRadius,
                                    ...tokens.controlShadow.chip
                                }}
                                className="min-h-[48px] items-center justify-center"
                            >
                                <Text style={{ color: tokens.primaryText }} className="text-[15px] font-medium">
                                    {t("shared_decks.duplicate_publish_new")}
                                </Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                activeOpacity={0.85}
                                onPress={() => setDuplicatePrompt(null)}
                                accessibilityRole="button"
                                className="min-h-[44px] items-center justify-center"
                            >
                                <Text style={{ color: tokens.primaryText }} className="text-[15px] font-medium">
                                    {t("shared_decks.cancel")}
                                </Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>
        </SafeAreaView>
    );
}
