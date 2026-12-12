import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./hooks/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        cream: "#FAF6F0",
        peach: "#FFF2EB",
        coral: {
          DEFAULT: "#E86B4D",
          bright: "#F15A24",
          dark: "#D45638",
          soft: "#FDE8E1",
        },
        navy: "#1E293B",
      },
      boxShadow: {
        card: "0 10px 30px -10px rgba(120, 72, 48, 0.08), 0 2px 6px -1px rgba(120, 72, 48, 0.04)",
        coral: "0 10px 25px -4px rgba(232, 107, 77, 0.42)",
      },
    },
  },
  plugins: [],
};

export default config;
