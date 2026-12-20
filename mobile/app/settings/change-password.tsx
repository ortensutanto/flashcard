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
import { useColorScheme } from "nativewind";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { useAppSettings } from "../../db/helpers/app-settings-context";
import { changePasswordApi } from "../../services/auth";
import { palette, controlTokens } from "../../constants/theme";

export default function ChangePasswordScreen() {
    const router = useRouter();
    const { settings, t } = useAppSettings();
    const { colorScheme } = useColorScheme();
    const isDark = colorScheme === "dark";
    const mode = isDark ? "dark" : "light";
    const tokens = controlTokens(isDark);
    const canvasBg = palette.canvas[mode];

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
            Alert.alert(t("create_card.success"), t("profile.password_updated_success"), [
                { text: t("create_card.ok"), onPress: () => router.back() }
            ]);
        } catch (e: any) {
            Alert.alert(t("create_card.error"), e.message || t("profile.password_update_failed"));
        } finally {
            setSubmitting(false);
        }
    };

    const fieldStyle = {
        backgroundColor: tokens.controlFill,
        borderRadius: tokens.controlRadius,
        ...tokens.controlShadow.chip
    };

    const renderField = (
        labelKey: string,
        placeholderKey: string,
        value: string,
        onChangeText: (text: string) => void,
        options: {
            secureTextEntry?: boolean;
            keyboardType?: "default" | "email-address";
            autoCapitalize?: "none" | "sentences";
            onToggleVisible?: () => void;
            showVisibleIcon?: boolean;
        } = {}
    ) => (
        <View className="mb-5">
            <Text style={{ color: tokens.secondaryText }} className="text-[13px] font-medium mb-2">
                {t(labelKey)}
            </Text>
            <View style={fieldStyle} className="min-h-[48px] flex-row items-center px-4 py-3">
                <TextInput
                    style={{ color: tokens.primaryText }}
                    className="flex-1 text-[15px] p-0"
                    value={value}
                    onChangeText={onChangeText}
                    placeholder={t(placeholderKey)}
                    placeholderTextColor={tokens.secondaryText}
                    secureTextEntry={options.secureTextEntry}
                    keyboardType={options.keyboardType}
                    autoCapitalize={options.autoCapitalize}
                    accessibilityLabel={t(labelKey)}
                />
                {options.showVisibleIcon ? (
                    <TouchableOpacity
                        hitSlop={8}
                        accessibilityRole="button"
                        accessibilityLabel={t("profile.password")}
                        onPress={options.onToggleVisible}
                    >
                        <MaterialIcons
                            name={options.secureTextEntry ? "visibility" : "visibility-off"}
                            size={20}
                            color={tokens.secondaryText}
                        />
                    </TouchableOpacity>
                ) : null}
            </View>
        </View>
    );

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: canvasBg }} edges={["bottom", "left", "right"]}>
            <Stack.Screen
                options={{
                    title: t("profile.change_password"),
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
                {renderField(
                    "profile.current_password",
                    "profile.current_password_placeholder",
                    currentPassword,
                    setCurrentPassword,
                    {
                        secureTextEntry: !showCurrentPassword,
                        showVisibleIcon: true,
                        onToggleVisible: () => setShowCurrentPassword(!showCurrentPassword)
                    }
                )}

                {renderField(
                    "profile.new_password",
                    "profile.new_password_placeholder",
                    newPassword,
                    setNewPassword,
                    {
                        secureTextEntry: !showNewPassword,
                        showVisibleIcon: true,
                        onToggleVisible: () => setShowNewPassword(!showNewPassword)
                    }
                )}

                {renderField(
                    "profile.confirm_new_password",
                    "profile.confirm_new_password_placeholder",
                    confirmNewPassword,
                    setConfirmNewPassword,
                    { secureTextEntry: !showNewPassword }
                )}

                <TouchableOpacity
                    onPress={handleChangePassword}
                    disabled={submitting}
                    activeOpacity={0.85}
                    accessibilityRole="button"
                    accessibilityState={{ disabled: submitting }}
                    style={{
                        backgroundColor: submitting ? tokens.controlFillRaise : tokens.highlight,
                        borderRadius: tokens.controlRadius
                    }}
                    className="min-h-[48px] items-center justify-center mb-3"
                >
                    {submitting ? (
                        <ActivityIndicator color={tokens.secondaryText} size="small" />
                    ) : (
                        <Text style={{ color: tokens.highlightInk }} className="text-[15px] font-medium">
                            {t("profile.update_password_button")}
                        </Text>
                    )}
                </TouchableOpacity>

                <TouchableOpacity
                    onPress={() => router.back()}
                    disabled={submitting}
                    accessibilityRole="button"
                    className="min-h-[48px] items-center justify-center mb-6"
                >
                    <Text style={{ color: tokens.secondaryText }} className="text-[15px] font-medium">
                        {t("profile.cancel")}
                    </Text>
                </TouchableOpacity>
            </ScrollView>
        </SafeAreaView>
    );
}
