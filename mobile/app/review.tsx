import React, { useEffect, useState, useMemo } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Dimensions,
  Image,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Stack, useLocalSearchParams, Link, useNavigation } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import Ionicons from "@expo/vector-icons/Ionicons";
import Svg, { Polygon } from "react-native-svg";
import { fsrs, Rating, Card as FSRSCard } from "ts-fsrs";
import { Card, CardMode, QnaPayload, ClozePayload, ImageOcclusionPayload } from "../types";
import { getCardsLocal } from "../db/helpers/cards";
import { submitReviewLocal } from "../db/helpers/reviews";
import { EnrichedMarkdownText } from "react-native-enriched-markdown";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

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

const QnaCardView = ({ payload, showAnswer }: { payload: QnaPayload; showAnswer: boolean }) => (
    <>
        <Text className="text-gray-400 text-[10px] uppercase font-bold text-center tracking-wider mb-2">
            Question
        </Text>
        <View className="px-4 mb-8 items-center">
            <EnrichedMarkdownText markdown={payload.front} />
        </View>

        {showAnswer && (
            <View className="w-full">
                <View className="h-[1px] bg-gray-200 my-6 w-5/6 self-center" />
                <Text className="text-gray-400 text-[10px] uppercase font-bold text-center tracking-wider mb-2">
                    Answer
                </Text>
                <View className="px-4 items-center">
                    <EnrichedMarkdownText markdown={payload.back} />
                </View>
            </View>
        )}
    </>
);

const ClozeCardView = ({ payload, activeIdx, showAnswer }: { payload: ClozePayload; activeIdx: number; showAnswer: boolean }) => {
    const displayMarkdown = useMemo(() => {
        return payload.text.replace(/\{\{c(\d+)::(.*?)\}\}/g, (match, num, val) => {
            if (parseInt(num, 10) === activeIdx) {
                return showAnswer ? `**${val}**` : "**[...]**";
            }
            return val;
        });
    }, [payload.text, activeIdx, showAnswer]);

    return (
        <>
            <Text className="text-gray-400 text-[10px] uppercase font-bold text-center tracking-wider mb-4">
                Cloze Deletion
            </Text>
            <View className="px-4 items-center">
                <EnrichedMarkdownText markdown={displayMarkdown} />
            </View>
        </>
    );
};

const ImageOcclusionCardView = ({ payload, activeIdx, showAnswer }: { payload: ImageOcclusionPayload; activeIdx: number; showAnswer: boolean }) => {
    const aspectRatio = payload.imageWidth / payload.imageHeight;

    return (
        <View className="flex-1 w-full justify-center items-center">
            <Text className="text-gray-400 text-[10px] uppercase font-bold tracking-wider mb-2">
                Image Occlusion
            </Text>
            <View style={{ width: "100%", aspectRatio }} className="bg-black rounded-3xl overflow-hidden relative border border-gray-100">
                <Image
                    source={{ uri: payload.imageUri }}
                    style={StyleSheet.absoluteFill}
                    resizeMode="contain"
                />
                <View style={StyleSheet.absoluteFill}>
                    <Svg
                        width="100%"
                        height="100%"
                        viewBox={`0 0 ${payload.imageWidth} ${payload.imageHeight}`}
                        preserveAspectRatio="xMidYMid meet"
                    >
                        {payload.boxes.map((box, idx) => {
                            const isQuestioned = idx === activeIdx;

                            let boxFill = "rgba(234, 179, 8, 0.5)";
                            let boxStroke = "#eab308";

                            if (isQuestioned) {
                                if (showAnswer) {
                                    boxFill = "rgba(16, 185, 129, 0.3)";
                                    boxStroke = "#10b981";
                                } else {
                                    boxFill = "rgba(239, 68, 68, 0.72)";
                                    boxStroke = "#ef4444";
                                }
                            }

                            if (box.label && box.label.includes(",")) {
                                return (
                                    <Polygon
                                        key={box.id}
                                        points={box.label}
                                        fill={boxFill}
                                        stroke={boxStroke}
                                        strokeWidth="3.5"
                                    />
                                );
                            }
                            return null;
                        })}
                    </Svg>
                </View>
            </View>
        </View>
    );
};

export default function ReviewScreen() {
  const { deckId, deckTitle } = useLocalSearchParams<{ deckId: string; deckTitle: string }>();
  const db = useSQLiteContext();
  const f = fsrs();

  const [cards, setCards] = useState<Card[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showAnswer, setShowAnswer] = useState(false);
  const navigation = useNavigation();

  useEffect(() => {
    navigation.setOptions({
      title: deckTitle || "Study",
    });
  }, [navigation, deckTitle]);

  useEffect(() => {
    async function loadCards() {
      try {
        const allCards = await getCardsLocal(db);
        const deckCards = allCards.filter(
          (c) => c.deckId === deckId || c.deckId === deckTitle
        );
        
        deckCards.sort((a, b) => a.due.getTime() - b.due.getTime());
        setCards(deckCards);
      } catch (e) {
        Alert.alert("Error", "Failed to load cards for study.");
      } finally {
        setLoading(false);
      }
    }
    loadCards();
  }, [db, deckId, deckTitle]);

  if (loading) {
    return (
      <View className="flex-1 justify-center items-center bg-gray-50">
        <ActivityIndicator size="large" color="#1e40af" />
      </View>
    );
  }

  if (cards.length === 0 || currentIndex >= cards.length) {
    return (
      <SafeAreaView className="flex-1 bg-gray-50 justify-center items-center px-6">
        <View className="items-center bg-white p-8 rounded-3xl border border-gray-100">
          <Ionicons name="checkmark-done-circle" size={80} color="#10b981" />
          <Text className="text-blue-900 text-2xl font-black mt-4 text-center">
            Deck Completed!
          </Text>
          <Text className="text-gray-400 text-sm text-center mt-2 max-w-[240px]">
            You have reviewed all cards in this deck. Great job!
          </Text>
          <Link href="/">
            <TouchableOpacity
              className="bg-blue-800 px-8 py-3.5 rounded-2xl mt-6"
            >
              <Text className="text-white font-extrabold">Back to Decks</Text>
            </TouchableOpacity>
          </Link>
        </View>
      </SafeAreaView>
    );
  }

  const currentCard = cards[currentIndex];

  const fsrsCard: FSRSCard = {
    due: currentCard.due,
    stability: currentCard.stability,
    difficulty: currentCard.difficulty,
    elapsed_days: currentCard.elapsedDays,
    scheduled_days: currentCard.scheduledDays,
    reps: currentCard.reps,
    lapses: currentCard.lapses,
    state: currentCard.state,
    last_review: currentCard.lastReview,
    learning_steps: 0,
  };

  const repeatResult = f.repeat(fsrsCard, new Date()) as any;

  const handleRatingPress = async (rating: Rating) => {
    try {
      const scheduledResult = repeatResult[rating];
      await submitReviewLocal(db, currentCard, scheduledResult.card, rating);

      setShowAnswer(false);
      setCurrentIndex(currentIndex + 1);
    } catch (e: any) {
      Alert.alert("Error Saving Review", e.message);
    }
  };

  const renderCardContent = () => {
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

  const currentRatings = [
    { label: "Again", value: Rating.Again, color: "bg-rose-500", interval: formatInterval(repeatResult[Rating.Again].card.due, new Date()) },
    { label: "Hard", value: Rating.Hard, color: "bg-amber-500", interval: formatInterval(repeatResult[Rating.Hard].card.due, new Date()) },
    { label: "Good", value: Rating.Good, color: "bg-blue-600", interval: formatInterval(repeatResult[Rating.Good].card.due, new Date()) },
    { label: "Easy", value: Rating.Easy, color: "bg-emerald-600", interval: formatInterval(repeatResult[Rating.Easy].card.due, new Date()) }
  ];

  return (
    <SafeAreaView className="flex-1 bg-gray-50" edges={["bottom", "left", "right"]}>

      {/* Progress Header */}
      <View className="px-6 py-4 flex-row justify-between items-center bg-white border-b border-gray-100">
        <Text className="text-gray-400 text-xs font-bold">
          CARD {currentIndex + 1} OF {cards.length}
        </Text>
        <View className="px-2 py-0.5 bg-blue-50 rounded-lg">
          <Text className="text-blue-800 text-[10px] font-black uppercase tracking-wider">
            {currentCard.cardType}
          </Text>
        </View>
      </View>

      {/* Interactive Card Board */}
      <View className="flex-1 px-6 pt-6 pb-24 justify-center">
        <View className="bg-white rounded-3xl p-6 border border-gray-100 flex-1 justify-center items-center">
          {renderCardContent()}

          {/* Oval Show Answer Button */}
          {!showAnswer && (
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => setShowAnswer(true)}
              className="bg-[#98FDFF] border border-[#68e0e2] px-10 py-4 rounded-full mt-6 items-center justify-center"
            >
              <Text className="text-blue-950 font-black text-base uppercase tracking-wider">
                Show Answer
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* FSRS Performance Buttons at the bottom */}
      {showAnswer && (
        <View className="absolute bottom-0 left-0 right-0 bg-white border-t border-gray-200 px-4 py-5 flex-row gap-2 justify-between items-center">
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
    </SafeAreaView>
  );
}
