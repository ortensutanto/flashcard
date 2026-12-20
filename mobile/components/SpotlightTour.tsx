import React, { useMemo } from "react";
import { View } from "react-native";
import { useAppSettings } from "../db/helpers/app-settings-context";
import { SupportedLanguage } from "../db/helpers/i18n";
import { SpotlightOverlay, SpotlightStepItem } from "./SpotlightOverlay";

export type SpotlightTargetKey = "deck" | "add" | "streak" | "sync" | "nav";

interface SpotlightTourProps {
    visible: boolean;
    targetRefs: Record<SpotlightTargetKey, React.RefObject<View | null>>;
    hasDemoDeck: boolean;
    onClose: () => void;
    onStartDemoDeck: () => void;
    onLanguageChange?: (lang: SupportedLanguage) => void;
    onStepChange?: (stepIndex: number) => void;
}

export const SpotlightTour: React.FC<SpotlightTourProps> = ({
    visible,
    targetRefs,
    hasDemoDeck,
    onClose,
    onStartDemoDeck,
    onLanguageChange,
    onStepChange
}) => {
    const { t } = useAppSettings();

    const steps = useMemo<SpotlightStepItem[]>(
        () => [
            {
                id: "deck",
                targetRef: targetRefs.deck,
                padding: 0,
                radius: 5,
                settleDelay: 420,
                icon: "menu-book",
                title: t("tutorial.spot1_title"),
                description: hasDemoDeck
                    ? t("tutorial.spot1_desc_demo")
                    : t("tutorial.spot1_desc_generic"),
                badge: hasDemoDeck ? t("tutorial.spot1_badge") : undefined
            },
            {
                id: "add",
                targetRef: targetRefs.add,
                padding: 0,
                radius: 999,
                icon: "add-circle-outline",
                title: t("tutorial.spot2_title"),
                description: t("tutorial.spot2_desc"),
                chips: [
                    { icon: "edit", label: t("tutorial.spot2_chip_manual") },
                    { icon: "auto-awesome", label: t("tutorial.spot2_chip_ai") },
                    { icon: "cloud-download", label: t("tutorial.spot2_chip_shared") }
                ]
            },
            {
                id: "streak",
                targetRef: targetRefs.streak,
                padding: 8,
                radius: 5,
                settleDelay: 420,
                icon: "local-fire-department",
                title: t("tutorial.spot3_title"),
                description: t("tutorial.spot3_desc")
            },
            {
                id: "sync",
                targetRef: targetRefs.sync,
                padding: 0,
                radius: 999,
                icon: "help-outline",
                title: t("tutorial.spot4_title"),
                description: t("tutorial.spot4_desc")
            },
            {
                id: "nav",
                targetRef: targetRefs.nav,
                padding: 0,
                radius: 999,
                icon: "explore",
                title: t("tutorial.spot5_title"),
                description: t("tutorial.spot5_desc")
            }
        ],
        [targetRefs, hasDemoDeck, t]
    );

    const primaryFinalCta = useMemo(
        () => ({
            label: hasDemoDeck ? t("tutorial.spot5_cta_start") : t("tutorial.spot5_cta_create"),
            icon: "play-arrow" as const,
            onPress: onStartDemoDeck
        }),
        [hasDemoDeck, onStartDemoDeck, t]
    );

    return (
        <SpotlightOverlay
            visible={visible}
            steps={steps}
            onClose={onClose}
            onLanguageChange={onLanguageChange}
            onStepChange={onStepChange}
            primaryFinalCta={primaryFinalCta}
        />
    );
};
