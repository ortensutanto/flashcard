import React, { useState } from "react";
import {
    View,
    Image,
    StyleSheet,
    LayoutChangeEvent,
} from "react-native";
import Svg, { Rect } from "react-native-svg";
import * as Crypto from "expo-crypto";
import { OcclusionBox } from "../types";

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
    const [layoutSize, setLayoutSize] = useState({ width: 0, height: 0 });
    const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);
    const [drawingBox, setDrawingBox] = useState<{ x: number; y: number; width: number; height: number } | null>(null);

    if (!imageUri || imageWidth === 0 || imageHeight === 0) {
        return null;
    }

    const aspectRatio = imageWidth / imageHeight;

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
        if (layoutSize.width === 0 || layoutSize.height === 0) return;
        const pt = getLocalCoords(e);
        if (!pt) return;

        const invScaleX = imageWidth / layoutSize.width;
        const invScaleY = imageHeight / layoutSize.height;
        const imgX = pt.x * invScaleX;
        const imgY = pt.y * invScaleY;

        for (let i = boxes.length - 1; i >= 0; i--) {
            const b = boxes[i];
            if (imgX >= b.x && imgX <= b.x + b.width && imgY >= b.y && imgY <= b.y + b.height) {
                onSelectBox(b.id);
                return;
            }
        }

        if (isDrawingEnabled) {
            onSelectBox(null);
            setDragStart(pt);
            setDrawingBox({ x: pt.x, y: pt.y, width: 0, height: 0 });
        } else {
            onSelectBox(null);
        }
    };

    const handlePointerMove = (e: any) => {
        if (!isDrawingEnabled || !dragStart) return;
        const pt = getLocalCoords(e);
        if (!pt) return;
        setDrawingBox({
            x: Math.min(dragStart.x, pt.x),
            y: Math.min(dragStart.y, pt.y),
            width: Math.abs(pt.x - dragStart.x),
            height: Math.abs(pt.y - dragStart.y),
        });
    };

    const handlePointerUp = () => {
        if (isDrawingEnabled && drawingBox && drawingBox.width >= 5 && drawingBox.height >= 5 && layoutSize.width > 0 && layoutSize.height > 0) {
            const invScaleX = imageWidth / layoutSize.width;
            const invScaleY = imageHeight / layoutSize.height;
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
        setDragStart(null);
        setDrawingBox(null);
    };

    const viewProps: any = {
        onPointerDown: handlePointerDown,
        onPointerMove: handlePointerMove,
        onPointerUp: handlePointerUp,
    };

    return (
        <View
            onLayout={onLayout}
            {...viewProps}
            style={[styles.container, { aspectRatio }]}
        >
            <Image
                source={{ uri: imageUri }}
                style={StyleSheet.absoluteFill}
                resizeMode="contain"
            />
            <View style={StyleSheet.absoluteFill} pointerEvents="none">
                <Svg
                    width="100%"
                    height="100%"
                    viewBox={`0 0 ${imageWidth} ${imageHeight}`}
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
    },
});

export default SkiaImageOcclusion;
