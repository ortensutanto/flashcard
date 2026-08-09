import React from "react";
import { SafeAreaView } from "react-native-safe-area-context";
import { Stack } from "expo-router";
import { UserStatsContent } from "../components/UserStatsContent";

export default function UserStatsScreen() {
    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: "#F9FAFB" }} edges={["bottom", "left", "right"]}>
            <Stack.Screen
                options={{
                    title: "User Statistics",
                    headerShadowVisible: false
                }}
            />
            <UserStatsContent paddingBottom={40} />
        </SafeAreaView>
    );
}
