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

export default function LoginScreen() {
    const router = useRouter();
    const { login } = useAppSettings();

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    const handleLogin = async () => {
        if (!email.trim()) {
            Alert.alert("Input Required", "Please enter your email address.");
            return;
        }
        if (!password) {
            Alert.alert("Input Required", "Please enter your password.");
            return;
        }

        setSubmitting(true);
        try {
            await login(email.trim(), password);
            Alert.alert("Welcome Back!", "Successfully logged into Synapz Flashcards.", [
                { text: "OK", onPress: () => router.replace("/") }
            ]);
        } catch (e: any) {
            Alert.alert("Login Failed", e.message || "Invalid credentials.");
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950" edges={["bottom", "left", "right"]}>
            <Stack.Screen
                options={{
                    title: "Sign In",
                    headerShadowVisible: false
                }}
            />

            <ScrollView className="flex-1 px-6 pt-6" showsVerticalScrollIndicator={false}>
                <View className="items-center mb-8">
                    <View className="w-20 h-20 bg-blue-100 dark:bg-blue-950/60 rounded-3xl items-center justify-center mb-4 border border-blue-200 dark:border-blue-900">
                        <Ionicons name="lock-closed" size={40} color="#1e40af" />
                    </View>
                    <Text className="text-gray-900 dark:text-white text-3xl font-black text-center">
                        Welcome Back
                    </Text>
                    <Text className="text-gray-400 dark:text-gray-500 text-sm font-semibold text-center mt-1">
                        Sign in to sync your flashcard collection across devices
                    </Text>
                </View>

                <View className="bg-white dark:bg-gray-900 p-6 rounded-3xl border border-gray-100 dark:border-gray-800 shadow-xs mb-6">
                    <Text className="text-gray-400 dark:text-gray-500 text-xs font-bold uppercase tracking-wider mb-2">
                        Email Address
                    </Text>
                    <View className="bg-gray-50 dark:bg-gray-950 rounded-2xl border border-gray-100 dark:border-gray-800 px-4 py-3.5 flex-row items-center mb-5">
                        <Ionicons name="mail-outline" size={20} color="#64748b" />
                        <TextInput
                            className="flex-1 text-base text-gray-900 dark:text-white ml-3 p-0"
                            value={email}
                            onChangeText={setEmail}
                            placeholder="your.email@domain.com"
                            placeholderTextColor="#9CA3AF"
                            keyboardType="email-address"
                            autoCapitalize="none"
                        />
                    </View>

                    <Text className="text-gray-400 dark:text-gray-500 text-xs font-bold uppercase tracking-wider mb-2">
                        Password
                    </Text>
                    <View className="bg-gray-50 dark:bg-gray-950 rounded-2xl border border-gray-100 dark:border-gray-800 px-4 py-3.5 flex-row items-center">
                        <Ionicons name="key-outline" size={20} color="#64748b" />
                        <TextInput
                            className="flex-1 text-base text-gray-900 dark:text-white ml-3 p-0"
                            value={password}
                            onChangeText={setPassword}
                            placeholder="Enter your password"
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
                </View>

                <TouchableOpacity
                    onPress={handleLogin}
                    disabled={submitting}
                    activeOpacity={0.85}
                    className="bg-blue-800 py-4 rounded-2xl items-center justify-center shadow-md mb-6"
                >
                    {submitting ? (
                        <ActivityIndicator color="white" />
                    ) : (
                        <Text className="text-white font-black text-base">Sign In</Text>
                    )}
                </TouchableOpacity>

                <View className="flex-row justify-center items-center gap-1.5 pb-10">
                    <Text className="text-gray-500 dark:text-gray-400 text-sm font-semibold">
                        Don't have an account?
                    </Text>
                    <TouchableOpacity onPress={() => router.replace("/register" as any)}>
                        <Text className="text-blue-800 dark:text-blue-400 font-extrabold text-sm">
                            Create Account
                        </Text>
                    </TouchableOpacity>
                </View>
            </ScrollView>
        </SafeAreaView>
    );
}
