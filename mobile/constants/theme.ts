export const palette = {

canvas: {
        light: "#F8F0FB",
        dark: "#0B0A0C"
    },
    surface: {
        light: "#ffffff",
        dark: "#2B272E"
    },
    surfaceSubtle: {
        light: "#EDE9F4",
        dark: "#332E36"
    },
    border: {
        light: "#E0D8E8",
        dark: "#3E3842"
    },

text: {
        primary: {
            light: "#0F0014",
            dark: "#F8F0FB"
        },
        secondary: {
            light: "#655C74",
            dark: "#C6BED0"
        },
        muted: {
            light: "#9A90A8",
            dark: "#8E8496"
        }
    },

primary: {
        default: "#73628A",
        dark: "#B7A8C6",
        soft: "#E4DEF2",
        softDark: "#261D2E"
    },

accent: {
        light: "#313D5A",
        dark: "#CBC5EA"
    },
    accentSoft: {
        light: "#E4DEF2",
        dark: "#382C44"
    },

teal: {
        light: "#4A7080",
        dark: "#5E8A99"
    },
    lavender: {
        light: "#CBC5EA",
        dark: "#73628A"
    },
    neutral: {
        light: "#EAEAEA",
        dark: "#3A3438"
    },
    green: {
        light: "#4E7D5F",
        dark: "#9CC9AA"
    },

    // Solid "Good" grade fill. It carries a white label at 700 weight, so the
    // dark value steps down from the palette green to keep that label legible.
    gradeGood: {
        light: "#4E7D5F",
        dark: "#3E6B50"
    },

heatmap: {
        light: ["#EAEAEA", "#CBC5EA", "#9684AC", "#73628A", "#4E7D5F"],
        dark: ["#332E36", "#3D3740", "#5F5468", "#9684AC", "#9CC9AA"]
    },

    cardState: {
        new: {
            bg: { light: "#FAFAFC", dark: "#18161D" },
            border: { light: "#E4E1EC", dark: "#2E2938" },
            accent: { light: "#2563A6", dark: "#60A5FA" },
            num: { light: "#2563A6", dark: "#60A5FA" },
            label: { light: "#655C74", dark: "#A89FB5" }
        },
        learning: {
            bg: { light: "#FAFAFC", dark: "#18161D" },
            border: { light: "#E4E1EC", dark: "#2E2938" },
            accent: { light: "#D63D62", dark: "#F47296" },
            num: { light: "#D63D62", dark: "#F47296" },
            label: { light: "#655C74", dark: "#A89FB5" }
        },
        review: {
            bg: { light: "#FAFAFC", dark: "#18161D" },
            border: { light: "#E4E1EC", dark: "#2E2938" },
            accent: { light: "#178076", dark: "#4AD4C5" },
            num: { light: "#178076", dark: "#4AD4C5" },
            label: { light: "#655C74", dark: "#A89FB5" }
        }
    },

maturity: {
        new: { light: "#2563A6", dark: "#60A5FA" },
        learning: { light: "#D63D62", dark: "#F47296" },
        young: { light: "#2CA398", dark: "#6EE2D5" },
        mature: { light: "#178076", dark: "#4AD4C5" }
    },

success: {
        light: "#4E7D5F",
        dark: "#9CC9AA"
    },
    warning: {
        light: "#ea580c",
        dark: "#fb923c"
    },
    danger: {
        light: "#dc2626",
        dark: "#f87171"
    }
} as const;

export const getMarkdownThemeStyle = (isDark: boolean, bodySize = 17, align: "left" | "center" = "left") => {
    const primary = isDark ? palette.text.primary.dark : palette.text.primary.light;
    const secondary = isDark ? palette.text.secondary.dark : palette.text.secondary.light;

const body = {
        fontSize: bodySize,
        lineHeight: Math.round(bodySize * 1.55),
        textAlign: align
    };
    const heading = (multiplier: number) => ({
        ...body,
        fontSize: Math.round(bodySize * multiplier),
        fontWeight: "700"
    });

return {
        paragraph: { ...body, color: primary },
        h1: { ...heading(1.7), color: primary },
        h2: { ...heading(1.5), color: primary },
        h3: { ...heading(1.35), color: primary },
        h4: { ...heading(1.2), color: primary },
        h5: { ...heading(1.1), color: primary },
        h6: { ...heading(1.05), color: primary },
        list: { ...body, color: primary },
        strong: { color: primary },
        em: { color: secondary },
        code: { ...body, color: primary },
        codeBlock: { ...body, color: primary },
        math: { color: primary },
        inlineMath: { color: primary }
    };
};
