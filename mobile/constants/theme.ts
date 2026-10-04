export const palette = {
    // Canvas & Surfaces
    canvas: {
        light: "#fafafa", // zinc-50
        dark: "#09090b"   // zinc-950
    },
    surface: {
        light: "#ffffff",
        dark: "#18181b"   // zinc-900
    },
    surfaceSubtle: {
        light: "#f4f4f5", // zinc-100
        dark: "#27272a"   // zinc-800
    },
    border: {
        light: "#e4e4e7", // zinc-200
        dark: "#27272a"   // zinc-800
    },

    // Typography
    text: {
        primary: {
            light: "#18181b", // zinc-900
            dark: "#fafafa"   // zinc-50
        },
        secondary: {
            light: "#52525b", // zinc-600
            dark: "#a1a1aa"   // zinc-400
        },
        muted: {
            light: "#a1a1aa", // zinc-400
            dark: "#71717a"   // zinc-500
        }
    },

    // Brand & Interactive
    primary: {
        default: "#2563eb", // blue-600
        dark: "#3b82f6",    // blue-500
        soft: "#eff6ff",    // blue-50
        softDark: "#172554" // blue-950
    },

    // Accents & State
    success: {
        light: "#16a34a", // green-600
        dark: "#4ade80"   // green-400
    },
    warning: {
        light: "#ea580c", // orange-600
        dark: "#fb923c"   // orange-400
    },
    danger: {
        light: "#dc2626", // red-600
        dark: "#f87171"   // red-400
    }
} as const;

// Markdown body type. Defaults to the app body size (17px) and left alignment;
// the study card passes a larger size and centered text because card content is
// read at arm's length and sits mid-screen.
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
