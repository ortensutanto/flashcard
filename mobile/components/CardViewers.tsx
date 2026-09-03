import React, { useMemo } from "react";
import { View, Text, Image, StyleSheet } from "react-native";
import Svg, { Polygon, Rect } from "react-native-svg";
import { EnrichedMarkdownText } from "react-native-enriched-markdown";
import { useColorScheme } from "nativewind";
import { QnaPayload, ClozePayload, ImageOcclusionPayload } from "../types";

export const QnaCardView = ({ payload, showAnswer }: { payload: QnaPayload; showAnswer: boolean }) => {
    const { colorScheme } = useColorScheme();
    const isDark = colorScheme === "dark";

    const markdownStyle = useMemo(() => ({
        color: isDark ? "#ffffff" : "#1F2937",
        paragraph: { color: isDark ? "#ffffff" : "#1F2937" },
        h1: { color: isDark ? "#ffffff" : "#111827" },
        h2: { color: isDark ? "#ffffff" : "#111827" },
        h3: { color: isDark ? "#ffffff" : "#111827" },
        h4: { color: isDark ? "#ffffff" : "#111827" },
        h5: { color: isDark ? "#ffffff" : "#111827" },
        h6: { color: isDark ? "#ffffff" : "#111827" },
        list: { color: isDark ? "#ffffff" : "#1F2937" },
        text: { color: isDark ? "#ffffff" : "#1F2937" }
    }), [isDark]);

    return (
        <>
            <Text className="text-gray-400 dark:text-gray-500 text-[10px] uppercase font-bold text-center tracking-wider mb-2">
                Question
            </Text>
            <View className="px-4 mb-8 items-center">
                <EnrichedMarkdownText flavor="github" markdown={payload.front} markdownStyle={markdownStyle} />
            </View>

            {showAnswer && (
                <View className="w-full">
                    <View className="h-[1px] bg-gray-200 dark:bg-gray-800 my-6 w-5/6 self-center" />
                    <Text className="text-gray-400 dark:text-gray-500 text-[10px] uppercase font-bold text-center tracking-wider mb-2">
                        Answer
                    </Text>
                    <View className="px-4 items-center">
                        <EnrichedMarkdownText flavor="github" markdown={payload.back} markdownStyle={markdownStyle} />
                    </View>
                </View>
            )}
        </>
    );
};

export const ClozeCardView = ({ payload, activeIdx, showAnswer }: { payload: ClozePayload; activeIdx: number; showAnswer: boolean }) => {
    const { colorScheme } = useColorScheme();
    const isDark = colorScheme === "dark";

    const markdownStyle = useMemo(() => ({
        color: isDark ? "#ffffff" : "#1F2937",
        paragraph: { color: isDark ? "#ffffff" : "#1F2937" },
        h1: { color: isDark ? "#ffffff" : "#111827" },
        h2: { color: isDark ? "#ffffff" : "#111827" },
        h3: { color: isDark ? "#ffffff" : "#111827" },
        h4: { color: isDark ? "#ffffff" : "#111827" },
        h5: { color: isDark ? "#ffffff" : "#111827" },
        h6: { color: isDark ? "#ffffff" : "#111827" },
        list: { color: isDark ? "#ffffff" : "#1F2937" },
        text: { color: isDark ? "#ffffff" : "#1F2937" }
    }), [isDark]);

    const displayMarkdown = useMemo(() => {
        return payload.text.replace(/\{\{c(\d+)::(.*?)\}\}/g, (match, num, val) => {
            if (parseInt(num, 10) === activeIdx) {
                return showAnswer ? `**${val}**` : "**[...]**";
            }
            return val;
        });
    }, [payload.text, activeIdx, showAnswer]);

    return (
        <>
            <Text className="text-gray-400 dark:text-gray-500 text-[10px] uppercase font-bold text-center tracking-wider mb-4">
                Cloze Deletion
            </Text>
            <View className="px-4 items-center">
                <EnrichedMarkdownText flavor="github" markdown={displayMarkdown} markdownStyle={markdownStyle} />
            </View>
        </>
    );
};

export const ImageOcclusionCardView = ({ payload, activeIdx, showAnswer }: { payload: ImageOcclusionPayload; activeIdx: number; showAnswer: boolean }) => {
    const aspectRatio = payload.imageWidth / payload.imageHeight;

    return (
        <View className="flex-1 w-full justify-center items-center">
            <Text className="text-gray-400 dark:text-gray-500 text-[10px] uppercase font-bold tracking-wider mb-2">
                Image Occlusion
            </Text>
            <View style={{ width: "100%", aspectRatio }} className="bg-black rounded-3xl overflow-hidden relative border border-gray-100 dark:border-gray-800">
                <Image
                    source={{ uri: payload.imageUri }}
                    style={StyleSheet.absoluteFill}
                    resizeMode="contain"
                />
                <View style={StyleSheet.absoluteFill}>
                    <Svg
                        width="100%"
                        height="100%"
                        viewBox={`0 0 ${payload.imageWidth} ${payload.imageHeight}`}
                        preserveAspectRatio="xMidYMid meet"
                    >
                        {payload.boxes.map((box, idx) => {
                            const isQuestioned = idx === activeIdx;

                            let boxFill = "rgba(234, 179, 8, 1.0)";
                            let boxStroke = "#eab308";

                            if (isQuestioned) {
                                if (showAnswer) {
                                    boxFill = "rgba(16, 185, 129, 0.3)";
                                    boxStroke = "#10b981";
                                } else {
                                    boxFill = "rgba(239, 68, 68, 1.0)";
                                    boxStroke = "#ef4444";
                                }
                            }

                            if (box.width > 0 && box.height > 0) {
                                return (
                                    <Rect
                                        key={box.id}
                                        x={box.x}
                                        y={box.y}
                                        width={box.width}
                                        height={box.height}
                                        fill={boxFill}
                                        stroke={boxStroke}
                                        strokeWidth="3.5"
                                    />
                                );
                            }

                            if (box.label && box.label.includes(",")) {
                                return (
                                    <Polygon
                                        key={box.id}
                                        points={box.label}
                                        fill={boxFill}
                                        stroke={boxStroke}
                                        strokeWidth="3.5"
                                    />
                                );
                            }
                            return null;
                        })}
                    </Svg>
                </View>
            </View>
        </View>
    );
};
