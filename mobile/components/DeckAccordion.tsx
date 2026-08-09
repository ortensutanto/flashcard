import React, { useState, useEffect } from "react";
import { View, Text, TouchableOpacity, Alert } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Deck, Card } from "../types";
import { Link, useRouter } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { getDeckQueueLocal, DeckCounts } from "../db/helpers/queue";
import { deleteDeckLocal } from "../db/helpers/decks";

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
        getDeckQueueLocal(db, deck.id)
            .then((res) => {
                if (isMounted) {
                    setCounts(res.counts);
                }
            })
            .catch(() => {});
        return () => {
            isMounted = false;
        };
    }, [deck.id, cards, db]);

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
        <View className="bg-white rounded-3xl mb-4 border border-gray-100 overflow-hidden shadow-sm">
            <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => setIsOpen(!isOpen)}
                onLongPress={handleLongPress}
                delayLongPress={400}
                className="p-5 bg-white"
            >
                <View className="flex-row justify-between items-center mb-3">
                    <Text className="text-gray-900 text-lg font-black flex-1 pr-2" numberOfLines={1}>
                        {deck.title}
                    </Text>
                    <Ionicons
                        name={isOpen ? "chevron-up" : "chevron-down"}
                        size={22}
                        color="#64748b"
                    />
                </View>

                <View className="flex-row gap-2">
                    <View className="bg-blue-100/80 border border-blue-200 py-1.5 px-3 rounded-2xl items-center flex-1">
                        <Text className="text-blue-950 text-sm font-black">{newCount}</Text>
                        <Text className="text-blue-700 text-[9px] font-bold uppercase tracking-wider">New</Text>
                    </View>

                    <View className="bg-amber-100/80 border border-amber-200 py-1.5 px-3 rounded-2xl items-center flex-1">
                        <Text className="text-amber-950 text-sm font-black">{learningCount}</Text>
                        <Text className="text-amber-700 text-[9px] font-bold uppercase tracking-wider">Learning</Text>
                    </View>

                    <View className="bg-emerald-100/80 border border-emerald-200 py-1.5 px-3 rounded-2xl items-center flex-1">
                        <Text className="text-emerald-950 text-sm font-black">{reviewCount}</Text>
                        <Text className="text-emerald-700 text-[9px] font-bold uppercase tracking-wider">Review</Text>
                    </View>
                </View>
            </TouchableOpacity>

            {isOpen && (
                <View className="px-5 pb-5 pt-2 border-t border-gray-100 bg-white">
                    <View className="bg-gray-50 p-4 rounded-2xl border border-gray-100 mb-4 divide-y divide-gray-200/60">
                        <View className="flex-row justify-between items-center py-2.5">
                            <Text className="text-gray-500 text-xs font-bold uppercase tracking-wider">Due Today</Text>
                            <Text className="text-gray-900 text-base font-black">{dueToday}</Text>
                        </View>
                        <View className="flex-row justify-between items-center py-2.5">
                            <Text className="text-gray-500 text-xs font-bold uppercase tracking-wider">Studied Today</Text>
                            <Text className="text-gray-900 text-base font-black">{studiedToday}</Text>
                        </View>
                        <View className="flex-row justify-between items-center py-2.5">
                            <Text className="text-gray-500 text-xs font-bold uppercase tracking-wider">Estimated Time</Text>
                            <Text className="text-gray-900 text-base font-black">{estimatedTimeText}</Text>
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
                                className="flex-1 bg-gray-100 py-3.5 rounded-2xl items-center justify-center flex-row gap-1.5 border border-gray-200"
                            >
                                <Ionicons name="settings-outline" size={16} color="#374151" />
                                <Text className="text-gray-700 font-extrabold text-xs">Options</Text>
                            </TouchableOpacity>
                        </Link>
                    </View>
                </View>
            )}
        </View>
    );
};
