import React, { useState } from "react";
import { Text, TextInput, TouchableOpacity, View } from "react-native";
import Entypo from '@expo/vector-icons/Entypo';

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
    const Container = isDropdown ? TouchableOpacity : View;

    return (
        <View className="mb-4 w-full">
            <Text className="text-blue-900 texdt-xs font-bold mb-1.5">
                {label}
            </Text>
            <Container
                onPress={onPress}
                activeOpacity={0.7}
                className="bg-gray-100 rounded-xl flex-row items-center border border-transparent focus:border-s-blue-400 px-4 py-3"
            >
                {isDropdown ? (
                    <Text className={`text-base flex-1 ${value ? 'text-gray-900' : 'text-gray-400'}`}>
                        {value || placeholder}
                    </Text>
                ) : (
                    <TextInput
                        className="text-base text-gray-900 flex-1 p-0"
                        value={value}
                        onChangeText={onChangeText}
                        placeholder={placeholder}
                        placeholderTextColor="#9CA3AF"
                    />
                )}
                {isDropdown && (
                    <Entypo name="chevron-down" size={24} color="black" className="ml-2" />
                )}
            </Container>
        </View>
    )
}

export default FormInput;