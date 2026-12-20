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

export default function BrowseTagsScreen() {
    const db = useSQLiteContext();
    const router = useRouter();
    const { t } = useAppSettings();
    const { colorScheme } = useColorScheme();
    const isDark = colorScheme === "dark";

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

    return (
        <View className="flex-1 bg-gray-50 dark:bg-gray-950">
            <Stack.Screen
                options={{
                    title: t("browse.filter_by_tags"),
                    headerShadowVisible: false,
                    headerStyle: {
                        backgroundColor: isDark ? "#0B0A0C" : "#F8F0FB"
                    },
                    headerTitleStyle: {
                        fontSize: 20,
                        fontWeight: "700",
                        color: isDark ? "#DCD3E4" : "#544A5E"
                    }
                }}
            />

            <View className="px-6 pt-6">
                <View className="flex-row bg-gray-100 dark:bg-gray-800 p-1 rounded-lg border border-gray-200 dark:border-gray-700">
                    <TouchableOpacity
                        onPress={() => setMatchAll(false)}
                        accessibilityRole="button"
                        accessibilityState={{ selected: !matchAll }}
                        className={`flex-1 py-3 rounded-md items-center justify-center ${
                            !matchAll
                                ? "bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-600"
                                : "border border-transparent"
                        }`}
                    >
                        <Text className={`text-base font-bold ${!matchAll ? "text-primary-800 dark:text-primary-300" : "text-gray-600 dark:text-gray-400"}`}>
                            {t("browse.match_any")}
                        </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        onPress={() => setMatchAll(true)}
                        accessibilityRole="button"
                        accessibilityState={{ selected: matchAll }}
                        className={`flex-1 py-3 rounded-md items-center justify-center ${
                            matchAll
                                ? "bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-600"
                                : "border border-transparent"
                        }`}
                    >
                        <Text className={`text-base font-bold ${matchAll ? "text-primary-800 dark:text-primary-300" : "text-gray-600 dark:text-gray-400"}`}>
                            {t("browse.match_all")}
                        </Text>
                    </TouchableOpacity>
                </View>
            </View>

            <ScrollView className="flex-1 px-6 pt-4" contentContainerStyle={{ paddingBottom: 24 }}>

                {loading ? (
                    <ActivityIndicator className="mt-8" color={isDark ? "#B7A8C6" : "#5F4F73"} />
                ) : tags.length === 0 ? (
                    <View className="p-6 items-center justify-center bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700">
                        <MaterialIcons name="sell" size={28} color={isDark ? "#B7A8C6" : "#5F4F73"} />
                        <Text className="text-gray-700 dark:text-gray-200 text-sm text-center mt-2.5 leading-5">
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
                                    activeOpacity={0.7}
                                    onPress={() => toggleTag(tag.id)}
                                    accessibilityRole="button"
                                    accessibilityState={{ selected: isSelected }}
                                    className={`px-4 py-4 rounded-xl mb-2 flex-row justify-between items-center border ${
                                        isSelected
                                            ? "bg-primary-50 dark:bg-primary-950/50 border-primary-200 dark:border-primary-800"
                                            : "bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-700"
                                    }`}
                                >
                                    <Text
                                        className={`text-xl font-bold ${
                                            isSelected
                                                ? "text-primary-900 dark:text-primary-200"
                                                : "text-gray-700 dark:text-gray-300"
                                        }`}
                                        numberOfLines={1}
                                    >
                                        {tag.name}
                                    </Text>
                                    {isSelected && <MaterialIcons name="check-circle" size={22} color="#5F4F73" />}
                                </TouchableOpacity>
                            );
                        })
                )}
            </ScrollView>

            <View className="px-6 pt-4 pb-8 bg-gray-50 dark:bg-gray-950 border-t border-gray-200 dark:border-gray-700 flex-row gap-3">
                <TouchableOpacity
                    onPress={() => setSelected([])}
                    accessibilityRole="button"
                    className="flex-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 py-4 rounded-xl items-center"
                    activeOpacity={0.85}
                >
                    <Text className="text-gray-700 dark:text-gray-300 font-bold text-base">
                        {t("browse.clear_all")}
                    </Text>
                </TouchableOpacity>
                <TouchableOpacity
                    onPress={apply}
                    accessibilityRole="button"
                    className="flex-1 bg-primary-800 active:bg-primary-900 py-4 rounded-xl items-center"
                    activeOpacity={0.85}
                >
                    <Text className="text-white font-bold text-base">{t("browse.done")}</Text>
                </TouchableOpacity>
            </View>
        </View>
    );
}
