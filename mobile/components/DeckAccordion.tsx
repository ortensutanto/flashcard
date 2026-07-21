import React, { useState } from "react";
import { View, Text, TouchableOpacity } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Deck, Card } from "../types";
import { Link } from "expo-router";

interface DeckAccordionProps {
    deck: Deck;
    cards: Card[];
    onOpenOptions?: (deck: Deck) => void;
}

export const DeckAccordion: React.FC<DeckAccordionProps> = ({ deck, cards, onOpenOptions }) => {
    const [isOpen, setIsOpen] = useState(false);

    const now = new Date();
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    const endOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

    const newCount = cards.filter((c) => c.state === 0).length;
    const learningCount = cards.filter((c) => c.state === 1 || c.state === 3).length;
    const reviewCount = cards.filter((c) => c.state === 2).length;

    const dueTodayCount = cards.filter((c) => {
        const dueTime = new Date(c.due).getTime();
        return dueTime <= endOfDay.getTime();
    }).length;

    const studiedTodayCount = cards.filter((c) => {
        if (!c.lastReview) return false;
        const lastRevTime = new Date(c.lastReview).getTime();
        return lastRevTime >= startOfDay.getTime() && lastRevTime <= endOfDay.getTime();
    }).length;

    const estimatedTimeMin = Math.round((dueTodayCount * 8) / 60);
    const estimatedTimeText = estimatedTimeMin < 1 && dueTodayCount > 0 ? "<1m" : `${estimatedTimeMin}m`;

    return (
        <View className="bg-white rounded-3xl mb-4 border border-gray-100 overflow-hidden shadow-sm">
            <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => setIsOpen(!isOpen)}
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
                            <Text className="text-gray-900 text-base font-black">{dueTodayCount}</Text>
                        </View>
                        <View className="flex-row justify-between items-center py-2.5">
                            <Text className="text-gray-500 text-xs font-bold uppercase tracking-wider">Studied Today</Text>
                            <Text className="text-gray-900 text-base font-black">{studiedTodayCount}</Text>
                        </View>
                        <View className="flex-row justify-between items-center py-2.5">
                            <Text className="text-gray-500 text-xs font-bold uppercase tracking-wider">Estimated Time</Text>
                            <Text className="text-gray-900 text-base font-black">{estimatedTimeText}</Text>
                        </View>
                    </View>

                    <View className="flex-row gap-2">
                        <Link
                            href={{ pathname: "/review", params: { deckId: deck.id, deckTitle: deck.title } }}
                            asChild
                        >
                            <TouchableOpacity className="flex-1 bg-emerald-600 py-3.5 rounded-2xl items-center justify-center flex-row gap-1.5">
                                <Ionicons name="play" size={16} color="white" />
                                <Text className="text-white font-extrabold text-xs">Study</Text>
                            </TouchableOpacity>
                        </Link>

                        <Link
                            href={{ pathname: "/edit-deck", params: { deckId: deck.id } }}
                            asChild
                        >
                            <TouchableOpacity className="flex-1 bg-blue-800 py-3.5 rounded-2xl items-center justify-center flex-row gap-1.5">
                                <Ionicons name="create-outline" size={16} color="white" />
                                <Text className="text-white font-extrabold text-xs">Edit</Text>
                            </TouchableOpacity>
                        </Link>

                        <TouchableOpacity 
                            onPress={() => onOpenOptions ? onOpenOptions(deck) : console.log("Options pressed")} 
                            className="flex-1 bg-gray-100 py-3.5 rounded-2xl items-center justify-center flex-row gap-1.5 border border-gray-200"
                        >
                            <Ionicons name="settings-outline" size={16} color="#374151" />
                            <Text className="text-gray-700 font-extrabold text-xs">Options</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            )}
        </View>
    );
};
