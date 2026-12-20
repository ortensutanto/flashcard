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
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { useAppSettings } from "../db/helpers/app-settings-context";
import { useColorScheme } from "nativewind";

export default function RegisterScreen() {
    const router = useRouter();
    const { register, t } = useAppSettings();
    const { colorScheme } = useColorScheme();
    const isDark = colorScheme === "dark";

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
                <View className="mb-8">
                    <Text className="text-gray-900 dark:text-white text-3xl font-bold text-center">
                        {t("register.heading")}
                    </Text>
                    <Text className="text-gray-400 dark:text-gray-500 text-sm font-semibold text-center mt-1">
                        {t("register.subheading")}
                    </Text>
                </View>

                <View className="mb-6">
                    <Text className="text-primary-800 dark:text-primary-400 text-base font-bold mb-2">
                        {t("register.display_name")}
                    </Text>
                    <View className="bg-gray-100 dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 px-4 py-3.5 flex-row items-center mb-5">
                        <TextInput
                            className="flex-1 text-base text-gray-900 dark:text-white p-0"
                            value={displayName}
                            onChangeText={setDisplayName}
                            placeholder={t("register.display_name_placeholder")}
                            placeholderTextColor={isDark ? "#B4ACBE" : "#8E8496"}
                        />
                    </View>

                    <Text className="text-primary-800 dark:text-primary-400 text-base font-bold mb-2">
                        {t("register.email")}
                    </Text>
                    <View className="bg-gray-100 dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 px-4 py-3.5 flex-row items-center mb-5">
                        <TextInput
                            className="flex-1 text-base text-gray-900 dark:text-white p-0"
                            value={email}
                            onChangeText={setEmail}
                            placeholder={t("register.email_placeholder")}
                            placeholderTextColor={isDark ? "#B4ACBE" : "#8E8496"}
                            keyboardType="email-address"
                            autoCapitalize="none"
                        />
                    </View>

                    <Text className="text-primary-800 dark:text-primary-400 text-base font-bold mb-2">
                        {t("register.password")}
                    </Text>
                    <View className="bg-gray-100 dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 px-4 py-3.5 flex-row items-center mb-5">
                        <TextInput
                            className="flex-1 text-base text-gray-900 dark:text-white p-0"
                            value={password}
                            onChangeText={setPassword}
                            placeholder={t("register.password_placeholder")}
                            placeholderTextColor={isDark ? "#B4ACBE" : "#8E8496"}
                            secureTextEntry={!showPassword}
                        />
                        <TouchableOpacity hitSlop={8} onPress={() => setShowPassword(!showPassword)}>
                            <MaterialIcons
                                name={showPassword ? "visibility-off" : "visibility"}
                                size={20}
                                color="#8E8496"
                            />
                        </TouchableOpacity>
                    </View>

                    <Text className="text-primary-800 dark:text-primary-400 text-base font-bold mb-2">
                        {t("register.confirm_password")}
                    </Text>
                    <View className="bg-gray-100 dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 px-4 py-3.5 flex-row items-center">
                        <TextInput
                            className="flex-1 text-base text-gray-900 dark:text-white p-0"
                            value={confirmPassword}
                            onChangeText={setConfirmPassword}
                            placeholder={t("register.confirm_password_placeholder")}
                            placeholderTextColor={isDark ? "#B4ACBE" : "#8E8496"}
                            secureTextEntry={!showPassword}
                        />
                    </View>
                </View>

                <TouchableOpacity
                    onPress={handleRegister}
                    disabled={submitting}
                    activeOpacity={0.85}
                    className="bg-primary-800 py-4 rounded-xl items-center justify-center mb-6"
                >
                    {submitting ? (
                        <ActivityIndicator color="white" />
                    ) : (
                        <Text className="text-white font-bold text-base">{t("register.submit_button")}</Text>
                    )}
                </TouchableOpacity>

                <View className="flex-row justify-center items-center gap-1.5 pb-10">
                    <Text className="text-gray-500 dark:text-gray-400 text-sm font-semibold">
                        {t("register.already_have_account")}
                    </Text>
                    <TouchableOpacity onPress={() => router.replace("/login" as any)}>
                        <Text className="text-primary-800 dark:text-primary-400 font-bold text-sm">
                            {t("register.sign_in_link")}
                        </Text>
                    </TouchableOpacity>
                </View>
            </ScrollView>
        </SafeAreaView>
    );
}
