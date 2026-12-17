/** @type {import("prettier").Config} */
export default {
  plugins: ["prettier-plugin-tailwindcss"],
  tailwindStylesheet: "./src/index.css",
  // Também ordena as classes dentro do Tailwind Variants
  tailwindFunctions: ["tv"],
};
