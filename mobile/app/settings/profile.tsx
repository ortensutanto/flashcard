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
import { useColorScheme } from "nativewind";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { useAppSettings } from "../../db/helpers/app-settings-context";
import { updateProfileApi } from "../../services/auth";

export default function ProfileSettingsScreen() {
    const router = useRouter();
    const { settings, updateSettings, logout, t } = useAppSettings();
    const { colorScheme } = useColorScheme();
    const isDark = colorScheme === "dark";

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

    const fieldClass =
        "bg-gray-100 dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 px-4 py-3 flex-row items-center";
    const labelClass = "text-primary-900 dark:text-primary-400 text-base font-bold mb-2";
    const fieldIconColor = isDark ? "#B4ACBE" : "#8E8496";

    return (
        <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950" edges={["bottom", "left", "right"]}>
            <Stack.Screen
                options={{
                    title: t("profile.title"),
                    headerShadowVisible: false
                }}
            />

            <ScrollView
                className="flex-1 px-6 pt-6"
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
            >
                {!isSignedIn ? (
                    <View className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 p-5 mb-5">
                        <MaterialIcons name="account-circle" size={32} color={isDark ? "#B4ACBE" : "#8E8496"} />
                        <Text className="text-lg font-bold text-gray-800 dark:text-gray-100 mt-3">
                            {t("profile.guest_account")}
                        </Text>
                        <Text className="text-base text-gray-500 dark:text-gray-400 mt-1 mb-5">
                            {t("profile.guest_sub")}
                        </Text>
                        <View className="flex-row gap-3">
                            <TouchableOpacity
                                activeOpacity={0.85}
                                accessibilityRole="button"
                                onPress={() => router.push("/login" as any)}
                                className="flex-1 h-12 items-center justify-center rounded-xl bg-primary-800"
                            >
                                <Text className="text-white font-bold text-base">{t("profile.sign_in")}</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                activeOpacity={0.85}
                                accessibilityRole="button"
                                onPress={() => router.push("/register" as any)}
                                className="flex-1 h-12 items-center justify-center rounded-xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700"
                            >
                                <Text className="text-gray-800 dark:text-gray-100 font-bold text-base">
                                    {t("profile.register")}
                                </Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                ) : null}

                {isSignedIn ? (
                    <>
                        <View className="mb-4">
                            <Text className={labelClass}>{t("profile.username")}</Text>
                            <View className={fieldClass}>
                                <TextInput
                                    className="flex-1 text-base text-gray-900 dark:text-white p-0"
                                    value={usernameInput}
                                    onChangeText={setUsernameInput}
                                    placeholder={t("profile.username_placeholder")}
                                    placeholderTextColor={isDark ? "#B4ACBE" : "#8E8496"}
                                />
                            </View>
                        </View>

                        <View className="mb-5">
                            <Text className={labelClass}>{t("profile.email")}</Text>
                            <View className={fieldClass}>
                                <TextInput
                                    className="flex-1 text-base text-gray-900 dark:text-white p-0"
                                    value={emailInput}
                                    onChangeText={setEmailInput}
                                    keyboardType="email-address"
                                    autoCapitalize="none"
                                    placeholder={t("profile.email_placeholder")}
                                    placeholderTextColor={isDark ? "#B4ACBE" : "#8E8496"}
                                />
                            </View>
                        </View>

                        <TouchableOpacity
                            activeOpacity={0.7}
                            accessibilityRole="button"
                            onPress={() => router.push("/settings/change-password" as any)}
                            className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 mb-5 flex-row items-center gap-3.5 px-4 py-4"
                        >
                            <MaterialIcons name="vpn-key" size={20} color={fieldIconColor} />
                            <View className="flex-1 pr-2">
                                <Text className="text-base text-gray-800 dark:text-gray-100 font-medium">
                                    {t("profile.change_password")}
                                </Text>
                                <Text className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
                                    {t("profile.change_password_sub")}
                                </Text>
                            </View>
                            <MaterialIcons name="chevron-right" size={18} color="#B4ACBE" />
                        </TouchableOpacity>

                        <TouchableOpacity
                            onPress={handleSave}
                            disabled={isSaving}
                            activeOpacity={0.85}
                            accessibilityRole="button"
                            accessibilityState={{ disabled: isSaving }}
                            className={`h-12 rounded-xl items-center justify-center mb-3 ${
                                isSaving ? "bg-gray-300 dark:bg-gray-700" : "bg-primary-800"
                            }`}
                        >
                            {isSaving ? (
                                <ActivityIndicator color="#ffffff" size="small" />
                            ) : (
                                <Text className="text-white font-bold text-base">
                                    {t("profile.save_changes")}
                                </Text>
                            )}
                        </TouchableOpacity>

                        <TouchableOpacity
                            onPress={handleLogout}
                            activeOpacity={0.85}
                            accessibilityRole="button"
                            className="h-12 rounded-xl items-center justify-center bg-white dark:bg-gray-900 border border-rose-200 dark:border-rose-900 mb-6"
                        >
                            <Text className="text-rose-600 dark:text-rose-400 font-bold text-base">
                                {t("profile.log_out")}
                            </Text>
                        </TouchableOpacity>
                    </>
                ) : null}
            </ScrollView>
        </SafeAreaView>
    );
}