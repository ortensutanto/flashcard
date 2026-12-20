import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
    View,
    Text,
    Image,
    StyleSheet,
    LayoutChangeEvent,
    TouchableOpacity,
    Platform,
    GestureResponderEvent,
} from "react-native";
import Svg, { Polygon, Rect } from "react-native-svg";
import { EnrichedMarkdownText } from "react-native-enriched-markdown";
import { useColorScheme } from "nativewind";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { QnaPayload, ClozePayload, ImageOcclusionPayload } from "../types";
import { getMarkdownThemeStyle, palette } from "../constants/theme";
import { useAppSettings } from "../db/helpers/app-settings-context";
import {
    getWebImageDimensions,
    isUnreachableLocalImageUriOnWeb,
    normalizeImageUri,
    scaleOcclusionBoxes
} from "../utils/imageOcclusion";
import {
    clampPan,
    clampZoom,
    IDENTITY_VIEWPORT,
    MAX_OCCLUSION_ZOOM,
    MIN_OCCLUSION_ZOOM,
    ViewportTransform,
    ZOOM_BUTTON_STEP,
    zoomAroundPoint,
} from "../utils/imageOcclusionZoom";

export const QnaCardView = ({ payload, showAnswer }: { payload: QnaPayload; showAnswer: boolean }) => {
    const { colorScheme } = useColorScheme();
    const isDark = colorScheme === "dark";
    const mode = isDark ? "dark" : "light";
    const ruleColor = palette.border[mode];

    const markdownStyle = useMemo(() => getMarkdownThemeStyle(isDark, 20, "center"), [isDark]);

    return (
        <View className="w-full">
            <EnrichedMarkdownText flavor="github" markdown={payload.front || ""} markdownStyle={markdownStyle} />

            {showAnswer && (
                <View className="w-full mt-8">
                    <View style={{ height: 1, width: "100%", backgroundColor: ruleColor }} />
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
    const { colorScheme } = useColorScheme();
    const stageMode = colorScheme === "dark" ? "dark" : "light";
    const stageBg = palette.control.fill[stageMode];
    const stageTitle = palette.text.primary[stageMode];
    const stageBody = palette.text.secondary[stageMode];
    const zoomIconColor = stageMode === "dark" ? palette.primary.dark : palette.primary.default;
    const warningColor = palette.warning[stageMode];
    const dangerColor = palette.danger[stageMode];
    const successColor = palette.success[stageMode];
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

    const outerContainerRef = useRef<any>(null);
    const zoomContainerRef = useRef<any>(null);
    const [viewport, setViewport] = useState<ViewportTransform>(IDENTITY_VIEWPORT);
    const viewportRef = useRef<ViewportTransform>(IDENTITY_VIEWPORT);
    const [boxLayout, setBoxLayout] = useState<{ width: number; height: number }>({ width: 0, height: 0 });
    const boxLayoutRef = useRef(boxLayout);
    boxLayoutRef.current = boxLayout;
    const [isPanning, setIsPanning] = useState(false);

    const lastTapRef = useRef<{ time: number; x: number; y: number } | null>(null);
    const panOriginRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
    const pinchRef = useRef<{
        initialDistance: number;
        initialMid: { x: number; y: number };
        initialTransform: ViewportTransform;
    } | null>(null);

    const applyViewport = useCallback((next: ViewportTransform) => {
        viewportRef.current = next;
        setViewport(next);
    }, []);

    useEffect(() => {
        applyViewport(IDENTITY_VIEWPORT);
        panOriginRef.current = null;
        pinchRef.current = null;
        lastTapRef.current = null;
        setIsPanning(false);
    }, [normalizedUri, activeIdx, applyViewport]);

    useEffect(() => {
        setHasImageError(!normalizedUri || isUnreachableLocalImageUriOnWeb(normalizedUri));
        setNaturalDims({
            width: payload?.imageWidth || 0,
            height: payload?.imageHeight || 0
        });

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
    }, [normalizedUri, payload?.imageWidth, payload?.imageHeight]);

    useEffect(() => {
        if (Platform.OS !== "web" || hasImageError) return;
        const el = zoomContainerRef.current as HTMLElement | null;
        if (!el || typeof el.addEventListener !== "function") return;

        const handleWheel = (e: WheelEvent) => {
            const current = viewportRef.current;
            const size = boxLayoutRef.current;
            if (size.width <= 0 || size.height <= 0) return;
            if (!(e.ctrlKey || e.metaKey || current.zoom > MIN_OCCLUSION_ZOOM)) return;

            e.preventDefault();
            const rect = el.getBoundingClientRect();
            const focal = {
                x: e.clientX - rect.left,
                y: e.clientY - rect.top
            };
            const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
            applyViewport(zoomAroundPoint(current, current.zoom * factor, focal, size));
        };

        el.addEventListener("wheel", handleWheel, { passive: false });
        return () => {
            el.removeEventListener("wheel", handleWheel);
        };
    }, [applyViewport, hasImageError, normalizedUri]);

    useEffect(() => {
        if (Platform.OS !== "web" || typeof ResizeObserver === "undefined") return;
        const outerEl = outerContainerRef.current as HTMLElement | null;
        if (!outerEl) return;

        const measureOuter = () => {
            const rect = outerEl.getBoundingClientRect();
            const width = Math.floor(rect.width);
            const height = Math.floor(rect.height);
            if (width > 0 && height > 0) {
                setContainerDims((prev) =>
                    Math.abs(prev.width - width) > 1 || Math.abs(prev.height - height) > 1
                        ? { width, height }
                        : prev
                );
            }
        };

        measureOuter();
        const ro = new ResizeObserver(() => measureOuter());
        ro.observe(outerEl);
        return () => ro.disconnect();
    }, [normalizedUri, showAnswer]);

    const rawBoxes = useMemo(
        () => (Array.isArray(payload?.boxes) ? payload.boxes : []),
        [payload?.boxes]
    );

    const payloadWidth = payload?.imageWidth && payload.imageWidth > 0 ? payload.imageWidth : 0;
    const payloadHeight = payload?.imageHeight && payload.imageHeight > 0 ? payload.imageHeight : 0;
    const loadedWidth = naturalDims.width > 0 ? naturalDims.width : 0;
    const loadedHeight = naturalDims.height > 0 ? naturalDims.height : 0;

    const effectiveWidth = loadedWidth || payloadWidth || 800;
    const effectiveHeight = loadedHeight || payloadHeight || 600;
    const aspectRatio = effectiveWidth > 0 && effectiveHeight > 0 ? effectiveWidth / effectiveHeight : 4 / 3;

    const boxes = useMemo(() => {
        if (
            payloadWidth > 0 &&
            payloadHeight > 0 &&
            loadedWidth > 0 &&
            loadedHeight > 0 &&
            (Math.abs(payloadWidth - loadedWidth) > 1 || Math.abs(payloadHeight - loadedHeight) > 1)
        ) {
            return scaleOcclusionBoxes(rawBoxes, payloadWidth, payloadHeight, loadedWidth, loadedHeight);
        }
        return rawBoxes;
    }, [rawBoxes, payloadWidth, payloadHeight, loadedWidth, loadedHeight]);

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

    const handleFittedBoxLayout = (e: LayoutChangeEvent) => {
        const { width, height } = e.nativeEvent.layout;
        if (width > 0 && height > 0) {
            setBoxLayout((prev) =>
                Math.abs(prev.width - width) > 1 || Math.abs(prev.height - height) > 1
                    ? { width, height }
                    : prev
            );
            boxLayoutRef.current = { width, height };
            const current = viewportRef.current;
            if (current.zoom > MIN_OCCLUSION_ZOOM) {
                const clamped = clampPan(current.panX, current.panY, current.zoom, { width, height });
                if (clamped.panX !== current.panX || clamped.panY !== current.panY) {
                    applyViewport({ ...current, panX: clamped.panX, panY: clamped.panY });
                }
            }
        }
    };

    const fittedBoxStyle = useMemo(() => {
        if (containerDims.width > 0 && containerDims.height > 0) {
            const availW = Math.max(1, Math.floor(containerDims.width));
            const availH = Math.max(1, Math.floor(containerDims.height));
            let w = availW;
            let h = w / aspectRatio;
            if (h > availH) {
                h = availH;
                w = h * aspectRatio;
            }
            return {
                width: Math.max(1, Math.floor(w)),
                height: Math.max(1, Math.floor(h)),
                maxWidth: "100%" as const,
                maxHeight: "100%" as const
            };
        }
        return {
            width: "100%" as const,
            height: "100%" as const,
            maxWidth: "100%" as const,
            maxHeight: "100%" as const
        };
    }, [containerDims.width, containerDims.height, aspectRatio]);

    const stepViewerZoom = (delta: number) => {
        const size = boxLayoutRef.current;
        if (size.width <= 0 || size.height <= 0) return;
        const center = { x: size.width / 2, y: size.height / 2 };
        applyViewport(zoomAroundPoint(viewportRef.current, viewportRef.current.zoom + delta, center, size));
    };

    const checkAndToggleDoubleTap = (pt: { x: number; y: number }): boolean => {
        const now = Date.now();
        const prev = lastTapRef.current;
        if (prev && now - prev.time < 300 && Math.hypot(pt.x - prev.x, pt.y - prev.y) < 24) {
            lastTapRef.current = null;
            const size = boxLayoutRef.current;
            if (viewportRef.current.zoom > MIN_OCCLUSION_ZOOM) {
                applyViewport(IDENTITY_VIEWPORT);
            } else if (size.width > 0 && size.height > 0) {
                applyViewport(zoomAroundPoint(viewportRef.current, 2.2, pt, size));
            }
            return true;
        }
        lastTapRef.current = { time: now, x: pt.x, y: pt.y };
        return false;
    };

    const getWebLocalCoords = (e: any): { x: number; y: number } | null => {
        const native = e?.nativeEvent;
        if (!native) return null;
        const target = e?.currentTarget as HTMLElement | undefined;
        if (typeof native.clientX === "number" && typeof native.clientY === "number" && target?.getBoundingClientRect) {
            const rect = target.getBoundingClientRect();
            return { x: native.clientX - rect.left, y: native.clientY - rect.top };
        }
        if (typeof native.offsetX === "number" && typeof native.offsetY === "number") {
            return { x: native.offsetX, y: native.offsetY };
        }
        return null;
    };

    const handleWebPointerDown = (e: any) => {
        if (hasImageError) return;
        const pt = getWebLocalCoords(e);
        if (!pt) return;
        if (checkAndToggleDoubleTap(pt)) return;
        if (viewportRef.current.zoom > MIN_OCCLUSION_ZOOM) {
            e.currentTarget?.setPointerCapture?.(e.nativeEvent?.pointerId);
            panOriginRef.current = {
                x: pt.x,
                y: pt.y,
                panX: viewportRef.current.panX,
                panY: viewportRef.current.panY
            };
            setIsPanning(true);
        }
    };

    const handleWebPointerMove = (e: any) => {
        if (!panOriginRef.current || viewportRef.current.zoom <= MIN_OCCLUSION_ZOOM) return;
        const pt = getWebLocalCoords(e);
        if (!pt) return;
        const size = boxLayoutRef.current;
        const clamped = clampPan(
            panOriginRef.current.panX + (pt.x - panOriginRef.current.x),
            panOriginRef.current.panY + (pt.y - panOriginRef.current.y),
            viewportRef.current.zoom,
            size
        );
        applyViewport({ ...viewportRef.current, panX: clamped.panX, panY: clamped.panY });
    };

    const handleWebPointerEnd = (e?: any) => {
        try {
            e?.currentTarget?.releasePointerCapture?.(e?.nativeEvent?.pointerId);
        } catch {}
        panOriginRef.current = null;
        setIsPanning(false);
    };

    const handleWebPointerLeave = (e: any) => {
        if (e?.currentTarget?.hasPointerCapture?.(e?.nativeEvent?.pointerId)) {
            return;
        }
        handleWebPointerEnd(e);
    };

    const getTouchMetrics = (touches: GestureResponderEvent["nativeEvent"]["touches"]) => {
        const t0 = touches[0];
        const t1 = touches[1];
        const distance = Math.hypot(t1.locationX - t0.locationX, t1.locationY - t0.locationY);
        const mid = {
            x: (t0.locationX + t1.locationX) / 2,
            y: (t0.locationY + t1.locationY) / 2
        };
        return { distance: Math.max(1, distance), mid };
    };

    const handleNativeTouchStart = (event: GestureResponderEvent) => {
        if (hasImageError) return;
        const touches = event.nativeEvent.touches;
        if (touches && touches.length >= 2) {
            const { distance, mid } = getTouchMetrics(touches);
            pinchRef.current = {
                initialDistance: distance,
                initialMid: mid,
                initialTransform: viewportRef.current
            };
            panOriginRef.current = null;
            lastTapRef.current = null;
            setIsPanning(false);
            return;
        }

        const { locationX, locationY } = event.nativeEvent;
        if (checkAndToggleDoubleTap({ x: locationX, y: locationY })) return;
        if (viewportRef.current.zoom > MIN_OCCLUSION_ZOOM) {
            panOriginRef.current = {
                x: locationX,
                y: locationY,
                panX: viewportRef.current.panX,
                panY: viewportRef.current.panY
            };
            setIsPanning(true);
        }
    };

    const handleNativeTouchMove = (event: GestureResponderEvent) => {
        const touches = event.nativeEvent.touches;
        const size = boxLayoutRef.current;
        if (size.width <= 0 || size.height <= 0) return;

        if (pinchRef.current || (touches && touches.length >= 2)) {
            if (!touches || touches.length < 2) {
                pinchRef.current = null;
                return;
            }
            const { distance, mid } = getTouchMetrics(touches);
            if (!pinchRef.current) {
                pinchRef.current = {
                    initialDistance: distance,
                    initialMid: mid,
                    initialTransform: viewportRef.current
                };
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
            const clamped = clampPan(
                mid.x - unzoomedX * nextZoom,
                mid.y - unzoomedY * nextZoom,
                nextZoom,
                size
            );
            applyViewport({ zoom: nextZoom, panX: clamped.panX, panY: clamped.panY });
            return;
        }

        if (panOriginRef.current && viewportRef.current.zoom > MIN_OCCLUSION_ZOOM) {
            const { locationX, locationY } = event.nativeEvent;
            const clamped = clampPan(
                panOriginRef.current.panX + (locationX - panOriginRef.current.x),
                panOriginRef.current.panY + (locationY - panOriginRef.current.y),
                viewportRef.current.zoom,
                size
            );
            applyViewport({ ...viewportRef.current, panX: clamped.panX, panY: clamped.panY });
        }
    };

    const handleNativeTouchEnd = () => {
        pinchRef.current = null;
        panOriginRef.current = null;
        setIsPanning(false);
    };

    const gestureProps: any =
        Platform.OS === "web"
            ? {
                  onPointerDown: handleWebPointerDown,
                  onPointerMove: handleWebPointerMove,
                  onPointerUp: handleWebPointerEnd,
                  onPointerCancel: handleWebPointerEnd,
                  onPointerLeave: handleWebPointerLeave
              }
            : {
                  onTouchStart: handleNativeTouchStart,
                  onTouchMove: handleNativeTouchMove,
                  onTouchEnd: handleNativeTouchEnd,
                  onTouchCancel: handleNativeTouchEnd
              };

    const scaledContentStyle =
        boxLayout.width > 0 && boxLayout.height > 0
            ? {
                  position: "absolute" as const,
                  left: viewport.panX,
                  top: viewport.panY,
                  width: boxLayout.width * viewport.zoom,
                  height: boxLayout.height * viewport.zoom
              }
            : StyleSheet.absoluteFill;

    return (
        <View
            ref={outerContainerRef}
            onLayout={handleContainerLayout}
            className="flex-1 min-h-0 min-w-0 w-full justify-center items-center overflow-hidden"
        >
            <View
                ref={zoomContainerRef}
                onLayout={handleFittedBoxLayout}
                style={[
                    fittedBoxStyle,
                    { backgroundColor: "#000", borderRadius: palette.control.radius, overflow: "hidden" },
                    Platform.OS === "web" && !hasImageError
                        ? ({
                              cursor:
                                  viewport.zoom > MIN_OCCLUSION_ZOOM
                                      ? isPanning
                                          ? "grabbing"
                                          : "grab"
                                      : "default",
                              userSelect: "none"
                          } as any)
                        : null
                ]}
                className="relative"
            >
                <View style={StyleSheet.absoluteFill} {...gestureProps}>
                    <View pointerEvents="none" style={scaledContentStyle}>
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
                            <View
                                style={[StyleSheet.absoluteFill, { backgroundColor: stageBg }]}
                                className="items-center justify-center px-6"
                            >
                                <MaterialIcons name="image" size={36} color={stageBody} />
                                <Text style={{ color: stageTitle }} className="font-medium text-base mt-3 text-center">
                                    {t("create_card.image_unavailable_title")}
                                </Text>
                                <Text style={{ color: stageBody }} className="text-xs mt-1.5 text-center leading-relaxed">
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

                                        let boxFill: string = warningColor;
                                        let boxStroke: string = warningColor;

                                        if (isQuestioned) {
                                            if (showAnswer) {
                                                boxFill = `${successColor}4D`;
                                                boxStroke = successColor;
                                            } else {
                                                boxFill = dangerColor;
                                                boxStroke = dangerColor;
                                            }
                                        }

                                        const strokeW = String(Math.max(1.5, 3.5 / viewport.zoom));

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
                                                    strokeWidth={strokeW}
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
                                                    strokeWidth={strokeW}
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

                {!hasImageError && (
                    <View
                        pointerEvents="box-none"
                        style={{ position: "absolute", right: 8, bottom: 8, zIndex: 10 }}
                    >
                        <View
                            style={{
                                flexDirection: "row",
                                alignItems: "center",
                                backgroundColor: palette.control.fill[stageMode],
                                borderRadius: palette.control.radius,
                                paddingHorizontal: 2,
                                ...palette.control.shadow[stageMode].chip
                            }}
                        >
                            <TouchableOpacity
                                onPress={() => stepViewerZoom(-ZOOM_BUTTON_STEP)}
                                disabled={viewport.zoom <= MIN_OCCLUSION_ZOOM}
                                accessibilityRole="button"
                                accessibilityState={{ disabled: viewport.zoom <= MIN_OCCLUSION_ZOOM }}
                                accessibilityLabel={t("image_occlusion.a11y_zoom_out")}
                                style={{ width: 38, height: 38, alignItems: "center", justifyContent: "center" }}
                                activeOpacity={0.6}
                            >
                                <MaterialIcons
                                    name="remove"
                                    size={16}
                                    color={viewport.zoom <= MIN_OCCLUSION_ZOOM ? palette.text.muted[stageMode] : zoomIconColor}
                                />
                            </TouchableOpacity>
                            <TouchableOpacity
                                onPress={() => applyViewport(IDENTITY_VIEWPORT)}
                                disabled={viewport.zoom <= MIN_OCCLUSION_ZOOM}
                                accessibilityRole="button"
                                accessibilityState={{ disabled: viewport.zoom <= MIN_OCCLUSION_ZOOM }}
                                accessibilityLabel={t("image_occlusion.a11y_reset_zoom")}
                                style={{ minWidth: 56, height: 38, alignItems: "center", justifyContent: "center" }}
                                activeOpacity={0.6}
                            >
                                <Text
                                    style={{ color: viewport.zoom <= MIN_OCCLUSION_ZOOM ? palette.text.muted[stageMode] : stageTitle }}
                                    className="text-xs font-medium"
                                >
                                    {Math.round(viewport.zoom * 100)}%
                                </Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                onPress={() => stepViewerZoom(ZOOM_BUTTON_STEP)}
                                disabled={viewport.zoom >= MAX_OCCLUSION_ZOOM}
                                accessibilityRole="button"
                                accessibilityState={{ disabled: viewport.zoom >= MAX_OCCLUSION_ZOOM }}
                                accessibilityLabel={t("image_occlusion.a11y_zoom_in")}
                                style={{ width: 38, height: 38, alignItems: "center", justifyContent: "center" }}
                                activeOpacity={0.6}
                            >
                                <MaterialIcons
                                    name="add"
                                    size={16}
                                    color={viewport.zoom >= MAX_OCCLUSION_ZOOM ? palette.text.muted[stageMode] : zoomIconColor}
                                />
                            </TouchableOpacity>
                        </View>
                    </View>
                )}
            </View>
        </View>
    );
};
