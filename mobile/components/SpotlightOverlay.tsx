import React, { useEffect, useRef, useState } from "react";
import {
    View,
    Text,
    Modal,
    TouchableOpacity,
    ScrollView,
    Pressable,
    useWindowDimensions
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColorScheme } from "nativewind";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { useAppSettings } from "../db/helpers/app-settings-context";
import { SupportedLanguage } from "../db/helpers/i18n";
import { LanguageSwitcherHost, LanguageSwitcherPill } from "./LanguageSwitcherPill";

export type IconName = React.ComponentProps<typeof MaterialIcons>["name"];

export interface SpotlightStepItem {
    id: string;
    targetRef?: React.RefObject<View | null>;
    padding?: number;
    radius?: number;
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
    const onStepChangeRef = useRef(onStepChange);

    useEffect(() => {
        onStepChangeRef.current = onStepChange;
    }, [onStepChange]);

    useEffect(() => {
        if (visible) {
            setStep(0);
        } else {
            setRect(null);
        }
    }, [visible]);

    useEffect(() => {
        if (visible) {
            onStepChangeRef.current?.(step);
        }
    }, [visible, step]);

    const currentStep = steps[step] ?? steps[0];
    const targetRef = currentStep?.targetRef;

    useEffect(() => {
        if (!visible || !currentStep) return;

        let cancelled = false;
        let rafId: number | null = null;
        const targetNode = targetRef?.current ?? null;

        const runMeasure = async () => {
            const measured = await measureTargetNode(targetNode);
            if (!cancelled) {
                setRect(measured);
            }
        };

        const timerId = setTimeout(() => {
            rafId = requestAnimationFrame(() => {
                runMeasure();
            });
        }, 100);

        return () => {
            cancelled = true;
            clearTimeout(timerId);
            if (rafId !== null) {
                cancelAnimationFrame(rafId);
            }
        };
    }, [visible, step, currentStep, targetRef, windowWidth, windowHeight]);

    if (!visible || !currentStep) {
        return null;
    }

    const totalSteps = steps.length;
    const isLastStep = step === totalSteps - 1;
    const primaryIconColor = isDark ? "#B7A8C6" : "#5F4F73";
    const safeTop = Math.max(insets.top, 12);
    const safeBottom = Math.max(insets.bottom, 12);
    const tooltipWidth = Math.min(windowWidth - 32, 360);
    const padding = currentStep.padding ?? 6;
    const radius = currentStep.radius ?? 14;

    const cutLeft = rect ? Math.max(0, rect.x - padding) : 0;
    const cutTop = rect ? Math.max(0, rect.y - padding) : 0;
    const cutRight = rect ? Math.min(windowWidth, rect.x + rect.width + padding) : 0;
    const cutBottom = rect ? Math.min(windowHeight, rect.y + rect.height + padding) : 0;
    const cutWidth = Math.max(0, cutRight - cutLeft);
    const cutHeight = Math.max(0, cutBottom - cutTop);
    const hasValidCutout = Boolean(rect && cutWidth > 0 && cutHeight > 0);

    const spaceAbove = hasValidCutout ? cutTop - safeTop : 0;
    const spaceBelow = hasValidCutout ? windowHeight - safeBottom - cutBottom : 0;
    const placeBelow = spaceBelow >= spaceAbove;
    const availableSpace = placeBelow ? spaceBelow : spaceAbove;
    const canAnchorToTarget = hasValidCutout && availableSpace >= 220;

    const maxTooltipHeight = canAnchorToTarget
        ? Math.max(200, availableSpace - 24)
        : Math.max(240, windowHeight - safeTop - safeBottom - 32);

    const targetCenterX = cutLeft + cutWidth / 2;
    const tooltipLeft = canAnchorToTarget
        ? Math.max(16, Math.min(windowWidth - tooltipWidth - 16, targetCenterX - tooltipWidth / 2))
        : Math.max(16, (windowWidth - tooltipWidth) / 2);

    const arrowLeft = Math.max(20, Math.min(tooltipWidth - 32, targetCenterX - tooltipLeft - 6));

    const ringRadius =
        radius >= 999
            ? Math.round(Math.min(cutWidth, cutHeight) / 2)
            : radius;

    const tooltipPositionStyle = canAnchorToTarget
        ? placeBelow
            ? { position: "absolute" as const, left: tooltipLeft, top: cutBottom + 14, width: tooltipWidth }
            : { position: "absolute" as const, left: tooltipLeft, bottom: windowHeight - cutTop + 14, width: tooltipWidth }
        : { position: "relative" as const, width: tooltipWidth };

    const cardSurfaceColor = isDark ? "#111827" : "#FFFFFF";
    const cardBorderColor = isDark ? "#374151" : "#E5E7EB";

    return (
        <Modal
            visible={visible}
            transparent
            animationType="fade"
            statusBarTranslucent
            onRequestClose={onClose}
        >
            <LanguageSwitcherHost resetKey={`${visible}-${step}`}>
            <View className="flex-1 justify-center items-center">
                {hasValidCutout ? (
                    <>
                        <Pressable
                            onPress={onClose}
                            accessibilityLabel={t("tutorial.a11y_close")}
                            style={{ position: "absolute", top: 0, left: 0, right: 0, height: cutTop }}
                            className="bg-black/65"
                        />
                        <Pressable
                            onPress={onClose}
                            accessibilityLabel={t("tutorial.a11y_close")}
                            style={{ position: "absolute", top: cutBottom, left: 0, right: 0, bottom: 0 }}
                            className="bg-black/65"
                        />
                        <Pressable
                            onPress={onClose}
                            accessibilityLabel={t("tutorial.a11y_close")}
                            style={{ position: "absolute", top: cutTop, left: 0, width: cutLeft, height: cutHeight }}
                            className="bg-black/65"
                        />
                        <Pressable
                            onPress={onClose}
                            accessibilityLabel={t("tutorial.a11y_close")}
                            style={{ position: "absolute", top: cutTop, left: cutRight, right: 0, height: cutHeight }}
                            className="bg-black/65"
                        />
                        <View
                            pointerEvents="none"
                            style={{
                                position: "absolute",
                                top: cutTop,
                                left: cutLeft,
                                width: cutWidth,
                                height: cutHeight,
                                borderRadius: ringRadius,
                                borderWidth: 2.5,
                                borderColor: isDark ? "#CBC5EA" : "#FFFFFF"
                            }}
                        />
                    </>
                ) : (
                    <Pressable
                        onPress={onClose}
                        accessibilityLabel={t("tutorial.a11y_close")}
                        className="absolute inset-0 bg-black/65"
                    />
                )}

                <View
                    accessibilityViewIsModal
                    style={[
                        tooltipPositionStyle,
                        {
                            zIndex: 20,
                            shadowColor: "#000",
                            shadowOpacity: isDark ? 0.55 : 0.24,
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
                                          top: -6,
                                          borderTopWidth: 1,
                                          borderLeftWidth: 1
                                      }
                                    : {
                                          bottom: -6,
                                          borderBottomWidth: 1,
                                          borderRightWidth: 1
                                      }),
                                width: 12,
                                height: 12,
                                transform: [{ rotate: "45deg" }],
                                backgroundColor: cardSurfaceColor,
                                borderColor: cardBorderColor,
                                zIndex: 2
                            }}
                        />
                    )}

                    <View
                        style={{ maxHeight: maxTooltipHeight }}
                        className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-700 overflow-hidden"
                    >
                        <View
                            style={{ zIndex: 40 }}
                            className="px-4 pt-3.5 pb-2.5 border-b border-gray-200 dark:border-gray-700 flex-row items-center justify-between gap-2"
                        >
                            <View className="bg-primary-50 dark:bg-primary-950/60 border border-primary-200 dark:border-primary-900 px-2.5 py-1 rounded-full">
                                <Text className="text-xs font-bold text-primary-800 dark:text-primary-300">
                                    {t("tutorial.step_counter")
                                        .replace("{current}", String(step + 1))
                                        .replace("{total}", String(totalSteps))}
                                </Text>
                            </View>

                            <View className="flex-row items-center gap-2">
                                <LanguageSwitcherPill onLanguageChange={onLanguageChange} />

                                <TouchableOpacity
                                    activeOpacity={0.75}
                                    onPress={onClose}
                                    hitSlop={8}
                                    accessibilityRole="button"
                                    accessibilityLabel={isLastStep ? t("tutorial.close") : t("tutorial.skip")}
                                    className="px-1.5 py-1 items-center justify-center"
                                >
                                    {isLastStep ? (
                                        <MaterialIcons
                                            name="close"
                                            size={20}
                                            color={isDark ? "#B4ACBE" : "#655C74"}
                                        />
                                    ) : (
                                        <Text className="text-xs font-bold text-gray-500 dark:text-gray-400">
                                            {t("tutorial.skip")}
                                        </Text>
                                    )}
                                </TouchableOpacity>
                            </View>
                        </View>

                        <ScrollView
                            showsVerticalScrollIndicator={false}
                            bounces={false}
                            contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 14, paddingBottom: 14 }}
                        >
                            <View className="flex-row items-center gap-3">
                                <View className="w-10 h-10 rounded-xl bg-primary-50 dark:bg-primary-950/70 border border-primary-200 dark:border-primary-900 items-center justify-center">
                                    <MaterialIcons name={currentStep.icon} size={20} color={primaryIconColor} />
                                </View>
                                <Text className="text-base font-bold text-gray-900 dark:text-gray-100 flex-1">
                                    {currentStep.title}
                                </Text>
                            </View>

                            <Text className="text-sm text-gray-600 dark:text-gray-300 mt-2.5 leading-5">
                                {currentStep.description}
                            </Text>

                            {currentStep.badge ? (
                                <View className="mt-3 self-start flex-row items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary-50 dark:bg-primary-950/60 border border-primary-200 dark:border-primary-900">
                                    <MaterialIcons name="auto-awesome" size={14} color={primaryIconColor} />
                                    <Text className="text-xs font-bold text-primary-800 dark:text-primary-300">
                                        {currentStep.badge}
                                    </Text>
                                </View>
                            ) : null}

                            {currentStep.chips && currentStep.chips.length > 0 ? (
                                <View className="mt-3 flex-row flex-wrap gap-2">
                                    {currentStep.chips.map((chip) => (
                                        <View
                                            key={chip.label}
                                            className="flex-row items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700"
                                        >
                                            <MaterialIcons name={chip.icon} size={13} color={primaryIconColor} />
                                            <Text className="text-xs font-bold text-gray-700 dark:text-gray-300">
                                                {chip.label}
                                            </Text>
                                        </View>
                                    ))}
                                </View>
                            ) : null}
                        </ScrollView>

                        <View className="px-4 pt-2.5 pb-4 border-t border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900">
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
                                            className={`h-2 rounded-full ${
                                                isActive
                                                    ? "w-6 bg-primary-800 dark:bg-primary-300"
                                                    : "w-2 bg-gray-300 dark:bg-gray-600"
                                            }`}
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
                                        className="bg-primary-800 active:bg-primary-900 py-3.5 rounded-xl flex-row items-center justify-center gap-2 mb-2.5"
                                    >
                                        <MaterialIcons
                                            name={primaryFinalCta.icon ?? "play-arrow"}
                                            size={16}
                                            color="#ffffff"
                                        />
                                        <Text className="text-white font-bold text-sm">
                                            {primaryFinalCta.label}
                                        </Text>
                                    </TouchableOpacity>

                                    <View className="flex-row gap-2.5">
                                        {step > 0 && (
                                            <TouchableOpacity
                                                activeOpacity={0.8}
                                                onPress={() => setStep((prev) => Math.max(0, prev - 1))}
                                                accessibilityRole="button"
                                                className="flex-1 bg-gray-100 dark:bg-gray-800 py-3 rounded-xl flex-row items-center justify-center gap-1.5 border border-gray-200 dark:border-gray-700"
                                            >
                                                <MaterialIcons
                                                    name="arrow-back"
                                                    size={16}
                                                    color={isDark ? "#DCD3E4" : "#544A5E"}
                                                />
                                                <Text className="text-gray-700 dark:text-gray-200 font-bold text-sm">
                                                    {t("tutorial.back")}
                                                </Text>
                                            </TouchableOpacity>
                                        )}

                                        <TouchableOpacity
                                            activeOpacity={0.85}
                                            onPress={onClose}
                                            accessibilityRole="button"
                                            className="flex-1 bg-gray-100 dark:bg-gray-800 py-3 rounded-xl flex-row items-center justify-center gap-1.5 border border-gray-200 dark:border-gray-700"
                                        >
                                            <Text className="text-gray-800 dark:text-gray-100 font-bold text-sm">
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
                                            className="flex-1 bg-gray-100 dark:bg-gray-800 py-3 rounded-xl flex-row items-center justify-center gap-1.5 border border-gray-200 dark:border-gray-700"
                                        >
                                            <MaterialIcons
                                                name="arrow-back"
                                                size={16}
                                                color={isDark ? "#DCD3E4" : "#544A5E"}
                                            />
                                            <Text className="text-gray-700 dark:text-gray-200 font-bold text-sm">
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
                                        className="flex-1 bg-primary-800 active:bg-primary-900 py-3 rounded-xl flex-row items-center justify-center gap-1.5"
                                    >
                                        <Text className="text-white font-bold text-sm">
                                            {isLastStep ? t("tutorial.done") : t("tutorial.next")}
                                        </Text>
                                        <MaterialIcons
                                            name={isLastStep ? "check-circle-outline" : "arrow-forward"}
                                            size={16}
                                            color="#ffffff"
                                        />
                                    </TouchableOpacity>
                                </View>
                            )}
                        </View>
                    </View>
                </View>
            </View>
            </LanguageSwitcherHost>
        </Modal>
    );
};
