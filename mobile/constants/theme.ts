export const palette = {

    canvas: {
        // Daylight Reading Room: warm flax paper, not white.
        light: "#E4DBC7",
        dark: "#151A16"
    },
    surface: {
        light: "rgba(23, 36, 27, 0.04)",
        dark: "rgba(238, 231, 214, 0.035)"
    },
    surfaceElevated: {
        light: "#FBF6EA",
        dark: "#1F201C"
    },
    surfaceActive: {
        light: "rgba(23, 36, 27, 0.10)",
        dark: "rgba(238, 231, 214, 0.12)"
    },
    surfaceSubtle: {
        light: "rgba(23, 36, 27, 0.07)",
        dark: "rgba(238, 231, 214, 0.06)"
    },

    // Home controls (deck rows, tag chips). Figma spec: no outline, a #D9D9D9
    // wash at 3% opacity, and a soft drop shadow that carries the lift.
    // The wash is pre-composited over the canvas on purpose: a translucent fill
    // lets the drop shadow bleed through it, which reads as a second, darker
    // bezel color around the inside edge. One opaque color per state keeps the
    // surface uniform, with the shadow strictly outside the shape.
    control: {
        // Figma's 5 unit radius: deck rows, tag chips, and the plus menu.
        radius: 5,
        fill: {
            light: "#F4EEDC",
            dark: "#1B201C"
        },
        // A control sitting on top of another control (deck's Edit / Options).
        fillRaise: {
            light: "#FBF6EA",
            dark: "#212622"
        },
        // Selected tag chip: the accent tint, pre-composited the same way.
        fillSelected: {
            light: "#DCE5D0",
            dark: "#2A3228"
        },
        shadow: {
            light: {
                card: {
                    shadowColor: "#2A2A20",
                    shadowOpacity: 0.18,
                    shadowRadius: 14,
                    shadowOffset: { width: 0, height: 6 },
                    elevation: 5
                },
                chip: {
                    shadowColor: "#2A2A20",
                    shadowOpacity: 0.14,
                    shadowRadius: 9,
                    shadowOffset: { width: 0, height: 3 },
                    elevation: 3
                }
            },
            dark: {
                card: {
                    shadowColor: "#000",
                    shadowOpacity: 0.4,
                    shadowRadius: 18,
                    shadowOffset: { width: 0, height: 8 },
                    elevation: 8
                },
                chip: {
                    shadowColor: "#000",
                    shadowOpacity: 0.32,
                    shadowRadius: 11,
                    shadowOffset: { width: 0, height: 4 },
                    elevation: 4
                }
            }
        }
    },
    border: {
        light: "rgba(23, 36, 27, 0.14)",
        dark: "rgba(238, 231, 214, 0.10)"
    },
    borderOutline: {
        light: "rgba(23, 36, 27, 0.45)",
        dark: "rgba(238, 231, 214, 0.45)"
    },

    text: {
        primary: {
            light: "#203026",
            dark: "#EEE7D6"
        },
        emphasis: {
            light: "#17241B",
            dark: "#F6F0E1"
        },
        secondary: {
            light: "#475242",
            dark: "#BCB4A1"
        },
        muted: {
            light: "#5C6354",
            dark: "#8F8A7B"
        }
    },

    primary: {
        // Deep sage for the paper theme; the pale sage stays on the night theme.
        default: "#56724A",
        dark: "#A9C29A",
        bright: "#3E5A3A",
        brightDark: "#C9DDBB",
        ink: "#FBF6EA",
        inkDark: "#151A16",
        soft: "rgba(86, 114, 74, 0.14)",
        softDark: "rgba(169, 194, 154, 0.14)"
    },

    accent: {
        light: "#56724A",
        dark: "#C9DDBB"
    },
    accentSoft: {
        light: "rgba(86, 114, 74, 0.14)",
        dark: "rgba(201, 221, 187, 0.14)"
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
        light: "#3E6547",
        dark: "#9CC9AA"
    },

    // Solid "Good" grade fill. It carries a light label at 700 weight; both
    // values stay dark enough for that label, regardless of theme.
    gradeGood: {
        light: "#3E6547",
        dark: "#3E6B50"
    },

// Review heatmap: one sage ladder per theme, from "nothing here" to the
    // accent. Reading volume, so the empty cell must stay quieter than the card
    // and the top tier must be the palette's sage, not a second hue.
    heatmap: {
        light: ["#E1D9C5", "#CBD6BC", "#AFC29D", "#87A277", "#56724A"],
        dark: ["#2A312B", "#3B503D", "#56745B", "#7FA07E", "#A9C29A"]
    },

    cardState: {
        new: {
            bg: { light: "#E8EEF4", dark: "rgba(111, 168, 220, 0.10)" },
            border: { light: "#C9D8E6", dark: "rgba(111, 168, 220, 0.22)" },
            accent: { light: "#2F6FA8", dark: "#6FA8DC" },
            num: { light: "#2F6FA8", dark: "#6FA8DC" },
            label: { light: "#475242", dark: "#BCB4A1" }
        },
        learning: {
            bg: { light: "#F4E7E3", dark: "rgba(224, 108, 108, 0.10)" },
            border: { light: "#E3C9C3", dark: "rgba(224, 108, 108, 0.22)" },
            accent: { light: "#B4463F", dark: "#E06C6C" },
            num: { light: "#B4463F", dark: "#E06C6C" },
            label: { light: "#475242", dark: "#BCB4A1" }
        },
        review: {
            bg: { light: "#E6EDE1", dark: "rgba(169, 194, 154, 0.10)" },
            border: { light: "#C9D8BF", dark: "rgba(169, 194, 154, 0.22)" },
            accent: { light: "#3E6547", dark: "#A9C29A" },
            num: { light: "#3E6547", dark: "#A9C29A" },
            label: { light: "#475242", dark: "#BCB4A1" }
        }
    },

maturity: {
        new: { light: "#2F6FA8", dark: "#60A5FA" },
        learning: { light: "#B4463F", dark: "#F47296" },
        young: { light: "#2E7D72", dark: "#6EE2D5" },
        mature: { light: "#245F58", dark: "#4AD4C5" }
    },

success: {
        light: "#3E6547",
        dark: "#9CC9AA"
    },
    // Rating inks. On the day theme the warm paper takes deep, saturated reds
    // and ambers; on the night theme the forest takes the lifted tones. Both
    // are text/mark inks, never the solid grade fills.
    rating: {
        again: {
            light: "#A4291E",
            dark: "#F87171"
        },
        hard: {
            light: "#9A4E0A",
            dark: "#FB923C"
        },
        good: {
            light: "#3E6547",
            dark: "#9CC9AA"
        }
    },
    warning: {
        light: "#9A4E0A",
        dark: "#fb923c"
    },
    danger: {
        light: "#A4291E",
        dark: "#f87171"
    }
} as const;

/**
 * The control vocabulary every screen shares: one opaque fill per state, one
 * radius, two shadow weights, and the three text inks. Screens take these
 * instead of rebuilding hex values, so a panel here and a chip on home cannot
 * drift apart.
 */
export const controlTokens = (isDark: boolean) => {
    const mode = isDark ? "dark" : "light";
    return {
        mode: mode as "dark" | "light",
        canvasBg: palette.canvas[mode],
        controlFill: palette.control.fill[mode],
        controlFillRaise: palette.control.fillRaise[mode],
        controlFillSelected: palette.control.fillSelected[mode],
        controlShadow: palette.control.shadow[mode],
        controlRadius: palette.control.radius,
        primaryText: palette.text.primary[mode],
        emphasisText: palette.text.emphasis[mode],
        secondaryText: palette.text.secondary[mode],
        mutedText: palette.text.muted[mode],
        hairline: palette.border[mode],
        danger: palette.danger[mode],
        warning: palette.warning[mode],
        title: isDark ? palette.primary.brightDark : palette.primary.bright,
        highlight: isDark ? palette.primary.dark : palette.primary.default,
        highlightInk: isDark ? palette.primary.inkDark : palette.primary.ink
    };
};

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
        // LaTeX: no light slab behind a dark-theme equation, and no sharp-cornered
        // box inside a 5px world. Equations sit on the card like the prose does.
        math: {
            fontSize: bodySize,
            color: primary,
            backgroundColor: isDark ? palette.control.fill.dark : palette.control.fill.light,
            padding: 0,
            marginTop: 8,
            marginBottom: 12,
            textAlign: (align === "center" ? "center" : "left") as "left" | "center"
        },
        inlineMath: { color: primary }
    };
};
