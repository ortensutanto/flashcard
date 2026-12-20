import React, { useState, useEffect, useCallback } from "react";
import { View, Text, TouchableOpacity, Alert } from "react-native";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { useColorScheme } from "nativewind";
import { Deck, Card } from "../types";
import { useRouter } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { getDeckQueueLocal, DeckCounts } from "../db/helpers/queue";
import { deleteDeckLocal } from "../db/helpers/decks";
import { useAppSettings } from "../db/helpers/app-settings-context";
import { palette } from "../constants/theme";
import ConfirmModal from "./ConfirmModal";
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
    const [isDeleteConfirmVisible, setIsDeleteConfirmVisible] = useState(false);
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

    const controlFill = palette.control.fill[mode];
    const controlFillRaise = palette.control.fillRaise[mode];
    const controlShadow = palette.control.shadow[mode];
    const controlRadius = palette.control.radius;
    // Client-pinned deck name color (C9DDBB) in both themes.
    const deckTitleColor = isDark ? palette.primary.brightDark : palette.primary.bright;
    const primaryText = palette.text.primary[mode];
    const secondaryText = palette.text.secondary[mode];
    const dividerColor = palette.border[mode];
    const highlightBg = isDark ? palette.primary.dark : palette.primary.default;
    const highlightInk = isDark ? palette.primary.inkDark : palette.primary.ink;

    const handlePressPrimaryStudy = () => {
        if (dueToday === 0) {
            setIsCustomStudyVisible(true);
            return;
        }
        router.push({ pathname: "/review", params: { deckId: deck.id, deckTitle: deck.title } });
    };

    const handleLongPress = () => {
        setIsDeleteConfirmVisible(true);
    };

    const confirmDeleteDeck = async () => {
        setIsDeleteConfirmVisible(false);
        try {
            await deleteDeckLocal(db, deck.id);
            if (onDeleteDeck) {
                onDeleteDeck();
            }
        } catch {
            Alert.alert(t("deck_card.error_title"), t("deck_card.delete_error"));
        }
    };

    return (
        <>
            {/* Shadow lives on an outer, unclipped layer so Android's elevation is
                not cut off by the rounded clip; the inner layer does the clipping. */}
            <View
                style={{
                    backgroundColor: controlFill,
                    borderRadius: controlRadius,
                    ...controlShadow.card
                }}
                className="mb-3.5"
            >
                <View style={{ backgroundColor: controlFill, borderRadius: controlRadius }} className="overflow-hidden">
                    <TouchableOpacity
                        activeOpacity={0.75}
                        onPress={() => setIsOpen(!isOpen)}
                        onLongPress={handleLongPress}
                        delayLongPress={400}
                        accessibilityRole="button"
                        accessibilityState={{ expanded: isOpen }}
                        accessibilityHint={t("deck_card.a11y_delete_hint")}
                        className="px-4 py-4 flex-row justify-between items-center"
                    >
                        <Text
                            style={{ color: deckTitleColor }}
                            className="text-base font-normal flex-1 pr-3"
                            numberOfLines={1}
                        >
                            {deck.title}
                        </Text>

                        <View className="flex-row items-center gap-4">
                            <Text
                                style={{ color: palette.cardState.new.num[mode] }}
                                className="text-sm font-medium min-w-[14px] text-center"
                            >
                                {newCount}
                            </Text>
                            <Text
                                style={{ color: palette.cardState.learning.num[mode] }}
                                className="text-sm font-medium min-w-[14px] text-center"
                            >
                                {learningCount}
                            </Text>
                            <Text
                                style={{ color: palette.cardState.review.num[mode] }}
                                className="text-sm font-medium min-w-[14px] text-center"
                            >
                                {reviewCount}
                            </Text>
                            <MaterialIcons
                                name={isOpen ? "expand-less" : "expand-more"}
                                size={16}
                                color={primaryText}
                            />
                        </View>
                    </TouchableOpacity>

                    {isOpen && (
                        <View className="px-4 pb-4">
                            <View style={{ height: 1, backgroundColor: dividerColor }} className="mb-3" />

                            <View className="mb-4 gap-2">
                                <View className="flex-row justify-between items-center">
                                    <Text style={{ color: secondaryText }} className="text-sm">
                                        {t("deck_card.due_today")}
                                    </Text>
                                    <Text style={{ color: primaryText }} className="text-sm font-medium">
                                        {dueToday}
                                    </Text>
                                </View>
                                <View className="flex-row justify-between items-center">
                                    <Text style={{ color: secondaryText }} className="text-sm">
                                        {t("deck_card.studied_today")}
                                    </Text>
                                    <Text style={{ color: primaryText }} className="text-sm font-medium">
                                        {studiedToday}
                                    </Text>
                                </View>
                                <View className="flex-row justify-between items-center">
                                    <Text style={{ color: secondaryText }} className="text-sm">
                                        {t("deck_card.estimated_time")}
                                    </Text>
                                    <Text style={{ color: primaryText }} className="text-sm font-medium">
                                        {estimatedTimeText}
                                    </Text>
                                </View>
                            </View>

                            <View className="flex-row gap-2.5">
                                <TouchableOpacity
                                    activeOpacity={0.85}
                                    onPress={handlePressPrimaryStudy}
                                    accessibilityRole="button"
                                    style={{ backgroundColor: highlightBg, borderRadius: controlRadius }}
                                    className="flex-1 py-2.5 px-3 items-center justify-start flex-row gap-1.5"
                                >
                                    <MaterialIcons
                                        name={dueToday > 0 ? "play-arrow" : "auto-awesome"}
                                        size={14}
                                        color={highlightInk}
                                    />
                                    <Text
                                        style={{ color: highlightInk, flexShrink: 0 }}
                                        className="font-medium text-sm text-center"
                                    >
                                        {t("deck_card.study")}
                                    </Text>
                                </TouchableOpacity>

                                <TouchableOpacity
                                    activeOpacity={0.8}
                                    onPress={() => router.push({ pathname: "/edit-deck", params: { deckId: deck.id } })}
                                    accessibilityRole="button"
                                    style={{
                                        backgroundColor: controlFillRaise,
                                        borderRadius: controlRadius,
                                        ...controlShadow.chip
                                    }}
                                    className="flex-1 py-2.5 px-3 items-center justify-start flex-row gap-1.5"
                                >
                                    <MaterialIcons name="edit" size={14} color={primaryText} />
                                    <Text
                                        style={{ color: primaryText, flexShrink: 0 }}
                                        className="font-normal text-sm text-center"
                                    >
                                        {t("deck_card.edit")}
                                    </Text>
                                </TouchableOpacity>

                                <TouchableOpacity
                                    activeOpacity={0.8}
                                    onPress={() => router.push({ pathname: "/deck-options", params: { deckId: deck.id } })}
                                    accessibilityRole="button"
                                    style={{
                                        backgroundColor: controlFillRaise,
                                        borderRadius: controlRadius,
                                        ...controlShadow.chip
                                    }}
                                    className="flex-1 py-2.5 px-3 items-center justify-start flex-row gap-1.5"
                                >
                                    <MaterialIcons name="settings" size={14} color={primaryText} />
                                    <Text
                                        style={{ color: primaryText, flexShrink: 0 }}
                                        className="font-normal text-sm text-center"
                                    >
                                        {t("deck_card.options")}
                                    </Text>
                                </TouchableOpacity>
                            </View>
                        </View>
                    )}
                </View>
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

            <ConfirmModal
                visible={isDeleteConfirmVisible}
                title={t("deck_card.delete_title").replace("{title}", deck.title)}
                message={t("deck_card.delete_msg")}
                confirmLabel={t("deck_card.delete_confirm")}
                cancelLabel={t("deck_card.cancel")}
                onConfirm={confirmDeleteDeck}
                onCancel={() => setIsDeleteConfirmVisible(false)}
            />
        </>
    );
};
