import React, { useState, useEffect } from "react";
import { View, Text, TouchableOpacity, Alert } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useColorScheme } from "nativewind";
import { Deck, Card } from "../types";
import { Link, useRouter } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { getDeckQueueLocal, DeckCounts } from "../db/helpers/queue";
import { deleteDeckLocal } from "../db/helpers/decks";
import { useAppSettings } from "../db/helpers/app-settings-context";

interface DeckAccordionProps {
    deck: Deck;
    cards: Card[];
    onOpenOptions?: (deck: Deck) => void;
    onDeleteDeck?: () => void;
}

export const DeckAccordion: React.FC<DeckAccordionProps> = ({ deck, cards, onOpenOptions, onDeleteDeck }) => {
    const [isOpen, setIsOpen] = useState(false);
    const db = useSQLiteContext();
    const router = useRouter();
    const { settings } = useAppSettings();
    const { colorScheme } = useColorScheme();
    const isDark = colorScheme === "dark";

    const [counts, setCounts] = useState<DeckCounts>({
        newCount: 0,
        learningCount: 0,
        reviewCount: 0,
        dueToday: 0,
        studiedToday: 0,
        estimatedTimeSeconds: 0
    });

    useEffect(() => {
        let isMounted = true;
        getDeckQueueLocal(db, deck.id, { dayCutoffHours: settings.dayCutoffHours })
            .then((res) => {
                if (isMounted) {
                    setCounts(res.counts);
                }
            })
            .catch(() => {});
        return () => {
            isMounted = false;
        };
    }, [deck.id, cards, db, settings.dayCutoffHours]);

    const { newCount, learningCount, reviewCount, dueToday, studiedToday, estimatedTimeSeconds } = counts;
    const estimatedTimeMin = Math.round(estimatedTimeSeconds / 60);
    const estimatedTimeText = estimatedTimeMin < 1 && dueToday > 0 ? "<1m" : `${estimatedTimeMin}m`;

    const handlePressStudy = () => {
        if (dueToday === 0) {
            Alert.alert(
                "Daily Study Completed",
                "You have finished today's scheduled study for this deck! If you want to study outside the schedule, please use Custom Study."
            );
            return;
        }
        router.push({ pathname: "/review", params: { deckId: deck.id, deckTitle: deck.title } });
    };

    const handleLongPress = () => {
        Alert.alert(
            `Delete "${deck.title}"?`,
            "Are you sure you want to delete this deck and all cards inside it? This action cannot be undone.",
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Delete Deck",
                    style: "destructive",
                    onPress: async () => {
                        try {
                            await deleteDeckLocal(db, deck.id);
                            if (onDeleteDeck) {
                                onDeleteDeck();
                            }
                        } catch (e) {
                            Alert.alert("Error", "Failed to delete deck.");
                        }
                    }
                }
            ]
        );
    };

    return (
        <View className="bg-white dark:bg-gray-900 rounded-xl mb-4 border border-gray-200 dark:border-gray-700 overflow-hidden">
            <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => setIsOpen(!isOpen)}
                onLongPress={handleLongPress}
                delayLongPress={400}
                accessibilityRole="button"
                accessibilityState={{ expanded: isOpen }}
                accessibilityHint="Long press to delete this deck"
                className="p-5 bg-white dark:bg-gray-900"
            >
                <View className="flex-row justify-between items-center">
                    <Text className="text-gray-800 dark:text-gray-100 text-lg font-bold flex-1 pr-3" numberOfLines={1}>
                        {deck.title}
                    </Text>
                    <Ionicons
                        name={isOpen ? "chevron-up" : "chevron-down"}
                        size={20}
                        color={isDark ? "#B4ACBE" : "#8E8496"}
                    />
                </View>

                <View className="flex-row gap-2 mt-4">
                    <View className="flex-1 items-center py-2.5 px-2 rounded-lg bg-primary-100/80 dark:bg-primary-950/60 border border-primary-200 dark:border-primary-900">
                        <Text className="text-primary-950 dark:text-primary-200 text-base font-bold">{newCount}</Text>
                        <Text className="text-primary-700 dark:text-primary-400 text-xs font-bold uppercase tracking-wide mt-0.5">New</Text>
                    </View>

                    <View className="flex-1 items-center py-2.5 px-2 rounded-lg bg-amber-100/80 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-900">
                        <Text className="text-amber-950 dark:text-amber-200 text-base font-bold">{learningCount}</Text>
                        <Text className="text-amber-700 dark:text-amber-400 text-xs font-bold uppercase tracking-wide mt-0.5">Learning</Text>
                    </View>

                    <View className="flex-1 items-center py-2.5 px-2 rounded-lg bg-review-soft dark:bg-review-softDark border border-review-border dark:border-review-borderDark">
                        <Text className="text-review-text dark:text-review-textDark text-base font-bold">{reviewCount}</Text>
                        <Text className="text-review-text dark:text-review-textDark text-xs font-bold uppercase tracking-wide mt-0.5">Review</Text>
                    </View>
                </View>
            </TouchableOpacity>

            {isOpen && (
                <View className="px-5 pb-5 pt-4 border-t border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900">
                    <View className="mb-5">
                        <View className="flex-row justify-between items-center">
                            <Text className="text-base text-gray-500 dark:text-gray-400">Due today</Text>
                            <Text className="text-base font-bold text-gray-800 dark:text-gray-100">{dueToday}</Text>
                        </View>
                        <View className="flex-row justify-between items-center mt-4">
                            <Text className="text-base text-gray-500 dark:text-gray-400">Studied today</Text>
                            <Text className="text-base font-bold text-gray-800 dark:text-gray-100">{studiedToday}</Text>
                        </View>
                        <View className="flex-row justify-between items-center mt-4">
                            <Text className="text-base text-gray-500 dark:text-gray-400">Estimated time</Text>
                            <Text className="text-base font-bold text-gray-800 dark:text-gray-100">{estimatedTimeText}</Text>
                        </View>
                    </View>

                    <View className="flex-row gap-2">
                        <TouchableOpacity
                            activeOpacity={0.85}
                            onPress={handlePressStudy}
                            accessibilityRole="button"
                            className="flex-1 bg-primary-800 py-3.5 rounded-xl items-center justify-center flex-row gap-1.5"
                        >
                            <Ionicons name="play" size={16} color="white" />
                            <Text className="text-white font-bold text-base">Study</Text>
                        </TouchableOpacity>

                        <Link
                            href={{ pathname: "/edit-deck", params: { deckId: deck.id } }}
                            asChild
                        >
                            <TouchableOpacity
                                activeOpacity={0.85}
                                accessibilityRole="button"
                                className="flex-1 bg-gray-100 dark:bg-gray-800 py-3.5 rounded-xl items-center justify-center flex-row gap-1.5 border border-gray-200 dark:border-gray-700"
                            >
                                <Ionicons name="create-outline" size={16} color={isDark ? "#DCD3E4" : "#544A5E"} />
                                <Text className="text-gray-700 dark:text-gray-200 font-bold text-base">Edit</Text>
                            </TouchableOpacity>
                        </Link>

                        <Link
                            href={{ pathname: "/deck-options", params: { deckId: deck.id } }}
                            asChild
                        >
                            <TouchableOpacity
                                activeOpacity={0.85}
                                accessibilityRole="button"
                                className="flex-1 bg-gray-100 dark:bg-gray-800 py-3.5 rounded-xl items-center justify-center flex-row gap-1.5 border border-gray-200 dark:border-gray-700"
                            >
                                <Ionicons name="settings-outline" size={16} color={isDark ? "#DCD3E4" : "#544A5E"} />
                                <Text className="text-gray-700 dark:text-gray-200 font-bold text-base">Options</Text>
                            </TouchableOpacity>
                        </Link>
                    </View>
                </View>
            )}
        </View>
    );
};
