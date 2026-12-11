import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{js,ts,jsx,tsx,mdx}", "./components/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        ink: "#10243b",
        gold: "#d8aa4d",
        paper: "#f6f7f8",
      },
    },
  },
  plugins: [],
};

export default config;
