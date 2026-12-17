import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";

import { StartupScreen } from "./StartupScreen";

const meta = {
  title: "Screens/Startup",
  component: StartupScreen,
  parameters: { layout: "fullscreen" },
  args: { dispatch: fn() },
} satisfies Meta<typeof StartupScreen>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
