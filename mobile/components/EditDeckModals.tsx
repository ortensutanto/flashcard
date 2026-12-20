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
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { palette } from "@/constants/theme";
import { useAppSettings } from "../db/helpers/app-settings-context";

/**
 * The confirmation pair for the deck editor. They use the same raised-paper
 * recipe as every other surface: one opaque fill, 5px, shadow outside, no border.
 */

const useModalTokens = () => {
    const { colorScheme } = useColorScheme();
    const isDark = colorScheme === "dark";
    const mode = isDark ? "dark" : "light";

    return {
        mode,
        canvasBg: palette.canvas[mode],
        controlFill: palette.control.fill[mode],
        controlFillRaise: palette.control.fillRaise[mode],
        controlShadow: palette.control.shadow[mode],
        controlRadius: palette.control.radius,
        primaryText: palette.text.primary[mode],
        secondaryText: palette.text.secondary[mode],
        deckTitleColor: isDark ? palette.primary.brightDark : palette.primary.bright,
        highlightColor: isDark ? palette.primary.dark : palette.primary.default,
        highlightInk: isDark ? palette.primary.inkDark : palette.primary.ink,
        dangerColor: palette.danger[mode],
        warningColor: palette.warning[mode]
    };
};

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
    const tokens = useModalTokens();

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
            <View className="flex-1 bg-black/50 justify-center items-center px-6">
                <Pressable
                    className="absolute inset-0"
                    onPress={onKeepEditing}
                    accessibilityLabel={t("edit_deck.saved_popup_stay")}
                />

                <View
                    accessibilityViewIsModal
                    style={{
                        backgroundColor: tokens.controlFill,
                        borderRadius: tokens.controlRadius,
                        ...tokens.controlShadow.card
                    }}
                    className="w-full max-w-sm p-6"
                >
                    <MaterialIcons
                        name="check-circle"
                        size={30}
                        color={tokens.highlightColor}
                        style={{ alignSelf: "center", marginBottom: 12 }}
                    />

                    <Text
                        style={{ color: tokens.deckTitleColor }}
                        className="text-lg font-bold text-center"
                    >
                        {t("edit_deck.saved_popup_title")}
                    </Text>

                    <Text
                        style={{ color: tokens.secondaryText }}
                        className="text-sm text-center mt-2"
                    >
                        {t("edit_deck.saved_popup_msg").replace("{title}", deckTitle)}
                    </Text>

                    <View className="mt-6 gap-2.5">
                        <TouchableOpacity
                            activeOpacity={0.85}
                            onPress={onBackToDecks}
                            accessibilityRole="button"
                            style={{
                                backgroundColor: tokens.highlightColor,
                                borderRadius: tokens.controlRadius
                            }}
                            className="py-3.5 flex-row items-center justify-center gap-2"
                        >
                            <MaterialIcons name="arrow-back" size={17} color={tokens.highlightInk} />
                            <Text style={{ color: tokens.highlightInk }} className="text-sm font-medium">
                                {t("edit_deck.saved_popup_done")}
                            </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            activeOpacity={0.85}
                            onPress={onKeepEditing}
                            accessibilityRole="button"
                            style={{
                                backgroundColor: tokens.controlFillRaise,
                                borderRadius: tokens.controlRadius,
                                ...tokens.controlShadow.chip
                            }}
                            className="py-3.5 items-center justify-center"
                        >
                            <Text style={{ color: tokens.primaryText }} className="text-sm font-medium">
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
    const tokens = useModalTokens();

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
            <View className="flex-1 bg-black/50 justify-center items-center px-6">
                <Pressable
                    className="absolute inset-0"
                    onPress={saving ? undefined : onCancel}
                    disabled={saving}
                    accessibilityLabel={t("edit_deck.unsaved_cancel")}
                />

                <View
                    accessibilityViewIsModal
                    style={{
                        backgroundColor: tokens.controlFill,
                        borderRadius: tokens.controlRadius,
                        ...tokens.controlShadow.card
                    }}
                    className="w-full max-w-sm p-6"
                >
                    <MaterialIcons
                        name="error-outline"
                        size={30}
                        color={tokens.warningColor}
                        style={{ alignSelf: "center", marginBottom: 12 }}
                    />

                    <Text
                        style={{ color: tokens.deckTitleColor }}
                        className="text-lg font-bold text-center"
                    >
                        {t("edit_deck.unsaved_title")}
                    </Text>

                    <Text
                        style={{ color: tokens.secondaryText }}
                        className="text-sm text-center mt-2"
                    >
                        {t("edit_deck.unsaved_msg")}
                    </Text>

                    <View className="mt-6 gap-2.5">
                        <TouchableOpacity
                            activeOpacity={0.85}
                            onPress={onSave}
                            disabled={saving}
                            accessibilityRole="button"
                            accessibilityState={{ disabled: saving }}
                            style={{
                                backgroundColor: tokens.highlightColor,
                                borderRadius: tokens.controlRadius,
                                opacity: saving ? 0.6 : 1
                            }}
                            className="py-3.5 flex-row items-center justify-center gap-2"
                        >
                            {saving ? (
                                <ActivityIndicator size="small" color={tokens.highlightInk} />
                            ) : (
                                <MaterialIcons name="check" size={17} color={tokens.highlightInk} />
                            )}
                            <Text style={{ color: tokens.highlightInk }} className="text-sm font-medium">
                                {t("edit_deck.unsaved_save")}
                            </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            activeOpacity={0.85}
                            onPress={onDiscard}
                            disabled={saving}
                            accessibilityRole="button"
                            accessibilityState={{ disabled: saving }}
                            style={{
                                backgroundColor: tokens.controlFillRaise,
                                borderRadius: tokens.controlRadius,
                                ...tokens.controlShadow.chip
                            }}
                            className="py-3.5 flex-row items-center justify-center gap-2"
                        >
                            <MaterialIcons name="delete" size={17} color={tokens.dangerColor} />
                            <Text style={{ color: tokens.dangerColor }} className="text-sm font-medium">
                                {t("edit_deck.unsaved_discard")}
                            </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            activeOpacity={0.85}
                            onPress={onCancel}
                            disabled={saving}
                            accessibilityRole="button"
                            accessibilityState={{ disabled: saving }}
                            style={{
                                backgroundColor: tokens.controlFillRaise,
                                borderRadius: tokens.controlRadius,
                                ...tokens.controlShadow.chip
                            }}
                            className="py-3.5 items-center justify-center"
                        >
                            <Text style={{ color: tokens.primaryText }} className="text-sm font-medium">
                                {t("edit_deck.unsaved_cancel")}
                            </Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </View>
        </Modal>
    );
};
