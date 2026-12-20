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
import { palette, controlTokens } from "../../constants/theme";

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
    labelKey: string;
}[] = [
    { key: "sort", labelKey: "learning.slide_sort_tab" },
    { key: "cutoff", labelKey: "learning.slide_cutoff_tab" },
    { key: "screen", labelKey: "learning.slide_screen_tab" }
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
    const mode = isDark ? "dark" : "light";
    const tokens = controlTokens(isDark);
    const canvasBg = palette.canvas[mode];
    const selectedColor = tokens.highlight;
    const [activeSlide, setActiveSlide] = useState<PreviewSlideKey>("sort");

    const cardSurface = {
        backgroundColor: tokens.controlFill,
        borderRadius: tokens.controlRadius,
        ...tokens.controlShadow.card
    };
    const raisedSurface = {
        backgroundColor: tokens.controlFillRaise,
        borderRadius: tokens.controlRadius,
        ...tokens.controlShadow.chip
    };
    const dividerStyle = {
        borderBottomWidth: 1,
        borderBottomColor: tokens.hairline
    };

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

    const getStageAccent = (stage: QueueSampleCard["stage"]) => {
        if (stage === "learning") {
            return isDark ? palette.cardState.learning.accent.dark : palette.cardState.learning.accent.light;
        }
        if (stage === "review") {
            return isDark ? palette.cardState.review.accent.dark : palette.cardState.review.accent.light;
        }
        return isDark ? palette.cardState.new.accent.dark : palette.cardState.new.accent.light;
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
                        <View
                            style={{ backgroundColor: tokens.highlight, borderRadius: tokens.controlRadius }}
                            className="w-7 h-7 items-center justify-center"
                        >
                            <Text style={{ color: tokens.highlightInk }} className="text-[13px] font-bold">
                                {order === "course" ? "A" : order === "random" ? "B" : "C"}
                            </Text>
                        </View>
                        <Text style={{ color: tokens.emphasisText }} className="text-[15px] font-bold flex-1">
                            {title}
                        </Text>
                    </View>
                    <Text style={{ color: tokens.highlight }} className="text-[13px] font-bold">
                        {badge}
                    </Text>
                </View>

                <View style={raisedSurface} className="p-3 mb-2.5">
                    <View className="flex-row items-center justify-between mb-2">
                        <Text style={{ color: tokens.secondaryText }} className="text-[11px] font-bold">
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
                                        accessibilityState={{ selected: active }}
                                        style={{
                                            backgroundColor: active
                                                ? tokens.controlFillSelected
                                                : tokens.controlFill,
                                            borderRadius: tokens.controlRadius
                                        }}
                                        className="min-w-[32px] min-h-[32px] px-2 items-center justify-center"
                                    >
                                        <Text
                                            style={{ color: active ? tokens.title : tokens.secondaryText }}
                                            className="text-[11px] font-bold"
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
                            const accent = getStageAccent(card.stage);
                            return (
                                <React.Fragment key={card.id}>
                                    <View
                                        style={{ backgroundColor: tokens.controlFill, borderRadius: tokens.controlRadius }}
                                        className="flex-1 py-2 px-1 items-center justify-center min-w-0"
                                    >
                                        <View
                                            style={{ backgroundColor: accent }}
                                            className="w-4 h-4 rounded-full items-center justify-center mb-1"
                                        >
                                            <Text style={{ color: palette.canvas[mode] }} className="text-[9px] font-bold">
                                                {idx + 1}
                                            </Text>
                                        </View>
                                        <Text
                                            style={{ color: tokens.primaryText }}
                                            className="text-[11px] font-bold text-center"
                                            numberOfLines={1}
                                        >
                                            {card.tag}
                                        </Text>
                                        <Text
                                            style={{ color: tokens.secondaryText }}
                                            className="text-[11px] mt-0.5 text-center"
                                            numberOfLines={1}
                                        >
                                            {card.detail}
                                        </Text>
                                    </View>
                                    {idx < sampleCards.length - 1 && (
                                        <MaterialIcons
                                            name="arrow-forward"
                                            size={11}
                                            color={tokens.mutedText}
                                        />
                                    )}
                                </React.Fragment>
                            );
                        })}
                    </View>
                </View>

                <Text style={{ color: tokens.secondaryText }} className="text-[13px] leading-5">
                    {desc}
                </Text>
            </View>
        );
    };

    const renderCutoffVisualSlide = () => {
        const hours = settings.dayCutoffHours;
        const gracePercent = Math.round((hours / 8) * 55);
        const graceColor = palette.rating.hard[mode];
        const newDayColor = palette.rating.good[mode];

        return (
            <View>
                <View className="flex-row items-center justify-between flex-wrap gap-2 mb-2.5">
                    <View className="flex-row items-center gap-2 flex-1">
                        <View
                            style={{ backgroundColor: tokens.highlight, borderRadius: tokens.controlRadius }}
                            className="w-7 h-7 items-center justify-center"
                        >
                            <MaterialIcons name="dark-mode" size={14} color={tokens.highlightInk} />
                        </View>
                        <Text style={{ color: tokens.emphasisText }} className="text-[15px] font-bold flex-1">
                            {t("learning.cutoff_preview_title").replace("{time}", cutoffFormattedTime)}
                        </Text>
                    </View>
                    <Text style={{ color: tokens.highlight }} className="text-[13px] font-bold">
                        {t("learning.cutoff_badge").replace("{hours}", String(hours))}
                    </Text>
                </View>

                <View style={raisedSurface} className="p-3 mb-2.5">
                    <View className="flex-row items-center justify-between mb-1.5">
                        <Text style={{ color: tokens.secondaryText }} className="text-[11px] font-bold">22:00</Text>
                        <Text style={{ color: tokens.secondaryText }} className="text-[11px] font-bold">00:00</Text>
                        <Text style={{ color: tokens.highlight }} className="text-[11px] font-bold">
                            {cutoffFormattedTime}
                        </Text>
                        <Text style={{ color: tokens.secondaryText }} className="text-[11px] font-bold">08:00</Text>
                    </View>

                    <View
                        style={{ borderRadius: tokens.controlRadius, backgroundColor: tokens.controlFill }}
                        className="h-7 w-full overflow-hidden flex-row"
                    >
                        <View
                            style={{ width: "25%", backgroundColor: tokens.highlight }}
                            className="items-center justify-center"
                        >
                            <MaterialIcons name="local-fire-department" size={12} color={tokens.highlightInk} />
                        </View>

                        {hours > 0 ? (
                            <View
                                style={{ width: `${gracePercent}%`, backgroundColor: graceColor }}
                                className="items-center justify-center px-1"
                            >
                                <Text style={{ color: palette.canvas[mode] }} className="text-[11px] font-bold" numberOfLines={1}>
                                    +{hours}{units.hour}
                                </Text>
                            </View>
                        ) : null}

                        <View
                            style={{ backgroundColor: newDayColor }}
                            className="flex-1 items-center justify-center px-1"
                        >
                            <View className="flex-row items-center gap-1">
                                <MaterialIcons name="wb-sunny" size={12} color={palette.canvas[mode]} />
                                <Text style={{ color: palette.canvas[mode] }} className="text-[11px] font-bold" numberOfLines={1}>
                                    {cutoffFormattedTime}
                                </Text>
                            </View>
                        </View>
                    </View>

                    <View className="flex-row flex-wrap items-center justify-between gap-2 mt-2.5">
                        <View className="flex-row items-center gap-1.5">
                            <View style={{ backgroundColor: graceColor }} className="w-2.5 h-2.5 rounded-full" />
                            <Text style={{ color: tokens.secondaryText }} className="text-[11px] font-semibold">
                                {hours > 0
                                    ? t("learning.cutoff_still_today").replace("{time}", cutoffFormattedTime)
                                    : t("learning.cutoff_midnight_split")}
                            </Text>
                        </View>
                        <View className="flex-row items-center gap-1.5">
                            <View style={{ backgroundColor: newDayColor }} className="w-2.5 h-2.5 rounded-full" />
                            <Text style={{ color: tokens.secondaryText }} className="text-[11px] font-semibold">
                                {t("learning.cutoff_new_day").replace("{time}", cutoffFormattedTime)}
                            </Text>
                        </View>
                    </View>
                </View>

                <Text style={{ color: tokens.secondaryText }} className="text-[13px] leading-5">
                    {hours === 0
                        ? t("learning.cutoff_0_desc")
                        : t("learning.cutoff_late_desc").replace(/\{time\}/g, cutoffFormattedTime)}
                </Text>
            </View>
        );
    };

    const renderScreenAwakeVisualSlide = () => {
        const isAwake = settings.keepScreenOn;
        const awakeColor = palette.rating.hard[mode];

        return (
            <View>
                <View className="flex-row items-center justify-between flex-wrap gap-2 mb-2.5">
                    <View className="flex-row items-center gap-2 flex-1">
                        <View
                            style={{ backgroundColor: isAwake ? awakeColor : tokens.controlFillRaise, borderRadius: tokens.controlRadius }}
                            className="w-7 h-7 items-center justify-center"
                        >
                            <MaterialIcons
                                name={isAwake ? "wb-sunny" : "dark-mode"}
                                size={15}
                                color={isAwake ? palette.canvas[mode] : tokens.secondaryText}
                            />
                        </View>
                        <Text style={{ color: tokens.emphasisText }} className="text-[15px] font-bold flex-1">
                            {isAwake ? t("learning.screen_on_title") : t("learning.screen_off_title")}
                        </Text>
                    </View>
                    <Text
                        style={{ color: isAwake ? awakeColor : tokens.secondaryText }}
                        className="text-[13px] font-bold"
                    >
                        {isAwake ? t("learning.screen_on_badge") : t("learning.screen_off_badge")}
                    </Text>
                </View>

                <View style={raisedSurface} className="p-3 mb-2.5 flex-row items-center justify-around gap-3">
                    <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => updateSettings({ keepScreenOn: true })}
                        accessibilityRole="button"
                        accessibilityState={{ selected: isAwake }}
                        style={{
                            backgroundColor: isAwake ? tokens.controlFillSelected : tokens.controlFill,
                            borderRadius: tokens.controlRadius,
                            opacity: isAwake ? 1 : 0.6
                        }}
                        className="flex-1 p-2.5 items-center min-h-[72px] justify-center"
                    >
                        <MaterialIcons
                            name="wb-sunny"
                            size={22}
                            color={isAwake ? awakeColor : tokens.mutedText}
                        />
                        <Text style={{ color: tokens.emphasisText }} className="text-[13px] font-bold mt-1">
                            ON
                        </Text>
                        <Text style={{ color: tokens.secondaryText }} className="text-[11px] text-center mt-0.5" numberOfLines={1}>
                            {t("learning.screen_on_badge")}
                        </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => updateSettings({ keepScreenOn: false })}
                        accessibilityRole="button"
                        accessibilityState={{ selected: !isAwake }}
                        style={{
                            backgroundColor: !isAwake ? tokens.controlFillSelected : tokens.controlFill,
                            borderRadius: tokens.controlRadius,
                            opacity: !isAwake ? 1 : 0.6
                        }}
                        className="flex-1 p-2.5 items-center min-h-[72px] justify-center"
                    >
                        <MaterialIcons
                            name="lock"
                            size={22}
                            color={!isAwake ? selectedColor : tokens.mutedText}
                        />
                        <Text style={{ color: tokens.emphasisText }} className="text-[13px] font-bold mt-1">
                            OFF
                        </Text>
                        <Text style={{ color: tokens.secondaryText }} className="text-[11px] text-center mt-0.5" numberOfLines={1}>
                            {t("learning.screen_off_badge")}
                        </Text>
                    </TouchableOpacity>
                </View>

                <Text style={{ color: tokens.secondaryText }} className="text-[13px] leading-5">
                    {isAwake ? t("learning.screen_on_desc") : t("learning.screen_off_desc")}
                </Text>
            </View>
        );
    };

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: canvasBg }} edges={["bottom", "left", "right"]}>
            <Stack.Screen
                options={{
                    title: t("learning.title"),
                    headerShadowVisible: false,
                    headerTintColor: tokens.primaryText,
                    headerStyle: {
                        backgroundColor: canvasBg
                    },
                    headerTitleStyle: {
                        fontSize: 20,
                        fontWeight: "700",
                        color: tokens.title
                    }
                }}
            />

            <ScrollView
                className="flex-1 px-6 pt-5"
                contentContainerStyle={{ paddingBottom: 40 }}
                showsVerticalScrollIndicator={false}
            >
                <View style={cardSurface} className="p-4 mb-5">
                    <View className="flex-row items-center justify-between mb-1">
                        <View className="flex-row items-center gap-2 flex-1">
                            <MaterialIcons name="auto-awesome" size={18} color={selectedColor} />
                            <Text style={{ color: tokens.title }} className="text-[15px] font-bold">
                                {t("learning.preview_banner_title")}
                            </Text>
                        </View>
                        <View className="flex-row items-center gap-1">
                            <TouchableOpacity
                                activeOpacity={0.7}
                                onPress={() => handleStepSlide(-1)}
                                accessibilityRole="button"
                                accessibilityLabel={t("learning.prev_slide")}
                                style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}
                            >
                                <MaterialIcons name="chevron-left" size={20} color={selectedColor} />
                            </TouchableOpacity>
                            <Text style={{ color: tokens.secondaryText }} className="text-[13px] font-bold px-1.5">
                                {t("learning.slide_counter")
                                    .replace("{current}", String(activeSlideIndex + 1))
                                    .replace("{total}", String(SLIDE_TABS.length))}
                            </Text>
                            <TouchableOpacity
                                activeOpacity={0.7}
                                onPress={() => handleStepSlide(1)}
                                accessibilityRole="button"
                                accessibilityLabel={t("learning.next_slide")}
                                style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}
                            >
                                <MaterialIcons name="chevron-right" size={20} color={selectedColor} />
                            </TouchableOpacity>
                        </View>
                    </View>

                    <Text style={{ color: tokens.secondaryText }} className="text-[13px] mb-3 leading-4">
                        {t("learning.preview_banner_sub")}
                    </Text>

                    <View
                        style={{ backgroundColor: tokens.controlFillRaise, borderRadius: tokens.controlRadius }}
                        className="flex-row p-1 mb-3.5 gap-1"
                    >
                        {SLIDE_TABS.map((tab) => {
                            const isSelected = activeSlide === tab.key;
                            return (
                                <TouchableOpacity
                                    key={tab.key}
                                    activeOpacity={0.75}
                                    onPress={() => setActiveSlide(tab.key)}
                                    accessibilityRole="tab"
                                    accessibilityState={{ selected: isSelected }}
                                    style={{
                                        backgroundColor: isSelected ? tokens.controlFillSelected : "transparent",
                                        borderRadius: tokens.controlRadius
                                    }}
                                    className="flex-1 min-h-[44px] items-center justify-center px-2"
                                >
                                    <Text
                                        style={{ color: isSelected ? tokens.title : tokens.secondaryText }}
                                        className="text-[13px] font-bold"
                                        numberOfLines={2}
                                    >
                                        {t(tab.labelKey)}
                                    </Text>
                                </TouchableOpacity>
                            );
                        })}
                    </View>

                    {activeSlide === "sort" && renderSortVisualSlide()}
                    {activeSlide === "cutoff" && renderCutoffVisualSlide()}
                    {activeSlide === "screen" && renderScreenAwakeVisualSlide()}

                    <View className="flex-row items-center justify-center gap-1.5 mt-3.5">
                        {SLIDE_TABS.map((tab) => {
                            const active = activeSlide === tab.key;
                            return (
                                <TouchableOpacity
                                    key={tab.key}
                                    onPress={() => setActiveSlide(tab.key)}
                                    hitSlop={6}
                                    accessibilityRole="button"
                                    accessibilityState={{ selected: active }}
                                    accessibilityLabel={t(tab.labelKey)}
                                    style={{ width: 44, height: 32, alignItems: "center", justifyContent: "center" }}
                                >
                                    <View
                                        style={{
                                            width: active ? 24 : 8,
                                            height: 6,
                                            borderRadius: 3,
                                            backgroundColor: active ? tokens.highlight : tokens.controlFillRaise
                                        }}
                                    />
                                </TouchableOpacity>
                            );
                        })}
                    </View>
                </View>

                <Text style={{ color: tokens.secondaryText }} className="text-[13px] font-bold mb-2">
                    {t("learning.sort_repetitions_by")}
                </Text>

                <View style={cardSurface} className="overflow-hidden mb-5">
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
                                style={{
                                    ...(isLast ? {} : dividerStyle),
                                    backgroundColor: isSelected ? tokens.controlFillSelected : "transparent"
                                }}
                                className="min-h-[64px] flex-row items-center gap-3 px-4 py-3.5"
                            >
                                <View
                                    style={{
                                        backgroundColor: isSelected ? tokens.highlight : tokens.controlFillRaise,
                                        borderRadius: tokens.controlRadius
                                    }}
                                    className="w-7 h-7 items-center justify-center"
                                >
                                    <Text
                                        style={{ color: isSelected ? tokens.highlightInk : tokens.secondaryText }}
                                        className="text-[13px] font-bold"
                                    >
                                        {option.code}
                                    </Text>
                                </View>

                                <MaterialIcons
                                    name={option.icon}
                                    size={20}
                                    color={isSelected ? selectedColor : tokens.secondaryText}
                                />

                                <View className="flex-1 pr-2">
                                    <Text style={{ color: tokens.emphasisText }} className="text-[15px] font-semibold">
                                        {t(option.labelKey)}
                                    </Text>
                                    <Text style={{ color: tokens.secondaryText }} className="text-[13px] mt-0.5">
                                        {t(option.badgeKey)}
                                    </Text>
                                </View>

                                <MaterialIcons
                                    name={isSelected ? "check-circle" : "radio-button-unchecked"}
                                    size={22}
                                    color={isSelected ? selectedColor : tokens.mutedText}
                                />
                            </TouchableOpacity>
                        );
                    })}
                </View>

                <View style={cardSurface} className="mb-5 p-4">
                    <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => setActiveSlide("cutoff")}
                        className="flex-row items-center justify-between mb-3"
                    >
                        <View className="flex-1 pr-2">
                            <Text style={{ color: tokens.emphasisText }} className="text-[15px] font-bold">
                                {t("learning.day_cutoff")}
                            </Text>
                            <Text style={{ color: tokens.secondaryText }} className="text-[13px] mt-0.5">
                                {settings.dayCutoffHours} {t("learning.cutoff_sub")} ({cutoffFormattedTime})
                            </Text>
                        </View>
                        <Text style={{ color: tokens.highlight }} className="text-[13px] font-bold">
                            {cutoffFormattedTime}
                        </Text>
                    </TouchableOpacity>

                    <View className="flex-row gap-1">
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
                                    style={{
                                        backgroundColor: isSelected
                                            ? tokens.controlFillSelected
                                            : tokens.controlFillRaise,
                                        borderRadius: tokens.controlRadius
                                    }}
                                    className="flex-1 min-h-[44px] items-center justify-center"
                                >
                                    <Text
                                        style={{ color: isSelected ? tokens.title : tokens.secondaryText }}
                                        className="text-[13px] font-bold"
                                    >
                                        +{h}{units.hour}
                                    </Text>
                                </TouchableOpacity>
                            );
                        })}
                    </View>
                </View>

                <View style={cardSurface} className="mb-5 overflow-hidden">
                    <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => {
                            setActiveSlide("screen");
                            updateSettings({ keepScreenOn: !settings.keepScreenOn });
                        }}
                        className="min-h-[56px] flex-row items-center gap-3.5 px-4 py-3.5"
                    >
                        <MaterialIcons name="smartphone" size={20} color={tokens.secondaryText} />
                        <View className="flex-1 pr-3">
                            <Text style={{ color: tokens.emphasisText }} className="text-[15px] font-medium">
                                {t("learning.keep_screen_on")}
                            </Text>
                            <Text style={{ color: tokens.secondaryText }} className="text-[13px] mt-0.5">
                                {t("learning.keep_screen_on_sub")}
                            </Text>
                        </View>
                        <Switch
                            value={settings.keepScreenOn}
                            onValueChange={(val) => {
                                setActiveSlide("screen");
                                updateSettings({ keepScreenOn: val });
                            }}
                            trackColor={{ false: tokens.controlFillRaise, true: tokens.highlight }}
                            thumbColor={palette.text.emphasis[mode]}
                            accessibilityLabel={t("learning.keep_screen_on")}
                        />
                    </TouchableOpacity>
                </View>
            </ScrollView>
        </SafeAreaView>
    );
}
