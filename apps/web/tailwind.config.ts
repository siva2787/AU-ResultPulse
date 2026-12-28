import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        obsidian: "#07080B",
        surface: "#0F1117",
        "surface-elevated": "#161922",
        ivory: "#F5F2EB",
        gold: "#D4AF37",
        "gold-muted": "#A3862A",
        emerald: "#10B981",
      },
    },
  },
  plugins: [],
};

export default config;
