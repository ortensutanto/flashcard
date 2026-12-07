import React from "react";
import { Text, TextInput, TouchableOpacity, View } from "react-native";
import { useColorScheme } from "nativewind";
import Entypo from "@expo/vector-icons/Entypo";

interface FormInputProps {
    label: string;
    value: string;
    onChangeText?: (text: string) => void;
    placeholder?: string;
    isDropdown?: boolean;
    onPress?: () => void;
    accessibilityLabel?: string;
}

const FormInput: React.FC<FormInputProps> = ({
    label,
    value,
    onChangeText,
    placeholder,
    isDropdown = false,
    onPress,
    accessibilityLabel
}) => {
    const { colorScheme } = useColorScheme();
    const isDark = colorScheme === "dark";
    const Container = isDropdown ? TouchableOpacity : View;

    return (
        <View className="mb-4 w-full">
            <Text className="text-primary-900 dark:text-primary-400 text-base font-bold mb-2">
                {label}
            </Text>
            <Container
                onPress={onPress}
                activeOpacity={0.7}
                className="bg-gray-100 dark:bg-gray-800 rounded-lg flex-row items-center border border-transparent focus:border-primary-500 px-4 py-3"
                accessibilityRole={isDropdown ? "button" : undefined}
                accessibilityLabel={accessibilityLabel}
            >
                {isDropdown ? (
                    <Text className={`text-xl flex-1 ${value ? "text-gray-700 dark:text-gray-300" : "text-gray-500 dark:text-gray-400"}`}>
                        {value || placeholder}
                    </Text>
                ) : (
                    <TextInput
                        className="text-xl text-gray-700 dark:text-gray-300 flex-1 p-0"
                        value={value}
                        onChangeText={onChangeText}
                        placeholder={placeholder}
                        placeholderTextColor={isDark ? "#B4ACBE" : "#8E8496"}
                    />
                )}
                {isDropdown && (
                    <Entypo name="chevron-down" size={24} color={isDark ? "#B4ACBE" : "#544A5E"} className="ml-2" />
                )}
            </Container>
        </View>
    );
};

export default FormInput;