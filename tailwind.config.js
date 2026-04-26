/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      colors: {
        panel: "#0a1118",
        panelSoft: "#0e1822",
        accent: "#29ffaa",
        accentBlue: "#2ab6ff",
        live: "#ff3d57"
      },
      boxShadow: {
        glow: "0 0 0 1px rgba(41,255,170,.45), 0 0 18px rgba(41,255,170,.3)",
        panel: "0 12px 34px rgba(0,0,0,.45)"
      },
      fontFamily: {
        heading: ["Rajdhani", "sans-serif"],
        body: ["Space Grotesk", "sans-serif"]
      },
      backgroundImage: {
        "broadcast-grid":
          "linear-gradient(rgba(80,146,206,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(80,146,206,0.06) 1px, transparent 1px)"
      }
    }
  },
  plugins: []
};
