import React, { useEffect, useState } from "react";
import {
    View,
    Text,
    TextInput,
    TouchableOpacity,
    ScrollView,
    Switch,
    Alert
} from "react-native";
import { useColorScheme } from "nativewind";
import { SafeAreaView } from "react-native-safe-area-context";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import {
    getDeckOptionsLocal,
    saveDeckOptionsLocal,
    deleteDeckLocal,
    getDecksLocal,
    resolveCanonicalDeckId
} from "../db/helpers/decks";
import { useAppSettings } from "../db/helpers/app-settings-context";
import { CustomStudyModals } from "../components/CustomStudyModals";

export default function DeckOptionsScreen() {
    const { deckId, openCustomStudy } = useLocalSearchParams<{ deckId: string; openCustomStudy?: string }>();
    const db = useSQLiteContext();
    const router = useRouter();
    const { t } = useAppSettings();

    const [newCards, setNewCards] = useState(20);
    const [maxReviews, setMaxReviews] = useState(200);
    const [ignoreLimit, setIgnoreLimit] = useState(false);
    const [publishedDeckId, setPublishedDeckId] = useState<string | null>(null);
    const [deckTitle, setDeckTitle] = useState<string>("");
    const [isOptionsModalVisible, setIsOptionsModalVisible] = useState(false);

    useEffect(() => {
        if (deckId) {
            loadOptions();
        }
    }, [deckId, db]);

    useEffect(() => {
        if (openCustomStudy === "1") {
            setIsOptionsModalVisible(true);
        }
    }, [openCustomStudy]);

    const loadOptions = async () => {
        try {
            const data = await getDeckOptionsLocal(db, deckId);
            setNewCards(data.newCardsPerDay);
            setMaxReviews(data.reviewsPerDay);
            setIgnoreLimit(data.newCardsIgnoreReviewLimit);

            const canonicalId = await resolveCanonicalDeckId(db, deckId);
            const decks = await getDecksLocal(db);
            const found = decks.find((d) => d.id === canonicalId);
            setPublishedDeckId(found?.publishedDeckId || null);
            setDeckTitle(found?.title || "");
        } catch {
            Alert.alert(t("deck_options.error_title"), t("deck_options.error_load"));
        }
    };

    const handleSave = async () => {
        try {
            await saveDeckOptionsLocal(db, deckId, {
                newCardsPerDay: newCards,
                reviewsPerDay: maxReviews,
                newCardsIgnoreReviewLimit: ignoreLimit
            });
            Alert.alert(t("deck_options.save_success_title"), t("deck_options.save_success_msg"), [
                { text: t("deck_options.ok"), onPress: () => router.back() }
            ]);
        } catch {
            Alert.alert(t("deck_options.error_title"), t("deck_options.error_save"));
        }
    };

    const updateNewCards = (val: number) => {
        setNewCards(Math.max(0, val));
    };

    const updateMaxReviews = (val: number) => {
        setMaxReviews(Math.max(0, val));
    };

    const handleDeleteDeck = () => {
        Alert.alert(
            t("deck_options.delete_deck_confirm_title"),
            t("deck_options.delete_deck_confirm_msg"),
            [
                { text: t("deck_options.cancel"), style: "cancel" },
                {
                    text: t("deck_options.delete"),
                    style: "destructive",
                    onPress: async () => {
                        try {
                            await deleteDeckLocal(db, deckId);
                            router.dismissTo("/");
                        } catch {
                            Alert.alert(t("deck_options.error_title"), t("deck_options.error_delete"));
                        }
                    }
                }
            ]
        );
    };

    const { colorScheme } = useColorScheme();
    const isDark = colorScheme === "dark";

    return (
        <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950" edges={["bottom", "left", "right"]}>
            <Stack.Screen
                options={{
                    title: t("deck_options.title"),
                    headerRight: () => (
                        <TouchableOpacity onPress={handleSave} className="p-1">
                            <MaterialIcons name="check" size={24} color={isDark ? "#B7A8C6" : "#5F4F73"} />
                        </TouchableOpacity>
                    )
                }}
            />

            <ScrollView className="flex-1 px-4 pt-4" showsVerticalScrollIndicator={false}>
                <View className="mb-6">
                    <Text className="text-primary-900 dark:text-primary-400 text-xs font-bold uppercase tracking-wider mb-5">
                        {t("deck_options.daily_limits")}
                    </Text>

                    <View className="flex-row justify-between items-center mb-6">
                        <View className="flex-1 mr-2">
                            <Text className="text-base font-bold text-gray-900 dark:text-white">{t("deck_options.new_cards")}</Text>
                            <Text className="text-xs text-gray-400 dark:text-gray-500">{t("deck_options.cards_per_day")}</Text>
                        </View>
                        <View className="flex-row items-center gap-2">
                            <TouchableOpacity
                                onPress={() => updateNewCards(newCards - 1)}
                                className="p-1"
                            >
                                <MaterialIcons name="remove-circle-outline" size={26} color={isDark ? "#B7A8C6" : "#5F4F73"} />
                            </TouchableOpacity>
                            <TextInput
                                className="w-16 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl px-2 py-1.5 text-center text-base font-bold text-gray-900 dark:text-white"
                                keyboardType="numeric"
                                value={String(newCards)}
                                onChangeText={(val) => updateNewCards(parseInt(val, 10) || 0)}
                            />
                            <TouchableOpacity
                                onPress={() => updateNewCards(newCards + 1)}
                                className="p-1"
                            >
                                <MaterialIcons name="add-circle-outline" size={26} color={isDark ? "#B7A8C6" : "#5F4F73"} />
                            </TouchableOpacity>
                        </View>
                    </View>

                    <View className="flex-row justify-between items-center mb-6">
                        <View className="flex-1 mr-2">
                            <Text className="text-base font-bold text-gray-900 dark:text-white">{t("deck_options.max_reviews")}</Text>
                            <Text className="text-xs text-gray-400 dark:text-gray-500">{t("deck_options.cards_per_day")}</Text>
                        </View>
                        <View className="flex-row items-center gap-2">
                            <TouchableOpacity
                                onPress={() => updateMaxReviews(maxReviews - 1)}
                                className="p-1"
                            >
                                <MaterialIcons name="remove-circle-outline" size={26} color={isDark ? "#B7A8C6" : "#5F4F73"} />
                            </TouchableOpacity>
                            <TextInput
                                className="w-16 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl px-2 py-1.5 text-center text-base font-bold text-gray-900 dark:text-white"
                                keyboardType="numeric"
                                value={String(maxReviews)}
                                onChangeText={(val) => updateMaxReviews(parseInt(val, 10) || 0)}
                            />
                            <TouchableOpacity
                                onPress={() => updateMaxReviews(maxReviews + 1)}
                                className="p-1"
                            >
                                <MaterialIcons name="add-circle-outline" size={26} color={isDark ? "#B7A8C6" : "#5F4F73"} />
                            </TouchableOpacity>
                        </View>
                    </View>

                    <View className="flex-row justify-between items-center py-2">
                        <Text className="text-sm font-bold text-gray-900 dark:text-white flex-1 mr-3">
                            {t("deck_options.ignore_limit")}
                        </Text>
                        <Switch
                            value={ignoreLimit}
                            onValueChange={setIgnoreLimit}
                            trackColor={{ false: isDark ? "#544A5E" : "#e2e8f0", true: "#5F4F73" }}
                            thumbColor="#ffffff"
                        />
                    </View>
                </View>

                <TouchableOpacity
                    onPress={() => setIsOptionsModalVisible(true)}
                    className="bg-primary-800 py-4 rounded-2xl items-center justify-center flex-row gap-2 mb-4"
                    activeOpacity={0.85}
                >
                    <MaterialIcons name="auto-awesome" size={18} color="white" />
                    <Text className="text-white font-bold text-base">
                        {t("deck_options.custom_study")}
                    </Text>
                </TouchableOpacity>

                {publishedDeckId ? (
                    <TouchableOpacity
                        onPress={() => router.push({ pathname: "/edit-deck", params: { deckId } })}
                        className="bg-primary-50 dark:bg-primary-950/40 border border-primary-200 dark:border-primary-900 py-4 rounded-2xl items-center justify-center flex-row gap-2 mb-4"
                        activeOpacity={0.85}
                    >
                        <MaterialIcons name="cloud-upload" size={18} color={isDark ? "#B7A8C6" : "#5F4F73"} />
                        <Text className="text-primary-800 dark:text-primary-300 font-bold text-base">
                            {t("shared_decks.edit_listing")}
                        </Text>
                    </TouchableOpacity>
                ) : null}

                <TouchableOpacity
                    onPress={handleDeleteDeck}
                    className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 py-4 rounded-2xl items-center justify-center flex-row gap-2 mb-8"
                    activeOpacity={0.85}
                >
                    <MaterialIcons name="delete" size={18} color="#e11d48" />
                    <Text className="text-rose-600 dark:text-rose-400 font-bold text-base">
                        {t("deck_options.delete_deck")}
                    </Text>
                </TouchableOpacity>
            </ScrollView>

            <CustomStudyModals
                deckId={deckId}
                deckTitle={deckTitle}
                visible={isOptionsModalVisible}
                onClose={() => setIsOptionsModalVisible(false)}
            />
        </SafeAreaView>
    );
}
