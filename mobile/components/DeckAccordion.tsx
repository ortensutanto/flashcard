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
        <View className="bg-white dark:bg-gray-900 rounded-3xl mb-4 border border-gray-100 dark:border-gray-800 overflow-hidden shadow-xs">
            <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => setIsOpen(!isOpen)}
                onLongPress={handleLongPress}
                delayLongPress={400}
                className="p-5 bg-white dark:bg-gray-900"
            >
                <View className="flex-row justify-between items-center mb-3">
                    <Text className="text-gray-900 dark:text-white text-lg font-black flex-1 pr-2" numberOfLines={1}>
                        {deck.title}
                    </Text>
                    <Ionicons
                        name={isOpen ? "chevron-up" : "chevron-down"}
                        size={22}
                        color={isDark ? "#94a3b8" : "#64748b"}
                    />
                </View>

                <View className="flex-row gap-2">
                    <View className="bg-blue-100/80 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-900 py-1.5 px-3 rounded-2xl items-center flex-1">
                        <Text className="text-blue-950 dark:text-blue-200 text-sm font-black">{newCount}</Text>
                        <Text className="text-blue-700 dark:text-blue-400 text-[9px] font-bold uppercase tracking-wider">New</Text>
                    </View>

                    <View className="bg-amber-100/80 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-900 py-1.5 px-3 rounded-2xl items-center flex-1">
                        <Text className="text-amber-950 dark:text-amber-200 text-sm font-black">{learningCount}</Text>
                        <Text className="text-amber-700 dark:text-amber-400 text-[9px] font-bold uppercase tracking-wider">Learning</Text>
                    </View>

                    <View className="bg-emerald-100/80 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-900 py-1.5 px-3 rounded-2xl items-center flex-1">
                        <Text className="text-emerald-950 dark:text-emerald-200 text-sm font-black">{reviewCount}</Text>
                        <Text className="text-emerald-700 dark:text-emerald-400 text-[9px] font-bold uppercase tracking-wider">Review</Text>
                    </View>
                </View>
            </TouchableOpacity>

            {isOpen && (
                <View className="px-5 pb-5 pt-2 border-t border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900">
                    <View className="bg-gray-50 dark:bg-gray-950 p-4 rounded-2xl border border-gray-100 dark:border-gray-800 mb-4 divide-y divide-gray-200/60 dark:divide-gray-800">
                        <View className="flex-row justify-between items-center py-2.5">
                            <Text className="text-gray-500 dark:text-gray-400 text-xs font-bold uppercase tracking-wider">Due Today</Text>
                            <Text className="text-gray-900 dark:text-white text-base font-black">{dueToday}</Text>
                        </View>
                        <View className="flex-row justify-between items-center py-2.5">
                            <Text className="text-gray-500 dark:text-gray-400 text-xs font-bold uppercase tracking-wider">Studied Today</Text>
                            <Text className="text-gray-900 dark:text-white text-base font-black">{studiedToday}</Text>
                        </View>
                        <View className="flex-row justify-between items-center py-2.5">
                            <Text className="text-gray-500 dark:text-gray-400 text-xs font-bold uppercase tracking-wider">Estimated Time</Text>
                            <Text className="text-gray-900 dark:text-white text-base font-black">{estimatedTimeText}</Text>
                        </View>
                    </View>

                    <View className="flex-row gap-2">
                        <TouchableOpacity 
                            onPress={handlePressStudy} 
                            className="flex-1 bg-emerald-600 py-3.5 rounded-2xl items-center justify-center flex-row gap-1.5"
                        >
                            <Ionicons name="play" size={16} color="white" />
                            <Text className="text-white font-extrabold text-xs">Study</Text>
                        </TouchableOpacity>

                        <Link
                            href={{ pathname: "/edit-deck", params: { deckId: deck.id } }}
                            asChild
                        >
                            <TouchableOpacity className="flex-1 bg-blue-800 py-3.5 rounded-2xl items-center justify-center flex-row gap-1.5">
                                <Ionicons name="create-outline" size={16} color="white" />
                                <Text className="text-white font-extrabold text-xs">Edit</Text>
                            </TouchableOpacity>
                        </Link>

                        <Link
                            href={{ pathname: "/deck-options", params: { deckId: deck.id } }}
                            asChild
                        >
                            <TouchableOpacity 
                                className="flex-1 bg-gray-100 dark:bg-gray-800 py-3.5 rounded-2xl items-center justify-center flex-row gap-1.5 border border-gray-200 dark:border-gray-700"
                            >
                                <Ionicons name="settings-outline" size={16} color={isDark ? "#e2e8f0" : "#374151"} />
                                <Text className="text-gray-700 dark:text-gray-200 font-extrabold text-xs">Options</Text>
                            </TouchableOpacity>
                        </Link>
                    </View>
                </View>
            )}
        </View>
    );
};
