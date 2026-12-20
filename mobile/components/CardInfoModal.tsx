import React, { useEffect, useState } from "react";
import {
    View,
    Text,
    Modal,
    TouchableOpacity,
    ScrollView,
    ActivityIndicator,

} from "react-native";
import { useColorScheme } from "nativewind";
import { SafeAreaView } from "react-native-safe-area-context";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { useSQLiteContext } from "expo-sqlite";
import {
    getCardDetailedStatsLocal,
    CardDetailedStats,
    formatSeconds
} from "../db/helpers/card-stats";
import { useAppSettings } from "../db/helpers/app-settings-context";

interface CardInfoModalProps {
    visible: boolean;
    cardId: string | null;
    onClose: () => void;
}

interface Row {
    id: string;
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
    const { settings, t } = useAppSettings();
    const { colorScheme } = useColorScheme();
    const isDark = colorScheme === "dark";
    const locale = settings.language === "id" ? "id-ID" : "en-US";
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

    const translateState = (state: number): string => {
        switch (state) {
            case 0: return t("card_info.state_new");
            case 1: return t("card_info.state_learning");
            case 2: return t("card_info.state_review");
            case 3: return t("card_info.state_relearning");
            case 4: return t("card_info.state_suspended");
            case 5: return t("card_info.state_buried");
            default: return t("card_info.state_unknown");
        }
    };

    const formatDue = (due: number): string => {
        const now = Date.now();
        const diffMs = due - now;
        if (diffMs <= 0) return t("card_info.due_now");

        const diffMins = Math.round(diffMs / 60000);
        if (diffMins < 60) return t("card_info.due_in_mins").replace("{count}", String(diffMins));

        const diffHours = Math.round(diffMins / 60);
        if (diffHours < 24) return t("card_info.due_in_hours").replace("{count}", String(diffHours));

        const dueDate = new Date(due);
        const today = new Date();
        const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
        const isTomorrow = dueDate.getDate() === tomorrow.getDate() &&
                           dueDate.getMonth() === tomorrow.getMonth() &&
                           dueDate.getFullYear() === tomorrow.getFullYear();

        const timeStr = dueDate.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
        if (isTomorrow) return t("card_info.due_tomorrow_at").replace("{time}", timeStr);

        const dateStr = dueDate.toLocaleDateString(locale, { month: "short", day: "numeric" });
        return t("card_info.due_date_at").replace("{date}", dateStr).replace("{time}", timeStr);
    };

    const getRatingLabel = (rating: number) => {
        switch (rating) {
            case 1:
                return { text: t("stats.answer_again"), textClass: "text-rose-600 dark:text-rose-400" };
            case 2:
                return { text: t("stats.answer_hard"), textClass: "text-amber-600 dark:text-amber-400" };
            case 3:
                return { text: t("stats.answer_good"), textClass: "text-grade-goodText dark:text-grade-goodText-dark" };
            case 4:
                return { text: t("stats.answer_easy"), textClass: "text-primary-700 dark:text-primary-300" };
            default:
                return { text: t("card_info.state_review"), textClass: "text-gray-600 dark:text-gray-300" };
        }
    };

    const statRow = (row: Row) => (
        <View
            key={row.id}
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
            id: "retrievability",
            label: t("card_info.retrievability"),
            value: stats.retrievabilityPercent !== null
                ? `${stats.retrievabilityPercent.toFixed(1)}%`
                : t("card_info.na")
        },
        { id: "state", label: t("card_info.state"), value: translateState(stats.state) },
        { id: "due", label: t("card_info.due"), value: formatDue(stats.dueTimestamp) },
        { id: "interval", label: t("card_info.current_interval"), value: stats.intervalFormatted },
        {
            id: "stability",
            label: t("card_info.stability"),
            value: t("card_info.days_val").replace("{count}", stats.stability > 0 ? stats.stability.toFixed(1) : "0")
        },
        { id: "difficulty", label: t("card_info.difficulty"), value: stats.difficulty > 0 ? `${stats.difficulty.toFixed(1)} / 10` : "0 / 10" },
        ...(stats.queuePosition !== null
            ? [{
                id: "queue_position",
                label: t("card_info.queue_position"),
                value: t("card_info.queue_of")
                    .replace("{pos}", String(stats.queuePosition))
                    .replace("{total}", String(stats.totalNewCards))
            }]
            : [])
    ] : [];

    const lifetimeRows: Row[] = stats ? [
        { id: "total_reviews", label: t("card_info.total_reviews"), value: String(stats.totalReps) },
        { id: "lapses", label: t("card_info.lapses"), value: String(stats.totalLapses), valueClass: "text-rose-600 dark:text-rose-400" },
        { id: "total_time", label: t("card_info.total_time"), value: stats.totalTimeFormatted },
        { id: "avg_time", label: t("card_info.avg_time"), value: stats.avgTimeFormatted }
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
                        <MaterialIcons name="arrow-back" size={24} color={isDark ? "#DCD3E4" : "#544A5E"} />
                    </TouchableOpacity>
                    <Text className="text-gray-700 dark:text-gray-200 text-xl font-bold flex-1 ml-3">
                        {t("card_info.title")}
                    </Text>
                    <TouchableOpacity
                        onPress={onClose}
                        className="w-11 h-11 -mr-2 items-center justify-center"
                        activeOpacity={0.7}
                    >
                        <MaterialIcons name="close" size={26} color={isDark ? "#DCD3E4" : "#544A5E"} />
                    </TouchableOpacity>
                </View>

                {loading ? (
                    <View className="flex-1 justify-center items-center">
                        <ActivityIndicator size="large" color={isDark ? "#B7A8C6" : "#5F4F73"} />
                        <Text className="text-gray-500 dark:text-gray-400 text-base mt-3">
                            {t("card_info.loading")}
                        </Text>
                    </View>
                ) : !stats ? (
                    <View className="flex-1 justify-center items-center px-6">
                        <Text className="text-gray-500 dark:text-gray-400 text-base text-center">
                            {t("card_info.error_load")}
                        </Text>
                    </View>
                ) : (
                    <ScrollView
                        className="flex-1 px-6 pt-2 pb-10"
                        showsVerticalScrollIndicator={false}
                    >
                        <Text className="text-gray-700 dark:text-gray-200 text-xl font-bold mb-3">
                            {t("card_info.memory_status")}
                        </Text>
                        {renderRows(memoryRows)}

                        <Text className="text-gray-700 dark:text-gray-200 text-xl font-bold mb-3">
                            {t("card_info.lifetime")}
                        </Text>
                        {renderRows(lifetimeRows)}

                        <Text className="text-gray-700 dark:text-gray-200 text-xl font-bold mb-3">
                            {t("card_info.review_log")}
                        </Text>

                        {stats.logs.length === 0 ? (
                            <Text className="text-gray-500 dark:text-gray-400 text-base py-3">
                                {t("card_info.no_reviews")}
                            </Text>
                        ) : (
                            <View className="mb-8">
                                {stats.logs.map((log) => {
                                    const rating = getRatingLabel(log.rating);
                                    const logDate = new Date(log.reviewTime);
                                    const dateStr = logDate.toLocaleDateString(locale, { month: "short", day: "numeric" });
                                    const timeStr = logDate.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
                                    const dateTimeStr = t("card_info.log_date_at")
                                        .replace("{date}", dateStr)
                                        .replace("{time}", timeStr);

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
                                                {translateState(log.state)} · {dateTimeStr}
                                                {log.reviewDuration > 0 ? ` · ${formatSeconds(log.reviewDuration / 1000)}` : ""}
                                            </Text>
                                            <Text className="text-gray-500 dark:text-gray-400 text-sm mt-0.5">
                                                {t("card_info.log_metrics")
                                                    .replace("{stability}", log.stability ? log.stability.toFixed(1) : "0")
                                                    .replace("{difficulty}", log.difficulty ? log.difficulty.toFixed(1) : "0")}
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
