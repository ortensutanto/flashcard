import React, { useState, useEffect } from "react";
import {
    View,
    Text,
    TextInput,
    TouchableOpacity,
    ScrollView,
    Alert,
    ActivityIndicator
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Stack, useRouter } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useAppSettings } from "../../db/helpers/app-settings-context";
import { updateProfileApi } from "../../services/auth";

export default function ProfileSettingsScreen() {
    const router = useRouter();
    const { settings, updateSettings, logout, t } = useAppSettings();

    const isSignedIn = Boolean(settings.authToken);

    const [usernameInput, setUsernameInput] = useState(settings.username);
    const [emailInput, setEmailInput] = useState(settings.email);
    const [isSaving, setIsSaving] = useState(false);

    useEffect(() => {
        setUsernameInput(settings.username);
        setEmailInput(settings.email);
    }, [settings.username, settings.email]);

    const handleSave = async () => {
        if (!isSignedIn) {
            return;
        }

        if (!usernameInput.trim()) {
            Alert.alert(t("auth.error_required_title"), t("auth.error_name_required"));
            return;
        }

        if (!emailInput.trim() || !emailInput.includes("@")) {
            Alert.alert(t("auth.error_required_title"), t("auth.error_email_required"));
            return;
        }

        setIsSaving(true);
        try {
            await updateProfileApi(settings.authToken, usernameInput.trim(), emailInput.trim());
            await updateSettings({
                username: usernameInput.trim(),
                email: emailInput.trim()
            });
            Alert.alert("Success", t("profile.profile_updated_success"), [
                { text: "OK", onPress: () => router.back() }
            ]);
        } catch (e: any) {
            Alert.alert("Error", e.message || "Failed to update profile.");
        } finally {
            setIsSaving(false);
        }
    };

    const handleLogout = () => {
        Alert.alert(t("profile.log_out_confirm_title"), t("profile.log_out_confirm_msg"), [
            { text: t("profile.cancel"), style: "cancel" },
            {
                text: t("profile.log_out_keep_data"),
                style: "default",
                onPress: async () => {
                    await logout({ clearLocalData: false });
                    setUsernameInput("");
                    setEmailInput("");
                    Alert.alert(t("profile.log_out_confirm_title"), t("profile.logged_out_msg"));
                }
            },
            {
                text: t("profile.log_out_clear_data"),
                style: "destructive",
                onPress: async () => {
                    await logout({ clearLocalData: true });
                    setUsernameInput("");
                    setEmailInput("");
                    Alert.alert(t("profile.log_out_confirm_title"), t("profile.logged_out_cleared_msg"));
                }
            }
        ]);
    };

    return (
        <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950" edges={["bottom", "left", "right"]}>
            <Stack.Screen
                options={{
                    title: t("profile.title"),
                    headerShadowVisible: false
                }}
            />

            <ScrollView className="flex-1 px-5 pt-4" showsVerticalScrollIndicator={false}>
                {!isSignedIn ? (
                    <View className="bg-blue-50 dark:bg-blue-950/60 p-6 rounded-3xl border border-blue-200 dark:border-blue-900 mb-6 items-center">
                        <Ionicons name="person-circle" size={48} color="#1e40af" />
                        <Text className="text-gray-900 dark:text-white text-xl font-black mt-2 text-center">
                            {t("profile.guest_account")}
                        </Text>
                        <Text className="text-gray-500 dark:text-gray-400 text-xs font-semibold text-center mt-1 mb-5">
                            {t("profile.guest_sub")}
                        </Text>
                        <View className="flex-row gap-3 w-full">
                            <TouchableOpacity
                                onPress={() => router.push("/login" as any)}
                                className="flex-1 bg-blue-800 py-3 rounded-2xl items-center justify-center"
                            >
                                <Text className="text-white font-extrabold text-sm">{t("profile.sign_in")}</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                onPress={() => router.push("/register" as any)}
                                className="flex-1 bg-white dark:bg-gray-900 border border-blue-200 dark:border-blue-800 py-3 rounded-2xl items-center justify-center"
                            >
                                <Text className="text-blue-900 dark:text-blue-300 font-extrabold text-sm">{t("profile.register")}</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                ) : null}

                {isSignedIn ? (
                    <>
                        <View className="bg-white dark:bg-gray-900 p-5 rounded-3xl border border-gray-100 dark:border-gray-800 mb-5 shadow-xs">
                            <Text className="text-gray-400 dark:text-gray-500 text-xs font-bold uppercase tracking-wider mb-2">
                                {t("profile.username")}
                            </Text>
                            <View className="bg-gray-50 dark:bg-gray-950 rounded-2xl border border-gray-100 dark:border-gray-800 px-4 py-3 flex-row items-center mb-4">
                                <Ionicons name="person-outline" size={18} color="#64748b" />
                                <TextInput
                                    className="flex-1 text-base text-gray-900 dark:text-white ml-2 p-0"
                                    value={usernameInput}
                                    onChangeText={setUsernameInput}
                                    placeholder={t("profile.username_placeholder")}
                                    placeholderTextColor="#9CA3AF"
                                />
                            </View>

                            <Text className="text-gray-400 dark:text-gray-500 text-xs font-bold uppercase tracking-wider mb-2">
                                {t("profile.email")}
                            </Text>
                            <View className="bg-gray-50 dark:bg-gray-950 rounded-2xl border border-gray-100 dark:border-gray-800 px-4 py-3 flex-row items-center">
                                <Ionicons name="mail-outline" size={18} color="#64748b" />
                                <TextInput
                                    className="flex-1 text-base text-gray-900 dark:text-white ml-2 p-0"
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
                            onPress={() => router.push("/settings/change-password" as any)}
                            className="bg-white dark:bg-gray-900 p-5 rounded-3xl border border-gray-100 dark:border-gray-800 mb-6 shadow-xs flex-row justify-between items-center"
                        >
                            <View className="flex-row items-center gap-3">
                                <View className="bg-amber-50 dark:bg-amber-950/60 p-2.5 rounded-2xl border border-amber-100 dark:border-amber-900">
                                    <Ionicons name="key-outline" size={20} color="#f59e0b" />
                                </View>
                                <View>
                                    <Text className="text-gray-900 dark:text-white text-sm font-black">
                                        {t("profile.change_password")}
                                    </Text>
                                    <Text className="text-gray-400 dark:text-gray-500 text-xs">
                                        {t("profile.change_password_sub")}
                                    </Text>
                                </View>
                            </View>
                            <Ionicons name="chevron-forward" size={18} color="#9ca3af" />
                        </TouchableOpacity>

                        <TouchableOpacity
                            onPress={handleSave}
                            disabled={isSaving}
                            activeOpacity={0.85}
                            className="bg-blue-800 py-4 rounded-2xl items-center justify-center shadow-md mb-4"
                        >
                            {isSaving ? (
                                <ActivityIndicator color="#ffffff" size="small" />
                            ) : (
                                <Text className="text-white font-extrabold text-base">
                                    {t("profile.save_changes")}
                                </Text>
                            )}
                        </TouchableOpacity>

                        <TouchableOpacity
                            onPress={handleLogout}
                            activeOpacity={0.85}
                            className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 py-4 rounded-2xl items-center justify-center shadow-xs mb-8"
                        >
                            <Text className="text-rose-600 dark:text-rose-400 font-extrabold text-base">
                                {t("profile.log_out")}
                            </Text>
                        </TouchableOpacity>
                    </>
                ) : null}
            </ScrollView>
        </SafeAreaView>
    );
}
