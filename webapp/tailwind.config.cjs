/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        void: "#050816",
        cyanflare: "#2dd4ff",
        plasma: "#8b5cf6",
      },
    },
  },
  plugins: [],
};
