import React, { useEffect, useState, useMemo, useCallback } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  Pressable,
  ScrollView,
  Dimensions,
  Image,
  StyleSheet,
  ActivityIndicator,
  Alert,
  AppState,
  Modal
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Stack, useLocalSearchParams, useRouter, useFocusEffect } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useColorScheme } from "nativewind";
import Ionicons from "@expo/vector-icons/Ionicons";
import Svg, { Polygon, Rect } from "react-native-svg";
import { fsrs, Rating, State, Card as FSRSCard } from "ts-fsrs";
import { Card, CardMode, QnaPayload, ClozePayload, ImageOcclusionPayload } from "../types";
import { getCardsLocal } from "../db/helpers/cards";
import { getDeckQueueLocal } from "../db/helpers/queue";
import { submitReviewLocal } from "../db/helpers/reviews";
import { EnrichedMarkdownText } from "react-native-enriched-markdown";
import { QnaCardView, ClozeCardView, ImageOcclusionCardView } from "../components/CardViewers";
import { CardInfoModal } from "../components/CardInfoModal";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import { useAppSettings } from "../db/helpers/app-settings-context";
import { useSync } from "../hooks/useSync";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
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
  const { deckId, deckTitle, noReschedule } = useLocalSearchParams<{ deckId: string; deckTitle: string; noReschedule?: string }>();
  const db = useSQLiteContext();
  const { settings } = useAppSettings();
  const { triggerAutoSync } = useSync();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === "dark";

  const [cards, setCards] = useState<Card[]>([]);
  const [initialTotalCards, setInitialTotalCards] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showAnswer, setShowAnswer] = useState(false);
  const [cardStartTime, setCardStartTime] = useState<number>(Date.now());
  const [isMenuVisible, setIsMenuVisible] = useState(false);
  const [isCardInfoVisible, setIsCardInfoVisible] = useState(false);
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
        try {
          if (deckId) {
            const res = await getDeckQueueLocal(db, deckId, {
              dayCutoffHours: settings.dayCutoffHours,
              cardSortOrder: settings.cardSortOrder
            });
            if (res.queue.length === 0) {
              if (deckId === "custom_study_deck") {
                Alert.alert(
                  "No Cards Available",
                  "There are no cards in this deck that fit the selected custom study criteria.",
                  [{ text: "OK", onPress: () => router.back() }]
                );
              } else {
                Alert.alert(
                  "Daily Study Completed",
                  "You have finished today's scheduled study for this deck! If you want to study outside the schedule, please use Custom Study.",
                  [{ text: "OK", onPress: () => router.back() }]
                );
              }
              return;
            }
            setCards(res.queue);
            setInitialTotalCards(res.queue.length);
            setCurrentIndex(0);
          }
        } catch (e) {
          Alert.alert("Error", "Failed to load cards for study.");
        } finally {
          setLoading(false);
        }
      }
      loadCards();
    }, [db, deckId, deckTitle, settings.dayCutoffHours, settings.cardSortOrder])
  );

  const uniqueCardsSeen = useMemo(() => {
    const slice = cards.slice(0, currentIndex + 1);
    return new Set(slice.map((c) => c.id)).size;
  }, [cards, currentIndex]);

    const isCompleted = !loading && (cards.length === 0 || currentIndex >= cards.length);
    const currentCard = !isCompleted && cards.length > 0 ? cards[currentIndex] : null;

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
            Alert.alert("Error Saving Review", e.message);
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
            <ScrollView className="flex-1 w-full" contentContainerStyle={{ flexGrow: 1, justifyContent: "center" }}>
                {currentView}
            </ScrollView>
        );
    };

    const currentRatings = useMemo(() => {
        if (!repeatResult) return [];
        const now = new Date();
        return [
            { label: "Again", value: Rating.Again, color: "bg-rose-500", interval: formatInterval(repeatResult[Rating.Again].card.due, now) },
            { label: "Hard", value: Rating.Hard, color: "bg-amber-500", interval: formatInterval(repeatResult[Rating.Hard].card.due, now) },
            { label: "Good", value: Rating.Good, color: "bg-blue-600", interval: formatInterval(repeatResult[Rating.Good].card.due, now) },
            { label: "Easy", value: Rating.Easy, color: "bg-emerald-600", interval: formatInterval(repeatResult[Rating.Easy].card.due, now) }
        ];
    }, [repeatResult]);

    const isLeech = Boolean(
        currentCard && currentCard.state === State.Review && currentCard.lapses >= 8
    );

    return (
        <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950" edges={["bottom", "left", "right"]}>
            <Stack.Screen
                options={{
                    title: isCompleted ? (deckTitle || "Deck Completed") : (deckTitle || "Study"),
                    headerRight: isCompleted
                        ? () => null
                        : () => (
                            <TouchableOpacity
                                onPress={() => setIsMenuVisible(true)}
                                className="p-1"
                            >
                                <Ionicons name="ellipsis-vertical" size={22} color={isDark ? "#94a3b8" : "black"} />
                            </TouchableOpacity>
                        )
                }}
            />

            {loading ? (
                <View className="flex-1 justify-center items-center bg-gray-50 dark:bg-gray-950">
                    <ActivityIndicator size="large" color="#1e40af" />
                </View>
            ) : isCompleted ? (
                <View key="deck-completed-view" className="flex-1 justify-center items-center px-6">
                    <View className="items-center bg-white dark:bg-gray-900 p-8 rounded-3xl border border-gray-100 dark:border-gray-800 shadow-xl">
                        <Ionicons name="checkmark-done-circle" size={80} color="#10b981" />
                        <Text className="text-blue-900 dark:text-white text-2xl font-black mt-4 text-center">
                            Deck Completed!
                        </Text>
                        <Text className="text-gray-400 dark:text-gray-400 text-sm text-center mt-2 max-w-[240px]">
                            You have reviewed all cards in this deck. Great job!
                        </Text>
                        <TouchableOpacity
                            onPress={() => router.replace("/")}
                            className="bg-blue-800 px-8 py-3.5 rounded-2xl mt-6 shadow-sm"
                        >
                            <Text className="text-white font-extrabold">Back to Decks</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            ) : currentCard ? (
                <View key="deck-study-view" className="flex-1">
                    <View className="px-6 py-4 flex-row justify-between items-center bg-white dark:bg-gray-900 border-b border-gray-100 dark:border-gray-800">
                        <Text className="text-gray-400 dark:text-gray-500 text-xs font-bold">
                            CARD {Math.min(uniqueCardsSeen, initialTotalCards || 1)} OF {initialTotalCards || 1}
                        </Text>
                        <View className="px-2 py-0.5 bg-blue-50 dark:bg-blue-950/60 rounded-lg">
                            <Text className="text-blue-800 dark:text-blue-300 text-[10px] font-black uppercase tracking-wider">
                                {currentCard.cardType}
                            </Text>
                        </View>
                    </View>

                    <View className="flex-1 px-6 pt-4 pb-24 justify-center">
                        {isLeech && (
                            <View className="mb-4 px-4 py-3 bg-amber-50 dark:bg-amber-950/40 rounded-2xl border border-amber-200 dark:border-amber-900 flex-row items-center gap-3">
                                <Ionicons name="warning" size={24} color="#f59e0b" />
                                <Text className="text-amber-900 dark:text-amber-200 font-extrabold text-xs flex-1">
                                    Recommend change as flashcard constantly failed
                                </Text>
                            </View>
                        )}

                        <View className="bg-white dark:bg-gray-900 rounded-3xl p-6 border border-gray-100 dark:border-gray-800 flex-1 justify-center items-center">
                            {renderCardContent()}

                            {!showAnswer && (
                                <TouchableOpacity
                                    activeOpacity={0.8}
                                    onPress={() => setShowAnswer(true)}
                                    className="bg-cyan-300 dark:bg-cyan-400 border border-cyan-400 dark:border-cyan-500 px-10 py-4 rounded-full mt-6 items-center justify-center shadow-xs"
                                >
                                    <Text className="text-blue-950 font-black text-base uppercase tracking-wider">
                                        Show Answer
                                    </Text>
                                </TouchableOpacity>
                            )}
                        </View>
                    </View>

                    {showAnswer && (
                        <View className="absolute bottom-0 left-0 right-0 bg-white dark:bg-gray-900 border-t border-gray-200 dark:border-gray-800 px-4 py-5 flex-row gap-2 justify-between items-center shadow-lg">
                            {currentRatings.map((r) => (
                                <TouchableOpacity
                                    key={r.label}
                                    activeOpacity={0.85}
                                    onPress={() => handleRatingPress(r.value)}
                                    className={`flex-1 py-3.5 rounded-2xl items-center justify-center ${r.color}`}
                                >
                                    <Text className="text-white font-extrabold text-sm tracking-wide">
                                        {r.label}
                                    </Text>
                                    <Text className="text-white font-bold text-[10px] mt-0.5">
                                        {r.interval}
                                    </Text>
                                </TouchableOpacity>
                            ))}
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
                            className="flex-1 bg-black/40 justify-start items-end pt-14 pr-4"
                        >
                            <View className="bg-white dark:bg-gray-900 rounded-2xl p-2 w-48 border border-gray-100 dark:border-gray-800 shadow-xl">
                                <Pressable
                                    onPress={() => {
                                        setIsMenuVisible(false);
                                        router.push({
                                            pathname: "/create-card",
                                            params: { deckId, cardId: currentCard.id }
                                        });
                                    }}
                                    className="flex-row items-center gap-3 px-3 py-3 rounded-xl active:bg-gray-100 dark:active:bg-gray-800"
                                >
                                    <Ionicons name="pencil" size={18} color={isDark ? "#60a5fa" : "#1e40af"} />
                                    <Text className="text-gray-900 dark:text-white font-bold text-sm">Edit Card</Text>
                                </Pressable>

                                <View className="h-[1px] bg-gray-100 dark:bg-gray-800 my-1" />

                                <Pressable
                                    onPress={() => {
                                        setIsMenuVisible(false);
                                        setIsCardInfoVisible(true);
                                    }}
                                    className="flex-row items-center gap-3 px-3 py-3 rounded-xl active:bg-gray-100 dark:active:bg-gray-800"
                                >
                                    <Ionicons name="stats-chart" size={18} color={isDark ? "#60a5fa" : "#1e40af"} />
                                    <Text className="text-gray-900 dark:text-white font-bold text-sm">Show Stats</Text>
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
        </SafeAreaView>
    );
}
