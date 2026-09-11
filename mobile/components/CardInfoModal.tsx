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

    const getRatingBadge = (rating: number) => {
        switch (rating) {
            case 1:
                return { text: "Again", bg: "bg-rose-100 dark:bg-rose-950/60", textColor: "text-rose-700 dark:text-rose-300", border: "border-rose-200 dark:border-rose-900" };
            case 2:
                return { text: "Hard", bg: "bg-amber-100 dark:bg-amber-950/60", textColor: "text-amber-700 dark:text-amber-300", border: "border-amber-200 dark:border-amber-900" };
            case 3:
                return { text: "Good", bg: "bg-emerald-100 dark:bg-emerald-950/60", textColor: "text-emerald-700 dark:text-emerald-300", border: "border-emerald-200 dark:border-emerald-900" };
            case 4:
                return { text: "Easy", bg: "bg-blue-100 dark:bg-blue-950/60", textColor: "text-blue-700 dark:text-blue-300", border: "border-blue-200 dark:border-blue-900" };
            default:
                return { text: "Review", bg: "bg-gray-100 dark:bg-gray-800", textColor: "text-gray-700 dark:text-gray-300", border: "border-gray-200 dark:border-gray-700" };
        }
    };

    return (
        <Modal
            visible={visible}
            animationType="slide"
            transparent={true}
            onRequestClose={onClose}
        >
            <View className="flex-1 bg-black/50 justify-end">
                <View className="bg-white dark:bg-gray-900 rounded-t-[32px] p-6 max-h-[90%] shadow-2xl border-t border-gray-100 dark:border-gray-800">
                    <View className="w-12 h-1 bg-gray-200 dark:bg-gray-700 rounded-full align-self-center mb-4 mx-auto" />

                    <View className="flex-row justify-between items-center mb-4 pb-3 border-b border-gray-100 dark:border-gray-800">
                        <View className="flex-row items-center gap-2">
                            <Ionicons name="stats-chart" size={22} color={isDark ? "#60a5fa" : "#1e40af"} />
                            <Text className="text-gray-900 dark:text-white text-xl font-black">
                                Card Info & Stats
                            </Text>
                        </View>
                        <TouchableOpacity onPress={onClose} className="p-1">
                            <Ionicons name="close" size={24} color={isDark ? "#94a3b8" : "#64748b"} />
                        </TouchableOpacity>
                    </View>

                    {loading ? (
                        <View className="py-16 justify-center items-center">
                            <ActivityIndicator size="large" color={isDark ? "#60a5fa" : "#1e40af"} />
                            <Text className="text-gray-400 dark:text-gray-500 text-sm mt-3 font-semibold">
                                Loading card metrics...
                            </Text>
                        </View>
                    ) : !stats ? (
                        <View className="py-12 justify-center items-center">
                            <Text className="text-gray-400 dark:text-gray-500 text-sm font-semibold">
                                Unable to load statistics for this card.
                            </Text>
                        </View>
                    ) : (
                        <ScrollView showsVerticalScrollIndicator={false}>
                            <View className="bg-blue-50/70 dark:bg-blue-950/40 border border-blue-100 dark:border-blue-900 rounded-3xl p-5 mb-6">
                                <Text className="text-blue-900 dark:text-blue-300 text-xs font-black uppercase tracking-wider mb-3">
                                    Current Memory Status
                                </Text>

                                <View className="flex-row justify-between items-center bg-white dark:bg-gray-800 p-4 rounded-2xl border border-blue-100 dark:border-blue-900 mb-4 shadow-xs">
                                    <View>
                                        <Text className="text-gray-400 dark:text-gray-400 text-xs font-bold uppercase">Retrievability (R)</Text>
                                        <Text className="text-blue-950 dark:text-blue-200 text-2xl font-black mt-0.5">
                                            {stats.retrievabilityPercent !== null
                                                ? `${stats.retrievabilityPercent.toFixed(1)}%`
                                                : "N/A"}
                                        </Text>
                                    </View>
                                    <View className="bg-blue-100/80 dark:bg-blue-900/60 px-3.5 py-1.5 rounded-full border border-blue-200 dark:border-blue-700">
                                        <Text className="text-blue-900 dark:text-blue-200 text-xs font-extrabold">
                                            {stats.stateName}
                                        </Text>
                                    </View>
                                </View>

                                <View className="flex-row flex-wrap gap-2.5">
                                    <View className="bg-white dark:bg-gray-800 p-3.5 rounded-2xl border border-gray-100 dark:border-gray-700 flex-1 min-w-[130px]">
                                        <Text className="text-gray-400 dark:text-gray-500 text-[10px] font-bold uppercase">Due Date</Text>
                                        <Text className="text-gray-900 dark:text-white font-extrabold text-sm mt-1" numberOfLines={1}>
                                            {stats.dueFormatted}
                                        </Text>
                                    </View>

                                    <View className="bg-white dark:bg-gray-800 p-3.5 rounded-2xl border border-gray-100 dark:border-gray-700 flex-1 min-w-[130px]">
                                        <Text className="text-gray-400 dark:text-gray-500 text-[10px] font-bold uppercase">Current Interval</Text>
                                        <Text className="text-gray-900 dark:text-white font-extrabold text-sm mt-1">
                                            {stats.intervalFormatted}
                                        </Text>
                                    </View>

                                    <View className="bg-white dark:bg-gray-800 p-3.5 rounded-2xl border border-gray-100 dark:border-gray-700 flex-1 min-w-[130px]">
                                        <Text className="text-gray-400 dark:text-gray-500 text-[10px] font-bold uppercase">Stability (S)</Text>
                                        <Text className="text-gray-900 dark:text-white font-extrabold text-sm mt-1">
                                            {stats.stability > 0 ? `${stats.stability.toFixed(1)}d` : "0d"}
                                        </Text>
                                    </View>

                                    <View className="bg-white dark:bg-gray-800 p-3.5 rounded-2xl border border-gray-100 dark:border-gray-700 flex-1 min-w-[130px]">
                                        <Text className="text-gray-400 dark:text-gray-500 text-[10px] font-bold uppercase">Difficulty (D)</Text>
                                        <Text className="text-gray-900 dark:text-white font-extrabold text-sm mt-1">
                                            {stats.difficulty > 0 ? `${stats.difficulty.toFixed(1)} / 10` : "0 / 10"}
                                        </Text>
                                    </View>
                                </View>

                                {stats.queuePosition !== null && (
                                    <View className="bg-white dark:bg-gray-800 p-3.5 rounded-2xl border border-gray-100 dark:border-gray-700 mt-2.5 flex-row justify-between items-center">
                                        <Text className="text-gray-500 dark:text-gray-400 text-xs font-bold">New Card Queue Position</Text>
                                        <Text className="text-blue-900 dark:text-blue-300 text-sm font-black">
                                            #{stats.queuePosition} of {stats.totalNewCards}
                                        </Text>
                                    </View>
                                )}
                            </View>

                            <View className="bg-gray-50/80 dark:bg-gray-950/60 border border-gray-200/60 dark:border-gray-800 rounded-3xl p-5 mb-6">
                                <Text className="text-gray-700 dark:text-gray-300 text-xs font-black uppercase tracking-wider mb-3">
                                    Lifetime Summary
                                </Text>

                                <View className="flex-row gap-3 mb-3">
                                    <View className="bg-white dark:bg-gray-800 p-4 rounded-2xl border border-gray-100 dark:border-gray-700 flex-1">
                                        <Text className="text-gray-400 dark:text-gray-500 text-[10px] font-bold uppercase">Total Reviews</Text>
                                        <Text className="text-gray-900 dark:text-white text-xl font-black mt-1">
                                            {stats.totalReps}
                                        </Text>
                                    </View>

                                    <View className="bg-white dark:bg-gray-800 p-4 rounded-2xl border border-gray-100 dark:border-gray-700 flex-1">
                                        <Text className="text-gray-400 dark:text-gray-500 text-[10px] font-bold uppercase">Lapse Count</Text>
                                        <Text className="text-rose-600 dark:text-rose-400 text-xl font-black mt-1">
                                            {stats.totalLapses}
                                        </Text>
                                    </View>
                                </View>

                                <View className="flex-row gap-3">
                                    <View className="bg-white dark:bg-gray-800 p-4 rounded-2xl border border-gray-100 dark:border-gray-700 flex-1">
                                        <Text className="text-gray-400 dark:text-gray-500 text-[10px] font-bold uppercase">Total Time Spent</Text>
                                        <Text className="text-gray-900 dark:text-white text-base font-black mt-1">
                                            {stats.totalTimeFormatted}
                                        </Text>
                                    </View>

                                    <View className="bg-white dark:bg-gray-800 p-4 rounded-2xl border border-gray-100 dark:border-gray-700 flex-1">
                                        <Text className="text-gray-400 dark:text-gray-500 text-[10px] font-bold uppercase">Avg Time / Review</Text>
                                        <Text className="text-gray-900 dark:text-white text-base font-black mt-1">
                                            {stats.avgTimeFormatted}
                                        </Text>
                                    </View>
                                </View>
                            </View>

                            <View className="mb-6">
                                <Text className="text-gray-900 dark:text-white text-xs font-black uppercase tracking-wider mb-3">
                                    Review Log History ({stats.logs.length})
                                </Text>

                                {stats.logs.length === 0 ? (
                                    <View className="bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-2xl p-6 items-center">
                                        <Text className="text-gray-400 dark:text-gray-500 text-xs font-semibold">
                                            No review history recorded yet for this card.
                                        </Text>
                                    </View>
                                ) : (
                                    <View className="bg-white dark:bg-gray-800 border border-gray-200/80 dark:border-gray-700 rounded-2xl overflow-hidden divide-y divide-gray-100 dark:divide-gray-700">
                                        {stats.logs.map((log) => {
                                            const badge = getRatingBadge(log.rating);
                                            const logDate = new Date(log.reviewTime);
                                            const dateStr = logDate.toLocaleDateString([], { month: "short", day: "numeric" });
                                            const timeStr = logDate.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

                                            return (
                                                <View key={log.id} className="p-3.5 flex-row items-center justify-between">
                                                    <View className="flex-1 pr-2">
                                                        <View className="flex-row items-center gap-2 mb-1">
                                                            <View className={`${badge.bg} ${badge.border} border px-2 py-0.5 rounded-md`}>
                                                                <Text className={`${badge.textColor} text-[10px] font-extrabold`}>
                                                                    {badge.text}
                                                                </Text>
                                                            </View>
                                                            <Text className="text-gray-500 dark:text-gray-400 text-xs font-medium">
                                                                {getStateName(log.state)}
                                                            </Text>
                                                        </View>
                                                        <Text className="text-gray-400 dark:text-gray-500 text-[11px]">
                                                            {dateStr} at {timeStr}
                                                        </Text>
                                                    </View>

                                                    <View className="items-end">
                                                        <Text className="text-gray-900 dark:text-white text-xs font-bold">
                                                            Interval: {log.scheduledDays}d
                                                        </Text>
                                                        <Text className="text-gray-400 dark:text-gray-500 text-[10px] mt-0.5">
                                                            S: {log.stability ? log.stability.toFixed(1) : 0}d | D: {log.difficulty ? log.difficulty.toFixed(1) : 0}
                                                        </Text>
                                                        {log.reviewDuration > 0 && (
                                                            <Text className="text-blue-800 dark:text-blue-400 text-[10px] font-semibold mt-0.5">
                                                                ⏱ {formatSeconds(log.reviewDuration / 1000)}
                                                            </Text>
                                                        )}
                                                    </View>
                                                </View>
                                            );
                                        })}
                                    </View>
                                )}
                            </View>
                        </ScrollView>
                    )}
                </View>
            </View>
        </Modal>
    );
};
