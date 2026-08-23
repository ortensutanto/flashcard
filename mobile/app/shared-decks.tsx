import React from "react";
import { View, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Stack } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";

export default function SharedDecksScreen() {
    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: "#F9FAFB" }} edges={["bottom", "left", "right"]}>
            <Stack.Screen
                options={{
                    title: "Shared Decks",
                    headerShadowVisible: false
                }}
            />

            <View className="flex-1 justify-center items-center px-6">
                <View className="bg-white p-8 rounded-3xl border border-gray-100 items-center w-full max-w-sm shadow-xs">
                    <View className="bg-blue-50 p-4 rounded-full mb-4 border border-blue-100">
                        <Ionicons name="cloud-download-outline" size={48} color="#1e40af" />
                    </View>
                    <Text className="text-gray-900 text-xl font-black text-center mb-2">
                        Get Shared Decks
                    </Text>
                    <Text className="text-gray-400 text-sm text-center font-medium">
                        Community deck sharing and repository coming soon.
                    </Text>
                </View>
            </View>
        </SafeAreaView>
    );
}
