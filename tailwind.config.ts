import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        round: ['"Baloo 2"', '"Comic Sans MS"', "system-ui", "sans-serif"],
      },
      colors: {
        sky: { soft: "#eaf4ff" },
        sunshine: "#ffd23f",
        grass: "#5cc26a",
        berry: "#ff6b9d",
        grape: "#9b6bff",
      },
      keyframes: {
        pop: {
          "0%": { transform: "scale(1)" },
          "50%": { transform: "scale(1.18)" },
          "100%": { transform: "scale(1)" },
        },
        wiggle: {
          "0%,100%": { transform: "rotate(-3deg)" },
          "50%": { transform: "rotate(3deg)" },
        },
        floaty: {
          "0%,100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-10px)" },
        },
      },
      animation: {
        pop: "pop 0.4s ease-in-out",
        wiggle: "wiggle 0.5s ease-in-out",
        floaty: "floaty 2.5s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;
