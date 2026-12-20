import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
    View,
    Text,
    Image,
    TextInput,
    TouchableOpacity,
    ScrollView,
    ActivityIndicator,
    Alert
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { useColorScheme } from "nativewind";
import {
    fetchSharedDeckById,
    incrementSharedDeckDownloadCount,
    reactToSharedDeck,
    SharedDeckDetail
} from "../../services/sharedDecks";
import { downloadAndImportSharedDeck } from "../../db/helpers/shared-decks-import";
import { useAppSettings } from "../../db/helpers/app-settings-context";
import {
    isUnreachableLocalImageUriOnWeb,
    normalizeImageUri,
    normalizeImportedCardType
} from "../../utils/imageOcclusion";
import { palette, controlTokens } from "../../constants/theme";

const CONTENT_MAX_WIDTH = 640;

export default function SharedDeckDetailScreen() {
    const db = useSQLiteContext();
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const { id } = useLocalSearchParams<{ id: string }>();
    const { settings, t } = useAppSettings();
    const { colorScheme } = useColorScheme();
    const isDark = colorScheme === "dark";
    const mode = isDark ? "dark" : "light";
    const tokens = controlTokens(isDark);
    const canvasBg = palette.canvas[mode];

    const isSignedIn = Boolean(settings.authToken);

    const [deckDetail, setDeckDetail] = useState<SharedDeckDetail | null>(null);
    const [loading, setLoading] = useState(true);
    const [downloading, setDownloading] = useState(false);
    const [userReaction, setUserReaction] = useState<"like" | "dislike" | null>(null);
    const [isReacting, setIsReacting] = useState(false);
    const [sampleQuery, setSampleQuery] = useState("");
    const [expandedCardIds, setExpandedCardIds] = useState<Record<string, boolean>>({});
    const [failedPreviewIds, setFailedPreviewIds] = useState<Record<string, boolean>>({});

    const requestIdRef = useRef(0);

    const loadDeckDetail = useCallback((): AbortController => {
        const controller = new AbortController();
        if (!id) return controller;

        setLoading(true);
        const requestId = ++requestIdRef.current;

        (async () => {
            try {
                const result = await fetchSharedDeckById(id, settings.authToken, controller.signal);
                if (requestId !== requestIdRef.current) return;

                setDeckDetail(result);
                if (result) {
                    if (result.userReaction !== undefined) {
                        setUserReaction(result.userReaction);
                    }
                    if (result.sampleCards.length > 0) {
                        setExpandedCardIds({ [result.sampleCards[0].id]: true });
                    }
                }
            } catch (e) {
                if (!controller.signal.aborted) {
                    console.warn("Failed to load deck details:", e);
                }
            } finally {
                if (requestId === requestIdRef.current) {
                    setLoading(false);
                }
            }
        })();

        return controller;
    }, [id, settings.authToken]);

    useEffect(() => {
        const controller = loadDeckDetail();

        return () => {
            controller.abort();
        };
    }, [loadDeckDetail]);

    const toggleExpand = useCallback((cardId: string) => {
        setExpandedCardIds((prev) => ({
            ...prev,
            [cardId]: !prev[cardId]
        }));
    }, []);

    const searchableSamples = useMemo(() => {
        const seenMultiKeys = new Set<string>();
        const items: Array<{
            card: SharedDeckDetail["sampleCards"][number];
            cardType: string;
            frontText: string;
            backText: string;
            imageUri: string;
            boxCount: number;
            searchBlob: string;
        }> = [];

        for (const card of deckDetail?.sampleCards || []) {
            let payload: Record<string, any> = {};
            if (card.payload && typeof card.payload === "object") {
                payload = card.payload as Record<string, any>;
            } else if (typeof card.payload === "string" && card.payload.trim().length > 0) {
                try {
                    payload = JSON.parse(card.payload) as Record<string, any>;
                } catch {
                    payload = { front: card.payload };
                }
            }

            const resolvedType = normalizeImportedCardType(card.cardType, payload);
            if (resolvedType === "Image Occlusion" || resolvedType === "Cloze Deletion") {
                const dedupKey = `${resolvedType}::${JSON.stringify(payload)}`;
                if (seenMultiKeys.has(dedupKey)) {
                    continue;
                }
                seenMultiKeys.add(dedupKey);
            }

            let frontText = typeof payload.front === "string" ? payload.front : "";
            let backText = typeof payload.back === "string" ? payload.back : "";
            let imageUri = "";
            let boxCount = 0;

            if (resolvedType === "Cloze Deletion") {
                frontText = typeof payload.text === "string" ? payload.text : frontText;
                backText = t("edit_deck.cloze_active");
            } else if (resolvedType === "Image Occlusion") {
                imageUri = normalizeImageUri(payload.imageUri || payload.ocrImage);
                boxCount = Array.isArray(payload.boxes) ? payload.boxes.length : 0;
                frontText = t("edit_deck.image_occlusion_boxes").replace("{count}", String(boxCount));
                backText = t("edit_deck.occlusion_mask");
            }

            const searchBlob = `${frontText} ${backText}`.toLowerCase();

            items.push({
                card,
                cardType: resolvedType,
                frontText,
                backText,
                imageUri,
                boxCount,
                searchBlob
            });
        }

        return items;
    }, [deckDetail, t]);

    const filteredSamples = useMemo(() => {
        const q = sampleQuery.trim().toLowerCase();
        if (!q) return searchableSamples;
        return searchableSamples.filter((sample) => sample.searchBlob.includes(q));
    }, [searchableSamples, sampleQuery]);

    const handleReaction = async (type: "like" | "dislike") => {
        if (!deckDetail || isReacting) return;

        if (!isSignedIn) {
            Alert.alert(
                t("shared_decks.sign_in_to_react_title"),
                t("shared_decks.sign_in_to_react_msg"),
                [
                    { text: t("shared_decks.cancel"), style: "cancel" },
                    {
                        text: t("shared_decks.sign_in"),
                        onPress: () => router.push("/settings/profile" as any)
                    }
                ]
            );
            return;
        }

        const prevReaction = userReaction;
        const prevLikes = deckDetail.likes ?? 0;
        const prevDislikes = deckDetail.dislikes ?? 0;

        let nextReaction: "like" | "dislike" | null;
        let nextLikes = prevLikes;
        let nextDislikes = prevDislikes;
        if (prevReaction === type) {
            nextReaction = null;
            if (type === "like") nextLikes = Math.max(0, prevLikes - 1);
            else nextDislikes = Math.max(0, prevDislikes - 1);
        } else {
            nextReaction = type;
            if (type === "like") {
                nextLikes = prevLikes + 1;
                if (prevReaction === "dislike") nextDislikes = Math.max(0, prevDislikes - 1);
            } else {
                nextDislikes = prevDislikes + 1;
                if (prevReaction === "like") nextLikes = Math.max(0, prevLikes - 1);
            }
        }

        setUserReaction(nextReaction);
        setDeckDetail((prev) => {
            if (!prev) return null;
            return { ...prev, likes: nextLikes, dislikes: nextDislikes };
        });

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
                setUserReaction(prevReaction);
                setDeckDetail((prev) => {
                    if (!prev) return null;
                    return { ...prev, likes: prevLikes, dislikes: prevDislikes };
                });
                Alert.alert(
                    t("shared_decks.reaction_failed_title"),
                    result.error || t("shared_decks.reaction_failed_msg")
                );
            }
        } catch (e: any) {
            console.warn("Failed to record reaction:", e);
            setUserReaction(prevReaction);
            setDeckDetail((prev) => {
                if (!prev) return null;
                return { ...prev, likes: prevLikes, dislikes: prevDislikes };
            });
            Alert.alert(
                t("shared_decks.reaction_failed_title"),
                e?.message || t("shared_decks.reaction_failed_msg")
            );
        } finally {
            setIsReacting(false);
        }
    };

    const handleDownload = async () => {
        if (!deckDetail) return;
        setDownloading(true);

        try {
            await downloadAndImportSharedDeck(db, deckDetail);

            const newCount = await incrementSharedDeckDownloadCount(deckDetail.id);
            if (newCount !== null) {
                setDeckDetail((prev) => (prev ? { ...prev, downloadCount: newCount } : null));
            }

            Alert.alert(
                t("shared_decks.download_success_title"),
                t("shared_decks.download_success_msg").replace("{title}", deckDetail.title),
                [
                    {
                        text: t("shared_decks.view_my_decks"),
                        onPress: () => router.push("/" as any)
                    }
                ]
            );
        } catch (e) {
            console.warn("Failed to download shared deck:", e);
            Alert.alert(t("shared_decks.download_error_title"), t("shared_decks.download_error_msg"));
        } finally {
            setDownloading(false);
        }
    };

    const renderReactionButton = (type: "like" | "dislike", count: number) => {
        const isSelected = userReaction === type;
        const activeColor =
            type === "like" ? tokens.highlight : palette.rating.again[mode];
        const label = type === "like" ? t("shared_decks.like") : t("shared_decks.dislike");

        return (
            <TouchableOpacity
                activeOpacity={0.7}
                disabled={isReacting}
                accessibilityRole="button"
                accessibilityLabel={`${label}, ${count}`}
                accessibilityState={{ selected: isSelected, disabled: isReacting }}
                onPress={() => handleReaction(type)}
                className="items-center justify-center min-w-[44px] min-h-[44px] px-1"
            >
                <MaterialIcons
                    name={type === "like" ? "thumb-up" : "thumb-down"}
                    size={22}
                    color={isSelected ? activeColor : tokens.secondaryText}
                />
                <Text
                    style={{ color: isSelected ? activeColor : tokens.secondaryText }}
                    className="text-[13px] font-medium mt-0.5"
                >
                    {count}
                </Text>
            </TouchableOpacity>
        );
    };

    if (loading) {
        return (
            <SafeAreaView style={{ flex: 1, backgroundColor: canvasBg }} edges={["bottom", "left", "right"]}>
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
                <View className="flex-1 items-center justify-center">
                    <ActivityIndicator size="large" color={tokens.highlight} />
                    <Text style={{ color: tokens.secondaryText }} className="text-[13px] mt-3">
                        {t("shared_decks.loading")}
                    </Text>
                </View>
            </SafeAreaView>
        );
    }

    if (!deckDetail) {
        return (
            <SafeAreaView style={{ flex: 1, backgroundColor: canvasBg }} edges={["bottom", "left", "right"]}>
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
                <View className="flex-1 items-center justify-center px-6">
                    <MaterialIcons name="error-outline" size={32} color={tokens.secondaryText} />
                    <Text
                        style={{ color: tokens.emphasisText }}
                        className="text-[20px] font-bold mt-3 text-center"
                    >
                        {t("shared_decks.not_found_title")}
                    </Text>
                    <Text
                        style={{ color: tokens.secondaryText }}
                        className="text-[15px] leading-[21px] text-center mt-1.5"
                    >
                        {t("shared_decks.not_found_msg")}
                    </Text>
                    <View className="flex-row gap-3 mt-6">
                        <TouchableOpacity
                            activeOpacity={0.85}
                            accessibilityRole="button"
                            onPress={() => router.back()}
                            style={{
                                backgroundColor: tokens.controlFillRaise,
                                borderRadius: tokens.controlRadius
                            }}
                            className="min-h-[44px] px-5 items-center justify-center"
                        >
                            <Text style={{ color: tokens.primaryText }} className="text-[15px] font-medium">
                                {t("shared_decks.go_back")}
                            </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            activeOpacity={0.85}
                            accessibilityRole="button"
                            onPress={() => loadDeckDetail()}
                            style={{
                                backgroundColor: tokens.highlight,
                                borderRadius: tokens.controlRadius
                            }}
                            className="min-h-[44px] px-5 items-center justify-center"
                        >
                            <Text style={{ color: tokens.highlightInk }} className="text-[15px] font-medium">
                                {t("shared_decks.retry")}
                            </Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </SafeAreaView>
        );
    }

    const cardsText =
        deckDetail.cardCount === 1
            ? t("shared_decks.card_count").replace("{count}", String(deckDetail.cardCount))
            : t("shared_decks.cards_count").replace("{count}", String(deckDetail.cardCount));

    const cardSurface = {
        backgroundColor: tokens.controlFill,
        borderRadius: tokens.controlRadius,
        ...tokens.controlShadow.card
    };
    const fieldSurface = {
        backgroundColor: tokens.controlFill,
        borderRadius: tokens.controlRadius,
        ...tokens.controlShadow.chip
    };

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: canvasBg }} edges={["bottom", "left", "right"]}>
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

            <ScrollView
                className="flex-1"
                contentContainerStyle={{ paddingBottom: 112 + Math.max(insets.bottom, 16) }}
                showsVerticalScrollIndicator={false}
            >
                <View className="w-full self-center px-6" style={{ maxWidth: CONTENT_MAX_WIDTH }}>
                    <View className="flex-row items-start mt-3 mb-5">
                        <View className="flex-1 pr-3">
                            <Text
                                style={{ color: tokens.emphasisText }}
                                className="text-[26px] font-bold leading-[32px]"
                            >
                                {deckDetail.title}
                            </Text>
                            <Text style={{ color: tokens.secondaryText }} className="text-[13px] mt-1.5">
                                {deckDetail.fileSizeMb
                                    ? `${t("shared_decks.file_size").replace("{size}", String(deckDetail.fileSizeMb))} · `
                                    : ""}
                                {cardsText}
                            </Text>
                        </View>

                        <View className="flex-row items-center gap-1">
                            {renderReactionButton("like", deckDetail.likes ?? 0)}
                            {renderReactionButton("dislike", deckDetail.dislikes ?? 0)}
                        </View>
                    </View>

                    <View className="mb-6">
                        <Text style={{ color: tokens.secondaryText }} className="text-[13px] font-medium mb-1.5">
                            {t("shared_decks.description")}
                        </Text>
                        <Text
                            style={{ color: tokens.primaryText }}
                            className="text-[17px] leading-[25px]"
                        >
                            {deckDetail.description?.trim()
                                ? deckDetail.description
                                : t("shared_decks.no_description")}
                        </Text>
                    </View>

                    <Text style={{ color: tokens.emphasisText }} className="text-[20px] font-bold mb-3">
                        {t("shared_decks.sample")}
                    </Text>

                    <View style={fieldSurface} className="flex-row items-center pl-4 pr-1 h-[52px] mb-3">
                        <MaterialIcons
                            name="search"
                            size={18}
                            color={tokens.secondaryText}
                            style={{ marginRight: 10 }}
                        />
                        <TextInput
                            style={{ color: tokens.primaryText }}
                            value={sampleQuery}
                            onChangeText={setSampleQuery}
                            placeholder={t("shared_decks.sample_search_placeholder")}
                            placeholderTextColor={tokens.secondaryText}
                            selectionColor={tokens.highlight}
                            accessibilityLabel={t("shared_decks.sample_search_label")}
                            accessibilityHint={t("shared_decks.sample_search_hint")}
                            returnKeyType="search"
                            autoCorrect={false}
                            className="flex-1 text-[17px] p-0"
                        />
                        {sampleQuery.length > 0 ? (
                            <TouchableOpacity
                                activeOpacity={0.7}
                                accessibilityRole="button"
                                accessibilityLabel={t("browse.clear_all")}
                                onPress={() => setSampleQuery("")}
                                className="h-11 w-11 items-center justify-center"
                            >
                                <MaterialIcons name="cancel" size={20} color={tokens.secondaryText} />
                            </TouchableOpacity>
                        ) : null}
                    </View>

                    {filteredSamples.length === 0 ? (
                        <View className="items-center py-10">
                            <Text
                                style={{ color: tokens.secondaryText }}
                                className="text-[15px] text-center"
                            >
                                {t("shared_decks.no_sample_match").replace("{query}", sampleQuery.trim())}
                            </Text>
                        </View>
                    ) : (
                        <View style={cardSurface}>
                            <View
                                style={{ borderRadius: tokens.controlRadius }}
                                className="overflow-hidden"
                            >
                            {filteredSamples.map(
                                ({ card, cardType, frontText, backText, imageUri }, index) => {
                                    const isExpanded = Boolean(expandedCardIds[card.id]);
                                    const hasFront = frontText.trim().length > 0;
                                    const hasBack = backText.trim().length > 0;
                                    const isLast = index === filteredSamples.length - 1;
                                    const canShowImage =
                                        cardType === "Image Occlusion" &&
                                        Boolean(imageUri) &&
                                        !isUnreachableLocalImageUriOnWeb(imageUri) &&
                                        !failedPreviewIds[card.id];

                                    return (
                                        <View
                                            key={card.id}
                                            style={
                                                isLast
                                                    ? {}
                                                    : {
                                                          borderBottomWidth: 1,
                                                          borderBottomColor: tokens.hairline
                                                      }
                                            }
                                        >
                                            <TouchableOpacity
                                                activeOpacity={0.7}
                                                accessibilityRole="button"
                                                accessibilityState={{ expanded: isExpanded }}
                                                accessibilityLabel={
                                                    hasFront
                                                        ? `${t("shared_decks.front")}: ${frontText}`
                                                        : t("shared_decks.image_card_only")
                                                }
                                                onPress={() => toggleExpand(card.id)}
                                                className="min-h-[56px] flex-row items-start gap-3 px-4 py-3.5"
                                            >
                                                <Text
                                                    style={{ color: tokens.secondaryText }}
                                                    className="text-[13px] font-medium w-10 mt-0.5"
                                                >
                                                    {t("shared_decks.front")}
                                                </Text>
                                                <Text
                                                    style={{ color: tokens.primaryText }}
                                                    className="flex-1 text-[17px] leading-[23px]"
                                                    numberOfLines={isExpanded ? undefined : 2}
                                                >
                                                    {hasFront
                                                        ? frontText
                                                        : t("shared_decks.image_card_only")}
                                                </Text>
                                                <MaterialIcons
                                                    name={isExpanded ? "expand-less" : "expand-more"}
                                                    size={20}
                                                    color={tokens.secondaryText}
                                                />
                                            </TouchableOpacity>

                                            {isExpanded ? (
                                                <View
                                                    style={{
                                                        backgroundColor: tokens.controlFillRaise,
                                                        borderTopWidth: 1,
                                                        borderTopColor: tokens.hairline
                                                    }}
                                                    className="px-4 py-3.5"
                                                >
                                                    {cardType === "Image Occlusion" ? (
                                                        canShowImage ? (
                                                            <View
                                                                style={{ borderRadius: tokens.controlRadius }}
                                                                className="w-full h-44 overflow-hidden bg-black items-center justify-center"
                                                            >
                                                                <Image
                                                                    source={{ uri: imageUri }}
                                                                    style={{ width: "100%", height: "100%" }}
                                                                    resizeMode="contain"
                                                                    onError={() =>
                                                                        setFailedPreviewIds((prev) => ({
                                                                            ...prev,
                                                                            [card.id]: true
                                                                        }))
                                                                    }
                                                                />
                                                            </View>
                                                        ) : (
                                                            <Text
                                                                style={{ color: tokens.secondaryText }}
                                                                className="text-[13px]"
                                                            >
                                                                {t("create_card.image_unavailable_msg")}
                                                            </Text>
                                                        )
                                                    ) : (
                                                        <View className="flex-row items-start gap-3">
                                                            <Text
                                                                style={{ color: tokens.secondaryText }}
                                                                className="text-[13px] font-medium w-10 mt-0.5"
                                                            >
                                                                {t("shared_decks.back")}
                                                            </Text>
                                                            <Text
                                                                style={{ color: tokens.primaryText }}
                                                                className="flex-1 text-[17px] leading-[23px]"
                                                            >
                                                                {hasBack
                                                                    ? backText
                                                                    : t("shared_decks.image_card_only")}
                                                            </Text>
                                                        </View>
                                                    )}
                                                </View>
                                            ) : null}
                                        </View>
                                    );
                                }
                            )}
                            </View>
                        </View>
                    )}
                </View>
            </ScrollView>

            <View
                style={{
                    position: "absolute",
                    left: 0,
                    right: 0,
                    bottom: 0,
                    backgroundColor: canvasBg,
                    borderTopWidth: 1,
                    borderTopColor: tokens.hairline,
                    paddingTop: 12,
                    paddingBottom: Math.max(insets.bottom, 16)
                }}
                className="px-6"
            >
                <View className="w-full self-center" style={{ maxWidth: CONTENT_MAX_WIDTH }}>
                    <TouchableOpacity
                        activeOpacity={0.85}
                        accessibilityRole="button"
                        accessibilityState={{ disabled: downloading }}
                        onPress={handleDownload}
                        disabled={downloading}
                        style={{
                            backgroundColor: tokens.highlight,
                            borderRadius: tokens.controlRadius,
                            ...tokens.controlShadow.card
                        }}
                        className="min-h-[52px] items-center justify-center"
                    >
                        {downloading ? (
                            <ActivityIndicator color={tokens.highlightInk} />
                        ) : (
                            <Text style={{ color: tokens.highlightInk }} className="text-[15px] font-medium">
                                {t("shared_decks.download")}
                            </Text>
                        )}
                    </TouchableOpacity>
                </View>
            </View>
        </SafeAreaView>
    );
}
