import React, { useState } from "react";
import { Text, TextInput, TouchableOpacity, View } from "react-native";
import { useColorScheme } from "nativewind";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { palette } from "@/constants/theme";

interface FormInputProps {
    label: string;
    value: string;
    onChangeText?: (text: string) => void;
    placeholder?: string;
    isDropdown?: boolean;
    onPress?: () => void;
    accessibilityLabel?: string;
    multiline?: boolean;
}

const FormInput: React.FC<FormInputProps> = ({
    label,
    value,
    onChangeText,
    placeholder,
    isDropdown = false,
    onPress,
    accessibilityLabel,
    multiline = false
}) => {
    const { colorScheme } = useColorScheme();
    const isDark = colorScheme === "dark";
    const mode = isDark ? "dark" : "light";
    const [isFocused, setIsFocused] = useState(false);

    const Container = isDropdown ? TouchableOpacity : View;
    const controlRadius = palette.control.radius;
    // Focus is a tone step, never a ring: the field is one opaque sheet at rest
    // and the selected fill when you are typing in it.
    const fill = isFocused ? palette.control.fillSelected[mode] : palette.control.fill[mode];
    const primaryText = palette.text.primary[mode];
    const secondaryText = palette.text.secondary[mode];
    const mutedText = palette.text.muted[mode];
    const highlightColor = isDark ? palette.primary.dark : palette.primary.default;

    return (
        <View style={{ marginBottom: 18 }} className="w-full">
            <Text style={{ color: secondaryText }} className="text-xs font-medium mb-2">
                {label}
            </Text>
            <Container
                onPress={onPress}
                activeOpacity={0.7}
                accessibilityRole={isDropdown ? "button" : undefined}
                accessibilityLabel={accessibilityLabel}
                style={{
                    backgroundColor: fill,
                    borderRadius: controlRadius,
                    alignItems: multiline ? "stretch" : "center",
                    ...palette.control.shadow[mode].chip
                }}
                className="flex-row px-4 py-3"
            >
                {isDropdown ? (
                    <Text
                        className="text-base flex-1"
                        style={{ color: value ? primaryText : mutedText }}
                        numberOfLines={1}
                    >
                        {value || placeholder}
                    </Text>
                ) : (
                    <TextInput
                        className="text-base flex-1 p-0"
                        style={{
                            color: primaryText,
                            minHeight: multiline ? 76 : 24,
                            textAlignVertical: multiline ? "top" : "center"
                        }}
                        value={value}
                        onChangeText={onChangeText}
                        placeholder={placeholder}
                        placeholderTextColor={mutedText}
                        selectionColor={highlightColor}
                        multiline={multiline}
                        onFocus={() => setIsFocused(true)}
                        onBlur={() => setIsFocused(false)}
                    />
                )}
                {isDropdown && (
                    <MaterialIcons name="expand-more" size={20} color={secondaryText} style={{ marginLeft: 8 }} />
                )}
            </Container>
        </View>
    );
};

export default FormInput;
