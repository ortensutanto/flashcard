import React from "react";
import { Modal, Pressable, Text, TouchableOpacity, View } from "react-native";
import { useColorScheme } from "nativewind";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { palette } from "@/constants/theme";

interface ConfirmModalProps {
    visible: boolean;
    title: string;
    message: string;
    confirmLabel: string;
    cancelLabel: string;
    onConfirm: () => void;
    onCancel: () => void;
}

/**
 * Destructive confirmation, in the same raised-paper language as every other
 * panel: one opaque sheet, 5px, shadow outside, no border. The destructive
 * action carries danger ink on a raised fill rather than a red wash, and Cancel
 * stays the calmer, lower target.
 */
const ConfirmModal: React.FC<ConfirmModalProps> = ({
    visible,
    title,
    message,
    confirmLabel,
    cancelLabel,
    onConfirm,
    onCancel
}) => {
    const { colorScheme } = useColorScheme();
    const isDark = colorScheme === "dark";
    const mode = isDark ? "dark" : "light";

    const controlFill = palette.control.fill[mode];
    const controlFillRaise = palette.control.fillRaise[mode];
    const controlShadow = palette.control.shadow[mode];
    const controlRadius = palette.control.radius;
    const primaryText = palette.text.primary[mode];
    const secondaryText = palette.text.secondary[mode];
    const titleColor = isDark ? palette.primary.brightDark : palette.primary.bright;
    const dangerColor = palette.danger[mode];

    if (!visible) {
        return null;
    }

    return (
        <Modal
            visible={visible}
            transparent
            animationType="fade"
            statusBarTranslucent
            onRequestClose={onCancel}
        >
            <View className="flex-1 bg-black/50 justify-center items-center px-6">
                <Pressable
                    className="absolute inset-0"
                    onPress={onCancel}
                    accessibilityLabel={cancelLabel}
                />

                <View
                    accessibilityViewIsModal
                    style={{
                        backgroundColor: controlFill,
                        borderRadius: controlRadius,
                        ...controlShadow.card
                    }}
                    className="w-full max-w-sm p-6"
                >
                    <MaterialIcons
                        name="delete-sweep"
                        size={30}
                        color={dangerColor}
                        style={{ alignSelf: "center", marginBottom: 12 }}
                    />

                    <Text style={{ color: titleColor }} className="text-lg font-bold text-center">
                        {title}
                    </Text>

                    <Text style={{ color: secondaryText }} className="text-sm text-center mt-2">
                        {message}
                    </Text>

                    <View className="mt-6 gap-2.5">
                        <TouchableOpacity
                            activeOpacity={0.85}
                            onPress={onConfirm}
                            accessibilityRole="button"
                            style={{
                                backgroundColor: controlFillRaise,
                                borderRadius: controlRadius,
                                ...controlShadow.chip
                            }}
                            className="py-3.5 flex-row items-center justify-center gap-2"
                        >
                            <MaterialIcons name="delete-sweep" size={17} color={dangerColor} />
                            <Text style={{ color: dangerColor }} className="text-sm font-medium">
                                {confirmLabel}
                            </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            activeOpacity={0.85}
                            onPress={onCancel}
                            accessibilityRole="button"
                            className="py-3.5 items-center justify-center"
                        >
                            <Text style={{ color: primaryText }} className="text-sm font-medium">
                                {cancelLabel}
                            </Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </View>
        </Modal>
    );
};

export default ConfirmModal;
