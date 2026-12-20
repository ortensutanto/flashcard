import React from "react";
import {
    View,
    Text,
    Modal,
    TouchableOpacity,
    Pressable
} from "react-native";
import { useColorScheme } from "nativewind";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { useAppSettings } from "../db/helpers/app-settings-context";
import { controlTokens } from "../constants/theme";

interface DeckCreatedModalProps {
    visible: boolean;
    deckTitle: string;
    cardCount?: number;
    mode?: "manual" | "ai";
    primaryActionLabel?: string;
    onPrimaryAction?: () => void;
    onClose: () => void;
}

export const DeckCreatedModal: React.FC<DeckCreatedModalProps> = ({
    visible,
    deckTitle,
    cardCount = 0,
    mode = "manual",
    primaryActionLabel,
    onPrimaryAction,
    onClose
}) => {
    const { t } = useAppSettings();
    const { colorScheme } = useColorScheme();
    const isDark = colorScheme === "dark";
    const tokens = controlTokens(isDark);

    if (!visible) {
        return null;
    }

    const isAiWithCards = mode === "ai" && cardCount > 0;
    const message = isAiWithCards
        ? t("create_deck.success_ai_msg")
              .replace("{title}", deckTitle)
              .replace("{count}", String(cardCount))
        : t("create_deck.success_manual_msg").replace("{title}", deckTitle);

    const resolvedPrimaryLabel =
        primaryActionLabel ||
        (isAiWithCards
            ? t("create_deck.success_start_study")
            : t("create_deck.success_add_card"));

    return (
        <Modal
            visible={visible}
            transparent
            animationType="fade"
            statusBarTranslucent
            onRequestClose={onClose}
        >
            <View className="flex-1 bg-black/55 justify-center items-center px-6">
                <Pressable
                    className="absolute inset-0"
                    onPress={onClose}
                    accessibilityLabel={t("create_deck.success_close")}
                />

                <View
                    accessibilityViewIsModal
                    style={{
                        width: "100%",
                        maxWidth: 380,
                        backgroundColor: tokens.controlFill,
                        borderRadius: tokens.controlRadius,
                        ...tokens.controlShadow.card
                    }}
                    className="p-6"
                >
                    <MaterialIcons
                        name="check-circle"
                        size={30}
                        color={tokens.highlight}
                        style={{ alignSelf: "center", marginBottom: 12 }}
                    />

                    <Text style={{ color: tokens.title }} className="text-lg font-bold text-center">
                        {t("create_deck.success_title")}
                    </Text>

                    <Text style={{ color: tokens.secondaryText }} className="text-sm text-center mt-2">
                        {message}
                    </Text>

                    <View className="mt-6 gap-2.5">
                        {onPrimaryAction ? (
                            <>
                                <TouchableOpacity
                                    activeOpacity={0.85}
                                    onPress={onPrimaryAction}
                                    accessibilityRole="button"
                                    style={{ backgroundColor: tokens.highlight, borderRadius: tokens.controlRadius }}
                                    className="py-3.5 flex-row items-center justify-center gap-2"
                                >
                                    <MaterialIcons
                                        name={isAiWithCards ? "play-arrow" : "add"}
                                        size={17}
                                        color={tokens.highlightInk}
                                    />
                                    <Text style={{ color: tokens.highlightInk }} className="text-sm font-medium">
                                        {resolvedPrimaryLabel}
                                    </Text>
                                </TouchableOpacity>

                                <TouchableOpacity
                                    activeOpacity={0.85}
                                    onPress={onClose}
                                    accessibilityRole="button"
                                    style={{ backgroundColor: tokens.controlFillRaise, borderRadius: tokens.controlRadius, ...tokens.controlShadow.chip }}
                                    className="py-3.5 items-center justify-center"
                                >
                                    <Text style={{ color: tokens.primaryText }} className="text-sm font-medium">
                                        {t("create_deck.success_close")}
                                    </Text>
                                </TouchableOpacity>
                            </>
                        ) : (
                            <TouchableOpacity
                                activeOpacity={0.85}
                                onPress={onClose}
                                accessibilityRole="button"
                                style={{ backgroundColor: tokens.highlight, borderRadius: tokens.controlRadius }}
                                className="py-3.5 items-center justify-center"
                            >
                                <Text style={{ color: tokens.highlightInk }} className="text-sm font-medium">
                                    {t("create_deck.success_continue")}
                                </Text>
                            </TouchableOpacity>
                        )}
                    </View>
                </View>
            </View>
        </Modal>
    );
};
