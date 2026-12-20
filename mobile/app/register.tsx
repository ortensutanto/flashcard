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

type Field = "displayName" | "email" | "password" | "confirmPassword";

export default function RegisterScreen() {
    const router = useRouter();
    const { register, t } = useAppSettings();
    const { colorScheme } = useColorScheme();
    const isDark = colorScheme === "dark";
    const mode = isDark ? "dark" : "light";
    const tokens = controlTokens(isDark);
    const canvasBg = palette.canvas[mode];

    const [displayName, setDisplayName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [focusedField, setFocusedField] = useState<Field | null>(null);
    const [formError, setFormError] = useState<string | null>(null);
    const [submitting, setSubmitting] = useState(false);

    const handleRegister = async () => {
        if (!displayName.trim()) {
            setFormError(t("auth.error_name_required"));
            return;
        }
        if (!email.trim() || !email.includes("@")) {
            setFormError(t("auth.error_email_required"));
            return;
        }
        if (!password || password.length < 6) {
            setFormError(t("auth.error_password_short"));
            return;
        }
        if (password !== confirmPassword) {
            setFormError(t("auth.error_password_mismatch"));
            return;
        }

        setFormError(null);
        setSubmitting(true);
        try {
            await register(displayName.trim(), email.trim(), password);
            router.replace("/");
        } catch (e: any) {
            Alert.alert(t("auth.register_failed_title"), e.message || "Failed to create account.");
        } finally {
            setSubmitting(false);
        }
    };

    const fieldStyle = (field: Field) => ({
        backgroundColor:
            focusedField === field ? tokens.controlFillSelected : tokens.controlFill,
        borderRadius: tokens.controlRadius,
        ...tokens.controlShadow.chip
    });

    const focusProps = (field: Field) => ({
        onFocus: () => setFocusedField(field),
        onBlur: () => setFocusedField(null)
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
                            {t("register.heading")}
                        </Text>
                        <Text
                            style={{ color: tokens.secondaryText }}
                            className="text-[15px] leading-[21px] mt-2 mb-8"
                        >
                            {t("register.subheading")}
                        </Text>

                        <Text
                            style={{ color: tokens.secondaryText }}
                            className="text-[13px] font-medium mb-2"
                        >
                            {t("register.display_name")}
                        </Text>
                        <View style={fieldStyle("displayName")} className="min-h-[52px] px-4 flex-row items-center mb-4">
                            <TextInput
                                style={{ color: tokens.primaryText }}
                                className="flex-1 text-[17px] p-0"
                                value={displayName}
                                onChangeText={(value) => {
                                    setDisplayName(value);
                                    if (formError) setFormError(null);
                                }}
                                {...focusProps("displayName")}
                                placeholder={t("register.display_name_placeholder")}
                                placeholderTextColor={tokens.secondaryText}
                                selectionColor={tokens.highlight}
                                autoComplete="name"
                                accessibilityLabel={t("register.display_name")}
                            />
                        </View>

                        <Text
                            style={{ color: tokens.secondaryText }}
                            className="text-[13px] font-medium mb-2"
                        >
                            {t("register.email")}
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
                                {...focusProps("email")}
                                placeholder={t("register.email_placeholder")}
                                placeholderTextColor={tokens.secondaryText}
                                selectionColor={tokens.highlight}
                                keyboardType="email-address"
                                autoCapitalize="none"
                                autoComplete="email"
                                textContentType="emailAddress"
                                accessibilityLabel={t("register.email")}
                            />
                        </View>

                        <Text
                            style={{ color: tokens.secondaryText }}
                            className="text-[13px] font-medium mb-2"
                        >
                            {t("register.password")}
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
                                {...focusProps("password")}
                                placeholder={t("register.password_placeholder")}
                                placeholderTextColor={tokens.secondaryText}
                                selectionColor={tokens.highlight}
                                secureTextEntry={!showPassword}
                                autoComplete="new-password"
                                textContentType="newPassword"
                                accessibilityLabel={t("register.password")}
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

                        <Text
                            style={{ color: tokens.secondaryText }}
                            className="text-[13px] font-medium mb-2"
                        >
                            {t("register.confirm_password")}
                        </Text>
                        <View style={fieldStyle("confirmPassword")} className="min-h-[52px] pl-4 pr-1 flex-row items-center mb-4">
                            <TextInput
                                style={{ color: tokens.primaryText }}
                                className="flex-1 text-[17px] p-0"
                                value={confirmPassword}
                                onChangeText={(value) => {
                                    setConfirmPassword(value);
                                    if (formError) setFormError(null);
                                }}
                                {...focusProps("confirmPassword")}
                                placeholder={t("register.confirm_password_placeholder")}
                                placeholderTextColor={tokens.secondaryText}
                                selectionColor={tokens.highlight}
                                secureTextEntry={!showPassword}
                                autoComplete="new-password"
                                textContentType="newPassword"
                                accessibilityLabel={t("register.confirm_password")}
                            />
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
                            onPress={handleRegister}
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
                                    {t("register.submit_button")}
                                </Text>
                            )}
                        </TouchableOpacity>

                        <View className="flex-row justify-center items-center gap-1.5 pb-10">
                            <Text style={{ color: tokens.secondaryText }} className="text-[15px]">
                                {t("register.already_have_account")}
                            </Text>
                            <TouchableOpacity
                                onPress={() => router.replace("/login" as any)}
                                accessibilityRole="link"
                                hitSlop={12}
                            >
                                <Text style={{ color: tokens.title }} className="text-[15px] font-bold">
                                    {t("register.sign_in_link")}
                                </Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </ScrollView>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}
