import React, { useState } from "react";
import {
    View,
    Text,
    TextInput,
    TouchableOpacity,
    ScrollView,
    Modal,
    Alert
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Stack, useRouter } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useAppSettings } from "../../db/helpers/app-settings-context";

export default function ProfileSettingsScreen() {
    const router = useRouter();
    const { settings, updateSettings, t } = useAppSettings();

    const [usernameInput, setUsernameInput] = useState(settings.username);
    const [emailInput, setEmailInput] = useState(settings.email);
    const [isResetModalVisible, setIsResetModalVisible] = useState(false);

    const handleSave = async () => {
        if (!usernameInput.trim()) {
            Alert.alert("Input Required", "Please enter a valid username.");
            return;
        }
        await updateSettings({
            username: usernameInput.trim(),
            email: emailInput.trim()
        });
        Alert.alert("Success", "Profile details saved successfully!", [
            { text: "OK", onPress: () => router.back() }
        ]);
    };

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: "#F9FAFB" }} edges={["bottom", "left", "right"]}>
            <Stack.Screen
                options={{
                    title: t("profile.title"),
                    headerShadowVisible: false
                }}
            />

            <ScrollView className="flex-1 px-5 pt-4" showsVerticalScrollIndicator={false}>
                <View className="bg-white p-5 rounded-3xl border border-gray-100 mb-5 shadow-xs">
                    <Text className="text-gray-400 text-xs font-bold uppercase tracking-wider mb-2">
                        {t("profile.username")}
                    </Text>
                    <View className="bg-gray-50 rounded-2xl border border-gray-100 px-4 py-3 flex-row items-center mb-4">
                        <Ionicons name="person-outline" size={18} color="#64748b" className="mr-2" />
                        <TextInput
                            className="flex-1 text-base text-gray-900 ml-2 p-0"
                            value={usernameInput}
                            onChangeText={setUsernameInput}
                            placeholder={t("profile.username_placeholder")}
                            placeholderTextColor="#9CA3AF"
                        />
                    </View>

                    <Text className="text-gray-400 text-xs font-bold uppercase tracking-wider mb-2">
                        {t("profile.email")}
                    </Text>
                    <View className="bg-gray-50 rounded-2xl border border-gray-100 px-4 py-3 flex-row items-center">
                        <Ionicons name="mail-outline" size={18} color="#64748b" className="mr-2" />
                        <TextInput
                            className="flex-1 text-base text-gray-900 ml-2 p-0"
                            value={emailInput}
                            onChangeText={setEmailInput}
                            keyboardType="email-address"
                            autoCapitalize="none"
                            placeholder={t("profile.email_placeholder")}
                            placeholderTextColor="#9CA3AF"
                        />
                    </View>
                </View>

                <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => setIsResetModalVisible(true)}
                    className="bg-white p-5 rounded-3xl border border-gray-100 mb-6 shadow-xs flex-row justify-between items-center"
                >
                    <View className="flex-row items-center gap-3">
                        <View className="bg-amber-50 p-2.5 rounded-2xl border border-amber-100">
                            <Ionicons name="key-outline" size={20} color="#d97706" />
                        </View>
                        <View>
                            <Text className="text-gray-900 text-sm font-black">
                                {t("profile.reset_password")}
                            </Text>
                            <Text className="text-gray-400 text-xs">
                                {t("profile.reset_password_sub")}
                            </Text>
                        </View>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color="#9ca3af" />
                </TouchableOpacity>

                <TouchableOpacity
                    onPress={handleSave}
                    activeOpacity={0.85}
                    className="bg-blue-800 py-4 rounded-2xl items-center justify-center shadow-md mb-8"
                >
                    <Text className="text-white font-extrabold text-base">
                        {t("profile.save_changes")}
                    </Text>
                </TouchableOpacity>
            </ScrollView>

            <Modal
                visible={isResetModalVisible}
                transparent
                animationType="fade"
                onRequestClose={() => setIsResetModalVisible(false)}
            >
                <View className="flex-1 bg-black/40 justify-center items-center px-6">
                    <View className="bg-white rounded-3xl p-6 w-full max-w-sm border border-gray-100 shadow-xl items-center">
                        <View className="bg-amber-100 p-3 rounded-full mb-3">
                            <Ionicons name="key" size={32} color="#d97706" />
                        </View>
                        <Text className="text-gray-900 text-xl font-black text-center mb-2">
                            {t("profile.reset_modal_title")}
                        </Text>
                        <Text className="text-gray-500 text-sm text-center mb-6">
                            {t("profile.reset_modal_msg")}
                        </Text>

                        <TouchableOpacity
                            onPress={() => {
                                setIsResetModalVisible(false);
                                Alert.alert("Link Sent", "Check your inbox for password reset instructions.");
                            }}
                            className="bg-blue-800 w-full py-3.5 rounded-2xl items-center mb-2"
                        >
                            <Text className="text-white font-extrabold">{t("profile.send_link")}</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            onPress={() => setIsResetModalVisible(false)}
                            className="py-2"
                        >
                            <Text className="text-gray-400 font-bold">{t("profile.cancel")}</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>
        </SafeAreaView>
    );
}
