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

