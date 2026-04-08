/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        sand: {
          50: "#fcfaf6",
          100: "#f6f0e8",
          200: "#eadfce",
          300: "#dcc9ad",
          500: "#a97e54",
          700: "#6e4d30",
          900: "#241b14",
        },
      },
      boxShadow: {
        soft: "0 24px 80px rgba(44, 28, 16, 0.08)",
      },
      keyframes: {
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(10px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        shimmer: {
          "0%": { backgroundPosition: "-200% 0" },
          "100%": { backgroundPosition: "200% 0" },
        },
      },
      animation: {
        "fade-up": "fade-up 320ms ease-out both",
        shimmer: "shimmer 1.6s linear infinite",
      },
      fontFamily: {
        sans: ['"Hiragino Sans"', '"Yu Gothic"', "sans-serif"],
      },
    },
  },
  plugins: [],
};
