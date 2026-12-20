import React from "react";
import { View, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useColorScheme } from "nativewind";
import { BrowseContent } from "../components/BrowseContent";
import { useAppSettings } from "../db/helpers/app-settings-context";
import { controlTokens } from "../constants/theme";

export default function BrowseScreen() {
    const { t } = useAppSettings();
    const { colorScheme } = useColorScheme();
    const tokens = controlTokens(colorScheme === "dark");

    return (
        <View style={{ flex: 1, backgroundColor: tokens.canvasBg }}>
            <SafeAreaView style={{ backgroundColor: tokens.canvasBg }}>
                <View className="px-6 pt-4 pb-4">
                    <Text style={{ color: tokens.title }} className="text-2xl font-bold">
                        {t("home.search_title")}
                    </Text>
                </View>
            </SafeAreaView>
            <BrowseContent paddingBottom={40} />
        </View>
    );
}
