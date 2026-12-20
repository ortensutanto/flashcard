import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
    View,
    Text,
    Image,
    StyleSheet,
    LayoutChangeEvent,
    TouchableOpacity,
    Platform,
} from "react-native";
import Svg, { Rect } from "react-native-svg";
import * as Crypto from "expo-crypto";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { useColorScheme } from "nativewind";
import { OcclusionBox } from "../types";
import { useAppSettings } from "../db/helpers/app-settings-context";
import {
    getWebImageDimensions,
    isUnreachableLocalImageUriOnWeb,
    normalizeImageUri
} from "../utils/imageOcclusion";
import {
    clampPan,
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
    const iconColor = isDark ? "#DCD3E4" : "#5F4F73";
    const normalizedUri = useMemo(() => normalizeImageUri(imageUri), [imageUri]);

    const containerRef = useRef<any>(null);
    const [layoutSize, setLayoutSize] = useState({ width: 0, height: 0 });
    const layoutSizeRef = useRef(layoutSize);
    layoutSizeRef.current = layoutSize;

    const [naturalDims, setNaturalDims] = useState({ width: imageWidth || 0, height: imageHeight || 0 });
    const [hasImageError, setHasImageError] = useState<boolean>(() =>
        !normalizedUri || isUnreachableLocalImageUriOnWeb(normalizedUri)
    );

    const [viewport, setViewport] = useState<ViewportTransform>(IDENTITY_VIEWPORT);
    const viewportRef = useRef<ViewportTransform>(IDENTITY_VIEWPORT);
    const onZoomChangeRef = useRef(onZoomChange);
    onZoomChangeRef.current = onZoomChange;

    const [isPanMode, setIsPanMode] = useState(false);
    const [dragMode, setDragMode] = useState<"draw" | "move" | "resize" | "pan" | null>(null);
    const [activeHandle, setActiveHandle] = useState<HandleName | null>(null);
    const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);
    const [dragOffset, setDragOffset] = useState<{ x: number; y: number } | null>(null);
    const [panOrigin, setPanOrigin] = useState<{ x: number; y: number; panX: number; panY: number } | null>(null);
    const [drawingBox, setDrawingBox] = useState<{ x: number; y: number; width: number; height: number } | null>(null);

    const applyViewport = useCallback((next: ViewportTransform) => {
        viewportRef.current = next;
        setViewport(next);
        onZoomChangeRef.current?.(next.zoom);
        if (next.zoom <= MIN_OCCLUSION_ZOOM) {
            setIsPanMode(false);
        }
    }, []);

    useEffect(() => {
        applyViewport(IDENTITY_VIEWPORT);
        setIsPanMode(false);
        setHasImageError(!normalizedUri || isUnreachableLocalImageUriOnWeb(normalizedUri));
        setNaturalDims({ width: imageWidth || 0, height: imageHeight || 0 });

        if (normalizedUri && !isUnreachableLocalImageUriOnWeb(normalizedUri)) {
            let cancelled = false;
            const applyLoadedSize = (w: number, h: number) => {
                if (!cancelled && w > 0 && h > 0) {
                    setNaturalDims((prev) =>
                        prev.width !== w || prev.height !== h ? { width: w, height: h } : prev
                    );
                }
            };

            if (Platform.OS === "web") {
                getWebImageDimensions(normalizedUri).then((dims) => {
                    if (dims) {
                        applyLoadedSize(dims.width, dims.height);
                    }
                });
            }

            Image.getSize(
                normalizedUri,
                (w, h) => applyLoadedSize(w, h),
                () => {}
            );
            return () => {
                cancelled = true;
            };
        }
    }, [normalizedUri, imageWidth, imageHeight, applyViewport]);

    useEffect(() => {
        if (Platform.OS !== "web") return;
        const el = containerRef.current as HTMLElement | null;
        if (!el || typeof el.addEventListener !== "function") return;

        const handleWheel = (e: WheelEvent) => {
            const current = viewportRef.current;
            const size = layoutSizeRef.current;
            if (size.width <= 0 || size.height <= 0) return;
            if (!(e.ctrlKey || e.metaKey || current.zoom > MIN_OCCLUSION_ZOOM)) return;

            e.preventDefault();
            const rect = el.getBoundingClientRect();
            const focal = {
                x: e.clientX - rect.left,
                y: e.clientY - rect.top,
            };
            const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
            applyViewport(zoomAroundPoint(current, current.zoom * factor, focal, size));
        };

        el.addEventListener("wheel", handleWheel, { passive: false });
        return () => {
            el.removeEventListener("wheel", handleWheel);
        };
    }, [applyViewport, hasImageError, normalizedUri]);

    if (!imageUri) {
        return null;
    }

    const effectiveWidth = (naturalDims.width > 0 ? naturalDims.width : imageWidth) || 800;
    const effectiveHeight = (naturalDims.height > 0 ? naturalDims.height : imageHeight) || 600;
    const aspectRatio = effectiveWidth > 0 && effectiveHeight > 0 ? effectiveWidth / effectiveHeight : 4 / 3;
    const imageDims = { width: effectiveWidth, height: effectiveHeight };

    const onLayout = (event: LayoutChangeEvent) => {
        const { width, height } = event.nativeEvent.layout;
        setLayoutSize({ width, height });
        layoutSizeRef.current = { width, height };
        const current = viewportRef.current;
        if (current.zoom > MIN_OCCLUSION_ZOOM && width > 0 && height > 0) {
            const clamped = clampPan(current.panX, current.panY, current.zoom, { width, height });
            if (clamped.panX !== current.panX || clamped.panY !== current.panY) {
                applyViewport({ ...current, panX: clamped.panX, panY: clamped.panY });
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
    };

    const getLocalCoords = (e: any): { x: number; y: number } | null => {
        const native = e?.nativeEvent;
        if (!native) return null;
        const target = e?.currentTarget as HTMLElement | undefined;
        if (
            typeof native.clientX === "number" &&
            typeof native.clientY === "number" &&
            target?.getBoundingClientRect
        ) {
            const rect = target.getBoundingClientRect();
            return {
                x: native.clientX - rect.left,
                y: native.clientY - rect.top,
            };
        }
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

        if (isPanMode && viewport.zoom > MIN_OCCLUSION_ZOOM) {
            e.currentTarget?.setPointerCapture?.(e.nativeEvent?.pointerId);
            setDragMode("pan");
            setPanOrigin({ x: pt.x, y: pt.y, panX: viewport.panX, panY: viewport.panY });
            return;
        }

        const selectedBox = boxes.find((b) => b.id === selectedBoxId);
        if (selectedBox) {
            const sr = imageToScreenRect(selectedBox, viewport, layoutSize, imageDims);
            const handles: { name: HandleName; x: number; y: number }[] = [
                { name: "top-left", x: sr.x, y: sr.y },
                { name: "top-right", x: sr.x + sr.width, y: sr.y },
                { name: "bottom-left", x: sr.x, y: sr.y + sr.height },
                { name: "bottom-right", x: sr.x + sr.width, y: sr.y + sr.height },
            ];
            for (const h of handles) {
                if (Math.hypot(pt.x - h.x, pt.y - h.y) <= 18) {
                    e.currentTarget?.setPointerCapture?.(e.nativeEvent?.pointerId);
                    setDragMode("resize");
                    setActiveHandle(h.name);
                    return;
                }
            }
        }

        const imgPt = screenToImageCoords(pt, viewport, layoutSize, imageDims);
        for (let i = boxes.length - 1; i >= 0; i--) {
            const b = boxes[i];
            if (imgPt.x >= b.x && imgPt.x <= b.x + b.width && imgPt.y >= b.y && imgPt.y <= b.y + b.height) {
                e.currentTarget?.setPointerCapture?.(e.nativeEvent?.pointerId);
                onSelectBox(b.id);
                setDragMode("move");
                setDragOffset({ x: imgPt.x - b.x, y: imgPt.y - b.y });
                return;
            }
        }

        if (isDrawingEnabled) {
            e.currentTarget?.setPointerCapture?.(e.nativeEvent?.pointerId);
            onSelectBox(null);
            setDragMode("draw");
            setDragStart(pt);
            setDrawingBox({ x: pt.x, y: pt.y, width: 0, height: 0 });
        } else if (viewport.zoom > MIN_OCCLUSION_ZOOM) {
            onSelectBox(null);
            e.currentTarget?.setPointerCapture?.(e.nativeEvent?.pointerId);
            setDragMode("pan");
            setPanOrigin({ x: pt.x, y: pt.y, panX: viewport.panX, panY: viewport.panY });
        } else {
            onSelectBox(null);
        }
    };

    const handlePointerMove = (e: any) => {
        if (!dragMode || layoutSize.width === 0 || layoutSize.height === 0) return;
        const pt = getLocalCoords(e);
        if (!pt) return;

        if (dragMode === "pan" && panOrigin) {
            const nextPan = clampPan(
                panOrigin.panX + (pt.x - panOrigin.x),
                panOrigin.panY + (pt.y - panOrigin.y),
                viewport.zoom,
                layoutSize
            );
            applyViewport({ ...viewport, panX: nextPan.panX, panY: nextPan.panY });
            return;
        }

        if (dragMode === "draw" && isDrawingEnabled && dragStart) {
            const x1 = Math.max(0, Math.min(layoutSize.width, dragStart.x));
            const y1 = Math.max(0, Math.min(layoutSize.height, dragStart.y));
            const x2 = Math.max(0, Math.min(layoutSize.width, pt.x));
            const y2 = Math.max(0, Math.min(layoutSize.height, pt.y));
            setDrawingBox({
                x: Math.min(x1, x2),
                y: Math.min(y1, y2),
                width: Math.abs(x2 - x1),
                height: Math.abs(y2 - y1),
            });
            return;
        }

        const imgPt = screenToImageCoords(pt, viewport, layoutSize, imageDims);

        if (dragMode === "move" && dragOffset && selectedBoxId) {
            const updated = boxes.map((box) => {
                if (box.id !== selectedBoxId) return box;
                return {
                    ...box,
                    x: Math.max(0, Math.min(effectiveWidth - box.width, imgPt.x - dragOffset.x)),
                    y: Math.max(0, Math.min(effectiveHeight - box.height, imgPt.y - dragOffset.y)),
                };
            });
            onBoxesChange?.(updated);
            return;
        }

        if (dragMode === "resize" && selectedBoxId && activeHandle) {
            const clampedX = Math.max(0, Math.min(effectiveWidth, imgPt.x));
            const clampedY = Math.max(0, Math.min(effectiveHeight, imgPt.y));
            const minImageSize = Math.max(8, 15 * (effectiveWidth / (layoutSize.width * viewport.zoom)));

            const updated = boxes.map((box) => {
                if (box.id !== selectedBoxId) return box;
                let bx = box.x;
                let by = box.y;
                let bw = box.width;
                let bh = box.height;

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

                return { ...box, x: bx, y: by, width: bw, height: bh };
            });
            onBoxesChange?.(updated);
        }
    };

    const handlePointerUp = (e?: any) => {
        try {
            e?.currentTarget?.releasePointerCapture?.(e?.nativeEvent?.pointerId);
        } catch {}

        if (
            dragMode === "draw" &&
            isDrawingEnabled &&
            drawingBox &&
            drawingBox.width >= 5 &&
            drawingBox.height >= 5 &&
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
            const x = Math.max(0, Math.min(effectiveWidth, topLeft.x));
            const y = Math.max(0, Math.min(effectiveHeight, topLeft.y));
            const width = Math.max(0, Math.min(effectiveWidth, bottomRight.x)) - x;
            const height = Math.max(0, Math.min(effectiveHeight, bottomRight.y)) - y;

            if (width >= 4 && height >= 4) {
                const newBox: OcclusionBox = {
                    id: Crypto.randomUUID(),
                    x,
                    y,
                    width,
                    height,
                };
                onBoxesChange?.([...boxes, newBox]);
                onSelectBox(newBox.id);
            }
        }
        setDragMode(null);
        setActiveHandle(null);
        setDragStart(null);
        setDragOffset(null);
        setPanOrigin(null);
        setDrawingBox(null);
    };

    const handlePointerLeave = (e: any) => {
        if (e?.currentTarget?.hasPointerCapture?.(e?.nativeEvent?.pointerId)) {
            return;
        }
        handlePointerUp(e);
    };

    const handleDoubleClick = (e: any) => {
        if (isDrawingEnabled || hasImageError || layoutSize.width === 0 || layoutSize.height === 0) return;
        const pt = getLocalCoords(e);
        if (!pt) return;
        const imgPt = screenToImageCoords(pt, viewport, layoutSize, imageDims);
        const hitBox = boxes.some(
            (b) => imgPt.x >= b.x && imgPt.x <= b.x + b.width && imgPt.y >= b.y && imgPt.y <= b.y + b.height
        );
        if (hitBox) return;

        if (viewport.zoom > MIN_OCCLUSION_ZOOM) {
            handleResetZoom();
        } else {
            applyViewport(zoomAroundPoint(viewport, 2, pt, layoutSize));
        }
    };

    const selectedBox = boxes.find((b) => b.id === selectedBoxId);
    const selectedScreenRect =
        selectedBox && layoutSize.width > 0 && layoutSize.height > 0
            ? imageToScreenRect(selectedBox, viewport, layoutSize, imageDims)
            : null;

    const scaledStyle =
        layoutSize.width > 0 && layoutSize.height > 0
            ? {
                  position: "absolute" as const,
                  left: viewport.panX,
                  top: viewport.panY,
                  width: layoutSize.width * viewport.zoom,
                  height: layoutSize.height * viewport.zoom,
              }
            : StyleSheet.absoluteFill;

    const cursorType =
        isPanMode && viewport.zoom > MIN_OCCLUSION_ZOOM
            ? dragMode === "pan"
                ? "grabbing"
                : "grab"
            : isDrawingEnabled
            ? "crosshair"
            : viewport.zoom > MIN_OCCLUSION_ZOOM
            ? dragMode === "pan"
                ? "grabbing"
                : "grab"
            : "default";

    const viewProps: any = {
        onPointerDown: handlePointerDown,
        onPointerMove: handlePointerMove,
        onPointerUp: handlePointerUp,
        onPointerCancel: handlePointerUp,
        onPointerLeave: handlePointerLeave,
        onDoubleClick: handleDoubleClick,
    };

    return (
        <View className="w-full">
            <View className="flex-row flex-wrap items-center justify-between mb-2 bg-gray-100 dark:bg-gray-800/90 px-2.5 py-2 rounded-xl border border-gray-200 dark:border-gray-700 gap-2">
                <View className="flex-row items-center gap-1.5">
                    <TouchableOpacity
                        onPress={() => handleStepZoom(-ZOOM_BUTTON_STEP)}
                        disabled={viewport.zoom <= MIN_OCCLUSION_ZOOM}
                        accessibilityRole="button"
                        accessibilityLabel={t("image_occlusion.a11y_zoom_out")}
                        className={`w-9 h-9 rounded-lg items-center justify-center bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 ${
                            viewport.zoom <= MIN_OCCLUSION_ZOOM ? "opacity-40" : ""
                        }`}
                    >
                        <MaterialIcons name="remove" size={18} color={iconColor} />
                    </TouchableOpacity>
                    <TouchableOpacity
                        onPress={handleResetZoom}
                        disabled={viewport.zoom <= MIN_OCCLUSION_ZOOM}
                        accessibilityRole="button"
                        accessibilityLabel={t("image_occlusion.a11y_reset_zoom")}
                        className="px-2.5 h-9 rounded-lg items-center justify-center bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700"
                    >
                        <Text className="text-xs font-bold text-gray-800 dark:text-gray-100">
                            {Math.round(viewport.zoom * 100)}%
                        </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        onPress={() => handleStepZoom(ZOOM_BUTTON_STEP)}
                        disabled={viewport.zoom >= MAX_OCCLUSION_ZOOM}
                        accessibilityRole="button"
                        accessibilityLabel={t("image_occlusion.a11y_zoom_in")}
                        className={`w-9 h-9 rounded-lg items-center justify-center bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 ${
                            viewport.zoom >= MAX_OCCLUSION_ZOOM ? "opacity-40" : ""
                        }`}
                    >
                        <MaterialIcons name="add" size={18} color={iconColor} />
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
                                className={`flex-row items-center px-2.5 h-9 rounded-lg border ${
                                    isPanMode
                                        ? "bg-primary-600 dark:bg-primary-500 border-primary-600"
                                        : "bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-700"
                                }`}
                            >
                                <MaterialIcons
                                    name="pan-tool"
                                    size={15}
                                    color={isPanMode ? "#ffffff" : iconColor}
                                />
                                <Text
                                    className={`text-xs font-bold ml-1 ${
                                        isPanMode ? "text-white" : "text-gray-700 dark:text-gray-200"
                                    }`}
                                >
                                    {t("image_occlusion.pan_mode")}
                                </Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                onPress={handleResetZoom}
                                accessibilityRole="button"
                                accessibilityLabel={t("image_occlusion.a11y_reset_zoom")}
                                className="flex-row items-center px-2.5 h-9 rounded-lg bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700"
                            >
                                <MaterialIcons name="close-fullscreen" size={15} color={iconColor} />
                                <Text className="text-xs font-bold ml-1 text-gray-700 dark:text-gray-200">
                                    {t("image_occlusion.reset_zoom")}
                                </Text>
                            </TouchableOpacity>
                        </>
                    )}
                </View>
            </View>

            <View
                ref={containerRef}
                onLayout={onLayout}
                {...viewProps}
                style={[styles.container, { aspectRatio, cursor: cursorType as any }]}
            >
                <View pointerEvents="none" style={scaledStyle}>
                    {!hasImageError && normalizedUri ? (
                        <Image
                            source={{ uri: normalizedUri }}
                            style={StyleSheet.absoluteFill}
                            resizeMode="contain"
                            onLoad={(e) => {
                                const src = (e as any)?.nativeEvent?.source;
                                const loadedW = src?.width || (e as any)?.nativeEvent?.width || 0;
                                const loadedH = src?.height || (e as any)?.nativeEvent?.height || 0;
                                if (loadedW > 0 && loadedH > 0) {
                                    setNaturalDims((prev) =>
                                        prev.width !== loadedW || prev.height !== loadedH
                                            ? { width: loadedW, height: loadedH }
                                            : prev
                                    );
                                }
                            }}
                            onError={() => setHasImageError(true)}
                        />
                    ) : (
                        <View style={StyleSheet.absoluteFill} className="items-center justify-center px-6 bg-gray-900">
                            <MaterialIcons name="image" size={36} color="#9CA3AF" />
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
                                            fill={isSelected ? "rgba(239, 68, 68, 0.35)" : "rgba(234, 179, 8, 0.72)"}
                                            stroke={isSelected ? "#ef4444" : "#ca8a04"}
                                            strokeWidth={String(Math.max(1, 3 / viewport.zoom))}
                                        />
                                    );
                                })}
                            </Svg>
                        </View>
                    )}
                </View>

                {!hasImageError && selectedScreenRect && (
                    <View style={StyleSheet.absoluteFill} pointerEvents="none">
                        {[
                            { key: "tl", left: selectedScreenRect.x - 6, top: selectedScreenRect.y - 6 },
                            {
                                key: "tr",
                                left: selectedScreenRect.x + selectedScreenRect.width - 6,
                                top: selectedScreenRect.y - 6,
                            },
                            {
                                key: "bl",
                                left: selectedScreenRect.x - 6,
                                top: selectedScreenRect.y + selectedScreenRect.height - 6,
                            },
                            {
                                key: "br",
                                left: selectedScreenRect.x + selectedScreenRect.width - 6,
                                top: selectedScreenRect.y + selectedScreenRect.height - 6,
                            },
                        ].map((corner) => (
                            <View
                                key={corner.key}
                                style={{
                                    position: "absolute",
                                    left: corner.left,
                                    top: corner.top,
                                    width: 12,
                                    height: 12,
                                    borderRadius: 3,
                                    backgroundColor: "#ef4444",
                                    borderWidth: 2,
                                    borderColor: "#ffffff",
                                }}
                            />
                        ))}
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
