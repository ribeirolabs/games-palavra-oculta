import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  base: "/games-palavra-oculta/",
  plugins: [react(), tailwindcss()],
  test: {
    // Only the game engine has tests for now
    include: ["src/engine/**/*.test.ts"],
    environment: "node",
    passWithNoTests: true,
  },
});
