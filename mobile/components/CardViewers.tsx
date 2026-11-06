import React, { useEffect, useMemo, useState } from "react";
import { View, Text, Image, StyleSheet, LayoutChangeEvent } from "react-native";
import Svg, { Polygon, Rect } from "react-native-svg";
import { EnrichedMarkdownText } from "react-native-enriched-markdown";
import { useColorScheme } from "nativewind";
import Ionicons from "@expo/vector-icons/Ionicons";
import { QnaPayload, ClozePayload, ImageOcclusionPayload } from "../types";
import { getMarkdownThemeStyle } from "../constants/theme";
import { useAppSettings } from "../db/helpers/app-settings-context";
import {
    isUnreachableLocalImageUriOnWeb,
    normalizeImageUri
} from "../utils/imageOcclusion";

export const QnaCardView = ({ payload, showAnswer }: { payload: QnaPayload; showAnswer: boolean }) => {
    const { colorScheme } = useColorScheme();
    const isDark = colorScheme === "dark";

    const markdownStyle = useMemo(() => getMarkdownThemeStyle(isDark, 20, "center"), [isDark]);

    return (
        <View className="w-full">
            <EnrichedMarkdownText flavor="github" markdown={payload.front || ""} markdownStyle={markdownStyle} />

            {showAnswer && (
                <View className="w-full mt-8">
                    <View className="h-[1px] w-full bg-gray-200 dark:bg-gray-700" />
                    <View className="mt-8">
                        <EnrichedMarkdownText flavor="github" markdown={payload.back || ""} markdownStyle={markdownStyle} />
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
        const text = payload?.text || "";
        return text.replace(/\{\{c(\d+)::(.*?)\}\}/g, (match, num, val) => {
            if (parseInt(num, 10) === activeIdx) {
                return showAnswer ? `**${val}**` : "**[...]**";
            }
            return val;
        });
    }, [payload?.text, activeIdx, showAnswer]);

    return (
        <View className="w-full">
            <EnrichedMarkdownText flavor="github" markdown={displayMarkdown} markdownStyle={markdownStyle} />
        </View>
    );
};

export const ImageOcclusionCardView = ({ payload, activeIdx, showAnswer }: { payload: ImageOcclusionPayload; activeIdx: number; showAnswer: boolean }) => {
    const { t } = useAppSettings();
    const normalizedUri = useMemo(
        () => normalizeImageUri(payload?.imageUri || (payload as any)?.ocrImage),
        [payload]
    );

    const [naturalDims, setNaturalDims] = useState<{ width: number; height: number }>({
        width: payload?.imageWidth || 0,
        height: payload?.imageHeight || 0
    });
    const [containerDims, setContainerDims] = useState<{ width: number; height: number }>({
        width: 0,
        height: 0
    });
    const [hasImageError, setHasImageError] = useState<boolean>(() =>
        !normalizedUri || isUnreachableLocalImageUriOnWeb(normalizedUri)
    );

    useEffect(() => {
        setHasImageError(!normalizedUri || isUnreachableLocalImageUriOnWeb(normalizedUri));
        setNaturalDims({
            width: payload?.imageWidth || 0,
            height: payload?.imageHeight || 0
        });

        if (
            normalizedUri &&
            !isUnreachableLocalImageUriOnWeb(normalizedUri) &&
            (!payload?.imageWidth || !payload?.imageHeight)
        ) {
            let cancelled = false;
            Image.getSize(
                normalizedUri,
                (w, h) => {
                    if (!cancelled && w > 0 && h > 0) {
                        setNaturalDims({ width: w, height: h });
                    }
                },
                () => {}
            );
            return () => {
                cancelled = true;
            };
        }
    }, [normalizedUri, payload?.imageWidth, payload?.imageHeight]);

    const effectiveWidth = (payload?.imageWidth && payload.imageWidth > 0 ? payload.imageWidth : naturalDims.width) || 800;
    const effectiveHeight = (payload?.imageHeight && payload.imageHeight > 0 ? payload.imageHeight : naturalDims.height) || 600;
    const aspectRatio = effectiveWidth > 0 && effectiveHeight > 0 ? effectiveWidth / effectiveHeight : 4 / 3;
    const boxes = Array.isArray(payload?.boxes) ? payload.boxes : [];

    const handleContainerLayout = (e: LayoutChangeEvent) => {
        const { width, height } = e.nativeEvent.layout;
        if (width > 0 && height > 0) {
            setContainerDims((prev) =>
                Math.abs(prev.width - width) > 1 || Math.abs(prev.height - height) > 1
                    ? { width, height }
                    : prev
            );
        }
    };

    const fittedBoxStyle = useMemo(() => {
        if (containerDims.width > 0 && containerDims.height > 0) {
            let w = containerDims.width;
            let h = w / aspectRatio;
            if (h > containerDims.height) {
                h = containerDims.height;
                w = h * aspectRatio;
            }
            return { width: w, height: h };
        }
        return { width: "100%" as const, aspectRatio };
    }, [containerDims.width, containerDims.height, aspectRatio]);

    return (
        <View
            onLayout={handleContainerLayout}
            className="flex-1 w-full justify-center items-center"
        >
            <View
                style={fittedBoxStyle}
                className="bg-black rounded-xl overflow-hidden relative border border-gray-200 dark:border-gray-700"
            >
                {!hasImageError && normalizedUri ? (
                    <Image
                        source={{ uri: normalizedUri }}
                        style={StyleSheet.absoluteFill}
                        resizeMode="contain"
                        onLoad={(e) => {
                            const src = (e as any)?.nativeEvent?.source;
                            if (
                                src?.width > 0 &&
                                src?.height > 0 &&
                                (!payload?.imageWidth || !payload?.imageHeight)
                            ) {
                                setNaturalDims({ width: src.width, height: src.height });
                            }
                        }}
                        onError={() => setHasImageError(true)}
                    />
                ) : (
                    <View
                        style={StyleSheet.absoluteFill}
                        className="items-center justify-center px-6 bg-gray-900"
                    >
                        <Ionicons name="image-outline" size={36} color="#9CA3AF" />
                        <Text className="text-gray-200 font-bold text-base mt-3 text-center">
                            {t("create_card.image_unavailable_title")}
                        </Text>
                        <Text className="text-gray-400 text-xs mt-1.5 text-center leading-relaxed">
                            {t("create_card.image_unavailable_msg")}
                        </Text>
                    </View>
                )}

                {!hasImageError && (
                    <View style={StyleSheet.absoluteFill} pointerEvents="none">
                        <Svg
                            width="100%"
                            height="100%"
                            viewBox={`0 0 ${effectiveWidth} ${effectiveHeight}`}
                            preserveAspectRatio="xMidYMid meet"
                        >
                            {boxes.map((box, idx) => {
                                const isQuestioned = idx === activeIdx;

                                let boxFill = "rgba(234, 179, 8, 1.0)";
                                let boxStroke = "#eab308";

                                if (isQuestioned) {
                                    if (showAnswer) {
                                        boxFill = "rgba(16, 185, 129, 0.3)";
                                        boxStroke = "#73628A";
                                    } else {
                                        boxFill = "rgba(239, 68, 68, 1.0)";
                                        boxStroke = "#ef4444";
                                    }
                                }

                                if (box.width > 0 && box.height > 0) {
                                    return (
                                        <Rect
                                            key={box.id || `box-${idx}`}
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
                                            key={box.id || `poly-${idx}`}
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
                )}
            </View>
        </View>
    );
};
