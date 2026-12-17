/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,jsx,ts,tsx}",
    "./components/**/*.{js,jsx,ts,tsx}",
    "./src/**/*.{js,jsx,ts,tsx}",
  ],
  darkMode: "class",
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
        // Type scale bumped one step so body and label text read more clearly
        // on a phone at arm's length. Keyed off the default scale names, so every
        // text-xs / text-sm / text-base / ... in the app grows together.
        fontSize: {
            'xs': ['13px', { lineHeight: '18px' }],
            'sm': ['15px', { lineHeight: '21px' }],
            'base': ['17px', { lineHeight: '25px' }],
            'lg': ['20px', { lineHeight: '27px' }],
            'xl': ['22px', { lineHeight: '29px' }],
            '2xl': ['26px', { lineHeight: '32px' }],
            '3xl': ['32px', { lineHeight: '38px' }]
        },
        colors: {
            canvas: {
                DEFAULT: "#2C3A2F",
                dark: "#151A16"
            },
            gray: {
                950: "#151A16"
            },
            surface: {
                DEFAULT: "rgba(246, 240, 225, 0.05)",
                dark: "rgba(238, 231, 214, 0.035)",
                elevated: "#364639",
                "elevated-dark": "#1F201C",
                subtle: "rgba(246, 240, 225, 0.08)",
                "subtle-dark": "rgba(238, 231, 214, 0.06)"
            },
            border: {
                DEFAULT: "rgba(246, 240, 225, 0.14)",
                dark: "rgba(238, 231, 214, 0.10)"
            },
            primary: {
                50: "#EEF5EA",
                100: "#D5E6C9",
                200: "#C9DDBB",
                300: "#B8D0AA",
                400: "#A9C29A",
                500: "#8FAD80",
                600: "#729164",
                700: "#58734C",
                800: "#A9C29A",
                900: "#2C3A2F",
                950: "#151A16"
            },
            navy: {
                DEFAULT: "#313D5A",
                dark: "#183642"
            },
            lavender: {
                DEFAULT: "#CBC5EA",
                dark: "#73628A"
            },
            "state-new": {
                soft: "#FAFAFC",
                softDark: "#18161D",
                border: "#E4E1EC",
                borderDark: "#2E2938",
                accent: "#2563A6",
                accentDark: "#60A5FA",
                num: "#2563A6",
                numDark: "#60A5FA",
                label: "#655C74",
                labelDark: "#A89FB5"
            },
            "state-learning": {
                soft: "#FAFAFC",
                softDark: "#18161D",
                border: "#E4E1EC",
                borderDark: "#2E2938",
                accent: "#D63D62",
                accentDark: "#F47296",
                num: "#D63D62",
                numDark: "#F47296",
                label: "#655C74",
                labelDark: "#A89FB5"
            },
            "state-review": {
                soft: "#FAFAFC",
                softDark: "#18161D",
                border: "#E4E1EC",
                borderDark: "#2E2938",
                accent: "#178076",
                accentDark: "#4AD4C5",
                num: "#178076",
                numDark: "#4AD4C5",
                label: "#655C74",
                labelDark: "#A89FB5"
            },
            review: {
                soft: "#FAFAFC",
                softDark: "#18161D",
                border: "#E4E1EC",
                borderDark: "#2E2938",
                text: "#178076",
                textDark: "#4AD4C5"
            },
            // Review grades. Again/Hard/Easy come from the stock scales; Good
            // uses the palette green so the four grades read as four distinct
            // outcomes instead of collapsing two of them into the brand violet.
            grade: {
                good: "#4E7D5F",
                "good-dark": "#3E6B50",
                goodText: "#4E7D5F",
                "goodText-dark": "#9CC9AA"
            },
            anki: {
                new: {
                    DEFAULT: "#5fa5fa",
                    soft: "rgba(95, 165, 250, 0.2)",
                    "soft-dark": "rgba(95, 165, 250, 0.2)",
                    border: "#5fa5fa",
                    "border-dark": "#5fa5fa",
                    text: "#5fa5fa",
                    "text-dark": "#5fa5fa"
                },
                learn: {
                    DEFAULT: "#f37296",
                    soft: "rgba(243, 114, 150, 0.2)",
                    "soft-dark": "rgba(243, 114, 150, 0.2)",
                    border: "#f37296",
                    "border-dark": "#f37296",
                    text: "#f37296",
                    "text-dark": "#f37296"
                },
                review: {
                    DEFAULT: "#4ad4c4",
                    soft: "rgba(74, 212, 196, 0.2)",
                    "soft-dark": "rgba(74, 212, 196, 0.2)",
                    border: "#4ad4c4",
                    "border-dark": "#4ad4c4",
                    text: "#4ad4c4",
                    "text-dark": "#4ad4c4"
                },
                again: {
                    DEFAULT: "rgba(220, 38, 38, 0.2)",
                    dark: "rgba(248, 113, 113, 0.2)",
                    text: "#DC2626",
                    "text-dark": "#F87171"
                },
                hard: {
                    DEFAULT: "rgba(214, 61, 98, 0.2)",
                    dark: "rgba(244, 114, 150, 0.2)",
                    text: "#D63D62",
                    "text-dark": "#F47296"
                },
                good: {
                    DEFAULT: "rgba(23, 128, 118, 0.2)",
                    dark: "rgba(74, 212, 196, 0.2)",
                    text: "#178076",
                    "text-dark": "#4AD4C5"
                },
                easy: {
                    DEFAULT: "rgba(37, 99, 166, 0.2)",
                    dark: "rgba(96, 165, 250, 0.2)",
                    text: "#2563A6",
                    "text-dark": "#60A5FA"
                }
            }
        }
    },
  },
  plugins: [],
}
