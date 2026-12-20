import React, { useCallback, useEffect, useState } from "react";
import {
    View,
    Text,
    TouchableOpacity,
    ScrollView,
    ActivityIndicator
} from "react-native";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useColorScheme } from "nativewind";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { useAppSettings } from "../db/helpers/app-settings-context";
import { getTopTags, TagWithCount } from "../db/helpers/search";
import { setPendingBrowseTagFilter } from "../utils/browseTagFilterBus";
import { controlTokens } from "../constants/theme";

export default function BrowseTagsScreen() {
    const db = useSQLiteContext();
    const router = useRouter();
    const { t } = useAppSettings();
    const { colorScheme } = useColorScheme();
    const {
        canvasBg,
        controlFill,
        controlFillRaise,
        controlFillSelected,
        controlRadius,
        controlShadow,
        primaryText,
        secondaryText,
        highlight,
        highlightInk,
        title
    } = controlTokens(colorScheme === "dark");

    const params = useLocalSearchParams<{ selected?: string; matchAll?: string }>();

    const [tags, setTags] = useState<TagWithCount[]>([]);
    const [loading, setLoading] = useState(true);
    const [selected, setSelected] = useState<string[]>(
        params.selected ? params.selected.split(",").filter(Boolean) : []
    );
    const [matchAll, setMatchAll] = useState(params.matchAll === "true");

    const loadTags = useCallback(async () => {
        setLoading(true);
        try {
            setTags(await getTopTags(db));
        } catch (e) {
            console.warn("Failed to load tags", e);
        } finally {
            setLoading(false);
        }
    }, [db]);

    useEffect(() => {
        loadTags();
    }, [loadTags]);

    const toggleTag = (tagId: string) => {
        setSelected((prev) =>
            prev.includes(tagId) ? prev.filter((id) => id !== tagId) : [...prev, tagId]
        );
    };

    const apply = () => {
        setPendingBrowseTagFilter({ selected, matchAll });
        router.back();
    };

    const segments = [
        { key: false, label: t("browse.match_any") },
        { key: true, label: t("browse.match_all") }
    ];

    return (
        <View style={{ flex: 1, backgroundColor: canvasBg }}>
            <Stack.Screen
                options={{
                    title: t("browse.filter_by_tags"),
                    headerShadowVisible: false,
                    headerStyle: { backgroundColor: canvasBg },
                    headerTitleStyle: {
                        fontSize: 20,
                        fontWeight: "700",
                        color: title
                    }
                }}
            />

            <View className="px-6 pt-4">
                <View
                    style={{
                        backgroundColor: controlFill,
                        borderRadius: controlRadius,
                        ...controlShadow.chip
                    }}
                    className="flex-row p-1"
                >
                    {segments.map(({ key, label }) => {
                        const isActive = matchAll === key;
                        return (
                            <TouchableOpacity
                                key={String(key)}
                                onPress={() => setMatchAll(key)}
                                activeOpacity={0.75}
                                accessibilityRole="button"
                                accessibilityState={{ selected: isActive }}
                                style={{
                                    backgroundColor: isActive ? controlFillSelected : "transparent",
                                    borderRadius: controlRadius
                                }}
                                className="flex-1 h-11 items-center justify-center"
                            >
                                <Text
                                    style={{ color: isActive ? title : secondaryText }}
                                    className="text-sm font-medium"
                                >
                                    {label}
                                </Text>
                            </TouchableOpacity>
                        );
                    })}
                </View>
            </View>

            <ScrollView
                className="flex-1 px-6 pt-5"
                contentContainerStyle={{ paddingBottom: 24 }}
                showsVerticalScrollIndicator={false}
            >
                {loading ? (
                    <ActivityIndicator className="mt-8" color={highlight} />
                ) : tags.length === 0 ? (
                    <View
                        style={{
                            backgroundColor: controlFillRaise,
                            borderRadius: controlRadius,
                            ...controlShadow.chip
                        }}
                        className="p-4 flex-row items-start gap-3"
                    >
                        <MaterialIcons name="sell" size={18} color={highlight} />
                        <Text style={{ color: secondaryText }} className="text-sm flex-1">
                            {t("browse.no_tags_available")}
                        </Text>
                    </View>
                ) : (
                    [...tags]
                        .sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()))
                        .map((tag) => {
                            const isSelected = selected.includes(tag.id);
                            return (
                                <TouchableOpacity
                                    key={tag.id}
                                    activeOpacity={0.75}
                                    onPress={() => toggleTag(tag.id)}
                                    accessibilityRole="button"
                                    accessibilityState={{ selected: isSelected }}
                                    style={{
                                        backgroundColor: isSelected
                                            ? controlFillSelected
                                            : controlFill,
                                        borderRadius: controlRadius,
                                        ...controlShadow.chip
                                    }}
                                    className="mb-2.5 flex-row justify-between items-center px-4 py-4"
                                >
                                    <Text
                                        style={{ color: isSelected ? title : primaryText }}
                                        className="text-base flex-1 pr-3"
                                        numberOfLines={1}
                                    >
                                        {tag.name}
                                    </Text>
                                    {isSelected && (
                                        <MaterialIcons
                                            name="check-circle"
                                            size={20}
                                            color={highlight}
                                        />
                                    )}
                                </TouchableOpacity>
                            );
                        })
                )}
            </ScrollView>

            <View className="px-6 pt-4 pb-8 flex-row gap-2.5">
                <TouchableOpacity
                    onPress={() => setSelected([])}
                    accessibilityRole="button"
                    activeOpacity={0.75}
                    style={{
                        backgroundColor: controlFillRaise,
                        borderRadius: controlRadius,
                        ...controlShadow.chip
                    }}
                    className="flex-1 py-3.5 items-center"
                >
                    <Text style={{ color: primaryText }} className="text-sm font-medium">
                        {t("browse.clear_all")}
                    </Text>
                </TouchableOpacity>
                <TouchableOpacity
                    onPress={apply}
                    accessibilityRole="button"
                    activeOpacity={0.85}
                    style={{ backgroundColor: highlight, borderRadius: controlRadius }}
                    className="flex-1 py-3.5 items-center"
                >
                    <Text style={{ color: highlightInk }} className="text-sm font-medium">
                        {t("browse.done")}
                    </Text>
                </TouchableOpacity>
            </View>
        </View>
    );
}
