import type { Preview } from "@storybook/react-vite";
import "../src/index.css";

/** Window sizes for the fit stories: the boards grow between 4:3 and 2.4:1. */
const sizes = [
  [1024, 768],
  [1280, 800],
  [1280, 1024],
  [1366, 768],
  [1440, 900],
  [1440, 1080],
  [1920, 1080],
  [1920, 1200],
  [2560, 1080],
] as const;

const preview: Preview = {
  parameters: {
    layout: "centered",
    viewport: {
      options: Object.fromEntries(
        sizes.map(([width, height]) => [
          `${width}x${height}`,
          {
            name: `${width}×${height}`,
            styles: { width: `${width}px`, height: `${height}px` },
            type: "desktop",
          },
        ]),
      ),
    },
  },
};

export default preview;
