import type { Preview } from "@storybook/react-vite";
import "../src/index.css";
import { setIdle } from "../src/idle/idle";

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
  // EXPERIMENT: "Idle" in the toolbar turns the idle loops on in any story.
  globalTypes: {
    idle: {
      toolbar: {
        title: "Idle",
        icon: "play",
        dynamicTitle: true,
        items: [
          { value: "off", title: "Idle off" },
          { value: "on", title: "Idle on" },
        ],
      },
    },
  },
  initialGlobals: { idle: "off" },
  decorators: [
    (story, { globals }) => {
      setIdle(globals.idle === "on");
      return story();
    },
  ],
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
