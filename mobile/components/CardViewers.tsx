import React, { useMemo } from "react";
import { View, Image, StyleSheet } from "react-native";
import Svg, { Polygon, Rect } from "react-native-svg";
import { EnrichedMarkdownText } from "react-native-enriched-markdown";
import { useColorScheme } from "nativewind";
import { QnaPayload, ClozePayload, ImageOcclusionPayload } from "../types";
import { getMarkdownThemeStyle } from "../constants/theme";

export const QnaCardView = ({ payload, showAnswer }: { payload: QnaPayload; showAnswer: boolean }) => {
    const { colorScheme } = useColorScheme();
    const isDark = colorScheme === "dark";

    // Card body is read at arm's length on a phone and sits mid-screen, so it
    // runs larger than the app body size and centers.
    const markdownStyle = useMemo(() => getMarkdownThemeStyle(isDark, 20, "center"), [isDark]);

    return (
        <View className="w-full">
            <EnrichedMarkdownText flavor="github" markdown={payload.front} markdownStyle={markdownStyle} />

            {showAnswer && (
                <View className="w-full mt-8">
                    <View className="h-[1px] w-full bg-gray-200 dark:bg-gray-700" />
                    <View className="mt-8">
                        <EnrichedMarkdownText flavor="github" markdown={payload.back} markdownStyle={markdownStyle} />
                    </View>
                </View>
            )}
        </View>
    );
};

export const ClozeCardView = ({ payload, activeIdx, showAnswer }: { payload: ClozePayload; activeIdx: number; showAnswer: boolean }) => {
    const { colorScheme } = useColorScheme();
    const isDark = colorScheme === "dark";

    const markdownStyle = useMemo(() => getMarkdownThemeStyle(isDark, 20, "center"), [isDark]);

    const displayMarkdown = useMemo(() => {
        return payload.text.replace(/\{\{c(\d+)::(.*?)\}\}/g, (match, num, val) => {
            if (parseInt(num, 10) === activeIdx) {
                return showAnswer ? `**${val}**` : "**[...]**";
            }
            return val;
        });
    }, [payload.text, activeIdx, showAnswer]);

    return (
        <View className="w-full">
            <EnrichedMarkdownText flavor="github" markdown={displayMarkdown} markdownStyle={markdownStyle} />
        </View>
    );
};

export const ImageOcclusionCardView = ({ payload, activeIdx, showAnswer }: { payload: ImageOcclusionPayload; activeIdx: number; showAnswer: boolean }) => {
    const aspectRatio = payload.imageWidth / payload.imageHeight;

    return (
        <View className="flex-1 w-full justify-center items-center">
            <View style={{ width: "100%", aspectRatio }} className="bg-black rounded-xl overflow-hidden relative border border-gray-200 dark:border-gray-700">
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
