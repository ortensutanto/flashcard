import React, { useState } from "react";
import {
    View,
    StyleSheet,
    LayoutChangeEvent,
    GestureResponderEvent,
    ActivityIndicator,
} from "react-native";
import { Canvas, Image, Rect, useImage } from "@shopify/react-native-skia";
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

function generateUUID(): string {
    if (typeof crypto !== "undefined" && crypto.randomUUID) {
        return crypto.randomUUID();
    }
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0;
        const v = c === "x" ? r : (r & 0x3) | 0x8;
        return v.toString(16);
    });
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
    const skiaImage = useImage(imageUri);
    const [layoutSize, setLayoutSize] = useState({ width: 0, height: 0 });
    const [dragMode, setDragMode] = useState<"draw" | "move" | "resize" | null>(null);
    const [activeHandle, setActiveHandle] = useState<string | null>(null);
    const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);
    const [dragOffset, setDragOffset] = useState<{ x: number; y: number } | null>(null);
    const [drawingBox, setDrawingBox] = useState<{ x: number; y: number; width: number; height: number } | null>(null);

    if (!imageUri || imageWidth === 0 || imageHeight === 0) {
        return null;
    }

    const aspectRatio = imageWidth / imageHeight;

    const onLayout = (event: LayoutChangeEvent) => {
        const { width, height } = event.nativeEvent.layout;
        setLayoutSize({ width, height });
    };

    if (!skiaImage) {
        return (
            <View style={[styles.loadingContainer, { aspectRatio }]}>
                <ActivityIndicator size="large" color="#1e40af" />
            </View>
        );
    }

    const scaleX = layoutSize.width / imageWidth;
    const scaleY = layoutSize.height / imageHeight;
    const invScaleX = imageWidth / layoutSize.width;
    const invScaleY = imageHeight / layoutSize.height;

    const getSelectedBox = () => boxes.find((b) => b.id === selectedBoxId);

    const handleTouchStart = (event: GestureResponderEvent) => {
        if (layoutSize.width === 0) return;
        const { locationX, locationY } = event.nativeEvent;

        const selectedBox = getSelectedBox();
        if (selectedBox) {
            const bx = selectedBox.x * scaleX;
            const by = selectedBox.y * scaleY;
            const bw = selectedBox.width * scaleX;
            const bh = selectedBox.height * scaleY;
            const handleSize = 30;

            const handles = [
                { name: "top-left", x: bx, y: by },
                { name: "top-right", x: bx + bw, y: by },
                { name: "bottom-left", x: bx, y: by + bh },
                { name: "bottom-right", x: bx + bw, y: by + bh },
            ];

            for (const handle of handles) {
                const dist = Math.hypot(locationX - handle.x, locationY - handle.y);
                if (dist <= handleSize) {
                    setDragMode("resize");
                    setActiveHandle(handle.name);
                    setDragStart({ x: locationX, y: locationY });
                    return;
                }
            }
        }

        for (let i = boxes.length - 1; i >= 0; i--) {
            const box = boxes[i];
            const bx = box.x * scaleX;
            const by = box.y * scaleY;
            const bw = box.width * scaleX;
            const bh = box.height * scaleY;

            if (locationX >= bx && locationX <= bx + bw && locationY >= by && locationY <= by + bh) {
                onSelectBox(box.id);
                setDragMode("move");
                setDragOffset({ x: locationX - bx, y: locationY - by });
                return;
            }
        }

        if (isDrawingEnabled) {
            onSelectBox(null);
            setDragMode("draw");
            setDragStart({ x: locationX, y: locationY });
            setDrawingBox({ x: locationX, y: locationY, width: 0, height: 0 });
        } else {
            onSelectBox(null);
        }
    };

    const handleTouchMove = (event: GestureResponderEvent) => {
        const { locationX, locationY } = event.nativeEvent;

        if (dragMode === "draw" && dragStart) {
            setDrawingBox({
                x: Math.min(dragStart.x, locationX),
                y: Math.min(dragStart.y, locationY),
                width: Math.abs(locationX - dragStart.x),
                height: Math.abs(locationY - dragStart.y),
            });
        } else if (dragMode === "move" && dragOffset && selectedBoxId) {
            const newBoxes = boxes.map((box) => {
                if (box.id === selectedBoxId) {
                    const newX = (locationX - dragOffset.x) * invScaleX;
                    const newY = (locationY - dragOffset.y) * invScaleY;
                    return {
                        ...box,
                        x: Math.max(0, Math.min(imageWidth - box.width, newX)),
                        y: Math.max(0, Math.min(imageHeight - box.height, newY)),
                    };
                }
                return box;
            });
            if (onBoxesChange) {
                onBoxesChange(newBoxes);
            }
        } else if (dragMode === "resize" && selectedBoxId && activeHandle) {
            const selBox = getSelectedBox();
            if (!selBox) return;

            let bx = selBox.x * scaleX;
            let by = selBox.y * scaleY;
            let bw = selBox.width * scaleX;
            let bh = selBox.height * scaleY;

            const minSize = 15;

            if (activeHandle === "bottom-right") {
                bw = Math.max(minSize, locationX - bx);
                bh = Math.max(minSize, locationY - by);
            } else if (activeHandle === "top-left") {
                const right = bx + bw;
                const bottom = by + bh;
                bx = Math.min(right - minSize, locationX);
                by = Math.min(bottom - minSize, locationY);
                bw = right - bx;
                bh = bottom - by;
            } else if (activeHandle === "top-right") {
                const left = bx;
                const bottom = by + bh;
                by = Math.min(bottom - minSize, locationY);
                bw = Math.max(minSize, locationX - left);
                bh = bottom - by;
            } else if (activeHandle === "bottom-left") {
                const right = bx + bw;
                const top = by;
                bx = Math.min(right - minSize, locationX);
                bw = right - bx;
                bh = Math.max(minSize, locationY - top);
            }

            const newBoxes = boxes.map((box) => {
                if (box.id === selectedBoxId) {
                    return {
                        ...box,
                        x: bx * invScaleX,
                        y: by * invScaleY,
                        width: bw * invScaleX,
                        height: bh * invScaleY,
                    };
                }
                return box;
            });
            if (onBoxesChange) {
                onBoxesChange(newBoxes);
            }
        }
    };

    const handleTouchEnd = () => {
        if (dragMode === "draw" && drawingBox && drawingBox.width > 5 && drawingBox.height > 5) {
            const newBox: OcclusionBox = {
                id: generateUUID(),
                x: drawingBox.x * invScaleX,
                y: drawingBox.y * invScaleY,
                width: drawingBox.width * invScaleX,
                height: drawingBox.height * invScaleY,
            };
            if (onBoxesChange) {
                onBoxesChange([...boxes, newBox]);
            }
            onSelectBox(newBox.id);
        }

        setDragMode(null);
        setActiveHandle(null);
        setDragStart(null);
        setDragOffset(null);
        setDrawingBox(null);
    };

    return (
        <View
            onLayout={onLayout}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            style={[styles.container, { aspectRatio }]}
        >
            <Canvas style={StyleSheet.absoluteFill}>
                {/* Background Image */}
                <Image
                    image={skiaImage}
                    x={0}
                    y={0}
                    width={layoutSize.width}
                    height={layoutSize.height}
                    fit="contain"
                />

                {/* Render bounding boxes */}
                {boxes.map((box) => {
                    const isSelected = box.id === selectedBoxId;
                    return (
                        <React.Fragment key={box.id}>
                            <Rect
                                x={box.x * scaleX}
                                y={box.y * scaleY}
                                width={box.width * scaleX}
                                height={box.height * scaleY}
                                color={isSelected ? "rgba(239, 68, 68, 0.35)" : "rgba(30, 64, 175, 0.5)"}
                            />
                            {/* Outline */}
                            <Rect
                                x={box.x * scaleX}
                                y={box.y * scaleY}
                                width={box.width * scaleX}
                                height={box.height * scaleY}
                                color={isSelected ? "#ef4444" : "#1e40af"}
                                style="stroke"
                                strokeWidth={2}
                            />
                            {/* Handle overlays rendered under layout check */}
                            {isSelected && (
                                <>
                                    {/* Corners resize squares */}
                                    <Rect x={box.x * scaleX - 6} y={box.y * scaleY - 6} width={12} height={12} color="#ef4444" />
                                    <Rect x={(box.x + box.width) * scaleX - 6} y={box.y * scaleY - 6} width={12} height={12} color="#ef4444" />
                                    <Rect x={box.x * scaleX - 6} y={(box.y + box.height) * scaleY - 6} width={12} height={12} color="#ef4444" />
                                    <Rect x={(box.x + box.width) * scaleX - 6} y={(box.y + box.height) * scaleY - 6} width={12} height={12} color="#ef4444" />
                                </>
                            )}
                        </React.Fragment>
                    );
                })}

                {/* Active drawing box */}
                {dragMode === "draw" && drawingBox && (
                    <Rect
                        x={drawingBox.x}
                        y={drawingBox.y}
                        width={drawingBox.width}
                        height={drawingBox.height}
                        color="rgba(239, 68, 68, 0.35)"
                    />
                )}
                {dragMode === "draw" && drawingBox && (
                    <Rect
                        x={drawingBox.x}
                        y={drawingBox.y}
                        width={drawingBox.width}
                        height={drawingBox.height}
                        color="#ef4444"
                        style="stroke"
                        strokeWidth={2}
                    />
                )}
            </Canvas>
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
    loadingContainer: {
        width: "100%",
        backgroundColor: "#111",
        borderRadius: 16,
        justifyContent: "center",
        alignItems: "center",
    },
});

export default SkiaImageOcclusion;
