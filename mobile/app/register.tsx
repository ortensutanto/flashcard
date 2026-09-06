import React, { useState } from "react";
import {
    View,
    Text,
    TextInput,
    TouchableOpacity,
    ScrollView,
    ActivityIndicator,
    Alert
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Stack, useRouter } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useAppSettings } from "../db/helpers/app-settings-context";

export default function RegisterScreen() {
    const router = useRouter();
    const { register, t } = useAppSettings();

    const [displayName, setDisplayName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    const handleRegister = async () => {
        if (!displayName.trim()) {
            Alert.alert(t("auth.error_required_title"), t("auth.error_name_required"));
            return;
        }
        if (!email.trim() || !email.includes("@")) {
            Alert.alert(t("auth.error_required_title"), t("auth.error_email_required"));
            return;
        }
        if (!password || password.length < 6) {
            Alert.alert(t("auth.error_required_title"), t("auth.error_password_short"));
            return;
        }
        if (password !== confirmPassword) {
            Alert.alert(t("auth.error_required_title"), t("auth.error_password_mismatch"));
            return;
        }

        setSubmitting(true);
        try {
            await register(displayName.trim(), email.trim(), password);
            Alert.alert(t("auth.success_register_title"), t("auth.success_register_msg"), [
                { text: "OK", onPress: () => router.replace("/") }
            ]);
        } catch (e: any) {
            Alert.alert(t("auth.register_failed_title"), e.message || "Failed to create account.");
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950" edges={["bottom", "left", "right"]}>
            <Stack.Screen
                options={{
                    title: t("register.title"),
                    headerShadowVisible: false
                }}
            />

            <ScrollView className="flex-1 px-6 pt-6" showsVerticalScrollIndicator={false}>
                <View className="items-center mb-8">
                    <View className="w-20 h-20 bg-emerald-100 dark:bg-emerald-950/60 rounded-3xl items-center justify-center mb-4 border border-emerald-200 dark:border-emerald-900">
                        <Ionicons name="person-add" size={38} color="#047857" />
                    </View>
                    <Text className="text-gray-900 dark:text-white text-3xl font-black text-center">
                        {t("register.heading")}
                    </Text>
                    <Text className="text-gray-400 dark:text-gray-500 text-sm font-semibold text-center mt-1">
                        {t("register.subheading")}
                    </Text>
                </View>

                <View className="bg-white dark:bg-gray-900 p-6 rounded-3xl border border-gray-100 dark:border-gray-800 shadow-xs mb-6">
                    <Text className="text-gray-400 dark:text-gray-500 text-xs font-bold uppercase tracking-wider mb-2">
                        {t("register.display_name")}
                    </Text>
                    <View className="bg-gray-50 dark:bg-gray-950 rounded-2xl border border-gray-100 dark:border-gray-800 px-4 py-3.5 flex-row items-center mb-5">
                        <Ionicons name="person-outline" size={20} color="#64748b" />
                        <TextInput
                            className="flex-1 text-base text-gray-900 dark:text-white ml-3 p-0"
                            value={displayName}
                            onChangeText={setDisplayName}
                            placeholder={t("register.display_name_placeholder")}
                            placeholderTextColor="#9CA3AF"
                        />
                    </View>

                    <Text className="text-gray-400 dark:text-gray-500 text-xs font-bold uppercase tracking-wider mb-2">
                        {t("register.email")}
                    </Text>
                    <View className="bg-gray-50 dark:bg-gray-950 rounded-2xl border border-gray-100 dark:border-gray-800 px-4 py-3.5 flex-row items-center mb-5">
                        <Ionicons name="mail-outline" size={20} color="#64748b" />
                        <TextInput
                            className="flex-1 text-base text-gray-900 dark:text-white ml-3 p-0"
                            value={email}
                            onChangeText={setEmail}
                            placeholder={t("register.email_placeholder")}
                            placeholderTextColor="#9CA3AF"
                            keyboardType="email-address"
                            autoCapitalize="none"
                        />
                    </View>

                    <Text className="text-gray-400 dark:text-gray-500 text-xs font-bold uppercase tracking-wider mb-2">
                        {t("register.password")}
                    </Text>
                    <View className="bg-gray-50 dark:bg-gray-950 rounded-2xl border border-gray-100 dark:border-gray-800 px-4 py-3.5 flex-row items-center mb-5">
                        <Ionicons name="key-outline" size={20} color="#64748b" />
                        <TextInput
                            className="flex-1 text-base text-gray-900 dark:text-white ml-3 p-0"
                            value={password}
                            onChangeText={setPassword}
                            placeholder={t("register.password_placeholder")}
                            placeholderTextColor="#9CA3AF"
                            secureTextEntry={!showPassword}
                        />
                        <TouchableOpacity hitSlop={8} onPress={() => setShowPassword(!showPassword)}>
                            <Ionicons
                                name={showPassword ? "eye-off-outline" : "eye-outline"}
                                size={20}
                                color="#64748b"
                            />
                        </TouchableOpacity>
                    </View>

                    <Text className="text-gray-400 dark:text-gray-500 text-xs font-bold uppercase tracking-wider mb-2">
                        {t("register.confirm_password")}
                    </Text>
                    <View className="bg-gray-50 dark:bg-gray-950 rounded-2xl border border-gray-100 dark:border-gray-800 px-4 py-3.5 flex-row items-center">
                        <Ionicons name="shield-checkmark-outline" size={20} color="#64748b" />
                        <TextInput
                            className="flex-1 text-base text-gray-900 dark:text-white ml-3 p-0"
                            value={confirmPassword}
                            onChangeText={setConfirmPassword}
                            placeholder={t("register.confirm_password_placeholder")}
                            placeholderTextColor="#9CA3AF"
                            secureTextEntry={!showPassword}
                        />
                    </View>
                </View>

                <TouchableOpacity
                    onPress={handleRegister}
                    disabled={submitting}
                    activeOpacity={0.85}
                    className="bg-blue-800 py-4 rounded-2xl items-center justify-center shadow-md mb-6"
                >
                    {submitting ? (
                        <ActivityIndicator color="white" />
                    ) : (
                        <Text className="text-white font-black text-base">{t("register.submit_button")}</Text>
                    )}
                </TouchableOpacity>

                <View className="flex-row justify-center items-center gap-1.5 pb-10">
                    <Text className="text-gray-500 dark:text-gray-400 text-sm font-semibold">
                        {t("register.already_have_account")}
                    </Text>
                    <TouchableOpacity onPress={() => router.replace("/login" as any)}>
                        <Text className="text-blue-800 dark:text-blue-400 font-extrabold text-sm">
                            {t("register.sign_in_link")}
                        </Text>
                    </TouchableOpacity>
                </View>
            </ScrollView>
        </SafeAreaView>
    );
}
