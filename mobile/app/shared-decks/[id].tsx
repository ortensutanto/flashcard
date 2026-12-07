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
import Ionicons from "@expo/vector-icons/Ionicons";
import { useColorScheme } from "nativewind";
import FontAwesome from "@expo/vector-icons/FontAwesome";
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

const CONTENT_MAX_WIDTH = 640;

export default function SharedDeckDetailScreen() {
    const db = useSQLiteContext();
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const { id } = useLocalSearchParams<{ id: string }>();
    const { settings, t } = useAppSettings();
    const { colorScheme } = useColorScheme();
    const isDark = colorScheme === "dark";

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
            type === "like"
                ? isDark
                    ? "#CBC5EA"
                    : "#4A7080"
                : isDark
                    ? "#fb7185"
                    : "#e11d48";
        const label = type === "like" ? t("shared_decks.like") : t("shared_decks.dislike");

        return (
            <TouchableOpacity
                activeOpacity={0.7}
                disabled={isReacting}
                accessibilityRole="button"
                accessibilityLabel={`${label}, ${count}`}
                accessibilityState={{ selected: isSelected, disabled: isReacting }}
                onPress={() => handleReaction(type)}
                className="items-center min-w-[48px] py-1"
            >
                <FontAwesome
                    name={type === "like" ? "thumbs-up" : "thumbs-down"}
                    size={24}
                    color={isSelected ? activeColor : "#9A90A8"}
                />
                <Text
                    className={`text-xs font-bold mt-0.5 ${
                        isSelected
                            ? type === "like"
                                ? "text-primary-600 dark:text-primary-400"
                                : "text-rose-600 dark:text-rose-400"
                            : "text-gray-500 dark:text-gray-400"
                    }`}
                >
                    {count}
                </Text>
            </TouchableOpacity>
        );
    };

    if (loading) {
        return (
            <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950" edges={["bottom", "left", "right"]}>
                <Stack.Screen options={{ title: t("shared_decks.title"), headerShadowVisible: false }} />
                <View className="flex-1 items-center justify-center">
                    <ActivityIndicator size="large" color="#5F4F73" />
                    <Text className="text-gray-500 dark:text-gray-400 text-sm mt-3">
                        {t("shared_decks.loading")}
                    </Text>
                </View>
            </SafeAreaView>
        );
    }

    if (!deckDetail) {
        return (
            <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950" edges={["bottom", "left", "right"]}>
                <Stack.Screen options={{ title: t("shared_decks.title"), headerShadowVisible: false }} />
                <View className="flex-1 items-center justify-center px-6">
                    <Ionicons name="alert-circle-outline" size={40} color={isDark ? "#B4ACBE" : "#8E8496"} />
                    <Text className="text-lg font-bold text-gray-800 dark:text-gray-100 mt-3 text-center">
                        {t("shared_decks.not_found_title")}
                    </Text>
                    <Text className="text-base text-gray-500 dark:text-gray-400 text-center mt-1.5">
                        {t("shared_decks.not_found_msg")}
                    </Text>
                    <View className="flex-row gap-3 mt-6">
                        <TouchableOpacity
                            activeOpacity={0.85}
                            accessibilityRole="button"
                            onPress={() => router.back()}
                            className="h-12 px-5 items-center justify-center rounded-xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700"
                        >
                            <Text className="text-gray-800 dark:text-gray-100 font-bold text-base">
                                {t("shared_decks.go_back")}
                            </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            activeOpacity={0.85}
                            accessibilityRole="button"
                            onPress={() => loadDeckDetail()}
                            className="h-12 px-5 items-center justify-center rounded-xl bg-primary-800"
                        >
                            <Text className="text-white font-bold text-base">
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

    return (
        <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950" edges={["bottom", "left", "right"]}>
            <Stack.Screen options={{ title: t("shared_decks.title"), headerShadowVisible: false }} />

            <ScrollView
                className="flex-1"
                contentContainerStyle={{ paddingBottom: 88 + Math.max(insets.bottom, 16) }}
                showsVerticalScrollIndicator={false}
            >
                <View className="w-full self-center px-6" style={{ maxWidth: CONTENT_MAX_WIDTH }}>
                    <View className="flex-row items-start mt-2 mb-4">
                        <View className="flex-1 pr-3">
                            <Text className="text-xl font-bold text-gray-900 dark:text-white">
                                {deckDetail.title}
                            </Text>
                            <Text className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                                {deckDetail.fileSizeMb
                                    ? `${t("shared_decks.file_size").replace("{size}", String(deckDetail.fileSizeMb))} · `
                                    : ""}
                                {cardsText}
                            </Text>
                        </View>

                        <View className="flex-row items-center gap-2">
                            {renderReactionButton("like", deckDetail.likes ?? 0)}
                            {renderReactionButton("dislike", deckDetail.dislikes ?? 0)}
                        </View>
                    </View>

                    <View className="mb-6">
                        <Text className="text-sm font-bold text-gray-500 dark:text-gray-400 mb-1">
                            {t("shared_decks.description")}
                        </Text>
                        <Text className="text-base text-gray-700 dark:text-gray-300 leading-relaxed">
                            {deckDetail.description?.trim()
                                ? deckDetail.description
                                : t("shared_decks.no_description")}
                        </Text>
                    </View>

                    <Text className="text-sm font-bold text-gray-500 dark:text-gray-400 mb-2">
                        {t("shared_decks.sample")}
                    </Text>

                    <View className="flex-row items-center bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg px-3.5 h-12 mb-3">
                        <Ionicons
                            name="search-outline"
                            size={18}
                            color={isDark ? "#B4ACBE" : "#8E8496"}
                            style={{ marginRight: 8 }}
                        />
                        <TextInput
                            value={sampleQuery}
                            onChangeText={setSampleQuery}
                            placeholder={t("shared_decks.sample_search_placeholder")}
                            placeholderTextColor={isDark ? "#B4ACBE" : "#8E8496"}
                            accessibilityLabel={t("shared_decks.sample_search_label")}
                            accessibilityHint={t("shared_decks.sample_search_hint")}
                            returnKeyType="search"
                            autoCorrect={false}
                            className="flex-1 text-base text-gray-900 dark:text-white"
                        />
                        {sampleQuery.length > 0 ? (
                            <TouchableOpacity
                                activeOpacity={0.7}
                                hitSlop={12}
                                accessibilityRole="button"
                                accessibilityLabel={t("browse.clear_all")}
                                onPress={() => setSampleQuery("")}
                            >
                                <Ionicons name="close-circle" size={20} color={isDark ? "#B4ACBE" : "#8E8496"} />
                            </TouchableOpacity>
                        ) : null}
                    </View>

                    {filteredSamples.length === 0 ? (
                        <View className="items-center py-10">
                            <Text className="text-base text-gray-500 dark:text-gray-400 text-center">
                                {t("shared_decks.no_sample_match").replace("{query}", sampleQuery.trim())}
                            </Text>
                        </View>
                    ) : (
                        filteredSamples.map(({ card, cardType, frontText, backText, imageUri }) => {
                            const isExpanded = Boolean(expandedCardIds[card.id]);
                            const hasFront = frontText.trim().length > 0;
                            const hasBack = backText.trim().length > 0;
                            const canShowImage =
                                cardType === "Image Occlusion" &&
                                Boolean(imageUri) &&
                                !isUnreachableLocalImageUriOnWeb(imageUri) &&
                                !failedPreviewIds[card.id];

                            return (
                                <View
                                    key={card.id}
                                    className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl mb-2 overflow-hidden"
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
                                        className="flex-row items-start gap-3 px-4 py-3.5"
                                    >
                                        <Text className="text-sm font-bold text-gray-500 dark:text-gray-400 w-12">
                                            {t("shared_decks.front")}
                                        </Text>
                                        <Text
                                            className="flex-1 text-base text-gray-800 dark:text-gray-200"
                                            numberOfLines={isExpanded ? undefined : 2}
                                        >
                                            {hasFront ? frontText : t("shared_decks.image_card_only")}
                                        </Text>
                                        <Ionicons
                                            name={isExpanded ? "chevron-up" : "chevron-down"}
                                            size={18}
                                            color={isDark ? "#B4ACBE" : "#8E8496"}
                                        />
                                    </TouchableOpacity>

                                    {isExpanded ? (
                                        <View className="px-4 py-3.5 border-t border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/50">
                                            {cardType === "Image Occlusion" ? (
                                                canShowImage ? (
                                                    <View className="w-full h-44 rounded-lg overflow-hidden bg-black items-center justify-center">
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
                                                    <Text className="text-xs text-gray-500 dark:text-gray-400">
                                                        {t("create_card.image_unavailable_msg")}
                                                    </Text>
                                                )
                                            ) : (
                                                <View className="flex-row items-start gap-3">
                                                    <Text className="text-sm font-bold text-gray-500 dark:text-gray-400 w-12">
                                                        {t("shared_decks.back")}
                                                    </Text>
                                                    <Text className="flex-1 text-base text-gray-800 dark:text-gray-200">
                                                        {hasBack ? backText : t("shared_decks.image_card_only")}
                                                    </Text>
                                                </View>
                                            )}
                                        </View>
                                    ) : null}
                                </View>
                            );
                        })
                    )}
                </View>
            </ScrollView>

            <View
                style={{ bottom: Math.max(insets.bottom, 16) }}
                className="absolute left-0 right-0 px-6 z-50"
            >
                <View className="w-full self-center" style={{ maxWidth: CONTENT_MAX_WIDTH }}>
                    <TouchableOpacity
                        activeOpacity={0.85}
                        accessibilityRole="button"
                        accessibilityState={{ disabled: downloading }}
                        onPress={handleDownload}
                        disabled={downloading}
                        className={`h-14 rounded-xl items-center justify-center ${
                            downloading ? "bg-gray-300 dark:bg-gray-700" : "bg-primary-800"
                        }`}
                    >
                        {downloading ? (
                            <ActivityIndicator color="#ffffff" />
                        ) : (
                            <Text className="text-white font-bold text-base">
                                {t("shared_decks.download")}
                            </Text>
                        )}
                    </TouchableOpacity>
                </View>
            </View>
        </SafeAreaView>
    );
}
