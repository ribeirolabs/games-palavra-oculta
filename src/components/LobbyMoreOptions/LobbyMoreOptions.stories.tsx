import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, userEvent, within } from "storybook/test";

import type { Settings } from "../../engine/types";
import { sampleSettings } from "../../fixtures";
import { LobbyMoreOptions } from "./LobbyMoreOptions";

const shopOn: Settings = { ...sampleSettings, shop: true };

const meta = {
  title: "Components/LobbyMoreOptions",
  component: LobbyMoreOptions,
  args: { settings: shopOn, onChange: fn() },
  decorators: [
    // A strip of the settings panel, 796px in a 1440px window: a container
    // with its sides, and the section under the brass rule LobbySettings draws.
    (Story, { parameters }) => (
      <div
        className="@container texture-panel"
        style={{ width: (parameters.width as number) ?? 796 }}
      >
        <div className="px-[clamp(16px,5cqi,32px)] py-4">
          <div className="mt-1 border-t-2 border-brass-470">
            <Story />
          </div>
        </div>
      </div>
    ),
  ],
} satisfies Meta<typeof LobbyMoreOptions>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Closed: Story = {};

export const OpenShopOn: Story = { args: { defaultOpen: true } };

export const OpenShopOff: Story = {
  args: { defaultOpen: true, settings: { ...sampleSettings, shop: false } },
};

const ticking = (tickSeconds: number): Story => ({
  args: { defaultOpen: true, settings: { ...shopOn, tickSeconds } },
});
export const TicksOff: Story = ticking(0);
export const Ticks5: Story = ticking(5);
export const Ticks15: Story = ticking(15);

/** A lobby saved before the setting. */
export const OlderSave: Story = {
  args: {
    defaultOpen: true,
    settings: { ...shopOn, tickSeconds: undefined },
  },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole("button", { name: "10 s" }),
    ).toHaveAttribute("aria-pressed", "true");
  },
};

export const StreakAtFive: Story = {
  args: {
    defaultOpen: true,
    settings: { ...sampleSettings, shop: false, streakLength: 5 },
  },
};

export const PricesAtTheBounds: Story = {
  args: {
    defaultOpen: true,
    settings: {
      ...shopOn,
      shopPrices: { ...shopOn.shopPrices, defense: 1, rare: 20 },
    },
  },
};

/** The panel in a 960px window: the prices go two by two. */
export const NarrowPrices: Story = {
  parameters: { width: 531 },
  args: { defaultOpen: true },
};

export const NarrowStreak: Story = {
  parameters: { width: 531 },
  args: { defaultOpen: true, settings: { ...sampleSettings, shop: false } },
};

export const Playground: Story = {
  args: { settings: { ...sampleSettings, shop: false } },
  render: function Render(args) {
    const [settings, setSettings] = useState(args.settings);
    return (
      <div className="flex flex-col gap-4">
        <LobbyMoreOptions
          settings={settings}
          onChange={(change) => {
            args.onChange(change);
            setSettings((s) => ({ ...s, ...change }));
          }}
        />
        <label className="flex items-center gap-2 text-cream-145">
          <input
            type="checkbox"
            checked={settings.shop}
            onChange={(e) =>
              setSettings({ ...settings, shop: e.target.checked })
            }
          />
          Loja (story only)
        </label>
      </div>
    );
  },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByText("Mais opções"));
    const streak = canvas.getByRole("group", {
      name: "Cartas por sequência: acertos seguidos",
    });
    const plus = within(streak).getByRole("button", { name: "Aumentar" });
    await userEvent.click(plus);
    await userEvent.click(plus);
    await expect(streak).toHaveTextContent("5");
    await expect(plus).toBeDisabled();
    await userEvent.click(canvas.getByRole("button", { name: "Desligado" }));
    await expect(args.onChange).toHaveBeenLastCalledWith({ tickSeconds: 0 });
    await expect(
      canvas.getByRole("button", { name: "Desligado" }),
    ).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(canvas.getByRole("checkbox"));
    await expect(canvas.getByText("Preços da loja")).toBeVisible();
  },
};
