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

export default function ChangePasswordScreen() {
    const router = useRouter();
    const { settings, t } = useAppSettings();
    const { colorScheme } = useColorScheme();
    const isDark = colorScheme === "dark";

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

    const fieldClass =
        "bg-gray-100 dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 px-4 py-3 flex-row items-center";
    const labelClass = "text-primary-900 dark:text-primary-400 text-base font-bold mb-2";
    const fieldIconColor = isDark ? "#B4ACBE" : "#8E8496";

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
            <Text className={labelClass}>{t(labelKey)}</Text>
            <View className={fieldClass}>
                <TextInput
                    className="flex-1 text-base text-gray-900 dark:text-white p-0"
                    value={value}
                    onChangeText={onChangeText}
                    placeholder={t(placeholderKey)}
                    placeholderTextColor={isDark ? "#B4ACBE" : "#8E8496"}
                    secureTextEntry={options.secureTextEntry}
                    keyboardType={options.keyboardType}
                    autoCapitalize={options.autoCapitalize}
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
                            color={fieldIconColor}
                        />
                    </TouchableOpacity>
                ) : null}
            </View>
        </View>
    );

    return (
        <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950" edges={["bottom", "left", "right"]}>
            <Stack.Screen
                options={{
                    title: t("profile.change_password"),
                    headerShadowVisible: false
                }}
            />

            <ScrollView
                className="flex-1 px-6 pt-6"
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
                    className={`h-12 rounded-xl items-center justify-center mb-3 ${
                        submitting ? "bg-gray-300 dark:bg-gray-700" : "bg-primary-800"
                    }`}
                >
                    {submitting ? (
                        <ActivityIndicator color="#ffffff" size="small" />
                    ) : (
                        <Text className="text-white font-bold text-base">
                            {t("profile.update_password_button")}
                        </Text>
                    )}
                </TouchableOpacity>

                <TouchableOpacity
                    onPress={() => router.back()}
                    disabled={submitting}
                    accessibilityRole="button"
                    className="h-12 items-center justify-center mb-6"
                >
                    <Text className="text-gray-500 dark:text-gray-400 font-bold text-base">
                        {t("profile.cancel")}
                    </Text>
                </TouchableOpacity>
            </ScrollView>
        </SafeAreaView>
    );
}