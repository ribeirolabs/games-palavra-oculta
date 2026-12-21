import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, userEvent, within } from "storybook/test";

import { Segmented, type SegmentedProps } from "./Segmented";

const names = ["Desligado", "5 s", "10 s", "15 s"];

function Demo({
  size,
  width,
}: Pick<SegmentedProps, "size"> & { width?: number }) {
  const [chosen, setChosen] = useState("10 s");
  return (
    <div className="flex texture-panel p-6">
      <div style={{ width }}>
        <Segmented
          label="Som nos últimos segundos"
          size={size}
          options={names.map((name) => ({
            label: name,
            selected: name === chosen,
            onSelect: () => setChosen(name),
          }))}
        />
      </div>
    </div>
  );
}

const meta = {
  title: "Components/Segmented",
  component: Demo,
  args: { size: "md" },
} satisfies Meta<typeof Demo>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Small: Story = { args: { size: "sm" } };
export const Medium: Story = {};
export const Large: Story = { args: { size: "lg" } };

/** As wide as the game menu: "Desligado" takes its own width, the times share the rest. */
export const Fill: Story = {
  args: { size: "fill", width: 349 },
  play: async ({ canvasElement }) => {
    const buttons = within(canvasElement).getAllByRole("button");
    const widths = buttons.map((b) => b.getBoundingClientRect().width);
    await expect(widths[1]).toBeCloseTo(widths[2]!, 0);
    await expect(widths[2]).toBeCloseTo(widths[3]!, 0);
    for (const b of buttons)
      await expect(b.scrollWidth).toBeLessThanOrEqual(b.clientWidth);
    await expect(
      within(canvasElement).getByRole("group").getBoundingClientRect().width,
    ).toBe(349);
  },
};

export const Chooses: Story = {
  play: async ({ canvasElement }) => {
    const button = (name: string) =>
      within(canvasElement).getByRole("button", { name });
    await userEvent.click(button("Desligado"));
    await expect(button("Desligado")).toHaveAttribute("aria-pressed", "true");
    await expect(button("10 s")).toHaveAttribute("aria-pressed", "false");
  },
};
