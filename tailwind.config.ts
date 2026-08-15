import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/app/**/*.{ts,tsx}",
    "./src/components/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        pixo: {
          bg: "#0b0b13",
          bg2: "#0e0e19",
          surface: "#141422",
          surface2: "#1a1a2b",
          surface3: "#222234",
          border: "#2b2b40",
          border2: "#3a3a52",
          accent: "#7c5cff",
          accent2: "#00d4ff",
          pink: "#ff5ca8",
          text: "#ffffff",
          muted: "#9a9ab2",
          dim: "#62627a",
          green: "#3ddc84",
          red: "#ff5c6c",
          yellow: "#ffc857",
        },
      },
      borderRadius: {
        xl: "0.9rem",
        "2xl": "1.25rem",
        "3xl": "1.75rem",
      },
      fontFamily: {
        sans: [
          "Outfit",
          "Inter",
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          "Segoe UI",
          "Roboto",
          "sans-serif",
        ],
        display: [
          "Space Grotesk",
          "Outfit",
          "ui-sans-serif",
          "system-ui",
          "sans-serif",
        ],
      },
      boxShadow: {
        glow: "0 0 40px -8px rgba(124,92,255,0.55)",
        "glow-cyan": "0 0 40px -8px rgba(0,212,255,0.45)",
        card: "0 20px 60px -30px rgba(0,0,0,0.8)",
      },
      backgroundImage: {
        "brand-gradient": "linear-gradient(135deg, #7c5cff 0%, #00d4ff 100%)",
        "brand-gradient-soft":
          "linear-gradient(135deg, rgba(124,92,255,0.18) 0%, rgba(0,212,255,0.14) 100%)",
        "hero-radial":
          "radial-gradient(1200px 600px at 70% -10%, rgba(124,92,255,0.28), transparent 60%), radial-gradient(900px 500px at 20% 10%, rgba(0,212,255,0.18), transparent 55%)",
      },
      keyframes: {
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(14px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "fade-in": {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        shimmer: {
          "0%": { backgroundPosition: "-400px 0" },
          "100%": { backgroundPosition: "400px 0" },
        },
        float: {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-8px)" },
        },
        "pulse-soft": {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0.55" },
        },
      },
      animation: {
        "fade-up": "fade-up 0.5s cubic-bezier(0.22,1,0.36,1) both",
        "fade-in": "fade-in 0.4s ease both",
        float: "float 6s ease-in-out infinite",
        "pulse-soft": "pulse-soft 2.4s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;
