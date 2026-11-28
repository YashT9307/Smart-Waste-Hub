/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#eefbf1",
          100: "#d6f5dd",
          200: "#aeeabc",
          300: "#7ad895",
          400: "#4abd6c",
          500: "#2ea34e", // primary green (buttons)
          600: "#1f8a3f",
          700: "#1c6e35",
          800: "#14532d", // deep header green
          900: "#0f3f22"
        }
      },
      fontFamily: {
        sans: ["Poppins", "system-ui", "sans-serif"]
      },
      boxShadow: {
        card: "0 2px 12px rgba(20, 83, 45, 0.08)"
      }
    },
  },
  plugins: [],
}