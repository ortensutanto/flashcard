import React, { useState } from "react";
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
import { changePasswordApi } from "../../services/auth";

export default function ChangePasswordScreen() {
    const router = useRouter();
    const { settings, t } = useAppSettings();

    const [currentPassword, setCurrentPassword] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [confirmNewPassword, setConfirmNewPassword] = useState("");
    const [showCurrentPassword, setShowCurrentPassword] = useState(false);
    const [showNewPassword, setShowNewPassword] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    const handleChangePassword = async () => {
        if (!currentPassword) {
            Alert.alert(
                t("auth.error_required_title"),
                t("profile.error_current_password_required") || "Please enter your current password."
            );
            return;
        }

        if (!newPassword || newPassword.length < 6) {
            Alert.alert(t("auth.error_required_title"), t("auth.error_password_short"));
            return;
        }

        if (newPassword !== confirmNewPassword) {
            Alert.alert(t("auth.error_required_title"), t("auth.error_password_mismatch"));
            return;
        }

        setSubmitting(true);
        try {
            await changePasswordApi(settings.authToken, currentPassword, newPassword);
            Alert.alert("Success", t("profile.password_updated_success"), [
                { text: "OK", onPress: () => router.back() }
            ]);
        } catch (e: any) {
            Alert.alert("Error", e.message || "Failed to update password.");
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950" edges={["bottom", "left", "right"]}>
            <Stack.Screen
                options={{
                    title: t("profile.change_password"),
                    headerShadowVisible: false
                }}
            />

            <ScrollView className="flex-1 px-5 pt-4" showsVerticalScrollIndicator={false}>
                <View className="items-center my-6">
                    <View className="w-16 h-16 bg-amber-50 dark:bg-amber-950/60 rounded-3xl items-center justify-center mb-3 border border-amber-100 dark:border-amber-900 shadow-xs">
                        <Ionicons name="key" size={30} color="#f59e0b" />
                    </View>
                    <Text className="text-gray-900 dark:text-white text-2xl font-black text-center">
                        {t("profile.change_password")}
                    </Text>
                    <Text className="text-gray-400 dark:text-gray-500 text-sm font-semibold text-center mt-1">
                        {t("profile.change_password_sub")}
                    </Text>
                </View>

                <View className="bg-white dark:bg-gray-900 p-5 rounded-3xl border border-gray-100 dark:border-gray-800 shadow-xs mb-6">
                    <Text className="text-gray-400 dark:text-gray-500 text-xs font-bold uppercase tracking-wider mb-2">
                        {t("profile.current_password")}
                    </Text>
                    <View className="bg-gray-50 dark:bg-gray-950 rounded-2xl border border-gray-100 dark:border-gray-800 px-4 py-3.5 flex-row items-center mb-5">
                        <Ionicons name="lock-closed-outline" size={18} color="#64748b" />
                        <TextInput
                            className="flex-1 text-base text-gray-900 dark:text-white ml-3 p-0"
                            value={currentPassword}
                            onChangeText={setCurrentPassword}
                            placeholder={t("profile.current_password_placeholder")}
                            placeholderTextColor="#9CA3AF"
                            secureTextEntry={!showCurrentPassword}
                        />
                        <TouchableOpacity hitSlop={8} onPress={() => setShowCurrentPassword(!showCurrentPassword)}>
                            <Ionicons
                                name={showCurrentPassword ? "eye-off-outline" : "eye-outline"}
                                size={20}
                                color="#64748b"
                            />
                        </TouchableOpacity>
                    </View>

                    <Text className="text-gray-400 dark:text-gray-500 text-xs font-bold uppercase tracking-wider mb-2">
                        {t("profile.new_password")}
                    </Text>
                    <View className="bg-gray-50 dark:bg-gray-950 rounded-2xl border border-gray-100 dark:border-gray-800 px-4 py-3.5 flex-row items-center mb-5">
                        <Ionicons name="key-outline" size={18} color="#64748b" />
                        <TextInput
                            className="flex-1 text-base text-gray-900 dark:text-white ml-3 p-0"
                            value={newPassword}
                            onChangeText={setNewPassword}
                            placeholder={t("profile.new_password_placeholder")}
                            placeholderTextColor="#9CA3AF"
                            secureTextEntry={!showNewPassword}
                        />
                        <TouchableOpacity hitSlop={8} onPress={() => setShowNewPassword(!showNewPassword)}>
                            <Ionicons
                                name={showNewPassword ? "eye-off-outline" : "eye-outline"}
                                size={20}
                                color="#64748b"
                            />
                        </TouchableOpacity>
                    </View>

                    <Text className="text-gray-400 dark:text-gray-500 text-xs font-bold uppercase tracking-wider mb-2">
                        {t("profile.confirm_new_password")}
                    </Text>
                    <View className="bg-gray-50 dark:bg-gray-950 rounded-2xl border border-gray-100 dark:border-gray-800 px-4 py-3.5 flex-row items-center">
                        <Ionicons name="shield-checkmark-outline" size={18} color="#64748b" />
                        <TextInput
                            className="flex-1 text-base text-gray-900 dark:text-white ml-3 p-0"
                            value={confirmNewPassword}
                            onChangeText={setConfirmNewPassword}
                            placeholder={t("profile.confirm_new_password_placeholder")}
                            placeholderTextColor="#9CA3AF"
                            secureTextEntry={!showNewPassword}
                        />
                    </View>
                </View>

                <TouchableOpacity
                    onPress={handleChangePassword}
                    disabled={submitting}
                    activeOpacity={0.85}
                    className="bg-blue-800 py-4 rounded-2xl items-center justify-center shadow-md mb-4"
                >
                    {submitting ? (
                        <ActivityIndicator color="#ffffff" size="small" />
                    ) : (
                        <Text className="text-white font-extrabold text-base">
                            {t("profile.update_password_button")}
                        </Text>
                    )}
                </TouchableOpacity>

                <TouchableOpacity
                    onPress={() => router.back()}
                    disabled={submitting}
                    className="py-3 items-center mb-8"
                >
                    <Text className="text-gray-400 dark:text-gray-500 font-bold text-sm">
                        {t("profile.cancel")}
                    </Text>
                </TouchableOpacity>
            </ScrollView>
        </SafeAreaView>
    );
}
