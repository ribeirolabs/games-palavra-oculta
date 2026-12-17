import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  test: {
    // Por enquanto só o motor do jogo tem testes
    include: ["src/engine/**/*.test.ts"],
    environment: "node",
    passWithNoTests: true,
  },
});
