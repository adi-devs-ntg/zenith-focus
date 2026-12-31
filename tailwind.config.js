/** @type {import('tailwindcss').Config} */
module.exports = {
    content: [
        "./index.html",
        "./**/*.{js,ts,jsx,tsx}",
        "!./node_modules/**",
        "!./dist/**",
        "!./release/**",
        "!./dev-dist/**",
    ],
    theme: {
        extend: {
            colors: {
                background: "#030303",
                surface: "#0A0A0A",
                border: "#1F1F1F",
                primary: "#FFFFFF",
                secondary: "#888888",
                active: "#FFFFFF",
                neon: "#CCFF00",
                'neon-green': "#CCFF00",
                danger: "#FF3333",
                'blueprint-dark': '#04080D',
                'blueprint-blue': '#0B1520',
                'blueprint-cyan': '#22d3ee',
                'blueprint-teal': '#2dd4bf',
            },
            fontFamily: {
                sans: ['"Plus Jakarta Sans"', '"Inter"', '"Space Grotesk"', 'system-ui', '-apple-system', '"Segoe UI"', 'Roboto', 'sans-serif'],
                display: ['"Outfit"', '"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
                mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'Monaco', 'Consolas', 'monospace'],
            },
            boxShadow: {
                'glow': '0 0 20px rgba(204, 255, 0, 0.15)',
                'glow-sm': '0 0 10px rgba(204, 255, 0, 0.1)',
            },
            animation: {
                'spin-slow': 'spin 8s linear infinite',
                'pulse-fast': 'pulse 1.5s cubic-bezier(0.4, 0, 0.6, 1) infinite',
                'scan': 'scan 2s linear infinite',
                'fadeIn': 'fadeIn 0.5s ease-out forwards',
                'slideUp': 'slideUp 0.4s ease-out forwards',
                'slideDown': 'slideDown 0.3s ease-out forwards',
            },
            keyframes: {
                fadeIn: {
                    "0%": { opacity: "0" },
                    "100%": { opacity: "1" },
                },
                slideUp: {
                    "0%": { opacity: "0", transform: "translateY(20px)" },
                    "100%": { opacity: "1", transform: "translateY(0)" },
                },
                slideDown: {
                    "0%": { opacity: "0", transform: "translateY(-20px)" },
                    "100%": { opacity: "1", transform: "translateY(0)" },
                },
                scan: {
                    "0%": { top: "0%" },
                    "100%": { top: "100%" },
                },
            },
        },
    },
    plugins: [],
};
