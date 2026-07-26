import React, { useEffect, useState } from "react";
import {
    View,
    Text,
    TextInput,
    TouchableOpacity,
    ScrollView,
    Switch,
    Alert,
    Modal,
    StyleSheet
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import Ionicons from "@expo/vector-icons/Ionicons";
import { getDeckOptionsLocal, saveDeckOptionsLocal } from "../db/helpers/decks";

export default function DeckOptionsScreen() {
    const { deckId } = useLocalSearchParams<{ deckId: string }>();
    const db = useSQLiteContext();
    const router = useRouter();

    const [newCards, setNewCards] = useState(20);
    const [maxReviews, setMaxReviews] = useState(200);
    const [ignoreLimit, setIgnoreLimit] = useState(false);
    const [isCustomStudyModalVisible, setIsCustomStudyModalVisible] = useState(false);

    useEffect(() => {
        if (deckId) {
            loadOptions();
        }
    }, [deckId, db]);

    const loadOptions = async () => {
        try {
            const data = await getDeckOptionsLocal(db, deckId);
            setNewCards(data.newCardsPerDay);
            setMaxReviews(data.reviewsPerDay);
            setIgnoreLimit(data.newCardsIgnoreReviewLimit);
        } catch (error) {
            Alert.alert("Error", "Failed to load deck options.");
        }
    };

    const handleSave = async () => {
        try {
            await saveDeckOptionsLocal(db, deckId, {
                newCardsPerDay: newCards,
                reviewsPerDay: maxReviews,
                newCardsIgnoreReviewLimit: ignoreLimit
            });
            Alert.alert("Success", "Deck options saved successfully!", [
                { text: "OK", onPress: () => router.back() }
            ]);
        } catch (error) {
            Alert.alert("Error", "Failed to save deck options.");
        }
    };

    const updateNewCards = (val: number) => {
        setNewCards(Math.max(0, val));
    };

    const updateMaxReviews = (val: number) => {
        setMaxReviews(Math.max(0, val));
    };

    return (
        <SafeAreaView style={styles.container} edges={["bottom", "left", "right"]}>
            <Stack.Screen
                options={{
                    title: "Deck Options",
                    headerRight: () => (
                        <TouchableOpacity onPress={handleSave} className="p-1">
                            <Ionicons name="checkmark-sharp" size={24} color="black" />
                        </TouchableOpacity>
                    )
                }}
            />

            <ScrollView className="flex-1 px-4 pt-4" showsVerticalScrollIndicator={false}>
                <View className="bg-white p-5 rounded-2xl border border-gray-100 mb-6 shadow-xs">
                    <Text className="text-blue-900 text-xs font-bold uppercase tracking-wider mb-5">
                        Daily Limits
                    </Text>

                    <View className="flex-row justify-between items-center mb-6 pb-4 border-b border-gray-100">
                        <View className="flex-1 mr-2">
                            <Text className="text-base font-bold text-gray-900">New Cards</Text>
                            <Text className="text-xs text-gray-400">Cards per day</Text>
                        </View>
                        <View className="flex-row items-center gap-2">
                            <TouchableOpacity
                                onPress={() => updateNewCards(newCards - 1)}
                                className="p-1"
                            >
                                <Ionicons name="remove-circle-outline" size={26} color="#1e40af" />
                            </TouchableOpacity>
                            <TextInput
                                className="w-16 bg-gray-50 border border-gray-200 rounded-xl px-2 py-1.5 text-center text-base font-bold text-gray-900"
                                keyboardType="numeric"
                                value={String(newCards)}
                                onChangeText={(t) => updateNewCards(parseInt(t, 10) || 0)}
                            />
                            <TouchableOpacity
                                onPress={() => updateNewCards(newCards + 1)}
                                className="p-1"
                            >
                                <Ionicons name="add-circle-outline" size={26} color="#1e40af" />
                            </TouchableOpacity>
                        </View>
                    </View>

                    <View className="flex-row justify-between items-center mb-6 pb-4 border-b border-gray-100">
                        <View className="flex-1 mr-2">
                            <Text className="text-base font-bold text-gray-900">Maximum Reviews</Text>
                            <Text className="text-xs text-gray-400">Cards per day</Text>
                        </View>
                        <View className="flex-row items-center gap-2">
                            <TouchableOpacity
                                onPress={() => updateMaxReviews(maxReviews - 1)}
                                className="p-1"
                            >
                                <Ionicons name="remove-circle-outline" size={26} color="#1e40af" />
                            </TouchableOpacity>
                            <TextInput
                                className="w-16 bg-gray-50 border border-gray-200 rounded-xl px-2 py-1.5 text-center text-base font-bold text-gray-900"
                                keyboardType="numeric"
                                value={String(maxReviews)}
                                onChangeText={(t) => updateMaxReviews(parseInt(t, 10) || 0)}
                            />
                            <TouchableOpacity
                                onPress={() => updateMaxReviews(maxReviews + 1)}
                                className="p-1"
                            >
                                <Ionicons name="add-circle-outline" size={26} color="#1e40af" />
                            </TouchableOpacity>
                        </View>
                    </View>

                    <View className="flex-row justify-between items-center py-2">
                        <Text className="text-sm font-bold text-gray-900 flex-1 mr-3">
                            New cards ignore review limit
                        </Text>
                        <Switch
                            value={ignoreLimit}
                            onValueChange={setIgnoreLimit}
                            trackColor={{ false: "#e2e8f0", true: "#1e40af" }}
                            thumbColor="#ffffff"
                        />
                    </View>
                </View>

                <TouchableOpacity
                    onPress={() => setIsCustomStudyModalVisible(true)}
                    className="bg-blue-800 py-4 rounded-2xl items-center justify-center flex-row gap-2"
                    activeOpacity={0.85}
                >
                    <Ionicons name="sparkles-outline" size={18} color="white" />
                    <Text className="text-white font-extrabold text-sm uppercase tracking-wider">
                        Custom Study
                    </Text>
                </TouchableOpacity>
            </ScrollView>

            <Modal
                visible={isCustomStudyModalVisible}
                animationType="fade"
                transparent={true}
                onRequestClose={() => setIsCustomStudyModalVisible(false)}
            >
                <View className="flex-1 bg-black/50 justify-center items-center px-6">
                    <View className="bg-white rounded-3xl p-6 w-full max-w-sm border border-gray-100 shadow-xl">
                        <View className="flex-row justify-between items-center mb-6 border-b border-gray-100 pb-3">
                            <Text className="text-gray-900 text-lg font-black uppercase tracking-wider">
                                Custom Study Options
                            </Text>
                            <TouchableOpacity onPress={() => setIsCustomStudyModalVisible(false)} className="p-1">
                                <Ionicons name="close" size={24} color="#1e293b" />
                            </TouchableOpacity>
                        </View>

                        <TouchableOpacity
                            onPress={() => {
                                setIsCustomStudyModalVisible(false);
                            }}
                            className="bg-blue-800 py-3.5 px-4 rounded-2xl items-center flex-row justify-center gap-2 mb-3"
                            activeOpacity={0.85}
                        >
                            <Ionicons name="pricetag-outline" size={18} color="white" />
                            <Text className="text-white font-bold text-sm">Study by Tag</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            onPress={() => setIsCustomStudyModalVisible(false)}
                            className="bg-gray-100 py-3.5 px-4 rounded-2xl items-center justify-center mt-2 border border-gray-200"
                        >
                            <Text className="text-gray-700 font-bold text-sm">Cancel</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: "#F9FAFB",
    },
});
