/** @type {import('tailwindcss').Config} */
module.exports = {
    content: [
        "./index.html",
        "./**/*.{js,ts,jsx,tsx}",
    ],
    theme: {
        extend: {
            colors: {
                background: "#030303",
                surface: "#0A0A0A",
                border: "#1F1F1F",
                primary: "#FFFFFF",
                secondary: "#888888",
                neon: "#CCFF00", // Acid green for accents
                danger: "#FF3333",
            },
            fontFamily: {
                mono: ['"JetBrains Mono"', "monospace"],
                sans: ['"Inter"', "sans-serif"],
            },
            boxShadow: {
                'glow': '0 0 20px rgba(204, 255, 0, 0.1)',
                'glow-sm': '0 0 10px rgba(204, 255, 0, 0.1)',
            }
        },
    },
    plugins: [],
}
