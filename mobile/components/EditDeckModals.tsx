import React from "react";
import {
    View,
    Text,
    Modal,
    TouchableOpacity,
    Pressable,
    ActivityIndicator
} from "react-native";
import { useColorScheme } from "nativewind";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useAppSettings } from "../db/helpers/app-settings-context";

interface DeckUpdatedModalProps {
    visible: boolean;
    deckTitle: string;
    onBackToDecks: () => void;
    onKeepEditing: () => void;
}

export const DeckUpdatedModal: React.FC<DeckUpdatedModalProps> = ({
    visible,
    deckTitle,
    onBackToDecks,
    onKeepEditing
}) => {
    const { t } = useAppSettings();
    const { colorScheme } = useColorScheme();
    const isDark = colorScheme === "dark";

    if (!visible) {
        return null;
    }

    return (
        <Modal
            visible={visible}
            transparent
            animationType="fade"
            statusBarTranslucent
            onRequestClose={onKeepEditing}
        >
            <View className="flex-1 bg-black/55 justify-center items-center px-6">
                <Pressable
                    className="absolute inset-0"
                    onPress={onKeepEditing}
                    accessibilityLabel={t("edit_deck.saved_popup_stay")}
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
                        <Ionicons
                            name="checkmark-circle"
                            size={32}
                            color={isDark ? "#6ee7b7" : "#15803d"}
                        />
                    </View>

                    <Text className="text-xl font-bold text-center text-gray-900 dark:text-gray-100">
                        {t("edit_deck.saved_popup_title")}
                    </Text>

                    <Text className="text-sm text-gray-600 dark:text-gray-300 text-center mt-2 leading-5">
                        {t("edit_deck.saved_popup_msg").replace("{title}", deckTitle)}
                    </Text>

                    <View className="mt-6 gap-2.5">
                        <TouchableOpacity
                            activeOpacity={0.85}
                            onPress={onBackToDecks}
                            accessibilityRole="button"
                            className="bg-primary-800 active:bg-primary-900 py-3.5 rounded-xl flex-row items-center justify-center gap-2"
                        >
                            <Ionicons name="arrow-back" size={17} color="#ffffff" />
                            <Text className="text-white font-bold text-sm">
                                {t("edit_deck.saved_popup_done")}
                            </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            activeOpacity={0.8}
                            onPress={onKeepEditing}
                            accessibilityRole="button"
                            className="bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 py-3 rounded-xl items-center justify-center"
                        >
                            <Text className="text-gray-700 dark:text-gray-200 font-bold text-sm">
                                {t("edit_deck.saved_popup_stay")}
                            </Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </View>
        </Modal>
    );
};

interface UnsavedDeckChangesModalProps {
    visible: boolean;
    saving?: boolean;
    onSave: () => void;
    onDiscard: () => void;
    onCancel: () => void;
}

export const UnsavedDeckChangesModal: React.FC<UnsavedDeckChangesModalProps> = ({
    visible,
    saving = false,
    onSave,
    onDiscard,
    onCancel
}) => {
    const { t } = useAppSettings();
    const { colorScheme } = useColorScheme();
    const isDark = colorScheme === "dark";

    if (!visible) {
        return null;
    }

    return (
        <Modal
            visible={visible}
            transparent
            animationType="fade"
            statusBarTranslucent
            onRequestClose={saving ? undefined : onCancel}
        >
            <View className="flex-1 bg-black/55 justify-center items-center px-6">
                <Pressable
                    className="absolute inset-0"
                    onPress={saving ? undefined : onCancel}
                    disabled={saving}
                    accessibilityLabel={t("edit_deck.unsaved_cancel")}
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
                    <View className="w-14 h-14 rounded-2xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-900 items-center justify-center self-center mb-4">
                        <Ionicons
                            name="alert-circle"
                            size={32}
                            color={isDark ? "#fbbf24" : "#d97706"}
                        />
                    </View>

                    <Text className="text-xl font-bold text-center text-gray-900 dark:text-gray-100">
                        {t("edit_deck.unsaved_title")}
                    </Text>

                    <Text className="text-sm text-gray-600 dark:text-gray-300 text-center mt-2 leading-5">
                        {t("edit_deck.unsaved_msg")}
                    </Text>

                    <View className="mt-6 gap-2.5">
                        <TouchableOpacity
                            activeOpacity={0.85}
                            onPress={onSave}
                            disabled={saving}
                            accessibilityRole="button"
                            accessibilityState={{ disabled: saving }}
                            className="bg-primary-800 active:bg-primary-900 py-3.5 rounded-xl flex-row items-center justify-center gap-2"
                        >
                            {saving ? (
                                <ActivityIndicator size="small" color="#ffffff" />
                            ) : (
                                <Ionicons name="checkmark-circle-outline" size={18} color="#ffffff" />
                            )}
                            <Text className="text-white font-bold text-sm">
                                {t("edit_deck.unsaved_save")}
                            </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            activeOpacity={0.8}
                            onPress={onDiscard}
                            disabled={saving}
                            accessibilityRole="button"
                            accessibilityState={{ disabled: saving }}
                            className="bg-red-100 dark:bg-red-950/60 border border-red-200 dark:border-red-900 py-3.5 rounded-xl flex-row items-center justify-center gap-2"
                        >
                            <Ionicons
                                name="trash-outline"
                                size={17}
                                color={isDark ? "#fca5a5" : "#dc2626"}
                            />
                            <Text className="text-red-700 dark:text-red-300 font-bold text-sm">
                                {t("edit_deck.unsaved_discard")}
                            </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            activeOpacity={0.8}
                            onPress={onCancel}
                            disabled={saving}
                            accessibilityRole="button"
                            accessibilityState={{ disabled: saving }}
                            className="bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 py-3 rounded-xl items-center justify-center"
                        >
                            <Text className="text-gray-700 dark:text-gray-200 font-bold text-sm">
                                {t("edit_deck.unsaved_cancel")}
                            </Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </View>
        </Modal>
    );
};
