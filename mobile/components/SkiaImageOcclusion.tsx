import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { base64ToUint8Array, normalizeImageUri } from "../utils/imageOcclusion";
import {
    View,
    Text,
    StyleSheet,
    LayoutChangeEvent,
    GestureResponderEvent,
    ActivityIndicator,
    TouchableOpacity,
} from "react-native";
import { Canvas, Image, Rect, useImage } from "@shopify/react-native-skia";
import * as Crypto from "expo-crypto";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { useColorScheme } from "nativewind";
import { palette } from "../constants/theme";
import { OcclusionBox } from "../types";
import { useAppSettings } from "../db/helpers/app-settings-context";
import {
    clampPan,
    clampZoom,
    IDENTITY_VIEWPORT,
    imageToScreenRect,
    MAX_OCCLUSION_ZOOM,
    MIN_OCCLUSION_ZOOM,
    screenToImageCoords,
    ViewportTransform,
    ZOOM_BUTTON_STEP,
    zoomAroundPoint,
} from "../utils/imageOcclusionZoom";

interface Props {
    imageUri: string;
    imageWidth: number;
    imageHeight: number;
    boxes?: OcclusionBox[];
    onBoxesChange?: (boxes: OcclusionBox[]) => void;
    selectedBoxId: string | null;
    onSelectBox: (id: string | null) => void;
    isDrawingEnabled?: boolean;
    onZoomChange?: (zoom: number) => void;
}

type HandleName = "top-left" | "top-right" | "bottom-left" | "bottom-right";

interface PinchState {
    initialDistance: number;
    initialMid: { x: number; y: number };
    initialTransform: ViewportTransform;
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
    onZoomChange,
}) => {
    const { t } = useAppSettings();
    const { colorScheme } = useColorScheme();
    const isDark = colorScheme === "dark";
    const mode = isDark ? "dark" : "light";
    const controlFill = palette.control.fill[mode];
    const controlFillRaise = palette.control.fillRaise[mode];
    const controlFillSelected = palette.control.fillSelected[mode];
    const controlShadow = palette.control.shadow[mode];
    const controlRadius = palette.control.radius;
    const primaryText = palette.text.primary[mode];
    const mutedText = palette.text.muted[mode];
    const highlightColor = isDark ? palette.primary.dark : palette.primary.default;
    const selectedTextColor = isDark ? palette.primary.brightDark : palette.primary.bright;
    const dangerColor = palette.danger[mode];
    const warningColor = palette.warning[mode];
    const canvasBg = palette.canvas[mode];

    const resolvedSource = useMemo(() => {
        const norm = normalizeImageUri(imageUri);
        if (norm.startsWith("data:")) {
            return base64ToUint8Array(norm) ?? norm;
        }
        return norm;
    }, [imageUri]);
    const skiaImage = useImage(resolvedSource);

    const [layoutSize, setLayoutSize] = useState({ width: 0, height: 0 });
    const [viewport, setViewport] = useState<ViewportTransform>(IDENTITY_VIEWPORT);
    const [isPanMode, setIsPanMode] = useState(false);
    const [dragMode, setDragMode] = useState<"draw" | "move" | "resize" | "pan" | "pinch" | null>(null);
    const [activeHandle, setActiveHandle] = useState<HandleName | null>(null);
    const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);
    const [dragOffset, setDragOffset] = useState<{ x: number; y: number } | null>(null);
    const [panOrigin, setPanOrigin] = useState<{ x: number; y: number; panX: number; panY: number } | null>(null);
    const [drawingBox, setDrawingBox] = useState<{ x: number; y: number; width: number; height: number } | null>(null);

    const pinchRef = useRef<PinchState | null>(null);
    const onZoomChangeRef = useRef(onZoomChange);
    onZoomChangeRef.current = onZoomChange;

    const applyViewport = useCallback((next: ViewportTransform) => {
        setViewport(next);
        onZoomChangeRef.current?.(next.zoom);
        if (next.zoom <= MIN_OCCLUSION_ZOOM) {
            setIsPanMode(false);
        }
    }, []);

    useEffect(() => {
        applyViewport(IDENTITY_VIEWPORT);
        setIsPanMode(false);
        pinchRef.current = null;
    }, [imageUri, applyViewport]);

    if (!imageUri || imageWidth === 0 || imageHeight === 0) {
        return null;
    }

    const aspectRatio = imageWidth / imageHeight;
    const imageDims = { width: imageWidth, height: imageHeight };

    const onLayout = (event: LayoutChangeEvent) => {
        const { width, height } = event.nativeEvent.layout;
        setLayoutSize({ width, height });
        if (viewport.zoom > MIN_OCCLUSION_ZOOM && width > 0 && height > 0) {
            const clamped = clampPan(viewport.panX, viewport.panY, viewport.zoom, { width, height });
            if (clamped.panX !== viewport.panX || clamped.panY !== viewport.panY) {
                applyViewport({ ...viewport, panX: clamped.panX, panY: clamped.panY });
            }
        }
    };

    const handleStepZoom = (delta: number) => {
        if (layoutSize.width <= 0 || layoutSize.height <= 0) return;
        const center = { x: layoutSize.width / 2, y: layoutSize.height / 2 };
        applyViewport(zoomAroundPoint(viewport, viewport.zoom + delta, center, layoutSize));
    };

    const handleResetZoom = () => {
        applyViewport(IDENTITY_VIEWPORT);
        setIsPanMode(false);
        pinchRef.current = null;
    };

    if (!skiaImage) {
        return (
            <View
                style={[
                    styles.loadingContainer,
                    { aspectRatio, backgroundColor: canvasBg, borderRadius: controlRadius }
                ]}
            >
                <ActivityIndicator size="large" color={highlightColor} />
            </View>
        );
    }

    const getSelectedBox = () => boxes.find((b) => b.id === selectedBoxId);

    const getTouchMetrics = (touches: GestureResponderEvent["nativeEvent"]["touches"]) => {
        const t0 = touches[0];
        const t1 = touches[1];
        const distance = Math.hypot(t1.locationX - t0.locationX, t1.locationY - t0.locationY);
        const mid = {
            x: (t0.locationX + t1.locationX) / 2,
            y: (t0.locationY + t1.locationY) / 2,
        };
        return { distance: Math.max(1, distance), mid };
    };

    const handleTouchStart = (event: GestureResponderEvent) => {
        if (layoutSize.width === 0 || layoutSize.height === 0) return;
        const touches = event.nativeEvent.touches;

        if (touches && touches.length >= 2) {
            const { distance, mid } = getTouchMetrics(touches);
            pinchRef.current = {
                initialDistance: distance,
                initialMid: mid,
                initialTransform: viewport,
            };
            setDragMode("pinch");
            setDrawingBox(null);
            setDragStart(null);
            setDragOffset(null);
            setPanOrigin(null);
            setActiveHandle(null);
            return;
        }

        const { locationX, locationY } = event.nativeEvent;

        if (isPanMode && viewport.zoom > MIN_OCCLUSION_ZOOM) {
            setDragMode("pan");
            setPanOrigin({ x: locationX, y: locationY, panX: viewport.panX, panY: viewport.panY });
            return;
        }

        const selectedBox = getSelectedBox();
        if (selectedBox) {
            const sr = imageToScreenRect(selectedBox, viewport, layoutSize, imageDims);
            const handleSize = 30;
            const handles: { name: HandleName; x: number; y: number }[] = [
                { name: "top-left", x: sr.x, y: sr.y },
                { name: "top-right", x: sr.x + sr.width, y: sr.y },
                { name: "bottom-left", x: sr.x, y: sr.y + sr.height },
                { name: "bottom-right", x: sr.x + sr.width, y: sr.y + sr.height },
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

        const imgPt = screenToImageCoords({ x: locationX, y: locationY }, viewport, layoutSize, imageDims);
        for (let i = boxes.length - 1; i >= 0; i--) {
            const box = boxes[i];
            if (
                imgPt.x >= box.x &&
                imgPt.x <= box.x + box.width &&
                imgPt.y >= box.y &&
                imgPt.y <= box.y + box.height
            ) {
                onSelectBox(box.id);
                setDragMode("move");
                setDragOffset({ x: imgPt.x - box.x, y: imgPt.y - box.y });
                return;
            }
        }

        if (isDrawingEnabled) {
            onSelectBox(null);
            setDragMode("draw");
            setDragStart({ x: locationX, y: locationY });
            setDrawingBox({ x: locationX, y: locationY, width: 0, height: 0 });
        } else if (viewport.zoom > MIN_OCCLUSION_ZOOM) {
            onSelectBox(null);
            setDragMode("pan");
            setPanOrigin({ x: locationX, y: locationY, panX: viewport.panX, panY: viewport.panY });
        } else {
            onSelectBox(null);
        }
    };

    const handleTouchMove = (event: GestureResponderEvent) => {
        if (layoutSize.width === 0 || layoutSize.height === 0) return;
        const touches = event.nativeEvent.touches;

        if (dragMode === "pinch" || (touches && touches.length >= 2)) {
            if (!touches || touches.length < 2) {
                pinchRef.current = null;
                setDragMode(null);
                return;
            }
            const { distance, mid } = getTouchMetrics(touches);
            if (!pinchRef.current) {
                pinchRef.current = {
                    initialDistance: distance,
                    initialMid: mid,
                    initialTransform: viewport,
                };
                setDragMode("pinch");
                return;
            }
            const { initialDistance, initialMid, initialTransform } = pinchRef.current;
            const nextZoom = clampZoom(initialTransform.zoom * (distance / initialDistance));
            if (nextZoom <= MIN_OCCLUSION_ZOOM) {
                applyViewport(IDENTITY_VIEWPORT);
                return;
            }
            const baseZoom = initialTransform.zoom > 0 ? initialTransform.zoom : MIN_OCCLUSION_ZOOM;
            const unzoomedX = (initialMid.x - initialTransform.panX) / baseZoom;
            const unzoomedY = (initialMid.y - initialTransform.panY) / baseZoom;
            const rawPanX = mid.x - unzoomedX * nextZoom;
            const rawPanY = mid.y - unzoomedY * nextZoom;
            const clamped = clampPan(rawPanX, rawPanY, nextZoom, layoutSize);
            applyViewport({ zoom: nextZoom, panX: clamped.panX, panY: clamped.panY });
            return;
        }

        const { locationX, locationY } = event.nativeEvent;

        if (dragMode === "pan" && panOrigin) {
            const clamped = clampPan(
                panOrigin.panX + (locationX - panOrigin.x),
                panOrigin.panY + (locationY - panOrigin.y),
                viewport.zoom,
                layoutSize
            );
            applyViewport({ ...viewport, panX: clamped.panX, panY: clamped.panY });
        } else if (dragMode === "draw" && dragStart) {
            const x1 = Math.max(0, Math.min(layoutSize.width, dragStart.x));
            const y1 = Math.max(0, Math.min(layoutSize.height, dragStart.y));
            const x2 = Math.max(0, Math.min(layoutSize.width, locationX));
            const y2 = Math.max(0, Math.min(layoutSize.height, locationY));
            setDrawingBox({
                x: Math.min(x1, x2),
                y: Math.min(y1, y2),
                width: Math.abs(x2 - x1),
                height: Math.abs(y2 - y1),
            });
        } else if (dragMode === "move" && dragOffset && selectedBoxId) {
            const imgPt = screenToImageCoords({ x: locationX, y: locationY }, viewport, layoutSize, imageDims);
            const newBoxes = boxes.map((box) => {
                if (box.id === selectedBoxId) {
                    return {
                        ...box,
                        x: Math.max(0, Math.min(imageWidth - box.width, imgPt.x - dragOffset.x)),
                        y: Math.max(0, Math.min(imageHeight - box.height, imgPt.y - dragOffset.y)),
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

            const imgPt = screenToImageCoords({ x: locationX, y: locationY }, viewport, layoutSize, imageDims);
            const clampedX = Math.max(0, Math.min(imageWidth, imgPt.x));
            const clampedY = Math.max(0, Math.min(imageHeight, imgPt.y));
            const minImageSize = Math.max(8, 15 * (imageWidth / (layoutSize.width * viewport.zoom)));

            let bx = selBox.x;
            let by = selBox.y;
            let bw = selBox.width;
            let bh = selBox.height;

            if (activeHandle === "bottom-right") {
                bw = Math.max(minImageSize, clampedX - bx);
                bh = Math.max(minImageSize, clampedY - by);
            } else if (activeHandle === "top-left") {
                const right = bx + bw;
                const bottom = by + bh;
                bx = Math.min(right - minImageSize, clampedX);
                by = Math.min(bottom - minImageSize, clampedY);
                bw = right - bx;
                bh = bottom - by;
            } else if (activeHandle === "top-right") {
                const left = bx;
                const bottom = by + bh;
                by = Math.min(bottom - minImageSize, clampedY);
                bw = Math.max(minImageSize, clampedX - left);
                bh = bottom - by;
            } else if (activeHandle === "bottom-left") {
                const right = bx + bw;
                const top = by;
                bx = Math.min(right - minImageSize, clampedX);
                bw = right - bx;
                bh = Math.max(minImageSize, clampedY - top);
            }

            const newBoxes = boxes.map((box) => {
                if (box.id === selectedBoxId) {
                    return { ...box, x: bx, y: by, width: bw, height: bh };
                }
                return box;
            });
            if (onBoxesChange) {
                onBoxesChange(newBoxes);
            }
        }
    };

    const handleTouchEnd = () => {
        if (
            dragMode === "draw" &&
            drawingBox &&
            drawingBox.width > 5 &&
            drawingBox.height > 5 &&
            layoutSize.width > 0 &&
            layoutSize.height > 0
        ) {
            const topLeft = screenToImageCoords(
                { x: drawingBox.x, y: drawingBox.y },
                viewport,
                layoutSize,
                imageDims
            );
            const bottomRight = screenToImageCoords(
                { x: drawingBox.x + drawingBox.width, y: drawingBox.y + drawingBox.height },
                viewport,
                layoutSize,
                imageDims
            );
            const x = Math.max(0, Math.min(imageWidth, topLeft.x));
            const y = Math.max(0, Math.min(imageHeight, topLeft.y));
            const width = Math.max(0, Math.min(imageWidth, bottomRight.x)) - x;
            const height = Math.max(0, Math.min(imageHeight, bottomRight.y)) - y;

            if (width >= 4 && height >= 4) {
                const newBox: OcclusionBox = {
                    id: Crypto.randomUUID(),
                    x,
                    y,
                    width,
                    height,
                };
                if (onBoxesChange) {
                    onBoxesChange([...boxes, newBox]);
                }
                onSelectBox(newBox.id);
            }
        }

        pinchRef.current = null;
        setDragMode(null);
        setActiveHandle(null);
        setDragStart(null);
        setDragOffset(null);
        setPanOrigin(null);
        setDrawingBox(null);
    };

    return (
        <View className="w-full">
            <View
                style={{ backgroundColor: controlFill, borderRadius: controlRadius, ...controlShadow.chip }}
                className="flex-row flex-wrap items-center justify-between mb-2 p-1.5 gap-2"
            >
                <View className="flex-row items-center gap-1.5">
                    <TouchableOpacity
                        onPress={() => handleStepZoom(-ZOOM_BUTTON_STEP)}
                        disabled={viewport.zoom <= MIN_OCCLUSION_ZOOM}
                        accessibilityRole="button"
                        accessibilityState={{ disabled: viewport.zoom <= MIN_OCCLUSION_ZOOM }}
                        accessibilityLabel={t("image_occlusion.a11y_zoom_out")}
                        activeOpacity={0.6}
                        style={{ width: 38, height: 38, borderRadius: controlRadius, backgroundColor: controlFillRaise, alignItems: "center", justifyContent: "center" }}
                    >
                        <MaterialIcons
                            name="remove"
                            size={18}
                            color={viewport.zoom <= MIN_OCCLUSION_ZOOM ? mutedText : highlightColor}
                        />
                    </TouchableOpacity>
                    <TouchableOpacity
                        onPress={handleResetZoom}
                        disabled={viewport.zoom <= MIN_OCCLUSION_ZOOM}
                        accessibilityRole="button"
                        accessibilityState={{ disabled: viewport.zoom <= MIN_OCCLUSION_ZOOM }}
                        accessibilityLabel={t("image_occlusion.a11y_reset_zoom")}
                        activeOpacity={0.6}
                        style={{ minWidth: 54, height: 38, borderRadius: controlRadius, backgroundColor: controlFillRaise, alignItems: "center", justifyContent: "center" }}
                    >
                        <Text style={{ color: viewport.zoom <= MIN_OCCLUSION_ZOOM ? mutedText : primaryText }} className="text-xs font-medium">
                            {Math.round(viewport.zoom * 100)}%
                        </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        onPress={() => handleStepZoom(ZOOM_BUTTON_STEP)}
                        disabled={viewport.zoom >= MAX_OCCLUSION_ZOOM}
                        accessibilityRole="button"
                        accessibilityState={{ disabled: viewport.zoom >= MAX_OCCLUSION_ZOOM }}
                        accessibilityLabel={t("image_occlusion.a11y_zoom_in")}
                        activeOpacity={0.6}
                        style={{ width: 38, height: 38, borderRadius: controlRadius, backgroundColor: controlFillRaise, alignItems: "center", justifyContent: "center" }}
                    >
                        <MaterialIcons
                            name="add"
                            size={18}
                            color={viewport.zoom >= MAX_OCCLUSION_ZOOM ? mutedText : highlightColor}
                        />
                    </TouchableOpacity>
                </View>

                <View className="flex-row items-center gap-1.5">
                    {viewport.zoom > MIN_OCCLUSION_ZOOM && (
                        <>
                            <TouchableOpacity
                                onPress={() => setIsPanMode((prev) => !prev)}
                                accessibilityRole="button"
                                accessibilityLabel={t("image_occlusion.a11y_pan_mode")}
                                accessibilityState={{ selected: isPanMode }}
                                activeOpacity={0.7}
                                style={{
                                    height: 38,
                                    paddingHorizontal: 10,
                                    borderRadius: controlRadius,
                                    backgroundColor: isPanMode ? controlFillSelected : controlFillRaise,
                                    flexDirection: "row",
                                    alignItems: "center"
                                }}
                            >
                                <MaterialIcons
                                    name="pan-tool"
                                    size={15}
                                    color={isPanMode ? selectedTextColor : primaryText}
                                />
                                <Text
                                    style={{ color: isPanMode ? selectedTextColor : primaryText }}
                                    className="text-xs font-medium ml-1.5"
                                >
                                    {t("image_occlusion.pan_mode")}
                                </Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                onPress={handleResetZoom}
                                accessibilityRole="button"
                                accessibilityLabel={t("image_occlusion.a11y_reset_zoom")}
                                activeOpacity={0.7}
                                style={{ height: 38, paddingHorizontal: 10, borderRadius: controlRadius, backgroundColor: controlFillRaise, flexDirection: "row", alignItems: "center" }}
                            >
                                <MaterialIcons name="close-fullscreen" size={15} color={primaryText} />
                                <Text style={{ color: primaryText }} className="text-xs font-medium ml-1.5">
                                    {t("image_occlusion.reset_zoom")}
                                </Text>
                            </TouchableOpacity>
                        </>
                    )}
                </View>
            </View>

            <View
                onLayout={onLayout}
                onTouchStart={handleTouchStart}
                onTouchMove={handleTouchMove}
                onTouchEnd={handleTouchEnd}
                onTouchCancel={handleTouchEnd}
                style={[
                    styles.container,
                    { aspectRatio, backgroundColor: canvasBg, borderRadius: controlRadius }
                ]}
            >
                <Canvas style={StyleSheet.absoluteFill}>
                    <Image
                        image={skiaImage}
                        x={viewport.panX}
                        y={viewport.panY}
                        width={layoutSize.width * viewport.zoom}
                        height={layoutSize.height * viewport.zoom}
                        fit="contain"
                    />

                    {layoutSize.width > 0 &&
                        boxes.map((box) => {
                            const isSelected = box.id === selectedBoxId;
                            const sr = imageToScreenRect(box, viewport, layoutSize, imageDims);
                            return (
                                <React.Fragment key={box.id}>
                                    <Rect
                                        x={sr.x}
                                        y={sr.y}
                                        width={sr.width}
                                        height={sr.height}
                                        color={
                                            isSelected
                                                ? `${dangerColor}59`
                                                : `${warningColor}80`
                                        }
                                    />
                                    <Rect
                                        x={sr.x}
                                        y={sr.y}
                                        width={sr.width}
                                        height={sr.height}
                                        color={isSelected ? dangerColor : warningColor}
                                        style="stroke"
                                        strokeWidth={2}
                                    />
                                    {isSelected && (
                                        <>
                                            <Rect x={sr.x - 6} y={sr.y - 6} width={12} height={12} color={dangerColor} />
                                            <Rect
                                                x={sr.x + sr.width - 6}
                                                y={sr.y - 6}
                                                width={12}
                                                height={12}
                                                color={dangerColor}
                                            />
                                            <Rect
                                                x={sr.x - 6}
                                                y={sr.y + sr.height - 6}
                                                width={12}
                                                height={12}
                                                color={dangerColor}
                                            />
                                            <Rect
                                                x={sr.x + sr.width - 6}
                                                y={sr.y + sr.height - 6}
                                                width={12}
                                                height={12}
                                                color={dangerColor}
                                            />
                                        </>
                                    )}
                                </React.Fragment>
                            );
                        })}

                    {dragMode === "draw" && drawingBox && (
                        <>
                            <Rect
                                x={drawingBox.x}
                                y={drawingBox.y}
                                width={drawingBox.width}
                                height={drawingBox.height}
                                color={`${dangerColor}59`}
                            />
                            <Rect
                                x={drawingBox.x}
                                y={drawingBox.y}
                                width={drawingBox.width}
                                height={drawingBox.height}
                                color={dangerColor}
                                style="stroke"
                                strokeWidth={2}
                            />
                        </>
                    )}
                </Canvas>
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        width: "100%",
        overflow: "hidden",
        position: "relative",
    },
    loadingContainer: {
        width: "100%",
        justifyContent: "center",
        alignItems: "center",
    },
});

export default SkiaImageOcclusion;
