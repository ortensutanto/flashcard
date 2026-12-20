import React, { useState, useEffect } from "react";
import {
    View,
    Text,
    TextInput,
    TouchableOpacity,
    ScrollView,
    Alert,
    ActivityIndicator,
    Modal,
    Pressable
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Stack, useRouter } from "expo-router";
import { useColorScheme } from "nativewind";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { useAppSettings } from "../../db/helpers/app-settings-context";
import { updateProfileApi } from "../../services/auth";
import { palette, controlTokens } from "../../constants/theme";

export default function ProfileSettingsScreen() {
    const router = useRouter();
    const { settings, updateSettings, logout, t } = useAppSettings();
    const { colorScheme } = useColorScheme();
    const isDark = colorScheme === "dark";
    const mode = isDark ? "dark" : "light";
    const tokens = controlTokens(isDark);
    const canvasBg = palette.canvas[mode];

    const isSignedIn = Boolean(settings.authToken);

    const [usernameInput, setUsernameInput] = useState(settings.username);
    const [emailInput, setEmailInput] = useState(settings.email);
    const [isSaving, setIsSaving] = useState(false);
    const [isLogoutVisible, setIsLogoutVisible] = useState(false);
    const [formError, setFormError] = useState<string | null>(null);

    useEffect(() => {
        setUsernameInput(settings.username);
        setEmailInput(settings.email);
    }, [settings.username, settings.email]);

    const handleSave = async () => {
        if (!isSignedIn) {
            return;
        }

        if (!usernameInput.trim()) {
            setFormError(t("auth.error_name_required"));
            return;
        }

        if (!emailInput.trim() || !emailInput.includes("@")) {
            setFormError(t("auth.error_email_required"));
            return;
        }

        setFormError(null);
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
        setIsLogoutVisible(true);
    };

    const performLogout = async (clearLocalData: boolean) => {
        setIsLogoutVisible(false);
        await logout({ clearLocalData });
        setUsernameInput("");
        setEmailInput("");
    };

    const cardSurface = {
        backgroundColor: tokens.controlFill,
        borderRadius: tokens.controlRadius,
        ...tokens.controlShadow.card
    };
    const raisedSurface = {
        backgroundColor: tokens.controlFillRaise,
        borderRadius: tokens.controlRadius,
        ...tokens.controlShadow.chip
    };
    const fieldStyle = {
        backgroundColor: tokens.controlFill,
        borderRadius: tokens.controlRadius,
        ...tokens.controlShadow.chip
    };

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: canvasBg }} edges={["bottom", "left", "right"]}>
            <Stack.Screen
                options={{
                    title: t("profile.title"),
                    headerShadowVisible: false,
                    headerTintColor: tokens.primaryText,
                    headerStyle: {
                        backgroundColor: canvasBg
                    },
                    headerTitleStyle: {
                        fontSize: 20,
                        fontWeight: "700",
                        color: tokens.title
                    }
                }}
            />

            <ScrollView
                className="flex-1 px-6 pt-5"
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
            >
                {!isSignedIn ? (
                    <View style={cardSurface} className="p-5 mb-5">
                        <MaterialIcons name="account-circle" size={32} color={tokens.secondaryText} />
                        <Text style={{ color: tokens.emphasisText }} className="text-[17px] font-bold mt-3">
                            {t("profile.guest_account")}
                        </Text>
                        <Text style={{ color: tokens.secondaryText }} className="text-[15px] mt-1 mb-5">
                            {t("profile.guest_sub")}
                        </Text>
                        <View className="flex-row gap-3">
                            <TouchableOpacity
                                activeOpacity={0.85}
                                accessibilityRole="button"
                                onPress={() => router.push("/login" as any)}
                                style={{ backgroundColor: tokens.highlight, borderRadius: tokens.controlRadius }}
                                className="flex-1 min-h-[48px] items-center justify-center"
                            >
                                <Text style={{ color: tokens.highlightInk }} className="text-[15px] font-medium">
                                    {t("profile.sign_in")}
                                </Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                activeOpacity={0.85}
                                accessibilityRole="button"
                                onPress={() => router.push("/register" as any)}
                                style={raisedSurface}
                                className="flex-1 min-h-[48px] items-center justify-center"
                            >
                                <Text style={{ color: tokens.primaryText }} className="text-[15px] font-medium">
                                    {t("profile.register")}
                                </Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                ) : null}

                {isSignedIn ? (
                    <>
                        <View className="mb-4">
                            <Text style={{ color: tokens.secondaryText }} className="text-[13px] font-medium mb-2">
                                {t("profile.username")}
                            </Text>
                            <View style={fieldStyle} className="min-h-[48px] flex-row items-center px-4 py-3">
                                <TextInput
                                    style={{ color: tokens.primaryText }}
                                    className="flex-1 text-[15px] p-0"
                                    value={usernameInput}
                                    onChangeText={(value) => {
                                        setUsernameInput(value);
                                        if (formError) setFormError(null);
                                    }}
                                    placeholder={t("profile.username_placeholder")}
                                    placeholderTextColor={tokens.secondaryText}
                                    accessibilityLabel={t("profile.username")}
                                />
                            </View>
                        </View>

                        <View className="mb-5">
                            <Text style={{ color: tokens.secondaryText }} className="text-[13px] font-medium mb-2">
                                {t("profile.email")}
                            </Text>
                            <View style={fieldStyle} className="min-h-[48px] flex-row items-center px-4 py-3">
                                <TextInput
                                    style={{ color: tokens.primaryText }}
                                    className="flex-1 text-[15px] p-0"
                                    value={emailInput}
                                    onChangeText={(value) => {
                                        setEmailInput(value);
                                        if (formError) setFormError(null);
                                    }}
                                    keyboardType="email-address"
                                    autoCapitalize="none"
                                    placeholder={t("profile.email_placeholder")}
                                    placeholderTextColor={tokens.secondaryText}
                                    accessibilityLabel={t("profile.email")}
                                />
                            </View>
                        </View>

                        <TouchableOpacity
                            activeOpacity={0.7}
                            accessibilityRole="button"
                            onPress={() => router.push("/settings/change-password" as any)}
                            style={cardSurface}
                            className="mb-5 min-h-[56px] flex-row items-center gap-3.5 px-4 py-3.5"
                        >
                            <MaterialIcons name="vpn-key" size={20} color={tokens.secondaryText} />
                            <View className="flex-1 pr-2">
                                <Text style={{ color: tokens.emphasisText }} className="text-[15px] font-medium">
                                    {t("profile.change_password")}
                                </Text>
                                <Text style={{ color: tokens.secondaryText }} className="text-[13px] mt-0.5">
                                    {t("profile.change_password_sub")}
                                </Text>
                            </View>
                            <MaterialIcons name="chevron-right" size={18} color={tokens.secondaryText} />
                        </TouchableOpacity>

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
                                <MaterialIcons
                                    name="error-outline"
                                    size={18}
                                    color={palette.rating.again[mode]}
                                />
                                <Text
                                    style={{ color: tokens.primaryText }}
                                    className="text-[13px] leading-[18px] flex-1"
                                >
                                    {formError}
                                </Text>
                            </View>
                        ) : null}

                        <TouchableOpacity
                            onPress={handleSave}
                            disabled={isSaving}
                            activeOpacity={0.85}
                            accessibilityRole="button"
                            accessibilityState={{ disabled: isSaving }}
                            style={{
                                backgroundColor: isSaving ? tokens.controlFillRaise : tokens.highlight,
                                borderRadius: tokens.controlRadius
                            }}
                            className="min-h-[48px] items-center justify-center mb-3"
                        >
                            {isSaving ? (
                                <ActivityIndicator color={tokens.secondaryText} size="small" />
                            ) : (
                                <Text style={{ color: tokens.highlightInk }} className="text-[15px] font-medium">
                                    {t("profile.save_changes")}
                                </Text>
                            )}
                        </TouchableOpacity>

                        <TouchableOpacity
                            onPress={handleLogout}
                            activeOpacity={0.85}
                            accessibilityRole="button"
                            style={raisedSurface}
                            className="min-h-[48px] items-center justify-center mb-6"
                        >
                            <Text style={{ color: palette.rating.again[mode] }} className="text-[15px] font-medium">
                                {t("profile.log_out")}
                            </Text>
                        </TouchableOpacity>
                    </>
                ) : null}
            </ScrollView>

            <Modal
                visible={isLogoutVisible}
                transparent
                animationType="fade"
                onRequestClose={() => setIsLogoutVisible(false)}
            >
                <View className="flex-1 bg-black/50 justify-center items-center px-6">
                    <Pressable
                        className="absolute inset-0"
                        onPress={() => setIsLogoutVisible(false)}
                        accessible={false}
                    />
                    <View
                        accessibilityViewIsModal
                        style={cardSurface}
                        className="w-full max-w-sm p-5"
                    >
                        <View className="flex-row items-center justify-between pb-1">
                            <Text style={{ color: tokens.title }} className="text-[20px] font-bold flex-1 pr-2">
                                {t("profile.log_out_confirm_title")}
                            </Text>
                            <TouchableOpacity
                                onPress={() => setIsLogoutVisible(false)}
                                accessibilityRole="button"
                                accessibilityLabel={t("settings.close")}
                                style={{ width: 44, height: 44, marginRight: -10 }}
                                className="items-center justify-center"
                            >
                                <MaterialIcons name="close" size={22} color={tokens.primaryText} />
                            </TouchableOpacity>
                        </View>

                        <Text
                            style={{ color: tokens.secondaryText }}
                            className="text-[15px] leading-[21px] mt-1 mb-5"
                        >
                            {t("profile.log_out_confirm_msg")}
                        </Text>

                        <View className="gap-2.5">
                            <TouchableOpacity
                                activeOpacity={0.85}
                                onPress={() => performLogout(false)}
                                accessibilityRole="button"
                                style={{
                                    backgroundColor: tokens.highlight,
                                    borderRadius: tokens.controlRadius
                                }}
                                className="min-h-[48px] items-center justify-center"
                            >
                                <Text style={{ color: tokens.highlightInk }} className="text-[15px] font-medium">
                                    {t("profile.log_out_keep_data")}
                                </Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                activeOpacity={0.85}
                                onPress={() => performLogout(true)}
                                accessibilityRole="button"
                                style={{
                                    backgroundColor: tokens.controlFillRaise,
                                    borderRadius: tokens.controlRadius,
                                    ...tokens.controlShadow.chip
                                }}
                                className="min-h-[48px] px-4 flex-row items-center justify-center gap-2"
                            >
                                <MaterialIcons
                                    name="delete-forever"
                                    size={17}
                                    color={palette.rating.again[mode]}
                                />
                                <Text
                                    style={{ color: palette.rating.again[mode] }}
                                    className="text-[15px] font-medium"
                                >
                                    {t("profile.log_out_clear_data")}
                                </Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                activeOpacity={0.85}
                                onPress={() => setIsLogoutVisible(false)}
                                accessibilityRole="button"
                                className="min-h-[44px] items-center justify-center"
                            >
                                <Text style={{ color: tokens.primaryText }} className="text-[15px] font-medium">
                                    {t("profile.cancel")}
                                </Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>
        </SafeAreaView>
    );
}
