import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, userEvent, within } from "storybook/test";

import { defaultSettings } from "../../engine/actions/lobby";
import type { Settings } from "../../engine/types";
import { LobbySettings } from "./LobbySettings";

const meta = {
  title: "Components/LobbySettings",
  component: LobbySettings,
  parameters: { layout: "fullscreen" },
  decorators: [
    // The "Partida" panel: 796px in a 1440px window, as in lobby-responsive.
    (Story, { parameters }) => (
      <div className="min-h-screen texture-stone p-10">
        <div style={{ width: (parameters.width as number) ?? 796 }}>
          <Story />
        </div>
      </div>
    ),
  ],
  args: {
    settings: defaultSettings,
    tvConnected: true,
    onChange: fn(),
    onOpenTv: fn(),
  },
} satisfies Meta<typeof LobbySettings>;

export default meta;
type Story = StoryObj<typeof meta>;

const withSettings = (settings: Partial<Settings>) => ({
  ...defaultSettings,
  ...settings,
});

export const Defaults: Story = {};

export const TvNotConnected: Story = {
  args: { tvConnected: false },
};

export const SingleScreen: Story = {
  args: { settings: withSettings({ screenMode: "single" }) },
};

export const ShopOn: Story = {
  args: { settings: withSettings({ shop: true }) },
};

export const HintsOff: Story = {
  args: { settings: withSettings({ hints: false }) },
};

export const Points: Story = {
  args: {
    settings: withSettings({ gameEnd: { kind: "points", target: 50 } }),
  },
};

export const Endless: Story = {
  args: { settings: withSettings({ gameEnd: { kind: "endless" } }) },
};

export const AtTheLimits: Story = {
  args: {
    settings: withSettings({
      gameEnd: { kind: "rounds", rounds: 1 },
      maxWrongGuesses: 1,
      maxWrongLetters: 1,
    }),
  },
};

export const WrongLettersAtMax: Story = {
  args: { settings: withSettings({ maxWrongGuesses: 5, maxWrongLetters: 10 }) },
};

/** The panel in a 960px window: each detail wraps below its choice. */
export const Narrow: Story = {
  parameters: { width: 531 },
  args: { tvConnected: false },
};

export const NarrowPoints: Story = {
  parameters: { width: 531 },
  args: {
    settings: withSettings({ gameEnd: { kind: "points", target: 100 } }),
  },
};

export const WithMoreOptions: Story = {
  args: {
    children: (
      <div className="flex h-14 items-center text-[22px] font-bold text-gold-260">
        Mais opções
      </div>
    ),
  },
};

function Stateful(props: Parameters<typeof LobbySettings>[0]) {
  const [settings, setSettings] = useState(props.settings);
  return (
    <LobbySettings
      {...props}
      settings={settings}
      onChange={(change) => {
        props.onChange(change);
        setSettings((s) => ({ ...s, ...change }));
      }}
    />
  );
}

export const Playground: Story = {
  render: (args) => <Stateful {...args} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await userEvent.click(canvas.getByRole("button", { name: "Pontos" }));
    const points = canvas.getByRole("group", { name: "Pontos para vencer" });
    await expect(points).toHaveTextContent("50");

    await userEvent.click(
      within(points).getByRole("button", { name: "Aumentar" }),
    );
    await expect(points).toHaveTextContent("60");

    const letters = canvas.getByRole("group", {
      name: "Letras erradas por rodada",
    });
    await userEvent.click(
      within(letters).getByRole("button", { name: "Diminuir" }),
    );
    await expect(letters).toHaveTextContent("10");
  },
};
