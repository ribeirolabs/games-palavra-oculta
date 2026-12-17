/** @type {import("prettier").Config} */
export default {
  plugins: ["prettier-plugin-tailwindcss"],
  tailwindStylesheet: "./src/index.css",
  // Also sort the classes inside Tailwind Variants
  tailwindFunctions: ["tv"],
};
