import React, { useEffect, useState } from "react";
import {
    View,
    Text,
    Modal,
    TouchableOpacity,
    ScrollView,
    ActivityIndicator,
    useColorScheme
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useSQLiteContext } from "expo-sqlite";
import {
    getCardDetailedStatsLocal,
    CardDetailedStats,
    getStateName,
    formatSeconds
} from "../db/helpers/card-stats";

interface CardInfoModalProps {
    visible: boolean;
    cardId: string | null;
    onClose: () => void;
}

interface Row {
    label: string;
    value: string;
    valueClass?: string;
}

export const CardInfoModal: React.FC<CardInfoModalProps> = ({
    visible,
    cardId,
    onClose
}) => {
    const db = useSQLiteContext();
    const colorScheme = useColorScheme();
    const isDark = colorScheme === "dark";
    const [stats, setStats] = useState<CardDetailedStats | null>(null);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (visible && cardId) {
            setLoading(true);
            getCardDetailedStatsLocal(db, cardId)
                .then((res) => {
                    setStats(res);
                })
                .catch((e) => {
                    console.error("Failed to load card stats:", e);
                })
                .finally(() => {
                    setLoading(false);
                });
        } else {
            setStats(null);
        }
    }, [visible, cardId, db]);

    const getRatingLabel = (rating: number) => {
        switch (rating) {
            case 1:
                return { text: "Again", textClass: "text-anki-again-text dark:text-anki-again-text-dark" };
            case 2:
                return { text: "Hard", textClass: "text-anki-hard-text dark:text-anki-hard-text-dark" };
            case 3:
                return { text: "Good", textClass: "text-anki-good-text dark:text-anki-good-text-dark" };
            case 4:
                return { text: "Easy", textClass: "text-anki-easy-text dark:text-anki-easy-text-dark" };
            default:
                return { text: "Review", textClass: "text-gray-600 dark:text-gray-300" };
        }
    };

    const statRow = (row: Row) => (
        <View
            key={row.label}
            className="flex-row items-center justify-between py-2.5"
        >
            <Text className="text-gray-500 dark:text-gray-400 text-base flex-1 pr-4">
                {row.label}
            </Text>
            <Text
                className={`text-base font-bold ${row.valueClass || "text-gray-700 dark:text-gray-300"}`}
                numberOfLines={1}
            >
                {row.value}
            </Text>
        </View>
    );

    const renderRows = (rows: Row[]) => (
        <View className="mb-8">
            {rows.map((row) => statRow(row))}
        </View>
    );

    const memoryRows: Row[] = stats ? [
        {
            label: "Retrievability",
            value: stats.retrievabilityPercent !== null
                ? `${stats.retrievabilityPercent.toFixed(1)}%`
                : "N/A"
        },
        { label: "State", value: stats.stateName },
        { label: "Due", value: stats.dueFormatted },
        { label: "Current interval", value: stats.intervalFormatted },
        { label: "Stability", value: stats.stability > 0 ? `${stats.stability.toFixed(1)} days` : "0 days" },
        { label: "Difficulty", value: stats.difficulty > 0 ? `${stats.difficulty.toFixed(1)} / 10` : "0 / 10" },
        ...(stats.queuePosition !== null
            ? [{ label: "Queue position", value: `#${stats.queuePosition} of ${stats.totalNewCards}` }]
            : [])
    ] : [];

    const lifetimeRows: Row[] = stats ? [
        { label: "Total reviews", value: String(stats.totalReps) },
        { label: "Lapses", value: String(stats.totalLapses), valueClass: "text-rose-600 dark:text-rose-400" },
        { label: "Total time", value: stats.totalTimeFormatted },
        { label: "Average time per review", value: stats.avgTimeFormatted }
    ] : [];

    return (
        <Modal
            visible={visible}
            animationType="slide"
            transparent={false}
            onRequestClose={onClose}
        >
            <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950" edges={["top", "bottom", "left", "right"]}>
                <View className="px-6 py-4 flex-row items-center bg-gray-50 dark:bg-gray-950">
                    <TouchableOpacity
                        onPress={onClose}
                        className="w-11 h-11 -ml-2 items-center justify-center"
                        activeOpacity={0.7}
                    >
                        <Ionicons name="arrow-back" size={24} color={isDark ? "#DCD3E4" : "#544A5E"} />
                    </TouchableOpacity>
                    <Text className="text-gray-700 dark:text-gray-200 text-xl font-bold flex-1 ml-3">
                        Card Info &amp; Stats
                    </Text>
                    <TouchableOpacity
                        onPress={onClose}
                        className="w-11 h-11 -mr-2 items-center justify-center"
                        activeOpacity={0.7}
                    >
                        <Ionicons name="close" size={26} color={isDark ? "#DCD3E4" : "#544A5E"} />
                    </TouchableOpacity>
                </View>

                {loading ? (
                    <View className="flex-1 justify-center items-center">
                        <ActivityIndicator size="large" color={isDark ? "#B7A8C6" : "#5F4F73"} />
                        <Text className="text-gray-500 dark:text-gray-400 text-base mt-3">
                            Loading card metrics...
                        </Text>
                    </View>
                ) : !stats ? (
                    <View className="flex-1 justify-center items-center px-6">
                        <Text className="text-gray-500 dark:text-gray-400 text-base text-center">
                            Unable to load statistics for this card.
                        </Text>
                    </View>
                ) : (
                    <ScrollView
                        className="flex-1 px-6 pt-2 pb-10"
                        showsVerticalScrollIndicator={false}
                    >
                        <Text className="text-gray-700 dark:text-gray-200 text-xl font-bold mb-3">
                            Memory status
                        </Text>
                        {renderRows(memoryRows)}

                        <Text className="text-gray-700 dark:text-gray-200 text-xl font-bold mb-3">
                            Lifetime
                        </Text>
                        {renderRows(lifetimeRows)}

                        <Text className="text-gray-700 dark:text-gray-200 text-xl font-bold mb-3">
                            Review log
                        </Text>

                        {stats.logs.length === 0 ? (
                            <Text className="text-gray-500 dark:text-gray-400 text-base py-3">
                                No reviews recorded yet for this card.
                            </Text>
                        ) : (
                            <View className="mb-8">
                                {stats.logs.map((log) => {
                                    const rating = getRatingLabel(log.rating);
                                    const logDate = new Date(log.reviewTime);
                                    const dateStr = logDate.toLocaleDateString([], { month: "short", day: "numeric" });
                                    const timeStr = logDate.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

                                    return (
                                        <View
                                            key={log.id}
                                            className="py-3"
                                        >
                                            <View className="flex-row items-center justify-between">
                                                <Text className={`text-base font-bold ${rating.textClass}`}>
                                                    {rating.text}
                                                </Text>
                                                <Text className="text-base font-bold text-gray-700 dark:text-gray-300">
                                                    {log.scheduledDays}d
                                                </Text>
                                            </View>
                                            <Text className="text-gray-500 dark:text-gray-400 text-sm mt-0.5">
                                                {getStateName(log.state)} · {dateStr} at {timeStr}
                                                {log.reviewDuration > 0 ? ` · ${formatSeconds(log.reviewDuration / 1000)}` : ""}
                                            </Text>
                                            <Text className="text-gray-500 dark:text-gray-400 text-sm mt-0.5">
                                                Stability {log.stability ? log.stability.toFixed(1) : 0}d · Difficulty {log.difficulty ? log.difficulty.toFixed(1) : 0}
                                            </Text>
                                        </View>
                                    );
                                })}
                            </View>
                        )}
                    </ScrollView>
                )}
            </SafeAreaView>
        </Modal>
    );
};