import React, { useEffect, useState, useMemo, useCallback, useRef } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  Pressable,
  ScrollView,
  ActivityIndicator,
  Alert,
  AppState,
  Modal
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Stack, useLocalSearchParams, useRouter, useFocusEffect } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useColorScheme } from "nativewind";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { fsrs, Rating, State, Card as FSRSCard } from "ts-fsrs";
import { Card, QnaPayload, ClozePayload, ImageOcclusionPayload } from "../types";
import { getDeckQueueLocal } from "../db/helpers/queue";
import { submitReviewLocal } from "../db/helpers/reviews";
import { QnaCardView, ClozeCardView, ImageOcclusionCardView } from "../components/CardViewers";
import { CardInfoModal } from "../components/CardInfoModal";
import { FsrsGuideModal } from "../components/FsrsGuideModal";
import { CustomStudyModals } from "../components/CustomStudyModals";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import { useAppSettings } from "../db/helpers/app-settings-context";
import { palette } from "../constants/theme";
import { useSync } from "../hooks/useSync";

const f = fsrs();

function formatInterval(due: Date, now: Date): string {
  const diffMs = due.getTime() - now.getTime();
  const diffMin = Math.round(diffMs / 1000 / 60);
  if (diffMin < 60) return `${Math.max(1, diffMin)}m`;
  const diffHrs = Math.round(diffMin / 60);
  if (diffHrs < 24) return `${diffHrs}h`;
  const diffDays = Math.round(diffHrs / 24);
  if (diffDays < 30) return `${diffDays}d`;
  const diffMonths = (diffDays / 30).toFixed(1);
  return `${diffMonths}mo`;
}

export default function ReviewScreen() {
  const { deckId, deckTitle, noReschedule, sessionKey } = useLocalSearchParams<{
    deckId: string;
    deckTitle: string;
    noReschedule?: string;
    sessionKey?: string;
  }>();
  const db = useSQLiteContext();
  const { settings, loading: settingsLoading, updateSettings, t } = useAppSettings();
  const { triggerAutoSync } = useSync();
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
  const accent = palette.accent[mode];
  const highlightColor = isDark ? palette.primary.dark : palette.primary.default;
  const highlightInk = isDark ? palette.primary.inkDark : palette.primary.ink;

  const [cards, setCards] = useState<Card[]>([]);
  const [initialTotalCards, setInitialTotalCards] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showAnswer, setShowAnswer] = useState(false);
  const [cardStartTime, setCardStartTime] = useState<number>(Date.now());
  const [isMenuVisible, setIsMenuVisible] = useState(false);
  const [isCardInfoVisible, setIsCardInfoVisible] = useState(false);
  const [isFsrsGuideVisible, setIsFsrsGuideVisible] = useState(false);
  const [isCustomStudyVisible, setIsCustomStudyVisible] = useState(false);
  const hasAutoOpenedFsrsRef = useRef(false);
  const router = useRouter();

  useEffect(() => {
    if (!loading && cards.length > 0 && currentIndex >= cards.length) {
      if (settings.autoSync && settings.authToken) {
        triggerAutoSync().catch(() => {});
      }
    }
  }, [loading, cards.length, currentIndex, settings.autoSync, settings.authToken, triggerAutoSync]);

  useFocusEffect(
    useCallback(() => {
      if (settings.keepScreenOn) {
        activateKeepAwakeAsync("review-screen").catch(() => {});
      }
      return () => {
        deactivateKeepAwake("review-screen").catch(() => {});
      };
    }, [settings.keepScreenOn])
  );

  useEffect(() => {
    setCardStartTime(Date.now());
  }, [currentIndex]);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextAppState) => {
      if (nextAppState === "active") {
        setCardStartTime(Date.now());
        if (settings.keepScreenOn) {
          activateKeepAwakeAsync("review-screen").catch(() => {});
        }
      } else {
        if (settings.keepScreenOn) {
          deactivateKeepAwake("review-screen").catch(() => {});
        }
      }
    });
    return () => {
      subscription.remove();
    };
  }, [settings.keepScreenOn]);

  useFocusEffect(
    useCallback(() => {
      async function loadCards() {
        setLoading(true);
        setShowAnswer(false);
        try {
          if (deckId) {
            const res = await getDeckQueueLocal(db, deckId, {
              dayCutoffHours: settings.dayCutoffHours,
              cardSortOrder: settings.cardSortOrder
            });
            if (res.queue.length === 0) {
              if (deckId === "custom_study_deck") {
                Alert.alert(
                  t("review.no_cards_title"),
                  t("review.no_cards_custom_msg"),
                  [{ text: t("review.ok"), onPress: () => router.back() }]
                );
              } else {
                Alert.alert(
                  t("deck_card.study_completed_title"),
                  t("deck_card.study_completed_msg"),
                  [{ text: t("review.ok"), onPress: () => router.back() }]
                );
              }
              return;
            }
            setCards(res.queue);
            setInitialTotalCards(res.queue.length);
            setCurrentIndex(0);
          }
        } catch (e) {
          Alert.alert(t("review.error_title"), t("review.error_load"));
        } finally {
          setLoading(false);
        }
      }
      loadCards();
    }, [db, deckId, deckTitle, sessionKey, settings.dayCutoffHours, settings.cardSortOrder, t])
  );

  const uniqueCardsSeen = useMemo(() => {
    const slice = cards.slice(0, currentIndex + 1);
    return new Set(slice.map((c) => c.id)).size;
  }, [cards, currentIndex]);

  const isCompleted = !loading && (cards.length === 0 || currentIndex >= cards.length);
  const currentCard = !isCompleted && cards.length > 0 ? cards[currentIndex] : null;

  useEffect(() => {
        if (
            !settingsLoading &&
            !loading &&
            !isCompleted &&
            cards.length > 0 &&
            !settings.hasSeenFsrsTutorial &&
            deckId !== settings.tutorialDeckId &&
            !hasAutoOpenedFsrsRef.current
        ) {
            hasAutoOpenedFsrsRef.current = true;
            const timer = setTimeout(() => {
                setIsFsrsGuideVisible(true);
            }, 200);
            return () => clearTimeout(timer);
        }
    }, [settingsLoading, loading, isCompleted, cards.length, settings.hasSeenFsrsTutorial, settings.tutorialDeckId, deckId]);

  const handleCloseFsrsGuide = () => {
        setIsFsrsGuideVisible(false);
        if (!settings.hasSeenFsrsTutorial) {
            updateSettings({ hasSeenFsrsTutorial: true });
        }
    };

  const fsrsCard: FSRSCard | null = useMemo(() => {
        if (!currentCard) return null;
        return {
            due: currentCard.due,
            stability: currentCard.stability,
            difficulty: currentCard.difficulty,
            elapsed_days: currentCard.elapsedDays,
            scheduled_days: currentCard.scheduledDays,
            reps: currentCard.reps,
            lapses: currentCard.lapses,
            state: currentCard.state,
            last_review: currentCard.lastReview,
            learning_steps: currentCard.learningSteps ?? 0
        };
    }, [currentCard]);

  const repeatResult = useMemo(() => {
        if (!fsrsCard) return null;
        return f.repeat(fsrsCard, new Date()) as any;
    }, [f, fsrsCard]);

  const handleRatingPress = async (rating: Rating) => {
        if (!currentCard || !repeatResult) return;
        try {
            const scheduledResult = repeatResult[rating];

            if (currentCard.state === State.New || currentCard.state === State.Learning) {
                scheduledResult.card.lapses = currentCard.lapses;
            }

            const isReschedule = noReschedule !== "true";
            const rawDuration = Date.now() - cardStartTime;
            const reviewDuration = Math.min(Math.max(rawDuration, 0), 60000);

            await submitReviewLocal(db, currentCard, scheduledResult.card, rating, isReschedule, reviewDuration);

            const dueMs = scheduledResult.card.due ? new Date(scheduledResult.card.due).getTime() - Date.now() : 0;
            const diffHrs = Math.round(dueMs / 1000 / 60 / 60);
            const isUnderOneDay = scheduledResult.card.scheduled_days < 1 || diffHrs < 24;

            if (isUnderOneDay) {
                const updatedCard: Card = {
                    ...currentCard,
                    due: new Date(scheduledResult.card.due),
                    stability: scheduledResult.card.stability,
                    difficulty: scheduledResult.card.difficulty,
                    elapsedDays: scheduledResult.card.elapsed_days,
                    scheduledDays: scheduledResult.card.scheduled_days,
                    reps: scheduledResult.card.reps,
                    lapses: scheduledResult.card.lapses,
                    state: scheduledResult.card.state,
                    learningSteps: scheduledResult.card.learning_steps,
                    lastReview: scheduledResult.card.last_review ? new Date(scheduledResult.card.last_review) : undefined
                };

                setCards((prev) => [...prev, updatedCard]);
            }

            setShowAnswer(false);
            setCurrentIndex((prev) => prev + 1);
        } catch (e: any) {
            Alert.alert(t("review.error_save_title"), e.message);
        }
    };

  const renderCardContent = () => {
        if (!currentCard) return null;
        const activeIdx = currentCard.activeClozeIndex || 1;

        if (currentCard.cardType === "Image Occlusion") {
            return (
                <ImageOcclusionCardView
                    payload={currentCard.payload as ImageOcclusionPayload}
                    activeIdx={currentCard.activeClozeIndex || 0}
                    showAnswer={showAnswer}
                />
            );
        }

        const cardRenderers: Record<string, React.ReactNode> = {
            "Question and Answer": (
                <QnaCardView payload={currentCard.payload as QnaPayload} showAnswer={showAnswer} />
            ),
            "Cloze Deletion": (
                <ClozeCardView payload={currentCard.payload as ClozePayload} activeIdx={activeIdx} showAnswer={showAnswer} />
            )
        };

        const currentView = cardRenderers[currentCard.cardType];
        if (!currentView) return null;

        return (
            <ScrollView
                className="flex-1 w-full"
                contentContainerStyle={{ flexGrow: 1, justifyContent: "center" }}
                keyboardShouldPersistTaps="handled"
            >
                {currentView}
            </ScrollView>
        );
    };

  const currentRatings = useMemo(() => {
        if (!repeatResult) return [];
        const now = new Date();
        return [
            { label: t("stats.answer_again"), value: Rating.Again, interval: formatInterval(repeatResult[Rating.Again].card.due, now) },
            { label: t("stats.answer_hard"), value: Rating.Hard, interval: formatInterval(repeatResult[Rating.Hard].card.due, now) },
            { label: t("stats.answer_good"), value: Rating.Good, interval: formatInterval(repeatResult[Rating.Good].card.due, now) },
            { label: t("stats.answer_easy"), value: Rating.Easy, interval: formatInterval(repeatResult[Rating.Easy].card.due, now) }
        ];
    }, [repeatResult, t]);

  const isLeech = Boolean(
        currentCard && currentCard.state === State.Review && currentCard.lapses >= 8
    );

  const sessionProgress = useMemo(() => {
        if (initialTotalCards <= 0) return 0;
        return Math.min(1, Math.max(0, uniqueCardsSeen / initialTotalCards));
    }, [uniqueCardsSeen, initialTotalCards]);
  return (
        <SafeAreaView style={{ flex: 1, backgroundColor: canvasBg }} edges={["bottom", "left", "right"]}>
            <Stack.Screen
                options={{
                    title: isCompleted ? (deckTitle || t("review.completed_title")) : (deckTitle || t("review.title")),
                    headerShadowVisible: false,
                    headerBackTitle: "",
                    headerStyle: {
                        backgroundColor: canvasBg
                    },
                    headerTintColor: primaryText,
                    headerTitleStyle: {
                        fontSize: 17,
                        fontWeight: "700",
                        color: primaryText
                    },
                    headerRight: isCompleted
                        ? () => null
                        : () => (
                            <TouchableOpacity
                                onPress={() => setIsMenuVisible(true)}
                                activeOpacity={0.7}
                                accessibilityRole="button"
                                accessibilityLabel={t("review.card_options")}
                                className="w-12 h-12 -mr-2 items-center justify-center"
                            >
                                <MaterialIcons name="more-vert" size={22} color={primaryText} />
                            </TouchableOpacity>
                        )
                }}
            />

            {loading ? (
                <View className="flex-1 justify-center items-center">
                    <ActivityIndicator size="large" color={highlightColor} />
                </View>
            ) : isCompleted ? (
                <View key="deck-completed-view" className="flex-1 justify-center px-6">
                    <View
                        style={{
                            backgroundColor: controlFill,
                            borderRadius: controlRadius,
                            ...controlShadow.card
                        }}
                        className="p-6"
                    >
                        <Text style={{ color: primaryText }} className="text-lg font-bold">
                            {t("review.completed_title")}
                        </Text>
                        <Text style={{ color: secondaryText }} className="text-base mt-2">
                            {deckTitle
                                ? t("review.completed_msg_named").replace("{deck}", deckTitle)
                                : t("review.completed_msg_default")}
                        </Text>

                        <View className="mt-6 gap-4">
                            <View className="flex-row items-center justify-between">
                                <Text style={{ color: secondaryText }} className="text-sm">{t("review.cards_reviewed")}</Text>
                                <Text style={{ color: primaryText }} className="text-sm font-medium">
                                    {uniqueCardsSeen}
                                </Text>
                            </View>
                            <View className="flex-row items-center justify-between">
                                <Text style={{ color: secondaryText }} className="text-sm">{t("review.queued_today")}</Text>
                                <Text style={{ color: primaryText }} className="text-sm font-medium">
                                    {initialTotalCards}
                                </Text>
                            </View>
                        </View>

                        <TouchableOpacity
                            activeOpacity={0.85}
                            onPress={() => router.replace("/")}
                            style={{ backgroundColor: highlightColor, borderRadius: controlRadius }}
                            className="px-6 py-4 mt-8 items-center"
                        >
                            <Text style={{ color: highlightInk }} className="font-medium text-sm">{t("review.back_to_decks")}</Text>
                        </TouchableOpacity>

                        {deckId && deckId !== "custom_study_deck" && (
                            <View
                                className="mt-4 pt-4"
                                style={{ borderTopWidth: 1, borderTopColor: palette.border[mode] }}
                            >
                                <Text style={{ color: secondaryText }} className="text-xs text-center mb-2.5">
                                    {t("review.custom_study_hint")}
                                </Text>
                                <TouchableOpacity
                                    activeOpacity={0.85}
                                    onPress={() => setIsCustomStudyVisible(true)}
                                    accessibilityRole="button"
                                    style={{
                                        backgroundColor: controlFillRaise,
                                        borderRadius: controlRadius,
                                        ...controlShadow.chip
                                    }}
                                    className="px-5 py-3.5 flex-row items-center justify-center gap-2"
                                >
                                    <MaterialIcons
                                        name="auto-awesome"
                                        size={17}
                                        color={highlightColor}
                                    />
                                    <Text style={{ color: primaryText }} className="font-medium text-sm">
                                        {t("review.custom_study_cta")}
                                    </Text>
                                </TouchableOpacity>
                            </View>
                        )}
                    </View>
                </View>
            ) : currentCard ? (
                <View key="deck-study-view" className="flex-1 min-h-0">
                    <View className="px-6 pt-3 pb-2 flex-row items-center justify-between gap-3">
                        <Text style={{ color: primaryText }} className="text-sm font-medium flex-1" numberOfLines={1}>
                            {t("review.card_progress")
                                .replace("{current}", String(Math.min(uniqueCardsSeen, initialTotalCards || 1)))
                                .replace("{total}", String(initialTotalCards || 1))}
                        </Text>
                        <TouchableOpacity
                            activeOpacity={0.75}
                            onPress={() => setIsFsrsGuideVisible(true)}
                            accessibilityRole="button"
                            accessibilityLabel={t("review.a11y_fsrs_guide")}
                            hitSlop={{ top: 8, bottom: 8, left: 10, right: 10 }}
                            style={{
                                backgroundColor: controlFill,
                                borderRadius: controlRadius,
                                flexShrink: 0
                            }}
                            className="flex-row items-center gap-1.5 px-3 min-h-[32px] justify-center"
                        >
                            <MaterialIcons name="help-outline" size={16} color={secondaryText} />
                            <Text style={{ color: accent }} className="text-xs font-medium" numberOfLines={1}>
                                {t("review.fsrs_guide_btn")}
                            </Text>
                        </TouchableOpacity>
                    </View>
                    <View style={{ height: 3, backgroundColor: palette.surfaceSubtle[mode] }} className="w-full">
                        <View
                            style={{ height: 3, width: `${sessionProgress * 100}%`, backgroundColor: highlightColor }}
                        />
                    </View>

                    <View className="flex-1 min-h-0 px-6 pt-5 pb-6">
                        {isLeech && (
                            <View
                                className="mb-4 shrink-0 px-4 py-3 flex-row items-center gap-2.5"
                                style={{
                                    backgroundColor: controlFillRaise,
                                    borderRadius: controlRadius,
                                    ...controlShadow.chip
                                }}
                            >
                                <MaterialIcons name="warning" size={16} color={palette.warning[mode]} />
                                <Text style={{ color: primaryText }} className="text-sm font-medium flex-1">
                                    {t("review.leech_warning")}
                                </Text>
                            </View>
                        )}

                        <View className="flex-1 min-h-0 w-full">
                            {renderCardContent()}
                        </View>

                        {!showAnswer && (
                            <View className="mt-5 mb-1 shrink-0">
                                <TouchableOpacity
                                    activeOpacity={0.85}
                                    onPress={() => setShowAnswer(true)}
                                    accessibilityRole="button"
                                    accessibilityLabel={t("review.show_answer")}
                                    style={{
                                        backgroundColor: highlightColor,
                                        borderRadius: controlRadius,
                                        ...controlShadow.chip
                                    }}
                                    className="py-4 items-center justify-center"
                                >
                                    <Text style={{ color: highlightInk }} className="font-bold text-lg">
                                        {t("review.show_answer")}
                                    </Text>
                                </TouchableOpacity>
                            </View>
                        )}
                    </View>

                    {showAnswer && (
                        <View
                            className="px-4 pt-4 pb-6"
                            style={{ borderTopWidth: 1, borderTopColor: palette.border[mode] }}
                        >
                            <View className="flex-row gap-2">
                                {currentRatings.map((r) => {
                                    // Grade fills stay on the dark values in both themes: they
                                    // sit on the canvas, and #151A16 reads at 6.6:1 or better
                                    // on every one of them.
                                    const fill =
                                        r.value === Rating.Again
                                            ? palette.danger.dark
                                            : r.value === Rating.Hard
                                            ? palette.warning.dark
                                            : r.value === Rating.Good
                                            ? palette.primary.dark
                                            : palette.accent.dark;
                                    const ink = palette.primary.inkDark;

                                    return (
                                        <TouchableOpacity
                                            key={r.value}
                                            activeOpacity={0.85}
                                            accessibilityRole="button"
                                            accessibilityLabel={t("review.next_in").replace("{label}", r.label).replace("{interval}", r.interval)}
                                            onPress={() => handleRatingPress(r.value)}
                                            style={{
                                                backgroundColor: fill,
                                                borderRadius: controlRadius
                                            }}
                                            className="flex-1 px-1 py-3.5 items-center justify-center"
                                        >
                                            <Text style={{ color: ink }} className="font-medium text-sm">
                                                {r.label}
                                            </Text>
                                            <Text style={{ color: ink }} className="text-xs mt-0.5">
                                                {r.interval}
                                            </Text>
                                        </TouchableOpacity>
                                    );
                                })}
                            </View>
                        </View>
                    )}

                    <Modal
                        visible={isMenuVisible}
                        transparent={true}
                        animationType="fade"
                        onRequestClose={() => setIsMenuVisible(false)}
                    >
                        <TouchableOpacity
                            activeOpacity={1}
                            onPress={() => setIsMenuVisible(false)}
                            className="flex-1 bg-black/50 justify-start items-end pt-16 pr-4"
                        >
                            <View
                                style={{
                                    backgroundColor: controlFill,
                                    borderRadius: controlRadius,
                                    ...controlShadow.card
                                }}
                                className="p-2 w-56"
                            >
                                <Pressable
                                    onPress={() => {
                                        setIsMenuVisible(false);
                                        router.push({
                                            pathname: "/create-card",
                                            params: { deckId, cardId: currentCard.id }
                                        });
                                    }}
                                    style={({ pressed }) => [
                                        {
                                            backgroundColor: pressed ? controlFillRaise : "transparent",
                                            borderRadius: controlRadius
                                        }
                                    ]}
                                    className="flex-row items-center gap-3 px-3 py-3.5"
                                >
                                    <MaterialIcons name="edit" size={18} color={highlightColor} />
                                    <Text style={{ color: primaryText }} className="font-medium text-base">{t("review.edit_card")}</Text>
                                </Pressable>

                                <View style={{ height: 1, backgroundColor: palette.border[mode] }} className="my-1" />

                                <Pressable
                                    onPress={() => {
                                        setIsMenuVisible(false);
                                        setIsCardInfoVisible(true);
                                    }}
                                    style={({ pressed }) => [
                                        {
                                            backgroundColor: pressed ? controlFillRaise : "transparent",
                                            borderRadius: controlRadius
                                        }
                                    ]}
                                    className="flex-row items-center gap-3 px-3 py-3.5"
                                >
                                    <MaterialIcons name="bar-chart" size={18} color={highlightColor} />
                                    <Text style={{ color: primaryText }} className="font-medium text-base">{t("review.show_stats")}</Text>
                                </Pressable>
                            </View>
                        </TouchableOpacity>
                    </Modal>

                    <CardInfoModal
                        visible={isCardInfoVisible}
                        cardId={currentCard ? currentCard.id : null}
                        onClose={() => setIsCardInfoVisible(false)}
                    />
                </View>
            ) : null}
            <FsrsGuideModal
                visible={isFsrsGuideVisible}
                onClose={handleCloseFsrsGuide}
            />
            {deckId && (
                <CustomStudyModals
                    deckId={deckId}
                    deckTitle={deckTitle}
                    visible={isCustomStudyVisible}
                    onClose={() => setIsCustomStudyVisible(false)}
                    navigationMode="replace"
                />
            )}
        </SafeAreaView>
    );
}
