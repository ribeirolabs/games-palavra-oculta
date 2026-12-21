import { storybookTest } from "@storybook/addon-vitest/vitest-plugin";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";

export default defineConfig({
  base: "/games-palavra-oculta/",
  plugins: [react(), tailwindcss()],
  test: {
    passWithNoTests: true,
    projects: [
      {
        extends: true,
        test: {
          name: "engine",
          include: ["src/engine/**/*.test.ts", "src/animations/**/*.test.ts"],
          environment: "node",
        },
      },
      {
        // Runs every story, and its play function, in headless Chrome
        extends: true,
        plugins: [storybookTest({ configDir: ".storybook" })],
        test: {
          name: "stories",
          // Some live stories wait out a whole scene
          testTimeout: 60_000,
          // ponytail: some animation stories measure single frames and flake
          // under parallel load; a real break still fails twice. Drop this once
          // those stories wait for the frame they check.
          retry: 1,
          browser: {
            enabled: true,
            headless: true,
            // The installed Chrome, so Playwright needs no browser download
            provider: playwright({ launchOptions: { channel: "chrome" } }),
            instances: [{ browser: "chromium" }],
          },
        },
      },
    ],
  },
});
