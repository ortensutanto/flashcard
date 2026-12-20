import React, { useEffect, useMemo, useRef, useState } from "react";
import {
    View,
    Text,
    TouchableOpacity,
    ScrollView,
    TextInput,
    Modal,
    Alert,
    ActivityIndicator,
    RefreshControl,
    Platform
} from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useSQLiteContext } from "expo-sqlite";
import { useColorScheme } from "nativewind";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import * as DocumentPicker from "expo-document-picker";
import * as Crypto from "expo-crypto";
import { useFocusEffect, useRouter } from "expo-router";
import { Deck, Card } from "../types";
import { getTopTags, TagWithCount } from "../db/helpers/search";
import { getDecksLocal, createDeckLocal } from "../db/helpers/decks";
import { getCardsLocal, saveCardLocal } from "../db/helpers/cards";
import { getUserDailyProgressAndStreak, DailyProgressAndStreak } from "../db/helpers/user-stats";
import { getDeckQueueLocal } from "../db/helpers/queue";
import {
    createTutorialDemoDeck,
    syncTutorialDemoDeckLanguage,
    upgradeTutorialDemoDeckIfUnreviewed
} from "../db/helpers/tutorial-deck";
import { SupportedLanguage } from "../db/helpers/i18n";
import { DeckAccordion } from "../components/DeckAccordion";
import { UserStatsContent } from "../components/UserStatsContent";
import { BrowseContent } from "../components/BrowseContent";
import { SettingsContent } from "../components/SettingsContent";
import { DailyStreakProgressCard } from "../components/DailyStreakProgressCard";
import { SyncButton } from "../components/SyncButton";
import { SyncStatusPanel } from "../components/SyncStatusPanel";
import { SpotlightTour, SpotlightTargetKey } from "../components/SpotlightTour";
import { FsrsGuideModal } from "../components/FsrsGuideModal";
import { AppGuideModal } from "../components/AppGuideModal";
import { DeckCreatedModal } from "../components/DeckCreatedModal";
import { API_URL } from "../constants/api";
import { palette } from "../constants/theme";
import { useAppSettings } from "../db/helpers/app-settings-context";
import {
    AI_DECK_TIMEOUT_MS,
    buildAiDeckPrompt,
    buildAiQnaFallbackPrompt,
    extractRawGeneratedCards,
    normalizeGeneratedCards
} from "../utils/aiDeckGeneration";

interface AttachmentFile {
    uri: string;
    name: string;
    mimeType?: string;
}

enum SortOption {
    TitleAz = "Title (A-Z)",
    TitleZa = "Title (Z-A)",
    RecentUpdated = "Recently updated",
    MostCards = "Most cards",
    FewestCards = "Fewest cards"
}

export default function HomeScreen() {
    const db = useSQLiteContext();
    const router = useRouter();
    const { settings, loading: settingsLoading, updateSettings, t } = useAppSettings();
    const { colorScheme } = useColorScheme();
    const isDark = colorScheme === "dark";
    const mode = isDark ? "dark" : "light";
    const insets = useSafeAreaInsets();
    const bottomPadding = 120 + Math.max(insets.bottom, 16);

    const canvasBg = palette.canvas[mode];
    const controlFill = palette.control.fill[mode];
    const controlFillSelected = palette.control.fillSelected[mode];
    const controlFillRaise = palette.control.fillRaise[mode];
    const controlShadow = palette.control.shadow[mode];
    const controlRadius = palette.control.radius;
    // Client-pinned deck name color (C9DDBB) in both themes.
    const deckTitleColor = palette.primary.brightDark;
    const surfaceActive = palette.surfaceActive[mode];
    const primaryText = palette.text.primary[mode];
    const emphasisText = palette.text.emphasis[mode];
    const secondaryText = palette.text.secondary[mode];
    const highlightColor = isDark ? palette.primary.dark : palette.primary.default;
    const highlightInk = isDark ? palette.primary.inkDark : palette.primary.ink;

    const [activeTab, setActiveTab] = useState<"home" | "search" | "stats" | "settings">("home");
    const [decks, setDecks] = useState<Deck[]>([]);
    const [cards, setCards] = useState<Card[]>([]);
    const [tags, setTags] = useState<TagWithCount[]>([]);
    const [selectedTags, setSelectedTags] = useState<TagWithCount[]>([]);
    const [isSortModalVisible, setIsSortModalVisible] = useState(false);
    const [isTutorialVisible, setIsTutorialVisible] = useState(false);
    const [isFsrsGuideVisible, setIsFsrsGuideVisible] = useState(false);
    const [isAppGuideVisible, setIsAppGuideVisible] = useState(false);
    const [createdDeckInfo, setCreatedDeckInfo] = useState<{
        id: string;
        title: string;
        cardCount: number;
        mode: "manual" | "ai";
    } | null>(null);
    const hasAutoOpenedTutorialRef = useRef(false);
    const hasCheckedDemoUpgradeRef = useRef(false);
    const isSeedingDemoRef = useRef(false);
    const tutorialOpenTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const guideTransitionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const deckCreatedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const homeScrollRef = useRef<ScrollView>(null);
    const homeScrollYRef = useRef(0);
    const deckTargetRef = useRef<View>(null);
    const addButtonRef = useRef<View>(null);
    const streakCardRef = useRef<View>(null);
    const headerActionsRef = useRef<View>(null);
    const bottomBarRef = useRef<View>(null);
    const spotlightTargetRefs = useMemo<Record<SpotlightTargetKey, React.RefObject<View | null>>>(
        () => ({
            deck: deckTargetRef,
            add: addButtonRef,
            streak: streakCardRef,
            sync: headerActionsRef,
            nav: bottomBarRef
        }),
        []
    );
    const [sortBy, setSortBy] = useState<SortOption | null>(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [dailyProgress, setDailyProgress] = useState<DailyProgressAndStreak | null>(null);

    const [isPlusMenuOpen, setIsPlusMenuOpen] = useState(false);

    // Plus menu lift: rises and fades out of the tab bar, so the whole action
    // set reads as one surface opening rather than three rows appearing.
    // It stays mounted through the closing animation so Android does not leave
    // an elevation shadow behind at opacity 0.
    const [isPlusMenuMounted, setIsPlusMenuMounted] = useState(false);
    const plusMenuProgress = useSharedValue(0);
    useEffect(() => {
        if (isPlusMenuOpen) {
            setIsPlusMenuMounted(true);
            return;
        }
        if (!isPlusMenuMounted) return;
        const timeout = setTimeout(() => setIsPlusMenuMounted(false), 160);
        return () => clearTimeout(timeout);
    }, [isPlusMenuOpen, isPlusMenuMounted]);
    useEffect(() => {
        plusMenuProgress.value = withTiming(isPlusMenuOpen ? 1 : 0, {
            duration: isPlusMenuOpen ? 200 : 140,
            easing: Easing.out(Easing.exp)
        });
    }, [isPlusMenuOpen, plusMenuProgress]);
    const plusMenuAnimatedStyle = useAnimatedStyle(() => ({
        opacity: plusMenuProgress.value,
        transform: [
            { translateY: (1 - plusMenuProgress.value) * 14 },
            { scale: 0.96 + plusMenuProgress.value * 0.04 }
        ]
    }));
    const [isModalVisible, setIsModalVisible] = useState(false);
    const [createMode, setCreateMode] = useState<"manual" | "ai">("manual");
    const [newDeckTitle, setNewDeckTitle] = useState("");
    const [aiPrompt, setAiPrompt] = useState("");
    const [attachment, setAttachment] = useState<AttachmentFile | null>(null);
    const [creating, setCreating] = useState(false);
    const [creatingStatus, setCreatingStatus] = useState("");
    const [cardCount, setCardCount] = useState(20);
    const [cardCountInput, setCardCountInput] = useState("20");

    const getSortOptionLabel = (option: SortOption): string => {
        switch (option) {
            case SortOption.TitleAz:
                return t("home.sort_title_az");
            case SortOption.TitleZa:
                return t("home.sort_title_za");
            case SortOption.RecentUpdated:
                return t("home.sort_recent");
            case SortOption.MostCards:
                return t("home.sort_most_cards");
            case SortOption.FewestCards:
                return t("home.sort_fewest_cards");
            default:
                return option;
        }
    };

    const sanitizeCardCount = (val: number): number => {
        return Math.max(5, Math.min(30, val));
    };

    const updateCardCount = (val: number) => {
        const clamped = sanitizeCardCount(val);
        setCardCount(clamped);
        setCardCountInput(String(clamped));
    };

    const handleCardCountTextChange = (text: string) => {
        setCardCountInput(text);
        const parsed = parseInt(text, 10);
        if (!isNaN(parsed)) {
            setCardCount(parsed);
        }
    };

    const handleCardCountBlur = () => {
        const parsed = parseInt(cardCountInput, 10);
        if (isNaN(parsed)) {
            updateCardCount(20);
        } else {
            updateCardCount(parsed);
        }
    };

    const fetchData = async (isRefresh: boolean = false) => {
        try {
            if (!isRefresh) {
                setLoading(true);
            }
            const [decksData, cardsData, tagsData, streakData] = await Promise.all([
                getDecksLocal(db),
                getCardsLocal(db),
                getTopTags(db),
                getUserDailyProgressAndStreak(db)
            ]);
            setDecks(decksData);
            setCards(cardsData);
            setTags(tagsData);
            setDailyProgress(streakData);
        } catch (e) {
            console.warn("Failed to load local data:", e);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    const onRefresh = () => {
        setRefreshing(true);
        fetchData(true);
    };

    useFocusEffect(
        React.useCallback(() => {
            fetchData();
        }, [db])
    );

    useEffect(() => {
        return () => {
            if (tutorialOpenTimerRef.current) {
                clearTimeout(tutorialOpenTimerRef.current);
            }
            if (guideTransitionTimerRef.current) {
                clearTimeout(guideTransitionTimerRef.current);
            }
            if (deckCreatedTimerRef.current) {
                clearTimeout(deckCreatedTimerRef.current);
            }
        };
    }, []);

    useEffect(() => {
        if (settingsLoading || loading || settings.hasSeededTutorialDeck || isSeedingDemoRef.current) {
            return;
        }
        isSeedingDemoRef.current = true;

        (async () => {
            try {
                if (decks.length === 0) {
                    const createdDeck = await createTutorialDemoDeck(db, settings.language);
                    await fetchData(true);
                    await updateSettings({
                        hasSeededTutorialDeck: true,
                        tutorialDeckId: createdDeck.id
                    });
                } else {
                    await updateSettings({ hasSeededTutorialDeck: true });
                }
            } catch (e) {
                console.warn("Failed to seed tutorial demo deck:", e);
                isSeedingDemoRef.current = false;
            }
        })();
    }, [settingsLoading, loading, settings.hasSeededTutorialDeck, decks.length, db, settings.language]);

    useEffect(() => {
        if (
            settingsLoading ||
            loading ||
            !settings.tutorialDeckId ||
            hasCheckedDemoUpgradeRef.current
        ) {
            return;
        }
        hasCheckedDemoUpgradeRef.current = true;
        upgradeTutorialDemoDeckIfUnreviewed(db, settings.tutorialDeckId, settings.language)
            .then((upgraded) => {
                if (upgraded) {
                    return fetchData(true);
                }
            })
            .catch(() => {});
    }, [settingsLoading, loading, settings.tutorialDeckId, settings.language, db]);

    useEffect(() => {
        if (
            !settingsLoading &&
            !loading &&
            settings.hasSeededTutorialDeck &&
            !settings.hasSeenTutorial &&
            !hasAutoOpenedTutorialRef.current
        ) {
            hasAutoOpenedTutorialRef.current = true;
            setActiveTab("home");
            homeScrollRef.current?.scrollTo({ y: 0, animated: false });
            const timer = setTimeout(() => {
                setIsTutorialVisible(true);
            }, 250);
            return () => clearTimeout(timer);
        }
    }, [settingsLoading, loading, settings.hasSeededTutorialDeck, settings.hasSeenTutorial]);

    /**
     * The tour's first and third stops live inside the scroll view, so each step
     * has to bring its target into the visible band before the ring measures it.
     * The other stops are chrome and already on screen.
     */
    const handleTutorialStepChange = React.useCallback((index: number) => {
        if (index !== 0 && index !== 2) return;
        const target = index === 0 ? deckTargetRef.current : streakCardRef.current;
        if (!target) {
            homeScrollRef.current?.scrollTo({ y: 0, animated: true });
            return;
        }
        target.measureInWindow((_x: number, y: number, _width: number, height: number) => {
            if (!Number.isFinite(y) || height <= 0) return;
            const absoluteY = homeScrollYRef.current + y - Math.max(insets.top, 0);
            homeScrollRef.current?.scrollTo({ y: Math.max(0, absoluteY - 96), animated: true });
        });
    }, [insets.top]);

    const openSpotlightTour = () => {
        setIsPlusMenuOpen(false);
        if (tutorialOpenTimerRef.current) {
            clearTimeout(tutorialOpenTimerRef.current);
            tutorialOpenTimerRef.current = null;
        }
        const switchingTab = activeTab !== "home";
        if (switchingTab) {
            setActiveTab("home");
        }
        tutorialOpenTimerRef.current = setTimeout(() => {
            homeScrollRef.current?.scrollTo({ y: 0, animated: false });
            tutorialOpenTimerRef.current = setTimeout(() => {
                setIsTutorialVisible(true);
            }, 80);
        }, switchingTab ? 150 : 20);
    };

    const handleCloseTutorial = () => {
        setIsTutorialVisible(false);
        if (!settings.hasSeenTutorial) {
            updateSettings({ hasSeenTutorial: true });
        }
    };

    const handleLanguageChangeInTour = async (lang: SupportedLanguage) => {
        if (!settings.tutorialDeckId) return;
        try {
            const updated = await syncTutorialDemoDeckLanguage(db, settings.tutorialDeckId, lang);
            if (updated) {
                await fetchData(true);
            }
        } catch (e) {
            console.warn("Failed to sync tutorial deck language:", e);
        }
    };

    const createFreshDemoDeckAndOpen = async () => {
        try {
            const createdDeck = await createTutorialDemoDeck(db, settings.language);
            await fetchData(true);
            await updateSettings({
                hasSeededTutorialDeck: true,
                tutorialDeckId: createdDeck.id
            });
            router.push({
                pathname: "/review",
                params: { deckId: createdDeck.id, deckTitle: createdDeck.title }
            });
        } catch (e) {
            console.warn("Failed to create tutorial demo deck:", e);
            Alert.alert(t("deck_card.error_title"), t("tutorial.demo_error"));
        }
    };

    const handleStartDemoDeck = async () => {
        setIsTutorialVisible(false);
        if (!settings.hasSeenTutorial) {
            await updateSettings({ hasSeenTutorial: true });
        }

        const existingDemoDeck = settings.tutorialDeckId
            ? decks.find((d) => d.id === settings.tutorialDeckId)
            : undefined;

        if (!existingDemoDeck) {
            await createFreshDemoDeckAndOpen();
            return;
        }

        try {
            const queueRes = await getDeckQueueLocal(db, existingDemoDeck.id, {
                dayCutoffHours: settings.dayCutoffHours,
                cardSortOrder: settings.cardSortOrder
            });

            if (queueRes.counts.dueToday > 0) {
                router.push({
                    pathname: "/review",
                    params: { deckId: existingDemoDeck.id, deckTitle: existingDemoDeck.title }
                });
                return;
            }

            Alert.alert(
                t("tutorial.demo_completed_title"),
                t("tutorial.demo_completed_msg"),
                [
                    { text: t("deck_card.cancel"), style: "cancel" },
                    {
                        text: t("tutorial.recreate_demo_confirm"),
                        onPress: () => {
                            createFreshDemoDeckAndOpen();
                        }
                    }
                ]
            );
        } catch (e) {
            console.warn("Failed to open tutorial demo deck:", e);
            Alert.alert(t("deck_card.error_title"), t("tutorial.demo_error"));
        }
    };

    const handlePickDocument = async () => {
        try {
            const res = await DocumentPicker.getDocumentAsync({
                type: [
                    "text/plain",
                    "application/pdf",
                    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
                    "application/vnd.ms-powerpoint"
                ],
                copyToCacheDirectory: true
            });

            if (!res.canceled && res.assets && res.assets.length > 0) {
                const asset = res.assets[0];
                setAttachment({
                    uri: asset.uri,
                    name: asset.name,
                    mimeType: asset.mimeType
                });
            }
        } catch (e) {
            Alert.alert(t("create_deck.error_title"), t("create_deck.error_pick_doc"));
        }
    };

    const isPowerPointAttachment = (attachment: AttachmentFile) => {
        const mime = (attachment.mimeType || "").toLowerCase();
        const name = (attachment.name || "").toLowerCase();
        return (
            mime === "application/vnd.openxmlformats-officedocument.presentationml.presentation" ||
            mime === "application/vnd.ms-powerpoint" ||
            name.endsWith(".pptx") ||
            name.endsWith(".ppt")
        );
    };

    const handleRemoveAttachment = () => {
        setAttachment(null);
    };

    const appendAttachmentToFormData = async (formData: FormData, file: AttachmentFile) => {
        if (Platform.OS === "web") {
            const fileRes = await fetch(file.uri);
            const blob = await fileRes.blob();
            formData.append("file", blob, file.name);
        } else {
            formData.append("file", {
                uri: Platform.OS === "ios" ? file.uri.replace("file://", "") : file.uri,
                name: file.name,
                type: file.mimeType || "application/octet-stream"
            } as any);
        }
    };

    const fetchAiEndpoint = async (endpoint: string, formData: FormData) => {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), AI_DECK_TIMEOUT_MS);
        try {
            return await fetch(`${API_URL}${endpoint}`, {
                method: "POST",
                headers: { Accept: "application/json" },
                body: formData,
                signal: controller.signal
            });
        } finally {
            clearTimeout(timer);
        }
    };

    const handleCreateDeck = async () => {
        if (!newDeckTitle.trim()) {
            Alert.alert(t("create_deck.error_required_title"), t("create_deck.error_deck_name"));
            return;
        }
        if (createMode === "ai" && !aiPrompt.trim() && !attachment) {
            Alert.alert(t("create_deck.error_required_title"), t("create_deck.error_prompt"));
            return;
        }

        const completedMode = createMode;
        const trimmedTitle = newDeckTitle.trim();
        const trimmedPrompt = aiPrompt.trim();
        const parsedInputCount = parseInt(cardCountInput, 10);
        const targetCardCount = sanitizeCardCount(isNaN(parsedInputCount) ? cardCount : parsedInputCount);
        setCardCount(targetCardCount);
        setCardCountInput(String(targetCardCount));

        setCreating(true);
        try {
            let createdDeck: Deck;
            let generatedCardsCount = 0;

            if (completedMode === "manual") {
                createdDeck = await createDeckLocal(db, trimmedTitle);
            } else {
                setCreatingStatus(t("home.ai_generating_status"));
                const deckFormData = new FormData();
                deckFormData.append("topic", trimmedTitle);
                deckFormData.append(
                    "prompt",
                    buildAiDeckPrompt({
                        topic: trimmedTitle,
                        userPrompt: trimmedPrompt,
                        count: targetCardCount,
                        hasAttachment: Boolean(attachment)
                    })
                );
                deckFormData.append("count", String(targetCardCount));

                if (attachment) {
                    await appendAttachmentToFormData(deckFormData, attachment);
                }

                const response = await fetchAiEndpoint("/generate/deck", deckFormData);

                if (!response.ok) {
                    const errData = await response.json().catch(() => ({}));
                    throw new Error(errData.error || t("home.ai_failed"));
                }

                const data = await response.json();
                let normalizedCards = normalizeGeneratedCards(extractRawGeneratedCards(data));

                if (normalizedCards.length === 0) {
                    const qnaFormData = new FormData();
                    qnaFormData.append(
                        "prompt",
                        buildAiQnaFallbackPrompt({
                            topic: trimmedTitle,
                            userPrompt: trimmedPrompt,
                            hasAttachment: Boolean(attachment)
                        })
                    );
                    qnaFormData.append("count", String(Math.min(20, targetCardCount)));

                    if (attachment) {
                        await appendAttachmentToFormData(qnaFormData, attachment);
                    }

                    const fallbackResponse = await fetchAiEndpoint("/generate/qna", qnaFormData);
                    if (fallbackResponse.ok) {
                        const fallbackData = await fallbackResponse.json().catch(() => null);
                        normalizedCards = normalizeGeneratedCards(extractRawGeneratedCards(fallbackData));
                    }
                }

                if (normalizedCards.length === 0) {
                    throw new Error(t("home.ai_no_cards"));
                }

                const newDeck = await createDeckLocal(db, trimmedTitle);

                for (const card of normalizedCards) {
                    if (card.cardType === "Cloze Deletion") {
                        const noteId = Crypto.randomUUID();
                        for (const idx of card.clozeIndices) {
                            await saveCardLocal(db, {
                                deckId: newDeck.id,
                                cardType: "Cloze Deletion",
                                activeClozeIndex: idx,
                                payload: card.payload,
                                noteId
                            });
                            generatedCardsCount += 1;
                        }
                    } else {
                        await saveCardLocal(db, {
                            deckId: newDeck.id,
                            cardType: "Question and Answer",
                            payload: card.payload
                        });
                        generatedCardsCount += 1;
                    }
                }

                createdDeck = newDeck;
            }

            setNewDeckTitle("");
            setAiPrompt("");
            setAttachment(null);
            setCardCount(20);
            setCardCountInput("20");
            setCreateMode("manual");
            setIsModalVisible(false);
            await fetchData();

            if (deckCreatedTimerRef.current) {
                clearTimeout(deckCreatedTimerRef.current);
            }
            deckCreatedTimerRef.current = setTimeout(() => {
                setCreatedDeckInfo({
                    id: createdDeck.id,
                    title: createdDeck.title,
                    cardCount: generatedCardsCount,
                    mode: completedMode
                });
            }, 120);
        } catch (e: any) {
            if (e?.name === "AbortError") {
                Alert.alert(t("create_deck.error_title"), t("create_card.generation_timeout"));
            } else {
                Alert.alert(t("create_deck.error_title"), e?.message || t("create_deck.error_create"));
            }
        } finally {
            setCreating(false);
            setCreatingStatus("");
        }
    };

    const handleTagPress = (tag: TagWithCount) => {
        setSelectedTags((prev) => {
            const already = prev.find((t) => t.id === tag.id);
            return already ? prev.filter((t) => t.id !== tag.id) : [...prev, tag];
        });
    };

    const getCardsForDeck = (deck: Deck) => {
        return cards.filter(
            (card) => card.deckId === deck.id || card.deckId === deck.title
        );
    };

    const cardHasTag = (card: Card, tagName: string): boolean => {
        if (!card.tags) return false;
        return card.tags.split(",").map((t) => t.trim()).includes(tagName);
    };

    const visibleDecks = decks.filter((d) => {
        const deckCards = getCardsForDeck(d);
        return selectedTags.every((tag) => deckCards.some((card) => cardHasTag(card, tag.name)));
    });

    const sortedDecks = sortBy ? [...visibleDecks].sort((a, b) => {
        switch (sortBy) {
            case SortOption.TitleAz:
                return a.title.toLowerCase().localeCompare(b.title.toLowerCase());
            case SortOption.TitleZa:
                return b.title.toLowerCase().localeCompare(a.title.toLowerCase());
            case SortOption.RecentUpdated:
                return (b.updatedAt?.getTime() ?? 0) - (a.updatedAt?.getTime() ?? 0);
            case SortOption.MostCards: {
                const ac = getCardsForDeck(a).length;
                const bc = getCardsForDeck(b).length;
                return bc - ac;
            }
            case SortOption.FewestCards: {
                const ac = getCardsForDeck(a).length;
                const bc = getCardsForDeck(b).length;
                return ac - bc;
            }
            default:
                return 0;
        }
    }) : [...visibleDecks];

    const selectSort = (option: SortOption | null) => {
        setSortBy(sortBy === option ? null : option);
        setIsSortModalVisible(false);
    };

    const hasDemoDeck = Boolean(
        settings.tutorialDeckId && decks.some((d) => d.id === settings.tutorialDeckId)
    );
    const spotlightDeckId = hasDemoDeck ? settings.tutorialDeckId : sortedDecks[0]?.id;

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: canvasBg }} edges={["top", "left", "right"]}>
            {activeTab === "home" ? (
                <View className="px-6 pt-3 pb-1 flex-row justify-end items-center">
                    <View ref={headerActionsRef} collapsable={false} className="flex-row items-center gap-2.5">
                        <SyncButton />
                        <TouchableOpacity
                            activeOpacity={0.75}
                            onPress={() => setIsAppGuideVisible(true)}
                            accessibilityRole="button"
                            accessibilityLabel={t("home.open_tutorial")}
                            style={{ backgroundColor: emphasisText }}
                            className="w-7 h-7 rounded-full items-center justify-center"
                        >
                            <MaterialIcons
                                name="info"
                                size={17}
                                color={canvasBg}
                            />
                        </TouchableOpacity>
                    </View>
                </View>
            ) : (
                <View className="px-6 pt-4 pb-4">
                    <Text style={{ color: deckTitleColor }} className="text-2xl font-bold">
                        {activeTab === "search"
                            ? t("home.search_title")
                            : activeTab === "stats"
                            ? t("home.stats_title")
                            : t("settings.title")}
                    </Text>
                </View>
            )}

            {activeTab === "stats" ? (
                <UserStatsContent paddingBottom={bottomPadding} />
            ) : activeTab === "search" ? (
                <BrowseContent paddingBottom={bottomPadding} />
            ) : activeTab === "settings" ? (
                <SettingsContent
                    paddingBottom={bottomPadding}
                    onOpenAppGuide={() => setIsAppGuideVisible(true)}
                    onOpenTutorial={openSpotlightTour}
                    onOpenCreateCardTutorial={() => router.push({ pathname: "/create-card", params: { tutorial: "1" } })}
                    onOpenFsrsGuide={() => setIsFsrsGuideVisible(true)}
                    onOpenDemoDeck={handleStartDemoDeck}
                    onLanguageChange={handleLanguageChangeInTour}
                />
            ) : loading ? (
                <View className="flex-1 justify-center items-center">
                    <ActivityIndicator size="large" color={highlightColor} />
                    <Text style={{ color: secondaryText }} className="text-sm mt-3 font-medium">
                        {t("home.loading_db")}
                    </Text>
                </View>
            ) : decks.length === 0 ? (
                <ScrollView
                    ref={homeScrollRef}
                    className="flex-1 px-6 pt-2"
                    contentContainerStyle={{ paddingBottom: bottomPadding }}
                    showsVerticalScrollIndicator={false}
                    scrollEventThrottle={16}
                    onScroll={(e) => { homeScrollYRef.current = e.nativeEvent.contentOffset.y; }}
                    refreshControl={
                        <RefreshControl
                            refreshing={refreshing}
                            onRefresh={onRefresh}
                            colors={[highlightColor]}
                            tintColor={highlightColor}
                        />
                    }
                >
                    {dailyProgress && (
                        <View className="mb-6">
                            <View ref={streakCardRef} collapsable={false}>
                                <DailyStreakProgressCard
                                    currentStreak={dailyProgress.currentStreak}
                                    todayReviewsCount={dailyProgress.todayReviewsCount}
                                    dueTodayCards={dailyProgress.dueTodayCards}
                                    onPress={() => setActiveTab("stats")}
                                />
                            </View>
                        </View>
                    )}
                    <Text style={{ color: primaryText }} className="text-lg font-bold mb-3">
                        {t("home.title")}
                    </Text>
                    <View className="justify-center py-2">
                        <View
                            ref={deckTargetRef}
                            collapsable={false}
                            style={{
                                backgroundColor: controlFill,
                                borderRadius: controlRadius,
                                ...controlShadow.card
                            }}
                            className="p-6 w-full"
                        >
                            <Text style={{ color: primaryText }} className="text-lg font-bold">
                                {t("home.no_decks_title")}
                            </Text>
                            <Text style={{ color: secondaryText }} className="text-sm mt-2">
                                {t("home.no_decks_sub")}
                            </Text>
                            <TouchableOpacity
                                activeOpacity={0.85}
                                onPress={() => setIsModalVisible(true)}
                                style={{ backgroundColor: highlightColor, borderRadius: controlRadius }}
                                className="px-5 py-3 mt-5 self-start flex-row items-center gap-2"
                            >
                                <MaterialIcons name="add" size={18} color={highlightInk} />
                                <Text style={{ color: highlightInk }} className="font-medium text-sm">
                                    {t("home.create_a_deck")}
                                </Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </ScrollView>
            ) : (
                <ScrollView
                    ref={homeScrollRef}
                    className="flex-1 px-6 pt-2"
                    contentContainerStyle={{ paddingBottom: bottomPadding }}
                    showsVerticalScrollIndicator={false}
                    scrollEventThrottle={16}
                    onScroll={(e) => { homeScrollYRef.current = e.nativeEvent.contentOffset.y; }}
                    refreshControl={
                        <RefreshControl
                            refreshing={refreshing}
                            onRefresh={onRefresh}
                            colors={[highlightColor]}
                            tintColor={highlightColor}
                        />
                    }
                >
                    {dailyProgress && (
                        <View className="mb-6">
                            <View ref={streakCardRef} collapsable={false}>
                                <DailyStreakProgressCard
                                    currentStreak={dailyProgress.currentStreak}
                                    todayReviewsCount={dailyProgress.todayReviewsCount}
                                    dueTodayCards={dailyProgress.dueTodayCards}
                                    onPress={() => setActiveTab("stats")}
                                />
                            </View>
                        </View>
                    )}
                    <Text style={{ color: primaryText }} className="text-lg font-bold mb-3">
                        {t("home.title")}
                    </Text>
                    {decks.length > 0 && (
                        <View className="mb-4 flex-row items-center relative">
                            {tags.length > 0 && (
                            <ScrollView
                                horizontal
                                showsHorizontalScrollIndicator={false}
                                contentContainerStyle={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 2, paddingVertical: 10 }}
                                style={{ minHeight: 56 }}
                                className="flex-1"
                            >
                                {selectedTags.length > 0 && (
                                    <TouchableOpacity
                                        activeOpacity={0.75}
                                        onPress={() => setSelectedTags([])}
                                        hitSlop={6}
                                        style={{
                                            backgroundColor: controlFill,
                                            borderRadius: controlRadius,
                                            ...controlShadow.chip
                                        }}
                                        className="w-9 h-9 items-center justify-center mr-2.5"
                                    >
                                        <MaterialIcons name="close" size={18} color={highlightColor} />
                                    </TouchableOpacity>
                                )}
                                {tags.map((tag) => {
                                    const isSelected = selectedTags.some((t) => t.id === tag.id);
                                    return (
                                        <TouchableOpacity
                                            key={tag.id}
                                            activeOpacity={0.75}
                                            onPress={() => handleTagPress(tag)}
                                            style={{
                                                backgroundColor: isSelected ? controlFillSelected : controlFill,
                                                borderRadius: controlRadius,
                                                ...controlShadow.chip
                                            }}
                                            className="px-5 py-2 items-center justify-center mr-2.5"
                                        >
                                            <Text
                                                style={{ color: isSelected ? highlightColor : primaryText }}
                                                className="text-sm font-bold"
                                                numberOfLines={1}
                                            >
                                                {tag.name}
                                            </Text>
                                        </TouchableOpacity>
                                    );
                                })}
                            </ScrollView>
                            )}
                            {!tags.length && <View className="flex-1" />}
                            <View className="relative ml-2">
                                <TouchableOpacity
                                    activeOpacity={0.6}
                                    onPress={() => setIsSortModalVisible(true)}
                                    accessibilityRole="button"
                                    accessibilityLabel={t("home.sort_decks")}
                                    className="w-10 h-10 items-center justify-center"
                                >
                                    <MaterialIcons
                                        name="filter-alt"
                                        size={20}
                                        color={sortBy ? highlightColor : primaryText}
                                    />
                                </TouchableOpacity>
                                {sortBy && (
                                    <View
                                        style={{ backgroundColor: highlightColor, borderColor: canvasBg, borderWidth: 1.5 }}
                                        className="absolute top-1 right-1 w-2.5 h-2.5 rounded-full"
                                    />
                                )}
                            </View>
                        </View>
                    )}
                    {selectedTags.length > 0 && (
                        <View
                            style={{
                                backgroundColor: controlFillRaise,
                                borderRadius: controlRadius,
                                ...controlShadow.chip
                            }}
                            className="px-4 py-2.5 mb-4 flex-row items-center justify-between"
                        >
                            <Text style={{ color: highlightColor }} className="text-sm font-medium flex-1" numberOfLines={1}>
                                {t("home.decks_with_all_tags").replace("{tags}", selectedTags.map((tag) => tag.name).join(", "))}
                            </Text>
                            <Text style={{ color: primaryText }} className="text-xs font-medium ml-2">
                                {t("home.decks_count").replace("{count}", String(visibleDecks.length))}
                            </Text>
                        </View>
                    )}
                    {sortedDecks.length === 0 ? (
                        <Text style={{ color: secondaryText }} className="text-sm text-center mt-8">
                            {t("home.no_decks_filter")}
                        </Text>
                    ) : sortedDecks.map((deck) => (
                        <View
                            key={deck.id}
                            ref={deck.id === spotlightDeckId ? deckTargetRef : undefined}
                            collapsable={false}
                        >
                            <DeckAccordion
                                deck={deck}
                                cards={getCardsForDeck(deck)}
                                onDeleteDeck={() => fetchData(true)}
                            />
                        </View>
                    ))}
                </ScrollView>
            )}

            {isPlusMenuOpen && (
                <TouchableOpacity
                    activeOpacity={1}
                    onPress={() => setIsPlusMenuOpen(false)}
                    className="absolute inset-0 bg-transparent z-40"
                />
            )}

            {isPlusMenuMounted && (
                <Animated.View
                    pointerEvents={isPlusMenuOpen ? "auto" : "none"}
                    accessibilityElementsHidden={!isPlusMenuOpen}
                    importantForAccessibility={isPlusMenuOpen ? "auto" : "no-hide-descendants"}
                    style={[
                        {
                            position: "absolute",
                            bottom: 86 + Math.max(insets.bottom, 12),
                            alignSelf: "center",
                            zIndex: 50,
                            backgroundColor: controlFill,
                            borderRadius: controlRadius,
                            ...controlShadow.card
                        },
                        plusMenuAnimatedStyle
                    ]}
                    className="p-2 w-56"
                >
                    <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => {
                            setIsPlusMenuOpen(false);
                            router.push("/shared-decks/" as any);
                        }}
                        className="flex-row items-center gap-3 px-3 py-3.5"
                    >
                        <MaterialIcons name="cloud-download" size={20} color={highlightColor} />
                        <Text style={{ color: primaryText }} className="font-medium text-base">
                            {t("home.menu_shared_decks")}
                        </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => {
                            setIsPlusMenuOpen(false);
                            setIsModalVisible(true);
                        }}
                        className="flex-row items-center gap-3 px-3 py-3.5"
                    >
                        <MaterialIcons name="folder-open" size={20} color={highlightColor} />
                        <Text style={{ color: primaryText }} className="font-medium text-base">
                            {t("home.menu_new_deck")}
                        </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => {
                            setIsPlusMenuOpen(false);
                            router.push("/create-card" as any);
                        }}
                        className="flex-row items-center gap-3 px-3 py-3.5"
                    >
                        <MaterialIcons name="edit" size={20} color={highlightColor} />
                        <Text style={{ color: primaryText }} className="font-medium text-base">
                            {t("home.menu_new_card")}
                        </Text>
                    </TouchableOpacity>
                </Animated.View>
            )}

            <View
                ref={bottomBarRef}
                collapsable={false}
                style={{
                    position: "absolute",
                    bottom: Math.max(insets.bottom, 12),
                    left: 20,
                    right: 20,
                    height: 62,
                    borderRadius: 9999,
                    backgroundColor: controlFill,
                    shadowColor: "#000",
                    shadowOpacity: isDark ? 0.42 : 0.25,
                    shadowRadius: 16,
                    shadowOffset: { width: 0, height: 8 },
                    elevation: 10
                }}
                className="px-2 flex-row justify-around items-center z-50"
            >
                <TouchableOpacity
                    onPress={() => {
                        setIsPlusMenuOpen(false);
                        setActiveTab("home");
                    }}
                    style={activeTab === "home" ? { backgroundColor: surfaceActive } : undefined}
                    className="items-center justify-center flex-1 py-1.5 rounded-full mx-0.5"
                    activeOpacity={0.8}
                >
                    <MaterialIcons
                        name="home"
                        size={20}
                        color={activeTab === "home" ? primaryText : highlightColor}
                    />
                    <Text
                        style={{ color: activeTab === "home" ? primaryText : highlightColor }}
                        className="text-xs mt-0.5 font-normal"
                    >
                        {t("tabs.home")}
                    </Text>
                </TouchableOpacity>

                <TouchableOpacity
                    onPress={() => {
                        setIsPlusMenuOpen(false);
                        setActiveTab("search");
                    }}
                    style={activeTab === "search" ? { backgroundColor: surfaceActive } : undefined}
                    className="items-center justify-center flex-1 py-1.5 rounded-full mx-0.5"
                    activeOpacity={0.8}
                >
                    <MaterialIcons
                        name="search"
                        size={20}
                        color={activeTab === "search" ? primaryText : highlightColor}
                    />
                    <Text
                        style={{ color: activeTab === "search" ? primaryText : highlightColor }}
                        className="text-xs mt-0.5 font-normal"
                    >
                        {t("tabs.search")}
                    </Text>
                </TouchableOpacity>

                <View
                    ref={addButtonRef}
                    collapsable={false}
                    className="mx-1"
                    style={{ marginBottom: 24 }}
                >
                    <TouchableOpacity
                        activeOpacity={0.85}
                        onPress={() => setIsPlusMenuOpen(!isPlusMenuOpen)}
                        className="w-13 h-13 rounded-full justify-center items-center"
                        style={{
                            width: 52,
                            height: 52,
                            backgroundColor: highlightColor,
                            shadowColor: "#000",
                            shadowOpacity: isDark ? 0.45 : 0.25,
                            shadowRadius: 8,
                            shadowOffset: { width: 0, height: 4 },
                            elevation: 8
                        }}
                    >
                        <MaterialIcons name={isPlusMenuOpen ? "close" : "add"} size={28} color={emphasisText} />
                    </TouchableOpacity>
                </View>

                <TouchableOpacity
                    onPress={() => {
                        setIsPlusMenuOpen(false);
                        setActiveTab("stats");
                    }}
                    style={activeTab === "stats" ? { backgroundColor: surfaceActive } : undefined}
                    className="items-center justify-center flex-1 py-1.5 rounded-full mx-0.5"
                    activeOpacity={0.8}
                >
                    <MaterialIcons
                        name="bar-chart"
                        size={20}
                        color={activeTab === "stats" ? primaryText : highlightColor}
                    />
                    <Text
                        style={{ color: activeTab === "stats" ? primaryText : highlightColor }}
                        className="text-xs mt-0.5 font-normal"
                    >
                        {t("tabs.stats")}
                    </Text>
                </TouchableOpacity>

                <TouchableOpacity
                    onPress={() => {
                        setIsPlusMenuOpen(false);
                        setActiveTab("settings");
                    }}
                    style={activeTab === "settings" ? { backgroundColor: surfaceActive } : undefined}
                    className="items-center justify-center flex-1 py-1.5 rounded-full mx-0.5"
                    activeOpacity={0.8}
                >
                    <MaterialIcons
                        name="settings"
                        size={20}
                        color={activeTab === "settings" ? primaryText : highlightColor}
                    />
                    <Text
                        style={{ color: activeTab === "settings" ? primaryText : highlightColor }}
                        className="text-xs mt-0.5 font-normal"
                    >
                        {t("tabs.settings")}
                    </Text>
                </TouchableOpacity>
            </View>

            <Modal visible={isModalVisible} animationType="slide" transparent={false} onRequestClose={() => { if (!creating) setIsModalVisible(false); }}>
                <SafeAreaView style={{ flex: 1, backgroundColor: canvasBg }}>
                    <View className="px-6 pt-3 pb-2 flex-row items-center">
                        <TouchableOpacity
                            onPress={() => setIsModalVisible(false)}
                            disabled={creating}
                            style={{
                                width: 44,
                                height: 44,
                                marginLeft: -8,
                                alignItems: "center",
                                justifyContent: "center",
                                opacity: creating ? 0.6 : 1
                            }}
                            activeOpacity={0.7}
                            accessibilityRole="button"
                            accessibilityLabel={t("create_deck.a11y_back")}
                        >
                            <MaterialIcons name="arrow-back" size={24} color={primaryText} />
                        </TouchableOpacity>
                        <Text style={{ color: deckTitleColor }} className="text-xl font-bold flex-1 ml-1">
                            {t("create_deck.title")}
                        </Text>
                    </View>

                    <ScrollView
                        showsVerticalScrollIndicator={false}
                        keyboardShouldPersistTaps="handled"
                        className="flex-1 px-6 pt-2"
                        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 24) }}
                    >
                            <View
                                style={{ backgroundColor: controlFill, borderRadius: controlRadius, ...controlShadow.chip }}
                                className="p-1.5 flex-row mb-5"
                            >
                                <TouchableOpacity
                                    onPress={() => setCreateMode("manual")}
                                    style={{
                                        backgroundColor: createMode === "manual" ? controlFillSelected : "transparent",
                                        borderRadius: controlRadius
                                    }}
                                    className="flex-1 min-h-[44px] items-center flex-row justify-center gap-2"
                                    activeOpacity={0.85}
                                    accessibilityRole="button"
                                    accessibilityLabel={t("create_deck.a11y_mode_manual")}
                                    accessibilityState={{ selected: createMode === "manual" }}
                                >
                                    <MaterialIcons
                                        name="edit"
                                        size={18}
                                        color={createMode === "manual" ? highlightColor : secondaryText}
                                    />
                                    <Text
                                        style={{ color: createMode === "manual" ? deckTitleColor : secondaryText }}
                                        className="text-sm font-medium"
                                    >
                                        {t("create_deck.mode_manual")}
                                    </Text>
                                </TouchableOpacity>

                                <TouchableOpacity
                                    onPress={() => setCreateMode("ai")}
                                    style={{
                                        backgroundColor: createMode === "ai" ? controlFillSelected : "transparent",
                                        borderRadius: controlRadius
                                    }}
                                    className="flex-1 min-h-[44px] items-center flex-row justify-center gap-2"
                                    activeOpacity={0.85}
                                    accessibilityRole="button"
                                    accessibilityLabel={t("create_deck.a11y_mode_ai")}
                                    accessibilityState={{ selected: createMode === "ai" }}
                                >
                                    <MaterialIcons
                                        name="auto-awesome"
                                        size={18}
                                        color={createMode === "ai" ? highlightColor : secondaryText}
                                    />
                                    <Text
                                        style={{ color: createMode === "ai" ? deckTitleColor : secondaryText }}
                                        className="text-sm font-medium"
                                    >
                                        {t("create_deck.mode_ai")}
                                    </Text>
                                </TouchableOpacity>
                            </View>

                            <Text style={{ color: secondaryText }} className="text-xs font-medium mb-2">{t("create_deck.deck_name")}</Text>
                            <TextInput
                                style={{
                                    backgroundColor: controlFill,
                                    borderRadius: controlRadius,
                                    color: primaryText,
                                    ...controlShadow.chip
                                }}
                                className="px-4 py-3 text-base mb-4"
                                placeholder={t("create_deck.deck_name_ph")}
                                placeholderTextColor={palette.text.secondary[mode]}
                                value={newDeckTitle}
                                onChangeText={setNewDeckTitle}
                                accessibilityLabel={t("create_deck.a11y_deck_name")}
                            />

                            {createMode === "ai" && (
                                <View className="mb-2">
                                    <Text style={{ color: secondaryText }} className="text-xs font-medium mb-2">{t("create_deck.instructions")}</Text>
                                    <TextInput
                                        style={{
                                            backgroundColor: controlFill,
                                            borderRadius: controlRadius,
                                            color: primaryText,
                                            minHeight: 90,
                                            ...controlShadow.chip
                                        }}
                                        className="px-4 py-3 text-base mb-4"
                                        placeholder={t("create_deck.instructions_ph")}
                                        placeholderTextColor={palette.text.secondary[mode]}
                                        multiline
                                        textAlignVertical="top"
                                        value={aiPrompt}
                                        onChangeText={setAiPrompt}
                                        accessibilityLabel={t("create_deck.a11y_instructions")}
                                    />

                                    <Text style={{ color: secondaryText }} className="text-xs font-medium mb-2">{t("create_deck.card_count")}</Text>
                                    <View
                                        style={{ backgroundColor: controlFill, borderRadius: controlRadius, ...controlShadow.chip }}
                                        className="flex-row items-center justify-between p-2 mb-4"
                                    >
                                        <TouchableOpacity
                                            onPress={() => updateCardCount(cardCount - 1)}
                                            accessibilityRole="button"
                                            accessibilityLabel={t("create_deck.a11y_fewer")}
                                            style={{
                                                width: 44,
                                                height: 44,
                                                borderRadius: controlRadius,
                                                backgroundColor: controlFillRaise
                                            }}
                                            className="items-center justify-center"
                                        >
                                            <MaterialIcons name="remove" size={18} color={primaryText} />
                                        </TouchableOpacity>
                                        <TextInput
                                            style={{ color: primaryText }}
                                            className="flex-1 text-center text-base font-medium"
                                            keyboardType="numeric"
                                            value={cardCountInput}
                                            onChangeText={handleCardCountTextChange}
                                            onBlur={handleCardCountBlur}
                                            accessibilityLabel={t("create_deck.a11y_card_count")}
                                        />
                                        <TouchableOpacity
                                            onPress={() => updateCardCount(cardCount + 1)}
                                            accessibilityRole="button"
                                            accessibilityLabel={t("create_deck.a11y_more")}
                                            style={{
                                                width: 44,
                                                height: 44,
                                                borderRadius: controlRadius,
                                                backgroundColor: controlFillRaise
                                            }}
                                            className="items-center justify-center"
                                        >
                                            <MaterialIcons name="add" size={18} color={primaryText} />
                                        </TouchableOpacity>
                                    </View>

                                    <Text style={{ color: secondaryText }} className="text-xs font-medium mb-2">{t("create_deck.attachment")}</Text>
                                    {attachment ? (
                                        <View
                                            style={{ backgroundColor: controlFill, borderRadius: controlRadius, ...controlShadow.chip }}
                                            className="p-3 flex-row justify-between items-center mb-4"
                                        >
                                            <View className="flex-row items-center flex-1 pr-2">
                                                <MaterialIcons
                                                    name={isPowerPointAttachment(attachment) ? "slideshow" : "description"}
                                                    size={20}
                                                    color={highlightColor}
                                                />
                                                <Text style={{ color: primaryText }} className="text-sm font-medium ml-2.5 flex-1" numberOfLines={1}>
                                                    {attachment.name}
                                                </Text>
                                            </View>
                                            <TouchableOpacity
                                                onPress={handleRemoveAttachment}
                                                style={{ width: 44, height: 44, marginRight: -6, alignItems: "center", justifyContent: "center" }}
                                                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                                                accessibilityRole="button"
                                                accessibilityLabel={t("create_deck.a11y_remove_attachment")}
                                            >
                                                <MaterialIcons name="cancel" size={20} color={secondaryText} />
                                            </TouchableOpacity>
                                        </View>
                                    ) : (
                                        <TouchableOpacity
                                            onPress={handlePickDocument}
                                            style={{ backgroundColor: controlFill, borderRadius: controlRadius, ...controlShadow.chip }}
                                            className="px-4 flex-row items-center justify-center gap-2 mb-4 min-h-[52px]"
                                        accessibilityRole="button"
                                        accessibilityLabel={t("create_deck.a11y_attach_file")}
                                        >
                                            <MaterialIcons name="attach-file" size={20} color={secondaryText} />
                                            <Text style={{ color: primaryText }} className="text-sm font-medium">{t("create_deck.attach_file")}</Text>
                                        </TouchableOpacity>
                                    )}
                                </View>
                            )}

                            <View className="flex-row gap-3 mt-2 mb-2">
                                <TouchableOpacity
                                    onPress={() => {
                                        setNewDeckTitle("");
                                        setAiPrompt("");
                                        setAttachment(null);
                                        setCardCount(20);
                                        setCardCountInput("20");
                                        setCreateMode("manual");
                                        setIsModalVisible(false);
                                    }}
                                    disabled={creating}
                                    style={{
                                        backgroundColor: controlFillRaise,
                                        borderRadius: controlRadius,
                                        opacity: creating ? 0.5 : 1,
                                        ...controlShadow.chip
                                    }}
                                    className="flex-1 min-w-0 px-3 py-4 items-center justify-center overflow-hidden"
                                >
                                    <Text style={{ color: primaryText }} className="text-sm font-medium" numberOfLines={1} ellipsizeMode="tail">
                                        {t("create_deck.cancel")}
                                    </Text>
                                </TouchableOpacity>

                                <TouchableOpacity
                                    onPress={handleCreateDeck}
                                    disabled={creating}
                                    style={{ backgroundColor: highlightColor, borderRadius: controlRadius }}
                                    className="flex-1 min-w-0 px-3 py-4 items-center flex-row justify-center gap-2 overflow-hidden"
                                    activeOpacity={0.85}
                                >
                                    {creating ? (
                                        <>
                                            <ActivityIndicator color={highlightInk} size="small" />
                                            <Text style={{ color: highlightInk }} className="text-sm font-medium flex-shrink" numberOfLines={1} ellipsizeMode="tail">
                                                {createMode === "ai" ? t("create_card.ai_generating") : t("create_deck.creating")}
                                            </Text>
                                        </>
                                    ) : (
                                        <Text style={{ color: highlightInk }} className="text-sm font-medium flex-shrink" numberOfLines={1} ellipsizeMode="tail">
                                            {createMode === "ai" ? t("create_deck.generate_count").replace("{count}", String(sanitizeCardCount(cardCount))) : t("create_deck.create")}
                                        </Text>
                                    )}
                                </TouchableOpacity>
                            </View>

                            {creating && creatingStatus ? (
                                <Text
                                    style={{ color: secondaryText }}
                                    className="text-center text-sm mt-2"
                                    accessibilityLiveRegion="polite"
                                >
                                    {creatingStatus}
                                </Text>
                            ) : null}
                        </ScrollView>
                </SafeAreaView>
            </Modal>

            <Modal
                visible={isSortModalVisible}
                animationType="fade"
                transparent={true}
                onRequestClose={() => setIsSortModalVisible(false)}
            >
                <View className="flex-1 bg-black/50 justify-center items-center px-6">
                    <View
                        style={{
                            width: "100%",
                            maxWidth: 384,
                            backgroundColor: controlFill,
                            borderRadius: controlRadius,
                            ...controlShadow.card
                        }}
                        className="p-3"
                    >
                        <View className="flex-row justify-between items-center pl-1 mb-2">
                            <Text style={{ color: deckTitleColor }} className="text-lg font-bold">
                                {t("home.sort_decks")}
                            </Text>
                            <TouchableOpacity
                                hitSlop={10}
                                onPress={() => setIsSortModalVisible(false)}
                                accessibilityRole="button"
                                accessibilityLabel={t("home.close_sort")}
                                className="w-9 h-9 -mr-1 items-center justify-center"
                            >
                                <MaterialIcons name="close" size={22} color={secondaryText} />
                            </TouchableOpacity>
                        </View>

                        <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 300 }}>
                            {[null, ...Object.values(SortOption)].map((option) => {
                                const isSelected = sortBy === option;
                                return (
                                    <TouchableOpacity
                                        key={option ?? "sort-none"}
                                        activeOpacity={0.75}
                                        onPress={() => selectSort(option)}
                                        accessibilityRole="radio"
                                        accessibilityState={{ selected: isSelected }}
                                        style={{
                                            backgroundColor: isSelected ? controlFillSelected : "transparent",
                                            borderRadius: controlRadius,
                                            marginBottom: 4,
                                            ...(isSelected ? controlShadow.chip : null)
                                        }}
                                        className="flex-row items-center px-3 py-3"
                                    >
                                        <Text
                                            style={{ color: isSelected ? deckTitleColor : primaryText }}
                                            className="text-base font-normal flex-1 pr-3"
                                        >
                                            {option ? getSortOptionLabel(option) : t("home.sort_none")}
                                        </Text>
                                        <MaterialIcons
                                            name={isSelected ? "radio-button-checked" : "radio-button-unchecked"}
                                            size={18}
                                            color={isSelected ? highlightColor : palette.text.muted[mode]}
                                        />
                                    </TouchableOpacity>
                                );
                            })}
                        </ScrollView>

                        <TouchableOpacity
                            activeOpacity={0.85}
                            onPress={() => setIsSortModalVisible(false)}
                            style={{ backgroundColor: highlightColor, borderRadius: controlRadius }}
                            className="py-3 items-center justify-center mt-2"
                        >
                            <Text style={{ color: highlightInk }} className="font-medium text-sm">
                                {t("home.done")}
                            </Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>

            <SyncStatusPanel />
            <SpotlightTour
                visible={isTutorialVisible}
                targetRefs={spotlightTargetRefs}
                hasDemoDeck={hasDemoDeck}
                onClose={handleCloseTutorial}
                onStartDemoDeck={handleStartDemoDeck}
                onLanguageChange={handleLanguageChangeInTour}
                onStepChange={handleTutorialStepChange}
            />
            <FsrsGuideModal
                visible={isFsrsGuideVisible}
                onClose={() => setIsFsrsGuideVisible(false)}
            />
            <AppGuideModal
                visible={isAppGuideVisible}
                onClose={() => setIsAppGuideVisible(false)}
                onStartSpotlightTour={() => {
                    setIsAppGuideVisible(false);
                    openSpotlightTour();
                }}
                onOpenFsrsGuide={() => {
                    setIsAppGuideVisible(false);
                    if (guideTransitionTimerRef.current) {
                        clearTimeout(guideTransitionTimerRef.current);
                    }
                    guideTransitionTimerRef.current = setTimeout(() => {
                        setIsFsrsGuideVisible(true);
                    }, 120);
                }}
                onOpenDemoDeck={() => {
                    setIsAppGuideVisible(false);
                    if (guideTransitionTimerRef.current) {
                        clearTimeout(guideTransitionTimerRef.current);
                    }
                    guideTransitionTimerRef.current = setTimeout(() => {
                        handleStartDemoDeck();
                    }, 120);
                }}
            />
            <DeckCreatedModal
                visible={Boolean(createdDeckInfo)}
                deckTitle={createdDeckInfo?.title ?? ""}
                cardCount={createdDeckInfo?.cardCount ?? 0}
                mode={createdDeckInfo?.mode ?? "manual"}
                primaryActionLabel={
                    createdDeckInfo?.mode === "ai" && (createdDeckInfo?.cardCount ?? 0) > 0
                        ? t("create_deck.success_start_study")
                        : t("create_deck.success_add_card")
                }
                onPrimaryAction={() => {
                    const info = createdDeckInfo;
                    setCreatedDeckInfo(null);
                    if (!info) return;
                    if (info.mode === "ai" && info.cardCount > 0) {
                        router.push({
                            pathname: "/review",
                            params: { deckId: info.id, deckTitle: info.title }
                        });
                    } else {
                        router.push({
                            pathname: "/create-card",
                            params: { deckId: info.id }
                        });
                    }
                }}
                onClose={() => setCreatedDeckInfo(null)}
            />
        </SafeAreaView>
    );
}
