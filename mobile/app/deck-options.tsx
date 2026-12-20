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
import ConfirmModal from "../components/ConfirmModal";
import { palette } from "../constants/theme";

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
    const [isDeleteConfirmVisible, setIsDeleteConfirmVisible] = useState(false);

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

    const performDeleteDeck = async () => {
        setIsDeleteConfirmVisible(false);
        try {
            await deleteDeckLocal(db, deckId);
            router.dismissTo("/");
        } catch {
            Alert.alert(t("deck_options.error_title"), t("deck_options.error_delete"));
        }
    };

    const { colorScheme } = useColorScheme();
    const isDark = colorScheme === "dark";
    const mode = isDark ? "dark" : "light";

    const canvasBg = palette.canvas[mode];
    const controlFill = palette.control.fill[mode];
    const controlFillRaise = palette.control.fillRaise[mode];
    const controlShadow = palette.control.shadow[mode];
    const controlRadius = palette.control.radius;
    const primaryText = palette.text.primary[mode];
    const secondaryText = palette.text.secondary[mode];
    const hairline = palette.border[mode];
    const dangerColor = palette.danger[mode];
    const titleColor = isDark ? palette.primary.brightDark : palette.primary.bright;
    const highlightColor = isDark ? palette.primary.dark : palette.primary.default;
    const highlightInk = isDark ? palette.primary.inkDark : palette.primary.ink;

    const renderStepper = (
        value: number,
        onChange: (next: number) => void,
        labelId: string
    ) => (
        <View className="flex-row items-center gap-1.5">
            <TouchableOpacity
                onPress={() => onChange(value - 1)}
                activeOpacity={0.6}
                accessibilityRole="button"
                accessibilityLabel={`${labelId} −1`}
                style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center", borderRadius: controlRadius, backgroundColor: controlFillRaise }}
            >
                <MaterialIcons name="remove" size={18} color={primaryText} />
            </TouchableOpacity>
            <TextInput
                style={{
                    width: 56,
                    height: 40,
                    borderRadius: controlRadius,
                    backgroundColor: controlFillRaise,
                    color: primaryText,
                    textAlign: "center"
                }}
                className="text-base font-medium"
                keyboardType="numeric"
                value={String(value)}
                onChangeText={(val) => onChange(parseInt(val, 10) || 0)}
                selectionColor={highlightColor}
                accessibilityLabel={labelId}
            />
            <TouchableOpacity
                onPress={() => onChange(value + 1)}
                activeOpacity={0.6}
                accessibilityRole="button"
                accessibilityLabel={`${labelId} +1`}
                style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center", borderRadius: controlRadius, backgroundColor: controlFillRaise }}
            >
                <MaterialIcons name="add" size={18} color={primaryText} />
            </TouchableOpacity>
        </View>
    );

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: canvasBg }} edges={["bottom", "left", "right"]}>
            <Stack.Screen
                options={{
                    title: t("deck_options.title"),
                    headerShadowVisible: false,
                    headerBackTitle: '',
                    headerTintColor: primaryText,
                    headerStyle: {
                        backgroundColor: canvasBg
                    },
                    headerTitleStyle: {
                        fontSize: 20,
                        fontWeight: '700',
                        color: titleColor
                    },
                    headerRight: () => (
                        <TouchableOpacity
                            onPress={handleSave}
                            activeOpacity={0.85}
                            accessibilityRole="button"
                            accessibilityLabel={t("deck_options.ok")}
                            style={{
                                width: 40,
                                height: 40,
                                borderRadius: controlRadius,
                                backgroundColor: highlightColor,
                                alignItems: "center",
                                justifyContent: "center"
                            }}
                        >
                            <MaterialIcons name="check" size={22} color={highlightInk} />
                        </TouchableOpacity>
                    )
                }}
            />

            <ScrollView
                className="flex-1 px-6 pt-4"
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingBottom: 40 }}
            >
                <Text style={{ color: secondaryText }} className="text-xs font-medium mb-2">
                    {t("deck_options.daily_limits")}
                </Text>

                <View
                    style={{ backgroundColor: controlFill, borderRadius: controlRadius, ...controlShadow.card }}
                    className="p-4 mb-6"
                >
                    <View className="flex-row items-center justify-between">
                        <View className="flex-1 mr-3">
                            <Text style={{ color: primaryText }} className="text-sm font-medium">
                                {t("deck_options.new_cards")}
                            </Text>
                            <Text style={{ color: secondaryText }} className="text-xs mt-1">
                                {t("deck_options.cards_per_day")}
                            </Text>
                        </View>
                        {renderStepper(newCards, updateNewCards, t("deck_options.new_cards"))}
                    </View>

                    <View style={{ height: 1, backgroundColor: hairline }} className="my-4" />

                    <View className="flex-row items-center justify-between">
                        <View className="flex-1 mr-3">
                            <Text style={{ color: primaryText }} className="text-sm font-medium">
                                {t("deck_options.max_reviews")}
                            </Text>
                            <Text style={{ color: secondaryText }} className="text-xs mt-1">
                                {t("deck_options.cards_per_day")}
                            </Text>
                        </View>
                        {renderStepper(maxReviews, updateMaxReviews, t("deck_options.max_reviews"))}
                    </View>

                    <View style={{ height: 1, backgroundColor: hairline }} className="my-4" />

                    <View className="flex-row items-center justify-between">
                        <Text style={{ color: primaryText }} className="text-sm font-medium flex-1 mr-3">
                            {t("deck_options.ignore_limit")}
                        </Text>
                        <Switch
                            value={ignoreLimit}
                            onValueChange={setIgnoreLimit}
                            trackColor={{ false: controlFillRaise, true: highlightColor }}
                            thumbColor={palette.text.emphasis[mode]}
                        />
                    </View>
                </View>

                <TouchableOpacity
                    onPress={() => setIsOptionsModalVisible(true)}
                    style={{ backgroundColor: controlFill, borderRadius: controlRadius, ...controlShadow.card }}
                    className="flex-row items-center justify-center gap-2.5 py-4 mb-3"
                    activeOpacity={0.85}
                    accessibilityRole="button"
                    accessibilityLabel={t("deck_options.custom_study")}
                >
                    <MaterialIcons name="auto-awesome" size={20} color={highlightColor} />
                    <Text style={{ color: primaryText }} className="text-sm font-medium">
                        {t("deck_options.custom_study")}
                    </Text>
                </TouchableOpacity>

                {publishedDeckId ? (
                    <TouchableOpacity
                        onPress={() => router.push({ pathname: "/edit-deck", params: { deckId } })}
                        style={{ backgroundColor: controlFill, borderRadius: controlRadius, ...controlShadow.card }}
                        className="flex-row items-center justify-center gap-2.5 py-4 mb-3"
                        activeOpacity={0.85}
                        accessibilityRole="button"
                        accessibilityLabel={t("shared_decks.edit_listing")}
                    >
                        <MaterialIcons name="cloud-upload" size={20} color={secondaryText} />
                        <Text style={{ color: primaryText }} className="text-sm font-medium">
                            {t("shared_decks.edit_listing")}
                        </Text>
                    </TouchableOpacity>
                ) : null}

                <TouchableOpacity
                    onPress={() => setIsDeleteConfirmVisible(true)}
                    style={{ backgroundColor: controlFill, borderRadius: controlRadius, ...controlShadow.card }}
                    className="flex-row items-center justify-center gap-2.5 py-4 mb-8"
                    activeOpacity={0.85}
                    accessibilityRole="button"
                    accessibilityLabel={t("deck_options.delete_deck")}
                >
                    <MaterialIcons name="delete" size={20} color={dangerColor} />
                    <Text style={{ color: dangerColor }} className="text-sm font-medium">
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

            <ConfirmModal
                visible={isDeleteConfirmVisible}
                title={t("deck_options.delete_deck_confirm_title")}
                message={t("deck_options.delete_deck_confirm_msg")}
                confirmLabel={t("deck_options.delete")}
                cancelLabel={t("deck_options.cancel")}
                onCancel={() => setIsDeleteConfirmVisible(false)}
                onConfirm={performDeleteDeck}
            />
        </SafeAreaView>
    );
}
