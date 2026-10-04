import React from "react";
import { Text, TextInput, TouchableOpacity, View, useColorScheme } from "react-native";
import Entypo from "@expo/vector-icons/Entypo";

interface FormInputProps {
    label: string;
    value: string;
    onChangeText?: (text: string) => void;
    placeholder?: string;
    isDropdown?: boolean;
    onPress?: () => void;
}

const FormInput: React.FC<FormInputProps> = ({
    label,
    value,
    onChangeText,
    placeholder,
    isDropdown = false,
    onPress
}) => {
    const isDark = useColorScheme() === "dark";
    const Container = isDropdown ? TouchableOpacity : View;

    return (
        <View className="mb-4 w-full">
            <Text className="text-blue-900 dark:text-blue-400 text-base font-bold mb-2">
                {label}
            </Text>
            <Container
                onPress={onPress}
                activeOpacity={0.7}
                className="bg-gray-100 dark:bg-gray-800 rounded-lg flex-row items-center border border-transparent focus:border-blue-500 px-4 py-3"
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
                        placeholderTextColor="#9CA3AF"
                    />
                )}
                {isDropdown && (
                    <Entypo name="chevron-down" size={24} color={isDark ? "#94a3b8" : "#1e293b"} className="ml-2" />
                )}
            </Container>
        </View>
    );
};

export default FormInput;