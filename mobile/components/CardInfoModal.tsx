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
import { palette, controlTokens } from "../constants/theme";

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
    const tokens = controlTokens(isDark);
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
                return { text: t("stats.answer_again"), color: palette.rating.again[isDark ? "dark" : "light"] };
            case 2:
                return { text: t("stats.answer_hard"), color: palette.rating.hard[isDark ? "dark" : "light"] };
            case 3:
                return { text: t("stats.answer_good"), color: palette.rating.good[isDark ? "dark" : "light"] };
            case 4:
                return {
                    text: t("stats.answer_easy"),
                    color: isDark ? palette.accent.dark : palette.accent.light
                };
            default:
                return { text: t("card_info.state_review"), color: tokens.secondaryText };
        }
    };

    const isLapseRow = (row: Row) => row.id === "lapses";

    const statRow = (row: Row, index: number, total: number) => (
        <View key={row.id}>
            <View className="flex-row items-center justify-between py-3">
                <Text style={{ color: tokens.secondaryText }} className="text-sm flex-1 pr-4">
                    {row.label}
                </Text>
                <Text
                    style={{ color: isLapseRow(row) ? tokens.danger : tokens.primaryText }}
                    className="text-sm font-medium"
                    numberOfLines={1}
                >
                    {row.value}
                </Text>
            </View>
            {index < total - 1 ? (
                <View style={{ height: 1, backgroundColor: tokens.hairline }} />
            ) : null}
        </View>
    );

    const renderRows = (rows: Row[]) => (
        <View
            style={{ backgroundColor: tokens.controlFill, borderRadius: tokens.controlRadius, ...tokens.controlShadow.card }}
            className="px-4 mb-7"
        >
            {rows.map((row, index) => statRow(row, index, rows.length))}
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
        { id: "lapses", label: t("card_info.lapses"), value: String(stats.totalLapses) },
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
            <SafeAreaView
                style={{ flex: 1, backgroundColor: tokens.canvasBg }}
                edges={["top", "bottom", "left", "right"]}
            >
                <View className="px-6 pt-3 pb-2 flex-row items-center">
                    <TouchableOpacity
                        onPress={onClose}
                        style={{ width: 44, height: 44, marginLeft: -8, alignItems: "center", justifyContent: "center" }}
                        activeOpacity={0.6}
                        accessibilityRole="button"
                        accessibilityLabel={t("card_info.title")}
                    >
                        <MaterialIcons name="arrow-back" size={24} color={tokens.primaryText} />
                    </TouchableOpacity>
                    <Text style={{ color: tokens.title }} className="text-lg font-bold flex-1 ml-1">
                        {t("card_info.title")}
                    </Text>
                    <TouchableOpacity
                        onPress={onClose}
                        style={{ width: 44, height: 44, marginRight: -8, alignItems: "center", justifyContent: "center" }}
                        activeOpacity={0.6}
                        accessibilityRole="button"
                        accessibilityLabel={t("card_info.title")}
                    >
                        <MaterialIcons name="close" size={24} color={tokens.primaryText} />
                    </TouchableOpacity>
                </View>

                {loading ? (
                    <View className="flex-1 justify-center items-center">
                        <ActivityIndicator size="large" color={tokens.highlight} />
                        <Text style={{ color: tokens.secondaryText }} className="text-sm mt-3">
                            {t("card_info.loading")}
                        </Text>
                    </View>
                ) : !stats ? (
                    <View className="flex-1 justify-center items-center px-6">
                        <Text style={{ color: tokens.secondaryText }} className="text-base text-center">
                            {t("card_info.error_load")}
                        </Text>
                    </View>
                ) : (
                    <ScrollView
                        className="flex-1 px-6 pt-2"
                        showsVerticalScrollIndicator={false}
                        contentContainerStyle={{ paddingBottom: 40 }}
                    >
                        <Text style={{ color: tokens.primaryText }} className="text-sm font-medium mb-1">
                            {t("card_info.memory_status")}
                        </Text>
                        {renderRows(memoryRows)}

                        <Text style={{ color: tokens.primaryText }} className="text-sm font-medium mb-1">
                            {t("card_info.lifetime")}
                        </Text>
                        {renderRows(lifetimeRows)}

                        <Text style={{ color: tokens.primaryText }} className="text-sm font-medium mb-1">
                            {t("card_info.review_log")}
                        </Text>

                        {stats.logs.length === 0 ? (
                            <View
                                style={{ backgroundColor: tokens.controlFill, borderRadius: tokens.controlRadius, ...tokens.controlShadow.card }}
                                className="p-5 items-center"
                            >
                                <Text style={{ color: tokens.secondaryText }} className="text-sm text-center">
                                    {t("card_info.no_reviews")}
                                </Text>
                            </View>
                        ) : (
                            <View
                                style={{ backgroundColor: tokens.controlFill, borderRadius: tokens.controlRadius, ...tokens.controlShadow.card }}
                                className="px-4"
                            >
                                {stats.logs.map((log, index) => {
                                    const rating = getRatingLabel(log.rating);
                                    const logDate = new Date(log.reviewTime);
                                    const dateStr = logDate.toLocaleDateString(locale, { month: "short", day: "numeric" });
                                    const timeStr = logDate.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
                                    const dateTimeStr = t("card_info.log_date_at")
                                        .replace("{date}", dateStr)
                                        .replace("{time}", timeStr);

                                    return (
                                        <View key={log.id}>
                                            {index > 0 ? (
                                                <View style={{ height: 1, backgroundColor: tokens.hairline }} />
                                            ) : null}
                                            <View className="py-3">
                                                <View className="flex-row items-center justify-between">
                                                    <Text style={{ color: rating.color }} className="text-sm font-medium">
                                                        {rating.text}
                                                    </Text>
                                                    <Text style={{ color: tokens.primaryText }} className="text-sm font-medium">
                                                        {log.scheduledDays}d
                                                    </Text>
                                                </View>
                                                <Text style={{ color: tokens.secondaryText }} className="text-xs mt-1">
                                                    {translateState(log.state)} · {dateTimeStr}
                                                    {log.reviewDuration > 0 ? ` · ${formatSeconds(log.reviewDuration / 1000)}` : ""}
                                                </Text>
                                                <Text style={{ color: tokens.secondaryText }} className="text-xs mt-0.5">
                                                    {t("card_info.log_metrics")
                                                        .replace("{stability}", log.stability ? log.stability.toFixed(1) : "0")
                                                        .replace("{difficulty}", log.difficulty ? log.difficulty.toFixed(1) : "0")}
                                                </Text>
                                            </View>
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
