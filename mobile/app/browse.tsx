import React from "react";
import { View, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { BrowseContent } from "../components/BrowseContent";
import { useAppSettings } from "../db/helpers/app-settings-context";

export default function BrowseScreen() {
    const { t } = useAppSettings();

    return (
        <View className="flex-1 bg-gray-50 dark:bg-gray-950">
            <SafeAreaView className="bg-gray-50 dark:bg-gray-950">
                <View className="px-5 pt-2 pb-4">
                    <Text className="text-primary-900 dark:text-white text-2xl font-bold">{t("home.search_title")}</Text>
                </View>
            </SafeAreaView>
            <BrowseContent paddingBottom={40} />
        </View>
    );
}
