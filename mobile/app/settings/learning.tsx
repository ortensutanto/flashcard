import React, { useState } from "react";
import {
    View,
    Text,
    Switch,
    TouchableOpacity,
    ScrollView
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Stack } from "expo-router";
import { useColorScheme } from "nativewind";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { useAppSettings } from "../../db/helpers/app-settings-context";

type SortOrder = "course" | "random" | "interval";
type PreviewSlideKey = "sort" | "cutoff" | "screen";

const SORT_OPTIONS: {
    value: SortOrder;
    code: "A" | "B" | "C";
    icon: React.ComponentProps<typeof MaterialIcons>["name"];
    labelKey: string;
    badgeKey: string;
}[] = [
    {
        value: "course",
        code: "A",
        icon: "list",
        labelKey: "learning.order_in_course",
        badgeKey: "learning.sort_course_badge"
    },
    {
        value: "random",
        code: "B",
        icon: "shuffle",
        labelKey: "learning.random_order",
        badgeKey: "learning.sort_random_badge"
    },
    {
        value: "interval",
        code: "C",
        icon: "schedule",
        labelKey: "learning.interval_ascending",
        badgeKey: "learning.sort_interval_badge"
    }
];

const CUTOFF_HOURS = [0, 2, 4, 6, 8];

const SLIDE_TABS: {
    key: PreviewSlideKey;
    icon: React.ComponentProps<typeof MaterialIcons>["name"];
    labelKey: string;
}[] = [
    { key: "sort", icon: "layers", labelKey: "learning.slide_sort_tab" },
    { key: "cutoff", icon: "dark-mode", labelKey: "learning.slide_cutoff_tab" },
    { key: "screen", icon: "smartphone", labelKey: "learning.slide_screen_tab" }
];

const LEARNING_UNIT_MAP = {
    id: { day: "hr", hour: "j", min: "m", chapter: "Bab" },
    en: { day: "d", hour: "h", min: "m", chapter: "Ch." },
    ja: { day: "日", hour: "h", min: "分", chapter: "章" },
    zh: { day: "天", hour: "h", min: "分", chapter: "章" },
    es: { day: "d", hour: "h", min: "m", chapter: "Cap." }
} as const;

interface QueueSampleCard {
    id: string;
    stage: "learning" | "review" | "new";
    tag: string;
    detail: string;
}

export default function LearningSettingsScreen() {
    const { settings, updateSettings, t } = useAppSettings();
    const { colorScheme } = useColorScheme();
    const isDark = colorScheme === "dark";
    const selectedColor = isDark ? "#B7A8C6" : "#5F4F73";
    const [activeSlide, setActiveSlide] = useState<PreviewSlideKey>("sort");

    const activeSlideIndex = SLIDE_TABS.findIndex((s) => s.key === activeSlide);
    const cutoffFormattedTime = `0${settings.dayCutoffHours}:00`;
    const units = LEARNING_UNIT_MAP[settings.language] ?? LEARNING_UNIT_MAP.en;
    const daySuffix = units.day;
    const minSuffix = units.min;

    const handleStepSlide = (delta: number) => {
        const nextIdx = (activeSlideIndex + delta + SLIDE_TABS.length) % SLIDE_TABS.length;
        setActiveSlide(SLIDE_TABS[nextIdx].key);
    };

    const chapterLabel = units.chapter;
    const getQueuePreviewCards = (order: SortOrder): QueueSampleCard[] => {
        if (order === "course") {
            return [
                { id: "c1", stage: "learning", tag: t("learning.card_type_learning"), detail: `#1 · 10${minSuffix}` },
                { id: "c2", stage: "review", tag: t("learning.card_type_review"), detail: `#2 · ${chapterLabel} 1` },
                { id: "c3", stage: "review", tag: t("learning.card_type_review"), detail: `#3 · ${chapterLabel} 2` },
                { id: "c4", stage: "new", tag: t("learning.card_type_new"), detail: `#4 · ${chapterLabel} 3` },
                { id: "c5", stage: "new", tag: t("learning.card_type_new"), detail: `#5 · ${chapterLabel} 4` }
            ];
        }
        if (order === "random") {
            return [
                { id: "r1", stage: "new", tag: t("learning.card_type_new"), detail: `#4 · ${chapterLabel} 3` },
                { id: "r2", stage: "review", tag: t("learning.card_type_review"), detail: `#2 · 14${daySuffix}` },
                { id: "r3", stage: "learning", tag: t("learning.card_type_learning"), detail: `#1 · 10${minSuffix}` },
                { id: "r4", stage: "new", tag: t("learning.card_type_new"), detail: `#5 · ${chapterLabel} 4` },
                { id: "r5", stage: "review", tag: t("learning.card_type_review"), detail: `#3 · 3${daySuffix}` }
            ];
        }
        return [
            { id: "i1", stage: "learning", tag: t("learning.card_type_learning"), detail: `10${minSuffix}` },
            { id: "i2", stage: "review", tag: t("learning.card_type_review"), detail: `1${daySuffix}` },
            { id: "i3", stage: "review", tag: t("learning.card_type_review"), detail: `3${daySuffix}` },
            { id: "i4", stage: "review", tag: t("learning.card_type_review"), detail: `7${daySuffix}` },
            { id: "i5", stage: "review", tag: t("learning.card_type_review"), detail: `21${daySuffix}` }
        ];
    };

    const getStageStyle = (stage: QueueSampleCard["stage"]) => {
        if (stage === "learning") {
            return {
                bg: isDark ? "rgba(244, 114, 150, 0.16)" : "#FFF1F5",
                border: isDark ? "#9D2B4B" : "#FBCFE8",
                accent: isDark ? "#F47296" : "#D63D62"
            };
        }
        if (stage === "review") {
            return {
                bg: isDark ? "rgba(74, 212, 197, 0.14)" : "#F0FDFA",
                border: isDark ? "#1E6F68" : "#99F6E4",
                accent: isDark ? "#4AD4C5" : "#178076"
            };
        }
        return {
            bg: isDark ? "rgba(96, 165, 250, 0.16)" : "#EFF6FF",
            border: isDark ? "#254E8A" : "#BFDBFE",
            accent: isDark ? "#60A5FA" : "#2563A6"
        };
    };

    const renderSortVisualSlide = () => {
        const order = settings.cardSortOrder;
        const sampleCards = getQueuePreviewCards(order);
        const title =
            order === "course"
                ? t("learning.sort_course_title")
                : order === "random"
                ? t("learning.sort_random_title")
                : t("learning.sort_interval_title");
        const badge =
            order === "course"
                ? t("learning.sort_course_badge")
                : order === "random"
                ? t("learning.sort_random_badge")
                : t("learning.sort_interval_badge");
        const desc =
            order === "course"
                ? t("learning.sort_course_desc")
                : order === "random"
                ? t("learning.sort_random_desc")
                : t("learning.sort_interval_desc");

        return (
            <View>
                <View className="flex-row items-center justify-between flex-wrap gap-2 mb-2.5">
                    <View className="flex-row items-center gap-2 flex-1">
                        <View className="w-7 h-7 rounded-lg bg-primary-800 dark:bg-primary-600 items-center justify-center">
                            <Text className="text-white font-bold text-xs">
                                {order === "course" ? "A" : order === "random" ? "B" : "C"}
                            </Text>
                        </View>
                        <Text className="text-sm font-bold text-gray-900 dark:text-gray-100 flex-1">
                            {title}
                        </Text>
                    </View>
                    <View className="px-2.5 py-1 rounded-full bg-primary-50 dark:bg-primary-950/70 border border-primary-200 dark:border-primary-800">
                        <Text className="text-[11px] font-bold text-primary-800 dark:text-primary-300">
                            {badge}
                        </Text>
                    </View>
                </View>

                <View className="bg-gray-50 dark:bg-gray-800/80 border border-gray-200 dark:border-gray-700 rounded-xl p-3 mb-2.5">
                    <View className="flex-row items-center justify-between mb-2">
                        <Text className="text-[11px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                            {t("learning.queue_preview_label")}
                        </Text>
                        <View className="flex-row items-center gap-1">
                            {(["course", "random", "interval"] as SortOrder[]).map((opt, idx) => {
                                const active = settings.cardSortOrder === opt;
                                const letter = idx === 0 ? "A" : idx === 1 ? "B" : "C";
                                return (
                                    <TouchableOpacity
                                        key={opt}
                                        activeOpacity={0.75}
                                        onPress={() => updateSettings({ cardSortOrder: opt })}
                                        accessibilityRole="button"
                                        className={`px-2 py-0.5 rounded-md border ${
                                            active
                                                ? "bg-primary-800 dark:bg-primary-600 border-primary-800 dark:border-primary-500"
                                                : "bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-700"
                                        }`}
                                    >
                                        <Text
                                            className={`text-[11px] font-bold ${
                                                active ? "text-white" : "text-gray-600 dark:text-gray-300"
                                            }`}
                                        >
                                            {letter}
                                        </Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </View>
                    </View>

                    <View className="flex-row items-center justify-between gap-1">
                        {sampleCards.map((card, idx) => {
                            const st = getStageStyle(card.stage);
                            return (
                                <React.Fragment key={card.id}>
                                    <View
                                        style={{
                                            backgroundColor: st.bg,
                                            borderColor: st.border,
                                            borderWidth: 1
                                        }}
                                        className="flex-1 rounded-lg py-2 px-1 items-center justify-center min-w-0"
                                    >
                                        <View
                                            style={{ backgroundColor: st.accent }}
                                            className="w-4 h-4 rounded-full items-center justify-center mb-1"
                                        >
                                            <Text className="text-[9px] font-bold text-white">
                                                {idx + 1}
                                            </Text>
                                        </View>
                                        <Text
                                            style={{ color: st.accent }}
                                            className="text-[10px] font-bold text-center"
                                            numberOfLines={1}
                                        >
                                            {card.tag}
                                        </Text>
                                        <Text
                                            className="text-[10px] font-semibold text-gray-700 dark:text-gray-300 mt-0.5 text-center"
                                            numberOfLines={1}
                                        >
                                            {card.detail}
                                        </Text>
                                    </View>
                                    {idx < sampleCards.length - 1 && (
                                        <MaterialIcons
                                            name="arrow-forward"
                                            size={11}
                                            color={isDark ? "#8E8496" : "#9A90A8"}
                                        />
                                    )}
                                </React.Fragment>
                            );
                        })}
                    </View>
                </View>

                <Text className="text-xs text-gray-600 dark:text-gray-300 leading-5">
                    {desc}
                </Text>
            </View>
        );
    };

    const renderCutoffVisualSlide = () => {
        const hours = settings.dayCutoffHours;
        const gracePercent = Math.round((hours / 8) * 55);

        return (
            <View>
                <View className="flex-row items-center justify-between flex-wrap gap-2 mb-2.5">
                    <View className="flex-row items-center gap-2 flex-1">
                        <View className="w-7 h-7 rounded-lg bg-primary-800 dark:bg-primary-600 items-center justify-center">
                            <MaterialIcons name="dark-mode" size={14} color="#ffffff" />
                        </View>
                        <Text className="text-sm font-bold text-gray-900 dark:text-gray-100 flex-1">
                            {t("learning.cutoff_preview_title").replace("{time}", cutoffFormattedTime)}
                        </Text>
                    </View>
                    <View className="px-2.5 py-1 rounded-full bg-primary-50 dark:bg-primary-950/70 border border-primary-200 dark:border-primary-800">
                        <Text className="text-[11px] font-bold text-primary-800 dark:text-primary-300">
                            {t("learning.cutoff_badge").replace("{hours}", String(hours))}
                        </Text>
                    </View>
                </View>

                <View className="bg-gray-50 dark:bg-gray-800/80 border border-gray-200 dark:border-gray-700 rounded-xl p-3 mb-2.5">
                    <View className="flex-row items-center justify-between mb-1.5">
                        <Text className="text-[10px] font-bold text-gray-500 dark:text-gray-400">22:00</Text>
                        <Text className="text-[10px] font-bold text-gray-500 dark:text-gray-400">00:00</Text>
                        <Text className="text-[10px] font-bold text-primary-800 dark:text-primary-300">
                            {cutoffFormattedTime}
                        </Text>
                        <Text className="text-[10px] font-bold text-gray-500 dark:text-gray-400">08:00</Text>
                    </View>

                    <View className="h-7 w-full rounded-lg overflow-hidden flex-row border border-gray-200 dark:border-gray-700">
                        <View
                            style={{ width: "25%" }}
                            className="bg-primary-600 dark:bg-primary-700 items-center justify-center"
                        >
                            <MaterialIcons name="local-fire-department" size={12} color="#ffffff" />
                        </View>

                        {hours > 0 ? (
                            <View
                                style={{ width: `${gracePercent}%` }}
                                className="bg-amber-500/90 items-center justify-center px-1 border-l border-white/30"
                            >
                                <Text className="text-[10px] font-bold text-white" numberOfLines={1}>
                                    +{hours}{units.hour}
                                </Text>
                            </View>
                        ) : null}

                        <View className="flex-1 bg-emerald-600/85 items-center justify-center px-1 border-l border-white/30">
                            <View className="flex-row items-center gap-1">
                                <MaterialIcons name="wb-sunny" size={12} color="#ffffff" />
                                <Text className="text-[10px] font-bold text-white" numberOfLines={1}>
                                    {cutoffFormattedTime}
                                </Text>
                            </View>
                        </View>
                    </View>

                    <View className="flex-row flex-wrap items-center justify-between gap-2 mt-2.5">
                        <View className="flex-row items-center gap-1.5">
                            <View className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                            <Text className="text-[11px] font-semibold text-gray-700 dark:text-gray-300">
                                {hours > 0
                                    ? t("learning.cutoff_still_today").replace("{time}", cutoffFormattedTime)
                                    : t("learning.cutoff_midnight_split")}
                            </Text>
                        </View>
                        <View className="flex-row items-center gap-1.5">
                            <View className="w-2.5 h-2.5 rounded-full bg-emerald-600" />
                            <Text className="text-[11px] font-semibold text-gray-700 dark:text-gray-300">
                                {t("learning.cutoff_new_day").replace("{time}", cutoffFormattedTime)}
                            </Text>
                        </View>
                    </View>
                </View>

                <Text className="text-xs text-gray-600 dark:text-gray-300 leading-5">
                    {hours === 0
                        ? t("learning.cutoff_0_desc")
                        : t("learning.cutoff_late_desc").replace(/\{time\}/g, cutoffFormattedTime)}
                </Text>
            </View>
        );
    };

    const renderScreenAwakeVisualSlide = () => {
        const isAwake = settings.keepScreenOn;

        return (
            <View>
                <View className="flex-row items-center justify-between flex-wrap gap-2 mb-2.5">
                    <View className="flex-row items-center gap-2 flex-1">
                        <View
                            className={`w-7 h-7 rounded-lg items-center justify-center ${
                                isAwake ? "bg-amber-500" : "bg-gray-500 dark:bg-gray-700"
                            }`}
                        >
                            <MaterialIcons
                                name={isAwake ? "wb-sunny" : "dark-mode"}
                                size={15}
                                color="#ffffff"
                            />
                        </View>
                        <Text className="text-sm font-bold text-gray-900 dark:text-gray-100 flex-1">
                            {isAwake ? t("learning.screen_on_title") : t("learning.screen_off_title")}
                        </Text>
                    </View>
                    <View
                        className={`px-2.5 py-1 rounded-full border ${
                            isAwake
                                ? "bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800"
                                : "bg-gray-100 dark:bg-gray-800 border-gray-200 dark:border-gray-700"
                        }`}
                    >
                        <Text
                            className={`text-[11px] font-bold ${
                                isAwake
                                    ? "text-amber-800 dark:text-amber-300"
                                    : "text-gray-600 dark:text-gray-300"
                            }`}
                        >
                            {isAwake ? t("learning.screen_on_badge") : t("learning.screen_off_badge")}
                        </Text>
                    </View>
                </View>

                <View className="bg-gray-50 dark:bg-gray-800/80 border border-gray-200 dark:border-gray-700 rounded-xl p-3 mb-2.5 flex-row items-center justify-around">
                    <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => updateSettings({ keepScreenOn: true })}
                        accessibilityRole="button"
                        className={`flex-1 mr-1.5 rounded-xl p-2.5 items-center border ${
                            isAwake
                                ? "bg-amber-50/90 dark:bg-amber-950/40 border-amber-400 dark:border-amber-700"
                                : "bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-700 opacity-60"
                        }`}
                    >
                        <MaterialIcons
                            name="wb-sunny"
                            size={22}
                            color={isAwake ? "#f59e0b" : isDark ? "#8E8496" : "#9A90A8"}
                        />
                        <Text className="text-xs font-bold text-gray-800 dark:text-gray-100 mt-1">
                            ON
                        </Text>
                        <Text className="text-[10px] text-gray-500 dark:text-gray-400 text-center mt-0.5" numberOfLines={1}>
                            {t("learning.screen_on_badge")}
                        </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => updateSettings({ keepScreenOn: false })}
                        accessibilityRole="button"
                        className={`flex-1 ml-1.5 rounded-xl p-2.5 items-center border ${
                            !isAwake
                                ? "bg-primary-50 dark:bg-primary-950/60 border-primary-400 dark:border-primary-700"
                                : "bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-700 opacity-60"
                        }`}
                    >
                        <MaterialIcons
                            name="lock"
                            size={22}
                            color={!isAwake ? selectedColor : isDark ? "#8E8496" : "#9A90A8"}
                        />
                        <Text className="text-xs font-bold text-gray-800 dark:text-gray-100 mt-1">
                            OFF
                        </Text>
                        <Text className="text-[10px] text-gray-500 dark:text-gray-400 text-center mt-0.5" numberOfLines={1}>
                            {t("learning.screen_off_badge")}
                        </Text>
                    </TouchableOpacity>
                </View>

                <Text className="text-xs text-gray-600 dark:text-gray-300 leading-5">
                    {isAwake ? t("learning.screen_on_desc") : t("learning.screen_off_desc")}
                </Text>
            </View>
        );
    };

    return (
        <SafeAreaView className="flex-1 bg-gray-50 dark:bg-gray-950" edges={["bottom", "left", "right"]}>
            <Stack.Screen
                options={{
                    title: t("learning.title"),
                    headerShadowVisible: false
                }}
            />

            <ScrollView
                className="flex-1 px-6 pt-5"
                contentContainerStyle={{ paddingBottom: 40 }}
                showsVerticalScrollIndicator={false}
            >
                {/* Interactive Visual Effect Slider / Carousel */}
                <View className="bg-white dark:bg-gray-900 rounded-2xl border border-primary-200 dark:border-primary-900/80 p-4 mb-5">
                    <View className="flex-row items-center justify-between mb-1">
                        <View className="flex-row items-center gap-2 flex-1">
                            <MaterialIcons name="auto-awesome" size={18} color={selectedColor} />
                            <Text className="text-sm font-bold text-primary-900 dark:text-primary-200">
                                {t("learning.preview_banner_title")}
                            </Text>
                        </View>
                        <View className="flex-row items-center gap-1">
                            <TouchableOpacity
                                activeOpacity={0.7}
                                onPress={() => handleStepSlide(-1)}
                                accessibilityRole="button"
                                accessibilityLabel={t("learning.prev_slide")}
                                className="w-7 h-7 rounded-lg bg-gray-100 dark:bg-gray-800 items-center justify-center border border-gray-200 dark:border-gray-700"
                            >
                                <MaterialIcons name="chevron-left" size={15} color={selectedColor} />
                            </TouchableOpacity>
                            <Text className="text-xs font-bold text-gray-500 dark:text-gray-400 px-1.5">
                                {t("learning.slide_counter")
                                    .replace("{current}", String(activeSlideIndex + 1))
                                    .replace("{total}", String(SLIDE_TABS.length))}
                            </Text>
                            <TouchableOpacity
                                activeOpacity={0.7}
                                onPress={() => handleStepSlide(1)}
                                accessibilityRole="button"
                                accessibilityLabel={t("learning.next_slide")}
                                className="w-7 h-7 rounded-lg bg-gray-100 dark:bg-gray-800 items-center justify-center border border-gray-200 dark:border-gray-700"
                            >
                                <MaterialIcons name="chevron-right" size={15} color={selectedColor} />
                            </TouchableOpacity>
                        </View>
                    </View>

                    <Text className="text-xs text-gray-500 dark:text-gray-400 mb-3 leading-4">
                        {t("learning.preview_banner_sub")}
                    </Text>

                    {/* Slide Selector Tabs */}
                    <View className="flex-row bg-gray-100 dark:bg-gray-800 p-1 rounded-xl border border-gray-200 dark:border-gray-700 mb-3.5 gap-1">
                        {SLIDE_TABS.map((tab) => {
                            const isSelected = activeSlide === tab.key;
                            return (
                                <TouchableOpacity
                                    key={tab.key}
                                    activeOpacity={0.75}
                                    onPress={() => setActiveSlide(tab.key)}
                                    accessibilityRole="tab"
                                    accessibilityState={{ selected: isSelected }}
                                    className={`flex-1 flex-row items-center justify-center py-2 px-2 rounded-lg gap-1.5 ${
                                        isSelected
                                            ? "bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700"
                                            : "border border-transparent"
                                    }`}
                                >
                                    <MaterialIcons
                                        name={tab.icon}
                                        size={14}
                                        color={isSelected ? selectedColor : isDark ? "#8E8496" : "#655C74"}
                                    />
                                    <Text
                                        className={`text-xs font-bold ${
                                            isSelected
                                                ? "text-primary-800 dark:text-primary-300"
                                                : "text-gray-500 dark:text-gray-400"
                                        }`}
                                        numberOfLines={1}
                                    >
                                        {t(tab.labelKey)}
                                    </Text>
                                </TouchableOpacity>
                            );
                        })}
                    </View>

                    {/* Active Visual Slide Content */}
                    {activeSlide === "sort" && renderSortVisualSlide()}
                    {activeSlide === "cutoff" && renderCutoffVisualSlide()}
                    {activeSlide === "screen" && renderScreenAwakeVisualSlide()}

                    {/* Pagination Dots */}
                    <View className="flex-row items-center justify-center gap-1.5 mt-3.5">
                        {SLIDE_TABS.map((tab) => {
                            const active = activeSlide === tab.key;
                            return (
                                <TouchableOpacity
                                    key={tab.key}
                                    onPress={() => setActiveSlide(tab.key)}
                                    hitSlop={6}
                                    accessibilityRole="button"
                                    className={`h-1.5 rounded-full ${
                                        active
                                            ? "w-6 bg-primary-800 dark:bg-primary-400"
                                            : "w-2 bg-gray-300 dark:bg-gray-700"
                                    }`}
                                />
                            );
                        })}
                    </View>
                </View>

                {/* Setting 1: Sort Repetitions By (Jenis A / B / C) */}
                <Text className="text-gray-500 dark:text-gray-400 text-sm font-bold uppercase tracking-wider mb-2">
                    {t("learning.sort_repetitions_by")}
                </Text>

                <View className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden mb-5">
                    {SORT_OPTIONS.map((option, index) => {
                        const isSelected = settings.cardSortOrder === option.value;
                        const isLast = index === SORT_OPTIONS.length - 1;

                        return (
                            <TouchableOpacity
                                key={option.value}
                                activeOpacity={0.7}
                                accessibilityRole="radio"
                                accessibilityState={{ selected: isSelected }}
                                accessibilityLabel={t(option.labelKey)}
                                onPress={() => {
                                    setActiveSlide("sort");
                                    updateSettings({ cardSortOrder: option.value });
                                }}
                                className={`flex-row items-center gap-3 px-4 py-3.5 ${
                                    isLast ? "" : "border-b border-gray-200 dark:border-gray-700"
                                } ${isSelected ? "bg-primary-50/50 dark:bg-primary-950/30" : ""}`}
                            >
                                <View
                                    className={`w-7 h-7 rounded-lg items-center justify-center border ${
                                        isSelected
                                            ? "bg-primary-800 dark:bg-primary-600 border-primary-800 dark:border-primary-500"
                                            : "bg-gray-100 dark:bg-gray-800 border-gray-200 dark:border-gray-700"
                                    }`}
                                >
                                    <Text
                                        className={`text-xs font-bold ${
                                            isSelected ? "text-white" : "text-gray-600 dark:text-gray-300"
                                        }`}
                                    >
                                        {option.code}
                                    </Text>
                                </View>

                                <MaterialIcons name={option.icon} size={20} color={isSelected ? selectedColor : (isDark ? "#B4ACBE" : "#8E8496")} />

                                <View className="flex-1 pr-2">
                                    <Text className="text-base text-gray-800 dark:text-gray-100 font-semibold">
                                        {t(option.labelKey)}
                                    </Text>
                                    <Text className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                                        {t(option.badgeKey)}
                                    </Text>
                                </View>

                                <MaterialIcons
                                    name={isSelected ? "check-circle" : "radio-button-unchecked"}
                                    size={22}
                                    color={isSelected ? selectedColor : (isDark ? "#655C74" : "#B4ACBE")}
                                />
                            </TouchableOpacity>
                        );
                    })}
                </View>

                {/* Setting 2: Start of Next Day (Cutoff Hours) */}
                <View className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 mb-5 p-4">
                    <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => setActiveSlide("cutoff")}
                        className="flex-row items-center justify-between mb-3"
                    >
                        <View className="flex-1 pr-2">
                            <Text className="text-base font-bold text-gray-800 dark:text-gray-100">
                                {t("learning.day_cutoff")}
                            </Text>
                            <Text className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
                                {settings.dayCutoffHours} {t("learning.cutoff_sub")} ({cutoffFormattedTime})
                            </Text>
                        </View>
                        <View className="px-2.5 py-1 rounded-full bg-primary-50 dark:bg-primary-950/60 border border-primary-200 dark:border-primary-800">
                            <Text className="text-xs font-bold text-primary-800 dark:text-primary-300">
                                {cutoffFormattedTime}
                            </Text>
                        </View>
                    </TouchableOpacity>

                    <View className="flex-row bg-gray-100 dark:bg-gray-800 p-1 rounded-lg border border-gray-200 dark:border-gray-700">
                        {CUTOFF_HOURS.map((h) => {
                            const isSelected = settings.dayCutoffHours === h;

                            return (
                                <TouchableOpacity
                                    key={h}
                                    activeOpacity={0.7}
                                    accessibilityRole="radio"
                                    accessibilityState={{ selected: isSelected }}
                                    accessibilityLabel={`+${h}${units.hour}`}
                                    onPress={() => {
                                        setActiveSlide("cutoff");
                                        updateSettings({ dayCutoffHours: h });
                                    }}
                                    className={`flex-1 h-12 rounded-md items-center justify-center ${
                                        isSelected
                                            ? "bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700"
                                            : "border border-transparent"
                                    }`}
                                >
                                    <Text
                                        className={`text-sm font-bold ${
                                            isSelected
                                                ? "text-primary-800 dark:text-primary-300"
                                                : "text-gray-500 dark:text-gray-400"
                                        }`}
                                    >
                                        +{h}{units.hour}
                                    </Text>
                                </TouchableOpacity>
                            );
                        })}
                    </View>
                </View>

                {/* Setting 3: Keep Screen On */}
                <View className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 mb-5 overflow-hidden">
                    <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => {
                            setActiveSlide("screen");
                            updateSettings({ keepScreenOn: !settings.keepScreenOn });
                        }}
                        className="flex-row items-center gap-3.5 px-4 py-4"
                    >
                        <MaterialIcons name="smartphone" size={20} color={isDark ? "#B4ACBE" : "#8E8496"} />
                        <View className="flex-1 pr-3">
                            <Text className="text-base text-gray-800 dark:text-gray-100 font-medium">
                                {t("learning.keep_screen_on")}
                            </Text>
                            <Text className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                                {t("learning.keep_screen_on_sub")}
                            </Text>
                        </View>
                        <Switch
                            value={settings.keepScreenOn}
                            onValueChange={(val) => {
                                setActiveSlide("screen");
                                updateSettings({ keepScreenOn: val });
                            }}
                            trackColor={{ false: isDark ? "#544A5E" : "#DCD3E4", true: "#73628A" }}
                            thumbColor="#ffffff"
                        />
                    </TouchableOpacity>
                </View>
            </ScrollView>
        </SafeAreaView>
    );
}
