import React, { useEffect, useRef, useState } from "react";
import Animated, {
    Easing,
    useAnimatedStyle,
    useSharedValue,
    withTiming
} from "react-native-reanimated";
import {
    View,
    Text,
    BackHandler,
    TouchableOpacity,
    ScrollView,
    Pressable,
    useWindowDimensions
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColorScheme } from "nativewind";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import Svg, { Path, Rect } from "react-native-svg";
import { useAppSettings } from "../db/helpers/app-settings-context";
import { SupportedLanguage } from "../db/helpers/i18n";
import { controlTokens } from "../constants/theme";
import { LanguageSwitcherHost, LanguageSwitcherPill } from "./LanguageSwitcherPill";

export type IconName = React.ComponentProps<typeof MaterialIcons>["name"];

export interface SpotlightStepItem {
    id: string;
    targetRef?: React.RefObject<View | null>;
    padding?: number;
    radius?: number;
    /**
     * How long the screen needs to bring this target into view before it can be
     * measured. Steps that live inside a scrolling list set this so the frame
     * waits for the scroll instead of flashing at the old position.
     */
    settleDelay?: number;
    icon: IconName;
    title: string;
    description: string;
    badge?: string;
    chips?: { icon: IconName; label: string }[];
}

export interface SpotlightOverlayProps {
    visible: boolean;
    steps: SpotlightStepItem[];
    onClose: () => void;
    onLanguageChange?: (lang: SupportedLanguage) => void;
    onStepChange?: (stepIndex: number) => void;
    primaryFinalCta?: {
        label: string;
        icon?: IconName;
        onPress: () => void;
    };
}

interface TargetRect {
    x: number;
    y: number;
    width: number;
    height: number;
}

/**
 * A target can sit partly or wholly outside the viewport once the tour scrolls.
 * Clamping keeps the ring on the part you can actually see, and a target that is
 * fully off screen reports null so the tooltip centres instead of pointing at
 * nothing.
 */
function sameRect(a: TargetRect | null, b: TargetRect | null): boolean {
    if (a === null || b === null) return a === b;
    const close = (x: number, y: number) => Math.abs(x - y) < 1;
    return close(a.x, b.x) && close(a.y, b.y) && close(a.width, b.width) && close(a.height, b.height);
}

function clampToViewport(rect: TargetRect, width: number, height: number): TargetRect | null {
    const left = Math.max(0, rect.x);
    const top = Math.max(0, rect.y);
    const right = Math.min(width, rect.x + rect.width);
    const bottom = Math.min(height, rect.y + rect.height);
    const clampedWidth = right - left;
    const clampedHeight = bottom - top;
    if (clampedWidth <= 0 || clampedHeight <= 0) return null;
    return { x: left, y: top, width: clampedWidth, height: clampedHeight };
}

function measureTargetNode(node: View | null): Promise<TargetRect | null> {
    if (!node) return Promise.resolve(null);

    return new Promise((resolve) => {
        const tryDomRect = (): TargetRect | null => {
            const webNode = node as unknown as { getBoundingClientRect?: () => DOMRect };
            if (typeof webNode.getBoundingClientRect === "function") {
                const domRect = webNode.getBoundingClientRect();
                if (domRect && domRect.width > 0 && domRect.height > 0) {
                    return {
                        x: domRect.left,
                        y: domRect.top,
                        width: domRect.width,
                        height: domRect.height
                    };
                }
            }
            return null;
        };

        if (typeof node.measureInWindow === "function") {
            node.measureInWindow((x, y, width, height) => {
                if (width > 0 && height > 0 && Number.isFinite(x) && Number.isFinite(y)) {
                    resolve({ x, y, width, height });
                } else {
                    resolve(tryDomRect());
                }
            });
            return;
        }

        resolve(tryDomRect());
    });
}

export const SpotlightOverlay: React.FC<SpotlightOverlayProps> = ({
    visible,
    steps,
    onClose,
    onLanguageChange,
    onStepChange,
    primaryFinalCta
}) => {
    const { t } = useAppSettings();
    const { colorScheme } = useColorScheme();
    const isDark = colorScheme === "dark";
    const { width: windowWidth, height: windowHeight } = useWindowDimensions();
    const insets = useSafeAreaInsets();

    const [step, setStep] = useState(0);
    const [rect, setRect] = useState<TargetRect | null>(null);
    // The stage is this overlay's own root. Targets are measured in the same
    // space as the stage and then expressed relative to it, so no window
    // origin, status bar or modal offset can shift the frame.
    const stageRef = useRef<View>(null);
    const [stage, setStage] = useState({ width: windowWidth, height: windowHeight });
    const onStepChangeRef = useRef(onStepChange);

    // The frame fades as one; its shape is drawn from the measured rect, so the
    // highlight is literally the target's own rounded rect rather than a box
    // drawn near it.
    const frameOpacity = useSharedValue(0);
    const tooltipOpacity = useSharedValue(0);
    const tooltipOffset = useSharedValue(10);

    useEffect(() => {
        onStepChangeRef.current = onStepChange;
    }, [onStepChange]);

    useEffect(() => {
        if (visible) {
            setStep(0);
        } else {
            setRect(null);
            frameOpacity.value = 0;
            tooltipOpacity.value = 0;
        }
    }, [visible, frameOpacity, tooltipOpacity]);

    useEffect(() => {
        if (visible) {
            onStepChangeRef.current?.(step);
        }
    }, [visible, step]);

    // The overlay is part of the screen rather than a modal, so it has to
    // claim the Android back button itself.
    useEffect(() => {
        if (!visible) return;
        const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
            onClose();
            return true;
        });
        return () => subscription.remove();
    }, [visible, onClose]);

    const currentStep = steps[step] ?? steps[0];
    const targetRef = currentStep?.targetRef;
    const stepRadius = currentStep?.radius ?? 5;
    const settleDelay = currentStep?.settleDelay ?? 0;

    /**
     * Measurement loop. The screen gets a beat to scroll the target into view,
     * then the loop keeps reading while layout settles. Nothing is drawn until
     * a position is known, so a step never flashes over the previous section —
     * the dim, ring and tooltip all appear where they belong, together.
     */
    useEffect(() => {
        if (!visible || !currentStep) return;

        let cancelled = false;
        let hasDrawn = false;
        let rect: TargetRect | null = null;
        if (settleDelay > 0) {
            frameOpacity.value = withTiming(0, { duration: 130 });
            tooltipOpacity.value = withTiming(0, { duration: 130 });
        }

        const measureAndApply = async (first: boolean) => {
            const node = targetRef?.current ?? null;
            const stageNode = stageRef.current;
            const stageRect = stageNode ? await measureTargetNode(stageNode) : null;
            const measured = node ? await measureTargetNode(node) : null;
            if (cancelled) return;

            const stageWidth = stageRect?.width ?? windowWidth;
            const stageHeight = stageRect?.height ?? windowHeight;
            setStage((prev) =>
                Math.abs(prev.width - stageWidth) < 1 && Math.abs(prev.height - stageHeight) < 1
                    ? prev
                    : { width: stageWidth, height: stageHeight }
            );

            const local = measured
                ? stageRect
                    ? {
                          x: measured.x - stageRect.x,
                          y: measured.y - stageRect.y,
                          width: measured.width,
                          height: measured.height
                      }
                    : measured
                : null;
            const next = local ? clampToViewport(local, stageWidth, stageHeight) : null;
            const reveal = first || !hasDrawn;
            hasDrawn = true;

            // The loop runs while the tour is open; only publish real movement
            // so a still screen does not re-render three times a second.
            if (!sameRect(rect, next)) {
                rect = next;
                setRect(next);
            }

            if (!next) {
                frameOpacity.value = withTiming(0, { duration: 140 });
                if (reveal) {
                    tooltipOpacity.value = withTiming(1, { duration: 220 });
                    tooltipOffset.value = withTiming(0, { duration: 220 });
                }
                return;
            }

            if (reveal) {
                frameOpacity.value = withTiming(1, { duration: 180 });
                tooltipOpacity.value = withTiming(1, { duration: 240 });
                tooltipOffset.value = withTiming(0, { duration: 240 });
            }
        };

        let settleTimer: ReturnType<typeof setTimeout> | null = null;
        if (settleDelay > 0) {
            settleTimer = setTimeout(() => {
                measureAndApply(true);
            }, settleDelay);
        } else {
            measureAndApply(true);
        }
        const interval = setInterval(() => {
            measureAndApply(false);
        }, 300);

        return () => {
            cancelled = true;
            if (settleTimer) clearTimeout(settleTimer);
            clearInterval(interval);
        };
    }, [
        visible,
        currentStep,
        targetRef,
        stepRadius,
        settleDelay,
        windowWidth,
        windowHeight,
        frameOpacity,
        tooltipOpacity,
        tooltipOffset
    ]);

    const frameFadeStyle = useAnimatedStyle(() => ({
        opacity: frameOpacity.value
    }));
    const tooltipAnimatedStyle = useAnimatedStyle(() => ({
        opacity: tooltipOpacity.value,
        transform: [{ translateY: tooltipOffset.value }]
    }));

    if (!visible || !currentStep) {
        return null;
    }

    const totalSteps = steps.length;
    const isLastStep = step === totalSteps - 1;
    const tokens = controlTokens(isDark);
    // Positions are stage-relative; the stage spans the whole window (it is
    // pulled under the system bars), so the safe margins have to add back the
    // insets it swallowed.
    const safeTop = insets.top + 12;
    const safeBottom = insets.bottom + 12;
    const stageWidth = stage.width;
    const stageHeight = stage.height;
    const tooltipWidth = Math.min(stageWidth - 32, 360);
    const padding = currentStep.padding ?? 6;

    const cutLeft = rect ? Math.max(0, rect.x - padding) : 0;
    const cutTop = rect ? Math.max(0, rect.y - padding) : 0;
    const cutRight = rect ? Math.min(stageWidth, rect.x + rect.width + padding) : 0;
    const cutBottom = rect ? Math.min(stageHeight, rect.y + rect.height + padding) : 0;
    const cutWidth = Math.max(0, cutRight - cutLeft);
    const cutHeight = Math.max(0, cutBottom - cutTop);
    const hasValidCutout = Boolean(rect && cutWidth > 0 && cutHeight > 0);

    const spaceAbove = hasValidCutout ? cutTop - safeTop : 0;
    const spaceBelow = hasValidCutout ? stageHeight - safeBottom - cutBottom : 0;
    const placeBelow = spaceBelow >= spaceAbove;
    const availableSpace = placeBelow ? spaceBelow : spaceAbove;
    const canAnchorToTarget = hasValidCutout && availableSpace >= 220;

    const maxTooltipHeight = canAnchorToTarget
        ? Math.max(200, availableSpace - 24)
        : Math.max(240, stageHeight - safeTop - safeBottom - 32);

    const targetCenterX = cutLeft + cutWidth / 2;
    const tooltipLeft = canAnchorToTarget
        ? Math.max(16, Math.min(stageWidth - tooltipWidth - 16, targetCenterX - tooltipWidth / 2))
        : Math.max(16, (stageWidth - tooltipWidth) / 2);

    const arrowLeft = Math.max(20, Math.min(tooltipWidth - 32, targetCenterX - tooltipLeft - 6));

    const tooltipPositionStyle = canAnchorToTarget
        ? placeBelow
            ? { position: "absolute" as const, left: tooltipLeft, top: cutBottom + 14, width: tooltipWidth }
            : { position: "absolute" as const, left: tooltipLeft, bottom: stageHeight - cutTop + 14, width: tooltipWidth }
        : { position: "relative" as const, width: tooltipWidth };

    const cardSurfaceColor = tokens.controlFill;
    const cutRadius = Math.round(
        stepRadius >= 999 ? Math.min(cutWidth, cutHeight) / 2 : stepRadius
    );

    const safeStageW = Math.max(1, stageWidth);
    const safeStageH = Math.max(1, stageHeight);
    const clampedRadius = Math.max(0, Math.min(cutRadius, cutWidth / 2, cutHeight / 2));

    let dimPathD = `M 0 0 H ${safeStageW} V ${safeStageH} H 0 Z`;
    if (hasValidCutout) {
        const x = cutLeft;
        const y = cutTop;
        const w = cutWidth;
        const h = cutHeight;
        const r = clampedRadius;
        dimPathD += ` M ${x + r} ${y} H ${x + w - r} A ${r} ${r} 0 0 1 ${x + w} ${y + r} V ${y + h - r} A ${r} ${r} 0 0 1 ${x + w - r} ${y + h} H ${x + r} A ${r} ${r} 0 0 1 ${x} ${y + h - r} V ${y + r} A ${r} ${r} 0 0 1 ${x + r} ${y} Z`;
    }

    return (
        <View
            ref={stageRef}
            collapsable={false}
            style={{
                position: "absolute",
                top: -insets.top,
                left: 0,
                right: 0,
                bottom: -insets.bottom,
                zIndex: 999
            }}
        >
            <LanguageSwitcherHost resetKey={`${visible}-${step}`}>
            <View className="flex-1 justify-center items-center">
                <Animated.View
                    pointerEvents="none"
                    style={[
                        { position: "absolute", top: 0, left: 0, right: 0, bottom: 0 },
                        frameFadeStyle
                    ]}
                >
                    <Svg width={safeStageW} height={safeStageH} style={{ flex: 1 }}>
                        <Path d={dimPathD} fill="rgba(0,0,0,0.65)" fillRule="evenodd" />
                        {hasValidCutout ? (
                            <Rect
                                x={cutLeft}
                                y={cutTop}
                                width={cutWidth}
                                height={cutHeight}
                                rx={clampedRadius}
                                ry={clampedRadius}
                                fill="none"
                                stroke={tokens.highlight}
                                strokeWidth={2}
                            />
                        ) : null}
                    </Svg>
                </Animated.View>

                {hasValidCutout ? (
                    <>
                        <Pressable
                            onPress={onClose}
                            accessibilityLabel={t("tutorial.a11y_close")}
                            style={{ position: "absolute", top: 0, left: 0, right: 0, height: cutTop }}
                        />
                        <Pressable
                            onPress={onClose}
                            accessibilityLabel={t("tutorial.a11y_close")}
                            style={{ position: "absolute", top: cutBottom, left: 0, right: 0, bottom: 0 }}
                        />
                        <Pressable
                            onPress={onClose}
                            accessibilityLabel={t("tutorial.a11y_close")}
                            style={{ position: "absolute", top: cutTop, left: 0, width: cutLeft, height: cutHeight }}
                        />
                        <Pressable
                            onPress={onClose}
                            accessibilityLabel={t("tutorial.a11y_close")}
                            style={{ position: "absolute", top: cutTop, left: cutRight, right: 0, height: cutHeight }}
                        />
                    </>
                ) : (
                    <Pressable
                        onPress={onClose}
                        accessibilityLabel={t("tutorial.a11y_close")}
                        className="absolute inset-0"
                    />
                )}

                <Animated.View
                    accessibilityViewIsModal
                    style={[
                        tooltipPositionStyle,
                        tooltipAnimatedStyle,
                        {
                            zIndex: 20,
                            shadowColor: "#2A2A20",
                            shadowOpacity: isDark ? 0.55 : 0.2,
                            shadowRadius: 28,
                            shadowOffset: { width: 0, height: 12 },
                            elevation: 20
                        }
                    ]}
                >
                    {canAnchorToTarget && (
                        <View
                            pointerEvents="none"
                            style={{
                                position: "absolute",
                                left: arrowLeft,
                                ...(placeBelow
                                    ? {
                                          top: -6
                                      }
                                    : {
                                          bottom: -6
                                      }),
                                width: 12,
                                height: 12,
                                transform: [{ rotate: "45deg" }],
                                backgroundColor: cardSurfaceColor,
                                zIndex: 2
                            }}
                        />
                    )}

                    <View
                        style={[
                            {
                                maxHeight: maxTooltipHeight,
                                backgroundColor: cardSurfaceColor,
                                borderRadius: tokens.controlRadius
                            },
                            tokens.controlShadow.card
                        ]}
                    >
                        <View
                            style={{ zIndex: 40 }}
                            className="px-4 pt-3.5 pb-2.5 flex-row items-center justify-between gap-2"
                        >
                            <Text style={{ color: tokens.secondaryText }} className="text-xs font-medium">
                                {t("tutorial.step_counter")
                                    .replace("{current}", String(step + 1))
                                    .replace("{total}", String(totalSteps))}
                            </Text>

                            <View className="flex-row items-center gap-2">
                                <LanguageSwitcherPill onLanguageChange={onLanguageChange} />

                                <TouchableOpacity
                                    activeOpacity={0.6}
                                    onPress={onClose}
                                    hitSlop={8}
                                    accessibilityRole="button"
                                    accessibilityLabel={isLastStep ? t("tutorial.close") : t("tutorial.skip")}
                                    className="px-1.5 py-1 items-center justify-center"
                                >
                                    {isLastStep ? (
                                        <MaterialIcons name="close" size={20} color={tokens.primaryText} />
                                    ) : (
                                        <Text style={{ color: tokens.secondaryText }} className="text-xs font-medium">
                                            {t("tutorial.skip")}
                                        </Text>
                                    )}
                                </TouchableOpacity>
                            </View>
                        </View>

                        <View style={{ height: 1, backgroundColor: tokens.hairline }} />

                        <ScrollView
                            showsVerticalScrollIndicator={false}
                            bounces={false}
                            contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 14, paddingBottom: 14 }}
                        >
                            <View className="flex-row items-center gap-2.5">
                                <MaterialIcons name={currentStep.icon} size={20} color={tokens.highlight} />
                                <Text style={{ color: tokens.title }} className="text-base font-bold flex-1">
                                    {currentStep.title}
                                </Text>
                            </View>

                            <Text style={{ color: tokens.secondaryText }} className="text-sm mt-2.5">
                                {currentStep.description}
                            </Text>

                            {currentStep.badge ? (
                                <View
                                    style={{ backgroundColor: tokens.controlFillRaise, borderRadius: tokens.controlRadius }}
                                    className="mt-3 self-start flex-row items-center gap-1.5 px-3 py-2"
                                >
                                    <MaterialIcons name="auto-awesome" size={14} color={tokens.highlight} />
                                    <Text style={{ color: tokens.primaryText }} className="text-xs font-medium">
                                        {currentStep.badge}
                                    </Text>
                                </View>
                            ) : null}

                            {currentStep.chips && currentStep.chips.length > 0 ? (
                                <View className="mt-3 flex-row flex-wrap gap-2">
                                    {currentStep.chips.map((chip) => (
                                        <View
                                            key={chip.label}
                                            style={{ backgroundColor: tokens.controlFillRaise, borderRadius: tokens.controlRadius }}
                                            className="flex-row items-center gap-1.5 px-2.5 py-2"
                                        >
                                            <MaterialIcons name={chip.icon} size={13} color={tokens.secondaryText} />
                                            <Text style={{ color: tokens.primaryText }} className="text-xs font-medium">
                                                {chip.label}
                                            </Text>
                                        </View>
                                    ))}
                                </View>
                            ) : null}
                        </ScrollView>

                        <View style={{ height: 1, backgroundColor: tokens.hairline }} />

                        <View className="px-4 pt-3 pb-4">
                            <View className="flex-row items-center justify-center gap-2 mb-3">
                                {steps.map((s, idx) => {
                                    const isActive = idx === step;
                                    return (
                                        <TouchableOpacity
                                            key={s.id}
                                            activeOpacity={0.75}
                                            onPress={() => setStep(idx)}
                                            hitSlop={8}
                                            accessibilityRole="button"
                                            accessibilityState={{ selected: isActive }}
                                            accessibilityLabel={t("tutorial.a11y_step_dot")
                                                .replace("{current}", String(idx + 1))
                                                .replace("{total}", String(totalSteps))}
                                            style={{
                                                height: 8,
                                                borderRadius: 9999,
                                                width: isActive ? 24 : 8,
                                                backgroundColor: isActive ? tokens.highlight : tokens.controlFillRaise
                                            }}
                                        />
                                    );
                                })}
                            </View>

                            {isLastStep && primaryFinalCta ? (
                                <View>
                                    <TouchableOpacity
                                        activeOpacity={0.85}
                                        onPress={primaryFinalCta.onPress}
                                        accessibilityRole="button"
                                        style={{ backgroundColor: tokens.highlight, borderRadius: tokens.controlRadius }}
                                        className="py-3.5 flex-row items-center justify-center gap-2 mb-2.5"
                                    >
                                        <MaterialIcons
                                            name={primaryFinalCta.icon ?? "play-arrow"}
                                            size={16}
                                            color={tokens.highlightInk}
                                        />
                                        <Text style={{ color: tokens.highlightInk }} className="text-sm font-medium">
                                            {primaryFinalCta.label}
                                        </Text>
                                    </TouchableOpacity>

                                    <View className="flex-row gap-2.5">
                                        {step > 0 && (
                                            <TouchableOpacity
                                                activeOpacity={0.8}
                                                onPress={() => setStep((prev) => Math.max(0, prev - 1))}
                                                accessibilityRole="button"
                                                style={{ backgroundColor: tokens.controlFillRaise, borderRadius: tokens.controlRadius, flex: 1 }}
                                                className="py-3 flex-row items-center justify-center gap-1.5"
                                            >
                                                <MaterialIcons name="arrow-back" size={16} color={tokens.primaryText} />
                                                <Text style={{ color: tokens.primaryText }} className="text-sm font-medium">
                                                    {t("tutorial.back")}
                                                </Text>
                                            </TouchableOpacity>
                                        )}

                                        <TouchableOpacity
                                            activeOpacity={0.85}
                                            onPress={onClose}
                                            accessibilityRole="button"
                                            style={{ backgroundColor: tokens.controlFillRaise, borderRadius: tokens.controlRadius, flex: 1 }}
                                        className="py-3 flex-row items-center justify-center gap-1.5"
                                    >
                                        <Text style={{ color: tokens.primaryText }} className="text-sm font-medium">
                                            {t("tutorial.done")}
                                        </Text>
                                        </TouchableOpacity>
                                    </View>
                                </View>
                            ) : (
                                <View className="flex-row gap-2.5">
                                    {step > 0 && (
                                        <TouchableOpacity
                                            activeOpacity={0.8}
                                            onPress={() => setStep((prev) => Math.max(0, prev - 1))}
                                            accessibilityRole="button"
                                            style={{ backgroundColor: tokens.controlFillRaise, borderRadius: tokens.controlRadius, flex: 1 }}
                                            className="py-3 flex-row items-center justify-center gap-1.5"
                                        >
                                            <MaterialIcons name="arrow-back" size={16} color={tokens.primaryText} />
                                            <Text style={{ color: tokens.primaryText }} className="text-sm font-medium">
                                                {t("tutorial.back")}
                                            </Text>
                                        </TouchableOpacity>
                                    )}

                                    <TouchableOpacity
                                        activeOpacity={0.85}
                                        onPress={() => {
                                            if (isLastStep) {
                                                onClose();
                                            } else {
                                                setStep((prev) => Math.min(totalSteps - 1, prev + 1));
                                            }
                                        }}
                                        accessibilityRole="button"
                                        style={{ backgroundColor: tokens.highlight, borderRadius: tokens.controlRadius, flex: 1 }}
                                        className="py-3 flex-row items-center justify-center gap-1.5"
                                    >
                                        <Text style={{ color: tokens.highlightInk }} className="text-sm font-medium">
                                            {isLastStep ? t("tutorial.done") : t("tutorial.next")}
                                        </Text>
                                        <MaterialIcons
                                            name={isLastStep ? "check" : "arrow-forward"}
                                            size={16}
                                            color={tokens.highlightInk}
                                        />
                                    </TouchableOpacity>
                                </View>
                            )}
                        </View>
                    </View>
                </Animated.View>
            </View>
            </LanguageSwitcherHost>
        </View>
    );
};
