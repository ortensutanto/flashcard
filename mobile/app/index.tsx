import React, { useEffect, useState } from "react";
import {
    View,
    Text,
    TouchableOpacity,
    ScrollView,
    TextInput,
    Modal,
    Alert,
    ActivityIndicator
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useSQLiteContext } from "expo-sqlite";
import { useColorScheme } from "nativewind";
import Ionicons from "@expo/vector-icons/Ionicons";
import * as DocumentPicker from "expo-document-picker";
import { useFocusEffect, useRouter } from "expo-router";
import { Deck, Card } from "../types";
import { getDecksLocal, createDeckLocal } from "../db/helpers/decks";
import { getCardsLocal, saveCardLocal } from "../db/helpers/cards";
import { DeckAccordion } from "../components/DeckAccordion";
import { UserStatsContent } from "../components/UserStatsContent";
import { BrowseContent } from "../components/BrowseContent";
import { SettingsContent } from "../components/SettingsContent";
import { SyncButton } from "../components/SyncButton";
import { SyncStatusPanel } from "../components/SyncStatusPanel";

const api_url = process.env.EXPO_PUBLIC_API_URL || "http://localhost:4000";

interface AttachmentFile {
    uri: string;
    name: string;
    mimeType?: string;
}

export default function HomeScreen() {
    const db = useSQLiteContext();
    const router = useRouter();
    const { colorScheme } = useColorScheme();
    const isDark = colorScheme === "dark";

    const [activeTab, setActiveTab] = useState<"home" | "search" | "stats" | "settings">("home");
    const [decks, setDecks] = useState<Deck[]>([]);
    const [cards, setCards] = useState<Card[]>([]);
    const [loading, setLoading] = useState(true);

    const [isPlusMenuOpen, setIsPlusMenuOpen] = useState(false);
    const [isModalVisible, setIsModalVisible] = useState(false);
    const [createMode, setCreateMode] = useState<"manual" | "ai">("manual");
    const [newDeckTitle, setNewDeckTitle] = useState("");
    const [aiPrompt, setAiPrompt] = useState("");
    const [attachment, setAttachment] = useState<AttachmentFile | null>(null);
    const [creating, setCreating] = useState(false);
    const [creatingStatus, setCreatingStatus] = useState("");
    const [cardCount, setCardCount] = useState(20);
    const [cardCountInput, setCardCountInput] = useState("20");

    const sanitizeCardCount = (val: number): number => {
        return Math.max(5, Math.min(30, val));
    };

    const updateCardCount = (val: number) => {
        const clamped = sanitizeCardCount(val);
        setCardCount(clamped);
        setCardCountInput(String(clamped));
    };

    const handleCardCountTextChange = (text: string) => {
        setCardCountInput(text);
        const parsed = parseInt(text, 10);
        if (!isNaN(parsed)) {
            setCardCount(parsed);
        }
    };

    const handleCardCountBlur = () => {
        const parsed = parseInt(cardCountInput, 10);
        if (isNaN(parsed)) {
            updateCardCount(20);
        } else {
            updateCardCount(parsed);
        }
    };

    const fetchData = async () => {
        try {
            setLoading(true);
            const [decksData, cardsData] = await Promise.all([
                getDecksLocal(db),
                getCardsLocal(db)
            ]);
            setDecks(decksData);
            setCards(cardsData);
        } catch (e) {
            console.warn("Failed to load local data:", e);
        } finally {
            setLoading(false);
        }
    };

    useFocusEffect(
        React.useCallback(() => {
            fetchData();
        }, [db])
    );

    const handlePickDocument = async () => {
        try {
            const res = await DocumentPicker.getDocumentAsync({
                type: [
                    "text/plain",
                    "application/pdf",
                    "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                ],
                copyToCacheDirectory: true
            });

            if (!res.canceled && res.assets && res.assets.length > 0) {
                const asset = res.assets[0];
                setAttachment({
                    uri: asset.uri,
                    name: asset.name,
                    mimeType: asset.mimeType
                });
            }
        } catch (e) {
            Alert.alert("Error", "Failed to pick document.");
        }
    };

    const handleRemoveAttachment = () => {
        setAttachment(null);
    };

    const handleCreateDeck = async () => {
        if (!newDeckTitle.trim()) {
            Alert.alert("Required", "Please enter a deck name.");
            return;
        }

        setCreating(true);
        try {
            if (createMode === "manual") {
                await createDeckLocal(db, newDeckTitle.trim());
            } else {
                setCreatingStatus("Generating flashcards with AI...");
                const formData = new FormData();
                formData.append("topic", newDeckTitle.trim());
                formData.append("prompt", aiPrompt.trim());
                formData.append("count", String(cardCount));

                if (attachment) {
                    formData.append("file", {
                        uri: attachment.uri,
                        name: attachment.name,
                        type: attachment.mimeType || "application/octet-stream"
                    } as any);
                }

                const response = await fetch(`${api_url}/api/ai/generate-deck`, {
                    method: "POST",
                    body: formData
                });

                if (!response.ok) {
                    const errData = await response.json().catch(() => ({}));
                    throw new Error(errData.error || "AI service failed to generate cards.");
                }

                const data = await response.json();
                const newDeck = await createDeckLocal(db, newDeckTitle.trim());

                if (data.cards && Array.isArray(data.cards)) {
                    for (const cardData of data.cards) {
                        await saveCardLocal(db, {
                            deckId: newDeck.id,
                            cardType: cardData.cardType || "Question and Answer",
                            payload: cardData.payload || {}
                        });
                    }
                }
            }

            setNewDeckTitle("");
            setAiPrompt("");
            setAttachment(null);
            setCreateMode("manual");
            setIsModalVisible(false);
            await fetchData();
        } catch (e: any) {
            Alert.alert("Error", e.message || "Failed to create deck.");
        } finally {
            setCreating(false);
            setCreatingStatus("");
        }
    };

    const getCardsForDeck = (deck: Deck) => {
        return cards.filter(
            (card) => card.deckId === deck.id || card.deckId === deck.title
        );
    };

    return (
        <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950" edges={["top", "left", "right"]}>
            <View className="px-6 pt-4 pb-5 bg-white dark:bg-gray-900 border-b border-gray-100 dark:border-gray-800 shadow-xs">
                <Text className="text-blue-900 dark:text-blue-400 text-xs font-black uppercase tracking-widest">
                    Synapz Flashcards
                </Text>
                <View className="flex-row justify-between items-center mt-1">
                    <Text className="text-blue-900 dark:text-white text-3xl font-black">
                        {activeTab === "home"
                            ? "Your Decks"
                            : activeTab === "search"
                            ? "Search & Browse"
                            : activeTab === "stats"
                            ? "User Statistics"
                            : "Settings"}
                    </Text>
                    {activeTab === "home" && <SyncButton />}
                </View>
            </View>

            {activeTab === "stats" ? (
                <UserStatsContent paddingBottom={110} />
            ) : activeTab === "search" ? (
                <BrowseContent paddingBottom={110} />
            ) : activeTab === "settings" ? (
                <SettingsContent paddingBottom={110} />
            ) : loading ? (
                <View className="flex-1 justify-center items-center">
                    <ActivityIndicator size="large" color="#1e40af" />
                    <Text className="text-gray-400 text-sm mt-3 font-semibold">
                        Loading your database...
                    </Text>
                </View>
            ) : decks.length === 0 ? (
                <View className="flex-1 justify-center items-center px-6">
                    <View className="bg-white p-8 rounded-3xl border border-gray-100 items-center w-full max-w-sm">
                        <Ionicons name="folder-open-outline" size={60} color="#94a3b8" />
                        <Text className="text-gray-900 text-xl font-black mt-4 text-center">No Decks Found</Text>
                        <Text className="text-gray-400 text-sm text-center mt-2">
                            Create your first deck or generate 20 cards with AI.
                        </Text>
                        <TouchableOpacity
                            onPress={() => setIsModalVisible(true)}
                            className="bg-blue-800 px-6 py-3.5 rounded-2xl mt-6 flex-row items-center gap-2"
                        >
                            <Ionicons name="add" size={20} color="white" />
                            <Text className="text-white font-extrabold text-sm">Create New Deck</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            ) : (
                <ScrollView
                    className="flex-1 px-6 pt-6"
                    contentContainerStyle={{ paddingBottom: 110 }}
                    showsVerticalScrollIndicator={false}
                >
                    {decks.map((deck) => (
                        <DeckAccordion
                            key={deck.id}
                            deck={deck}
                            cards={getCardsForDeck(deck)}
                            onDeleteDeck={fetchData}
                        />
                    ))}
                </ScrollView>
            )}

            {isPlusMenuOpen && (
                <>
                    <TouchableOpacity
                        activeOpacity={1}
                        onPress={() => setIsPlusMenuOpen(false)}
                        className="absolute inset-0 bg-transparent z-40"
                    />

                    <View
                        style={{
                            position: "absolute",
                            bottom: 90,
                            alignSelf: "center",
                            zIndex: 50
                        }}
                        className="bg-white dark:bg-gray-900 rounded-3xl p-3 border border-gray-100 dark:border-gray-800 shadow-2xl w-60"
                    >
                        <TouchableOpacity
                            activeOpacity={0.8}
                            onPress={() => {
                                setIsPlusMenuOpen(false);
                                router.push("/shared-decks/" as any);
                            }}
                            className="flex-row items-center gap-3 p-3 rounded-2xl active:bg-gray-100 dark:active:bg-gray-800"
                        >
                            <Ionicons name="cloud-download-outline" size={22} color={isDark ? "#60a5fa" : "#1e40af"} />
                            <Text className="text-gray-900 dark:text-white font-extrabold text-sm">
                                Get shared decks
                            </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            activeOpacity={0.8}
                            onPress={() => {
                                setIsPlusMenuOpen(false);
                                setIsModalVisible(true);
                            }}
                            className="flex-row items-center gap-3 p-3 rounded-2xl active:bg-gray-100 dark:active:bg-gray-800"
                        >
                            <Ionicons name="folder-open-outline" size={22} color={isDark ? "#60a5fa" : "#1e40af"} />
                            <Text className="text-gray-900 dark:text-white font-extrabold text-sm">
                                Create deck
                            </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            activeOpacity={0.8}
                            onPress={() => {
                                setIsPlusMenuOpen(false);
                                router.push("/create-card" as any);
                            }}
                            className="flex-row items-center gap-3 p-3 rounded-2xl active:bg-gray-100 dark:active:bg-gray-800"
                        >
                            <Ionicons name="create-outline" size={22} color={isDark ? "#60a5fa" : "#1e40af"} />
                            <Text className="text-gray-900 dark:text-white font-extrabold text-sm">
                                Create card
                            </Text>
                        </TouchableOpacity>
                    </View>
                </>
            )}

            <View className="absolute bottom-0 left-0 right-0 h-20 bg-white dark:bg-gray-900 border-t border-gray-200/80 dark:border-gray-800 px-2 flex-row justify-around items-center shadow-lg z-50">
                <TouchableOpacity
                    onPress={() => {
                        setIsPlusMenuOpen(false);
                        setActiveTab("home");
                    }}
                    className="items-center justify-center flex-1 py-1"
                    activeOpacity={0.8}
                >
                    <Ionicons
                        name={activeTab === "home" ? "home" : "home-outline"}
                        size={22}
                        color={activeTab === "home" ? (isDark ? "#60a5fa" : "#1e40af") : "#94a3b8"}
                    />
                    <Text
                        className={`text-[10px] mt-0.5 font-bold ${
                            activeTab === "home" ? "text-blue-900 dark:text-blue-400 font-black" : "text-gray-400 dark:text-gray-500"
                        }`}
                    >
                        Home
                    </Text>
                </TouchableOpacity>

                <TouchableOpacity
                    onPress={() => {
                        setIsPlusMenuOpen(false);
                        setActiveTab("search");
                    }}
                    className="items-center justify-center flex-1 py-1"
                    activeOpacity={0.8}
                >
                    <Ionicons
                        name={activeTab === "search" ? "search" : "search-outline"}
                        size={22}
                        color={activeTab === "search" ? (isDark ? "#60a5fa" : "#1e40af") : "#94a3b8"}
                    />
                    <Text
                        className={`text-[10px] mt-0.5 font-bold ${
                            activeTab === "search" ? "text-blue-900 dark:text-blue-400 font-black" : "text-gray-400 dark:text-gray-500"
                        }`}
                    >
                        Search
                    </Text>
                </TouchableOpacity>

                <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={() => setIsPlusMenuOpen(!isPlusMenuOpen)}
                    className="w-13 h-13 bg-blue-800 rounded-full justify-center items-center shadow-md border-4 border-white dark:border-gray-900 transform -translate-y-4"
                >
                    <Ionicons name={isPlusMenuOpen ? "close" : "add"} size={30} color="white" />
                </TouchableOpacity>

                <TouchableOpacity
                    onPress={() => {
                        setIsPlusMenuOpen(false);
                        setActiveTab("stats");
                    }}
                    className="items-center justify-center flex-1 py-1"
                    activeOpacity={0.8}
                >
                    <Ionicons
                        name={activeTab === "stats" ? "stats-chart" : "stats-chart-outline"}
                        size={22}
                        color={activeTab === "stats" ? (isDark ? "#60a5fa" : "#1e40af") : "#94a3b8"}
                    />
                    <Text
                        className={`text-[10px] mt-0.5 font-bold ${
                            activeTab === "stats" ? "text-blue-900 dark:text-blue-400 font-black" : "text-gray-400 dark:text-gray-500"
                        }`}
                    >
                        Stats
                    </Text>
                </TouchableOpacity>

                <TouchableOpacity
                    onPress={() => {
                        setIsPlusMenuOpen(false);
                        setActiveTab("settings");
                    }}
                    className="items-center justify-center flex-1 py-1"
                    activeOpacity={0.8}
                >
                    <Ionicons
                        name={activeTab === "settings" ? "settings" : "settings-outline"}
                        size={22}
                        color={activeTab === "settings" ? (isDark ? "#60a5fa" : "#1e40af") : "#94a3b8"}
                    />
                    <Text
                        className={`text-[10px] mt-0.5 font-bold ${
                            activeTab === "settings" ? "text-blue-900 dark:text-blue-400 font-black" : "text-gray-400 dark:text-gray-500"
                        }`}
                    >
                        Settings
                    </Text>
                </TouchableOpacity>
            </View>

            <Modal visible={isModalVisible} transparent animationType="slide" onRequestClose={() => setIsModalVisible(false)}>
                <View className="flex-1 bg-black/40 justify-end">
                    <View className="bg-white rounded-t-[32px] p-6 shadow-2xl">
                        <View className="w-12 h-1 bg-gray-200 rounded-full align-self-center mb-6 mx-auto" />

                        <Text className="text-blue-900 text-2xl font-black mb-1">
                            Create New Deck
                        </Text>
                        <Text className="text-gray-400 text-sm font-semibold mb-5">
                            Choose manual creation or generate 20 cards with AI.
                        </Text>

                        <View className="flex-row bg-gray-100 p-1.5 rounded-2xl mb-6 border border-gray-200/60">
                            <TouchableOpacity
                                onPress={() => setCreateMode("manual")}
                                className={`flex-1 py-3 rounded-xl items-center flex-row justify-center gap-2 ${
                                    createMode === "manual" ? "bg-white shadow-xs border border-gray-200/80" : ""
                                }`}
                                activeOpacity={0.85}
                            >
                                <Ionicons
                                    name="create-outline"
                                    size={18}
                                    color={createMode === "manual" ? "#1e40af" : "#64748b"}
                                />
                                <Text
                                    className={`font-bold text-sm ${
                                        createMode === "manual" ? "text-blue-900 font-extrabold" : "text-gray-500"
                                    }`}
                                >
                                    Manual
                                </Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                onPress={() => setCreateMode("ai")}
                                className={`flex-1 py-3 rounded-xl items-center flex-row justify-center gap-2 ${
                                    createMode === "ai" ? "bg-blue-800 shadow-xs" : ""
                                }`}
                                activeOpacity={0.85}
                            >
                                <Ionicons
                                    name="sparkles-outline"
                                    size={18}
                                    color={createMode === "ai" ? "white" : "#64748b"}
                                />
                                <Text
                                    className={`font-bold text-sm ${
                                        createMode === "ai" ? "text-white font-extrabold" : "text-gray-500"
                                    }`}
                                >
                                    Generate with AI
                                </Text>
                            </TouchableOpacity>
                        </View>

                        <Text className="text-gray-700 text-xs font-bold uppercase mb-2">Deck Name</Text>
                        <TextInput
                            className="bg-gray-50 border border-gray-200 rounded-2xl p-4 text-base text-gray-800 font-medium mb-4"
                            placeholder="e.g., Anatomy, Japanese N5, Biology"
                            placeholderTextColor="#9ca3af"
                            value={newDeckTitle}
                            onChangeText={setNewDeckTitle}
                        />

                        {createMode === "ai" && (
                            <View className="mb-2">
                                <Text className="text-gray-700 text-xs font-bold uppercase mb-2">AI Instructions / Prompt</Text>
                                <TextInput
                                    className="bg-gray-50 border border-gray-200 rounded-2xl p-4 text-base text-gray-800 font-medium mb-4 min-h-[90px]"
                                    placeholder="Enter topic or prompt to generate 20 cards..."
                                    placeholderTextColor="#9ca3af"
                                    multiline
                                    textAlignVertical="top"
                                    value={aiPrompt}
                                    onChangeText={setAiPrompt}
                                />

                                <Text className="text-gray-700 text-xs font-bold uppercase mb-2">Number of Cards (5 - 30)</Text>
                                <View className="flex-row items-center justify-between bg-gray-50 border border-gray-200 rounded-2xl p-2.5 mb-4">
                                    <TouchableOpacity
                                        onPress={() => updateCardCount(cardCount - 1)}
                                        className="w-10 h-10 bg-white border border-gray-200 rounded-xl items-center justify-center shadow-xs"
                                    >
                                        <Ionicons name="remove" size={18} color="#1e40af" />
                                    </TouchableOpacity>
                                    <TextInput
                                        className="flex-1 text-center text-base font-extrabold text-gray-900"
                                        keyboardType="numeric"
                                        value={cardCountInput}
                                        onChangeText={handleCardCountTextChange}
                                        onBlur={handleCardCountBlur}
                                    />
                                    <TouchableOpacity
                                        onPress={() => updateCardCount(cardCount + 1)}
                                        className="w-10 h-10 bg-white border border-gray-200 rounded-xl items-center justify-center shadow-xs"
                                    >
                                        <Ionicons name="add" size={18} color="#1e40af" />
                                    </TouchableOpacity>
                                </View>

                                <Text className="text-gray-700 text-xs font-bold uppercase mb-2">Attachment (Optional)</Text>
                                {attachment ? (
                                    <View className="bg-blue-50 border border-blue-200 rounded-2xl p-3.5 flex-row justify-between items-center mb-4">
                                        <View className="flex-row items-center flex-1 pr-2">
                                            <Ionicons name="document-text-outline" size={20} color="#1e40af" />
                                            <Text className="text-blue-900 font-bold text-sm ml-2.5 flex-1" numberOfLines={1}>
                                                {attachment.name}
                                            </Text>
                                        </View>
                                        <TouchableOpacity onPress={handleRemoveAttachment} className="p-1">
                                            <Ionicons name="close-circle" size={22} color="#1e40af" />
                                        </TouchableOpacity>
                                    </View>
                                ) : (
                                    <TouchableOpacity
                                        onPress={handlePickDocument}
                                        className="bg-gray-50 dark:bg-gray-950 border border-dashed border-gray-300 dark:border-gray-800 rounded-2xl p-3.5 flex-row items-center justify-center gap-2 mb-4"
                                    >
                                        <Ionicons name="attach-outline" size={20} color="#64748b" />
                                        <Text className="text-gray-600 font-bold text-sm">Attach File or Document</Text>
                                    </TouchableOpacity>
                                )}
                            </View>
                        )}

                        <View className="flex-row gap-4 mt-2 mb-4">
                            <TouchableOpacity
                                onPress={() => {
                                    setNewDeckTitle("");
                                    setAiPrompt("");
                                    setAttachment(null);
                                    setCardCount(20);
                                    setCardCountInput("20");
                                    setCreateMode("manual");
                                    setIsModalVisible(false);
                                }}
                                disabled={creating}
                                className="flex-1 bg-gray-100 py-4 rounded-2xl items-center"
                            >
                                <Text className="text-gray-600 font-extrabold">Cancel</Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                onPress={handleCreateDeck}
                                disabled={creating}
                                className="flex-1 bg-blue-800 py-4 rounded-2xl items-center shadow-sm flex-row justify-center gap-2"
                                activeOpacity={0.85}
                            >
                                {creating ? (
                                    <View className="flex-row items-center gap-2">
                                        <ActivityIndicator color="white" size="small" />
                                        <Text className="text-white font-extrabold text-xs">
                                            {creatingStatus || "Creating..."}
                                        </Text>
                                    </View>
                                ) : (
                                    <Text className="text-white font-extrabold">
                                        {createMode === "ai" ? `Generate ${cardCount} Cards` : "Create Deck"}
                                    </Text>
                                )}
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>

            <SyncStatusPanel />
        </SafeAreaView>
    );
}