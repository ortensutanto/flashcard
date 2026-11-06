import React, { useEffect, useMemo, useState } from "react";
import {
    View,
    Text,
    Image,
    StyleSheet,
    LayoutChangeEvent,
} from "react-native";
import Svg, { Rect } from "react-native-svg";
import * as Crypto from "expo-crypto";
import Ionicons from "@expo/vector-icons/Ionicons";
import { OcclusionBox } from "../types";
import { useAppSettings } from "../db/helpers/app-settings-context";
import {
    isUnreachableLocalImageUriOnWeb,
    normalizeImageUri
} from "../utils/imageOcclusion";

interface Props {
    imageUri: string;
    imageWidth: number;
    imageHeight: number;
    boxes?: OcclusionBox[];
    onBoxesChange?: (boxes: OcclusionBox[]) => void;
    selectedBoxId: string | null;
    onSelectBox: (id: string | null) => void;
    isDrawingEnabled?: boolean;
}

const SkiaImageOcclusion: React.FC<Props> = ({
    imageUri,
    imageWidth,
    imageHeight,
    boxes = [],
    onBoxesChange,
    selectedBoxId,
    onSelectBox,
    isDrawingEnabled = false,
}) => {
    const { t } = useAppSettings();
    const normalizedUri = useMemo(() => normalizeImageUri(imageUri), [imageUri]);

    const [layoutSize, setLayoutSize] = useState({ width: 0, height: 0 });
    const [naturalDims, setNaturalDims] = useState({ width: imageWidth || 0, height: imageHeight || 0 });
    const [hasImageError, setHasImageError] = useState<boolean>(() =>
        !normalizedUri || isUnreachableLocalImageUriOnWeb(normalizedUri)
    );
    const [dragMode, setDragMode] = useState<"draw" | "move" | null>(null);
    const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);
    const [dragOffset, setDragOffset] = useState<{ x: number; y: number } | null>(null);
    const [drawingBox, setDrawingBox] = useState<{ x: number; y: number; width: number; height: number } | null>(null);

    useEffect(() => {
        setHasImageError(!normalizedUri || isUnreachableLocalImageUriOnWeb(normalizedUri));
        setNaturalDims({ width: imageWidth || 0, height: imageHeight || 0 });

        if (
            normalizedUri &&
            !isUnreachableLocalImageUriOnWeb(normalizedUri) &&
            (imageWidth <= 0 || imageHeight <= 0)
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
    }, [normalizedUri, imageWidth, imageHeight]);

    if (!imageUri) {
        return null;
    }

    const effectiveWidth = (imageWidth > 0 ? imageWidth : naturalDims.width) || 800;
    const effectiveHeight = (imageHeight > 0 ? imageHeight : naturalDims.height) || 600;
    const aspectRatio = effectiveWidth > 0 && effectiveHeight > 0 ? effectiveWidth / effectiveHeight : 4 / 3;

    const onLayout = (event: LayoutChangeEvent) => {
        const { width, height } = event.nativeEvent.layout;
        setLayoutSize({ width, height });
    };

    const getLocalCoords = (e: any): { x: number; y: number } | null => {
        const native = e?.nativeEvent;
        if (!native) return null;
        if (typeof native.offsetX === "number" && typeof native.offsetY === "number") {
            return { x: native.offsetX, y: native.offsetY };
        }
        if (typeof native.locationX === "number" && typeof native.locationY === "number") {
            return { x: native.locationX, y: native.locationY };
        }
        return null;
    };

    const handlePointerDown = (e: any) => {
        if (hasImageError || layoutSize.width === 0 || layoutSize.height === 0) return;
        const pt = getLocalCoords(e);
        if (!pt) return;

        const invScaleX = effectiveWidth / layoutSize.width;
        const invScaleY = effectiveHeight / layoutSize.height;
        const imgX = pt.x * invScaleX;
        const imgY = pt.y * invScaleY;

        for (let i = boxes.length - 1; i >= 0; i--) {
            const b = boxes[i];
            if (imgX >= b.x && imgX <= b.x + b.width && imgY >= b.y && imgY <= b.y + b.height) {
                onSelectBox(b.id);
                setDragMode("move");
                setDragOffset({ x: imgX - b.x, y: imgY - b.y });
                return;
            }
        }

        if (isDrawingEnabled) {
            onSelectBox(null);
            setDragMode("draw");
            setDragStart(pt);
            setDrawingBox({ x: pt.x, y: pt.y, width: 0, height: 0 });
        } else {
            onSelectBox(null);
        }
    };

    const handlePointerMove = (e: any) => {
        if (layoutSize.width === 0 || layoutSize.height === 0) return;
        const pt = getLocalCoords(e);
        if (!pt) return;

        if (dragMode === "draw" && isDrawingEnabled && dragStart) {
            setDrawingBox({
                x: Math.min(dragStart.x, pt.x),
                y: Math.min(dragStart.y, pt.y),
                width: Math.abs(pt.x - dragStart.x),
                height: Math.abs(pt.y - dragStart.y),
            });
        } else if (dragMode === "move" && dragOffset && selectedBoxId) {
            const invScaleX = effectiveWidth / layoutSize.width;
            const invScaleY = effectiveHeight / layoutSize.height;
            const imgX = pt.x * invScaleX;
            const imgY = pt.y * invScaleY;

            const updated = boxes.map((box) => {
                if (box.id !== selectedBoxId) return box;
                return {
                    ...box,
                    x: Math.max(0, Math.min(effectiveWidth - box.width, imgX - dragOffset.x)),
                    y: Math.max(0, Math.min(effectiveHeight - box.height, imgY - dragOffset.y)),
                };
            });
            onBoxesChange?.(updated);
        }
    };

    const handlePointerUp = () => {
        if (
            dragMode === "draw" &&
            isDrawingEnabled &&
            drawingBox &&
            drawingBox.width >= 5 &&
            drawingBox.height >= 5 &&
            layoutSize.width > 0 &&
            layoutSize.height > 0
        ) {
            const invScaleX = effectiveWidth / layoutSize.width;
            const invScaleY = effectiveHeight / layoutSize.height;
            const newBox: OcclusionBox = {
                id: Crypto.randomUUID(),
                x: drawingBox.x * invScaleX,
                y: drawingBox.y * invScaleY,
                width: drawingBox.width * invScaleX,
                height: drawingBox.height * invScaleY,
            };
            onBoxesChange?.([...boxes, newBox]);
            onSelectBox(newBox.id);
        }
        setDragMode(null);
        setDragStart(null);
        setDragOffset(null);
        setDrawingBox(null);
    };

    const viewProps: any = {
        onPointerDown: handlePointerDown,
        onPointerMove: handlePointerMove,
        onPointerUp: handlePointerUp,
        onPointerLeave: handlePointerUp,
    };

    return (
        <View
            onLayout={onLayout}
            {...viewProps}
            style={[styles.container, { aspectRatio }]}
        >
            {!hasImageError && normalizedUri ? (
                <Image
                    source={{ uri: normalizedUri }}
                    style={StyleSheet.absoluteFill}
                    resizeMode="contain"
                    onLoad={(e) => {
                        const src = (e as any)?.nativeEvent?.source;
                        if (src?.width > 0 && src?.height > 0 && (imageWidth <= 0 || imageHeight <= 0)) {
                            setNaturalDims({ width: src.width, height: src.height });
                        }
                    }}
                    onError={() => setHasImageError(true)}
                />
            ) : (
                <View style={StyleSheet.absoluteFill} className="items-center justify-center px-6 bg-gray-900">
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
                        {boxes.map((box) => {
                            const isSelected = box.id === selectedBoxId;
                            return (
                                <Rect
                                    key={box.id}
                                    x={box.x}
                                    y={box.y}
                                    width={box.width}
                                    height={box.height}
                                    fill={isSelected ? "rgba(115, 98, 138, 0.55)" : "rgba(234, 179, 8, 0.72)"}
                                    stroke={isSelected ? "#73628A" : "#ca8a04"}
                                    strokeWidth="3"
                                />
                            );
                        })}
                    </Svg>
                </View>
            )}

            {isDrawingEnabled && drawingBox && (
                <View
                    pointerEvents="none"
                    style={{
                        position: "absolute",
                        left: drawingBox.x,
                        top: drawingBox.y,
                        width: drawingBox.width,
                        height: drawingBox.height,
                        borderWidth: 2,
                        borderColor: "#ef4444",
                        backgroundColor: "rgba(239, 68, 68, 0.25)",
                    }}
                />
            )}
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        width: "100%",
        backgroundColor: "#111",
        borderRadius: 16,
        overflow: "hidden",
        position: "relative",
        userSelect: "none" as any,
    },
});

export default SkiaImageOcclusion;
