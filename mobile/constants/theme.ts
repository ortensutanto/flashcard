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

export const getMarkdownThemeStyle = (isDark: boolean) => ({
    paragraph: { color: isDark ? palette.text.primary.dark : palette.text.primary.light },
    h1: { color: isDark ? palette.text.primary.dark : palette.text.primary.light },
    h2: { color: isDark ? palette.text.primary.dark : palette.text.primary.light },
    h3: { color: isDark ? palette.text.primary.dark : palette.text.primary.light },
    h4: { color: isDark ? palette.text.primary.dark : palette.text.primary.light },
    h5: { color: isDark ? palette.text.primary.dark : palette.text.primary.light },
    h6: { color: isDark ? palette.text.primary.dark : palette.text.primary.light },
    list: { color: isDark ? palette.text.primary.dark : palette.text.primary.light },
    strong: { color: isDark ? palette.text.primary.dark : palette.text.primary.light },
    em: { color: isDark ? palette.text.secondary.dark : palette.text.secondary.light },
    code: { color: isDark ? palette.text.primary.dark : palette.text.primary.light },
    codeBlock: { color: isDark ? palette.text.primary.dark : palette.text.primary.light },
    math: { color: isDark ? palette.text.primary.dark : palette.text.primary.light },
    inlineMath: { color: isDark ? palette.text.primary.dark : palette.text.primary.light }
});
