/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,jsx,ts,tsx}",
    "./components/**/*.{js,jsx,ts,tsx}",
    "./src/**/*.{js,jsx,ts,tsx}",
  ],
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
                DEFAULT: "#fafafa",
                dark: "#09090b"
            },
            surface: {
                DEFAULT: "#ffffff",
                dark: "#18181b",
                subtle: "#f4f4f5",
                "subtle-dark": "#27272a"
            },
            border: {
                DEFAULT: "#e4e4e7",
                dark: "#27272a"
            }
        }
    },
  },
  plugins: [],
}

