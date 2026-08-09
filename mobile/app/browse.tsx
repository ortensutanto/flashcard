import React from "react";
import { View, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { BrowseContent } from "../components/BrowseContent";

export default function BrowseScreen() {
    return (
        <View className="flex-1 bg-gray-50">
            <SafeAreaView className="bg-gray-50">
                <View className="px-5 pt-2 pb-4">
                    <Text className="text-blue-900 text-2xl font-black">Search & Browse</Text>
                </View>
            </SafeAreaView>
            <BrowseContent paddingBottom={40} />
        </View>
    );
}
