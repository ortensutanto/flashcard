import React, { useState, useEffect, useCallback } from "react";
import { View, Text, TouchableOpacity, Alert } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useColorScheme } from "nativewind";
import { Deck, Card } from "../types";
import { useRouter } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { getDeckQueueLocal, DeckCounts } from "../db/helpers/queue";
import { deleteDeckLocal } from "../db/helpers/decks";
import { useAppSettings } from "../db/helpers/app-settings-context";
import { palette } from "../constants/theme";
import { CustomStudyModals } from "./CustomStudyModals";

interface DeckAccordionProps {
    deck: Deck;
    cards: Card[];
    onOpenOptions?: (deck: Deck) => void;
    onDeleteDeck?: () => void;
}

export const DeckAccordion: React.FC<DeckAccordionProps> = ({ deck, cards, onDeleteDeck }) => {
    const [isOpen, setIsOpen] = useState(false);
    const [isCustomStudyVisible, setIsCustomStudyVisible] = useState(false);
    const db = useSQLiteContext();
    const router = useRouter();
    const { settings, t } = useAppSettings();
    const { colorScheme } = useColorScheme();
    const isDark = colorScheme === "dark";
    const mode = isDark ? "dark" : "light";

    const [counts, setCounts] = useState<DeckCounts>({
        newCount: 0,
        learningCount: 0,
        reviewCount: 0,
        dueToday: 0,
        studiedToday: 0,
        estimatedTimeSeconds: 0
    });

    const refreshCounts = useCallback(() => {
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
    }, [deck.id, db, settings.dayCutoffHours]);

    useEffect(() => {
        return refreshCounts();
    }, [refreshCounts, cards]);

    const { newCount, learningCount, reviewCount, dueToday, studiedToday, estimatedTimeSeconds } = counts;
    const estimatedTimeMin = Math.round(estimatedTimeSeconds / 60);
    const estimatedTimeText = estimatedTimeMin < 1 && dueToday > 0 ? "<1m" : `${estimatedTimeMin}m`;

    const stateItems = [
        { id: "new", label: t("deck_card.new"), count: newCount, colors: palette.cardState.new },
        { id: "learning", label: t("deck_card.learning"), count: learningCount, colors: palette.cardState.learning },
        { id: "review", label: t("deck_card.review"), count: reviewCount, colors: palette.cardState.review }
    ];

    const handlePressPrimaryStudy = () => {
        if (dueToday === 0) {
            setIsCustomStudyVisible(true);
            return;
        }
        router.push({ pathname: "/review", params: { deckId: deck.id, deckTitle: deck.title } });
    };

    const handleLongPress = () => {
        Alert.alert(
            t("deck_card.delete_title").replace("{title}", deck.title),
            t("deck_card.delete_msg"),
            [
                { text: t("deck_card.cancel"), style: "cancel" },
                {
                    text: t("deck_card.delete_confirm"),
                    style: "destructive",
                    onPress: async () => {
                        try {
                            await deleteDeckLocal(db, deck.id);
                            if (onDeleteDeck) {
                                onDeleteDeck();
                            }
                        } catch {
                            Alert.alert(t("deck_card.error_title"), t("deck_card.delete_error"));
                        }
                    }
                }
            ]
        );
    };

    return (
        <>
            <View className="bg-white dark:bg-gray-900 rounded-xl mb-4 border border-gray-200 dark:border-gray-700 overflow-hidden">
                <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={() => setIsOpen(!isOpen)}
                    onLongPress={handleLongPress}
                    delayLongPress={400}
                    accessibilityRole="button"
                    accessibilityState={{ expanded: isOpen }}
                    accessibilityHint={t("deck_card.a11y_delete_hint")}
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

                    <View className="flex-row gap-2.5 mt-4">
                        {stateItems.map((item) => (
                            <View
                                key={item.id}
                                style={{
                                    backgroundColor: item.colors.bg[mode],
                                    borderColor: item.colors.border[mode],
                                    borderWidth: 1
                                }}
                                className="flex-1 flex-row rounded-lg overflow-hidden"
                            >
                                <View style={{ width: 3.5, backgroundColor: item.colors.accent[mode] }} />
                                <View className="flex-1 py-2 pl-2.5 pr-2">
                                    <Text
                                        style={{ color: item.colors.num[mode] }}
                                        className="text-base font-bold"
                                    >
                                        {item.count}
                                    </Text>
                                    <Text
                                        numberOfLines={1}
                                        style={{ color: item.colors.label[mode] }}
                                        className="text-xs font-medium mt-0.5"
                                    >
                                        {item.label}
                                    </Text>
                                </View>
                            </View>
                        ))}
                    </View>
                </TouchableOpacity>

                {isOpen && (
                    <View className="px-5 pb-5 pt-4 border-t border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900">
                        <View className="mb-5">
                            <View className="flex-row justify-between items-center">
                                <Text className="text-base text-gray-500 dark:text-gray-400">
                                    {t("deck_card.due_today")}
                                </Text>
                                <Text className="text-base font-bold text-gray-800 dark:text-gray-100">
                                    {dueToday}
                                </Text>
                            </View>
                            <View className="flex-row justify-between items-center mt-4">
                                <Text className="text-base text-gray-500 dark:text-gray-400">
                                    {t("deck_card.studied_today")}
                                </Text>
                                <Text className="text-base font-bold text-gray-800 dark:text-gray-100">
                                    {studiedToday}
                                </Text>
                            </View>
                            <View className="flex-row justify-between items-center mt-4">
                                <Text className="text-base text-gray-500 dark:text-gray-400">
                                    {t("deck_card.estimated_time")}
                                </Text>
                                <Text className="text-base font-bold text-gray-800 dark:text-gray-100">
                                    {estimatedTimeText}
                                </Text>
                            </View>
                        </View>

                        <View className="flex-row gap-2">
                            <TouchableOpacity
                                activeOpacity={0.85}
                                onPress={handlePressPrimaryStudy}
                                accessibilityRole="button"
                                className="flex-1 bg-primary-800 py-3.5 px-2 rounded-xl items-center justify-center flex-row gap-1.5"
                            >
                                <Ionicons
                                    name={dueToday > 0 ? "play" : "sparkles-outline"}
                                    size={15}
                                    color="white"
                                />
                                <Text
                                    style={{ flexShrink: 0 }}
                                    className="text-white font-bold text-sm text-center"
                                >
                                    {t("deck_card.study")}
                                </Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                activeOpacity={0.85}
                                onPress={() => router.push({ pathname: "/edit-deck", params: { deckId: deck.id } })}
                                accessibilityRole="button"
                                className="flex-1 bg-gray-100 dark:bg-gray-800 py-3.5 px-2 rounded-xl items-center justify-center flex-row gap-1.5 border border-gray-200 dark:border-gray-700"
                            >
                                <Ionicons name="create-outline" size={15} color={isDark ? "#DCD3E4" : "#544A5E"} />
                                <Text
                                    style={{ flexShrink: 0 }}
                                    className="text-gray-700 dark:text-gray-200 font-bold text-sm text-center"
                                >
                                    {t("deck_card.edit")}
                                </Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                activeOpacity={0.85}
                                onPress={() => router.push({ pathname: "/deck-options", params: { deckId: deck.id } })}
                                accessibilityRole="button"
                                className="flex-1 bg-gray-100 dark:bg-gray-800 py-3.5 px-2 rounded-xl items-center justify-center flex-row gap-1.5 border border-gray-200 dark:border-gray-700"
                            >
                                <Ionicons name="settings-outline" size={15} color={isDark ? "#DCD3E4" : "#544A5E"} />
                                <Text
                                    style={{ flexShrink: 0 }}
                                    className="text-gray-700 dark:text-gray-200 font-bold text-sm text-center"
                                >
                                    {t("deck_card.options")}
                                </Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                )}
            </View>

            <CustomStudyModals
                deckId={deck.id}
                deckTitle={deck.title}
                visible={isCustomStudyVisible}
                onClose={() => setIsCustomStudyVisible(false)}
                onExecuted={() => {
                    refreshCounts();
                    onDeleteDeck?.();
                }}
            />
        </>
    );
};
