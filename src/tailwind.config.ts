import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{js,ts,jsx,tsx,mdx}", "./components/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        ink: "#153D29",
        gold: "#FC804C",
        paper: "#fffef5",
      },
    },
  },
  plugins: [],
};

export default config;
