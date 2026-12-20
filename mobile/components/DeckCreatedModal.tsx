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
                    className="w-full max-w-sm bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-700 p-6"
                    style={{
                        shadowColor: "#000",
                        shadowOpacity: isDark ? 0.55 : 0.2,
                        shadowRadius: 32,
                        shadowOffset: { width: 0, height: 14 },
                        elevation: 20
                    }}
                >
                    <View className="w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-900 items-center justify-center self-center mb-4">
                        <MaterialIcons
                            name="check-circle"
                            size={32}
                            color={isDark ? "#6ee7b7" : "#15803d"}
                        />
                    </View>

                    <Text className="text-xl font-bold text-center text-gray-900 dark:text-gray-100">
                        {t("create_deck.success_title")}
                    </Text>

                    <Text className="text-sm text-gray-600 dark:text-gray-300 text-center mt-2 leading-5">
                        {message}
                    </Text>

                    <View className="mt-6 gap-2.5">
                        {onPrimaryAction ? (
                            <>
                                <TouchableOpacity
                                    activeOpacity={0.85}
                                    onPress={onPrimaryAction}
                                    accessibilityRole="button"
                                    className="bg-primary-800 active:bg-primary-900 py-3.5 rounded-xl flex-row items-center justify-center gap-2"
                                >
                                    <MaterialIcons
                                        name={isAiWithCards ? "play-arrow" : "add-circle-outline"}
                                        size={18}
                                        color="#ffffff"
                                    />
                                    <Text className="text-white font-bold text-sm">
                                        {resolvedPrimaryLabel}
                                    </Text>
                                </TouchableOpacity>

                                <TouchableOpacity
                                    activeOpacity={0.8}
                                    onPress={onClose}
                                    accessibilityRole="button"
                                    className="bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 py-3 rounded-xl items-center justify-center"
                                >
                                    <Text className="text-gray-700 dark:text-gray-200 font-bold text-sm">
                                        {t("create_deck.success_close")}
                                    </Text>
                                </TouchableOpacity>
                            </>
                        ) : (
                            <TouchableOpacity
                                activeOpacity={0.85}
                                onPress={onClose}
                                accessibilityRole="button"
                                className="bg-primary-800 active:bg-primary-900 py-3.5 rounded-xl items-center justify-center"
                            >
                                <Text className="text-white font-bold text-sm">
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
