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
}

export const SpotlightTour: React.FC<SpotlightTourProps> = ({
    visible,
    targetRefs,
    hasDemoDeck,
    onClose,
    onStartDemoDeck,
    onLanguageChange
}) => {
    const { t } = useAppSettings();

    const steps = useMemo<SpotlightStepItem[]>(
        () => [
            {
                id: "deck",
                targetRef: targetRefs.deck,
                padding: 6,
                radius: 14,
                icon: "book-outline",
                title: t("tutorial.spot1_title"),
                description: hasDemoDeck
                    ? t("tutorial.spot1_desc_demo")
                    : t("tutorial.spot1_desc_generic"),
                badge: hasDemoDeck ? t("tutorial.spot1_badge") : undefined
            },
            {
                id: "add",
                targetRef: targetRefs.add,
                padding: 6,
                radius: 999,
                icon: "add-circle-outline",
                title: t("tutorial.spot2_title"),
                description: t("tutorial.spot2_desc"),
                chips: [
                    { icon: "create-outline", label: t("tutorial.spot2_chip_manual") },
                    { icon: "sparkles-outline", label: t("tutorial.spot2_chip_ai") },
                    { icon: "cloud-download-outline", label: t("tutorial.spot2_chip_shared") }
                ]
            },
            {
                id: "streak",
                targetRef: targetRefs.streak,
                padding: 6,
                radius: 14,
                icon: "flame-outline",
                title: t("tutorial.spot3_title"),
                description: t("tutorial.spot3_desc")
            },
            {
                id: "sync",
                targetRef: targetRefs.sync,
                padding: 6,
                radius: 12,
                icon: "help-circle-outline",
                title: t("tutorial.spot4_title"),
                description: t("tutorial.spot4_desc")
            },
            {
                id: "nav",
                targetRef: targetRefs.nav,
                padding: 4,
                radius: 14,
                icon: "compass-outline",
                title: t("tutorial.spot5_title"),
                description: t("tutorial.spot5_desc")
            }
        ],
        [targetRefs, hasDemoDeck, t]
    );

    const primaryFinalCta = useMemo(
        () => ({
            label: hasDemoDeck ? t("tutorial.spot5_cta_start") : t("tutorial.spot5_cta_create"),
            icon: "play" as const,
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
            primaryFinalCta={primaryFinalCta}
        />
    );
};
