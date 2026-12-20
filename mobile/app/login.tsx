import React, { useState } from "react";
import {
    View,
    Text,
    TextInput,
    TouchableOpacity,
    ScrollView,
    ActivityIndicator,
    Alert,
    KeyboardAvoidingView,
    Platform
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Stack, useRouter } from "expo-router";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { useAppSettings } from "../db/helpers/app-settings-context";
import { useColorScheme } from "nativewind";
import { palette, controlTokens } from "../constants/theme";

export default function LoginScreen() {
    const router = useRouter();
    const { login, t } = useAppSettings();
    const { colorScheme } = useColorScheme();
    const isDark = colorScheme === "dark";
    const mode = isDark ? "dark" : "light";
    const tokens = controlTokens(isDark);
    const canvasBg = palette.canvas[mode];

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [focusedField, setFocusedField] = useState<"email" | "password" | null>(null);
    const [formError, setFormError] = useState<string | null>(null);
    const [submitting, setSubmitting] = useState(false);

    const handleLogin = async () => {
        if (!email.trim()) {
            setFormError(t("auth.error_email_required"));
            return;
        }
        if (!password) {
            setFormError(t("auth.error_password_required"));
            return;
        }

        setFormError(null);
        setSubmitting(true);
        try {
            await login(email.trim(), password);
            router.replace("/");
        } catch (e: any) {
            Alert.alert(t("auth.login_failed_title"), e.message || "Invalid credentials.");
        } finally {
            setSubmitting(false);
        }
    };

    const fieldStyle = (field: "email" | "password") => ({
        backgroundColor:
            focusedField === field ? tokens.controlFillSelected : tokens.controlFill,
        borderRadius: tokens.controlRadius,
        ...tokens.controlShadow.chip
    });

    return (
        <SafeAreaView
            style={{ flex: 1, backgroundColor: canvasBg }}
            edges={["top", "bottom", "left", "right"]}
        >
            <Stack.Screen options={{ headerShown: false }} />

            <KeyboardAvoidingView
                style={{ flex: 1 }}
                behavior={Platform.OS === "ios" ? "padding" : undefined}
            >
                <ScrollView
                    className="flex-1"
                    contentContainerStyle={{ paddingBottom: 24 }}
                    keyboardShouldPersistTaps="handled"
                    showsVerticalScrollIndicator={false}
                >
                    <View className="px-6">
                        <TouchableOpacity
                            onPress={() => router.back()}
                            accessibilityRole="button"
                            accessibilityLabel={t("auth.back")}
                            className="-ml-2.5 mt-1 mb-6 h-11 w-11 items-center justify-center"
                        >
                            <MaterialIcons name="arrow-back" size={24} color={tokens.primaryText} />
                        </TouchableOpacity>

                        <Text style={{ color: tokens.title }} className="text-[26px] font-bold">
                            {t("login.heading")}
                        </Text>
                        <Text
                            style={{ color: tokens.secondaryText }}
                            className="text-[15px] leading-[21px] mt-2 mb-8"
                        >
                            {t("login.subheading")}
                        </Text>

                        <Text
                            style={{ color: tokens.secondaryText }}
                            className="text-[13px] font-medium mb-2"
                        >
                            {t("login.email")}
                        </Text>
                        <View style={fieldStyle("email")} className="min-h-[52px] px-4 flex-row items-center mb-4">
                            <TextInput
                                style={{ color: tokens.primaryText }}
                                className="flex-1 text-[17px] p-0"
                                value={email}
                                onChangeText={(value) => {
                                    setEmail(value);
                                    if (formError) setFormError(null);
                                }}
                                onFocus={() => setFocusedField("email")}
                                onBlur={() => setFocusedField(null)}
                                placeholder={t("login.email_placeholder")}
                                placeholderTextColor={tokens.secondaryText}
                                selectionColor={tokens.highlight}
                                keyboardType="email-address"
                                autoCapitalize="none"
                                autoComplete="email"
                                textContentType="emailAddress"
                                accessibilityLabel={t("login.email")}
                            />
                        </View>

                        <Text
                            style={{ color: tokens.secondaryText }}
                            className="text-[13px] font-medium mb-2"
                        >
                            {t("login.password")}
                        </Text>
                        <View style={fieldStyle("password")} className="min-h-[52px] pl-4 pr-1 flex-row items-center mb-4">
                            <TextInput
                                style={{ color: tokens.primaryText }}
                                className="flex-1 text-[17px] p-0"
                                value={password}
                                onChangeText={(value) => {
                                    setPassword(value);
                                    if (formError) setFormError(null);
                                }}
                                onFocus={() => setFocusedField("password")}
                                onBlur={() => setFocusedField(null)}
                                placeholder={t("login.password_placeholder")}
                                placeholderTextColor={tokens.secondaryText}
                                selectionColor={tokens.highlight}
                                secureTextEntry={!showPassword}
                                autoComplete="current-password"
                                textContentType="password"
                                accessibilityLabel={t("login.password")}
                            />
                            <TouchableOpacity
                                hitSlop={8}
                                onPress={() => setShowPassword(!showPassword)}
                                accessibilityRole="button"
                                accessibilityLabel={
                                    showPassword ? t("auth.hide_password") : t("auth.show_password")
                                }
                                className="h-11 w-11 items-center justify-center"
                            >
                                <MaterialIcons
                                    name={showPassword ? "visibility-off" : "visibility"}
                                    size={20}
                                    color={tokens.secondaryText}
                                />
                            </TouchableOpacity>
                        </View>

                        {formError ? (
                            <View
                                accessibilityLiveRegion="polite"
                                style={{
                                    backgroundColor: tokens.controlFillRaise,
                                    borderRadius: tokens.controlRadius,
                                    ...tokens.controlShadow.chip
                                }}
                                className="mb-4 p-3 flex-row items-center gap-2"
                            >
                                <MaterialIcons name="error-outline" size={18} color={palette.rating.again[mode]} />
                                <Text style={{ color: tokens.primaryText }} className="text-[13px] leading-[18px] flex-1">
                                    {formError}
                                </Text>
                            </View>
                        ) : null}

                        <TouchableOpacity
                            onPress={handleLogin}
                            disabled={submitting}
                            activeOpacity={0.85}
                            accessibilityRole="button"
                            accessibilityState={{ disabled: submitting }}
                            style={{
                                backgroundColor: tokens.highlight,
                                borderRadius: tokens.controlRadius
                            }}
                            className="min-h-[52px] items-center justify-center mt-4 mb-8"
                        >
                            {submitting ? (
                                <ActivityIndicator color={tokens.highlightInk} />
                            ) : (
                                <Text style={{ color: tokens.highlightInk }} className="text-[15px] font-medium">
                                    {t("login.submit_button")}
                                </Text>
                            )}
                        </TouchableOpacity>

                        <View className="flex-row justify-center items-center gap-1.5 pb-10">
                            <Text style={{ color: tokens.secondaryText }} className="text-[15px]">
                                {t("login.dont_have_account")}
                            </Text>
                            <TouchableOpacity
                                onPress={() => router.replace("/register" as any)}
                                accessibilityRole="link"
                                hitSlop={12}
                            >
                                <Text style={{ color: tokens.title }} className="text-[15px] font-bold">
                                    {t("login.create_account_link")}
                                </Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </ScrollView>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}
