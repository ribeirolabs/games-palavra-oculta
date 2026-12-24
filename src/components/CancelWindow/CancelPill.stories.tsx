import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, waitFor, within } from "storybook/test";

import { isPaused } from "../../engine/timer";
import type { PublicTimer } from "../../engine/types";
import { useNow } from "../../hooks/useTicker";
import { PickActions } from "../AdminMoment/PickActions";
import { CancelPill, type CancelPillProps } from "./CancelPill";

/** The 5 s window with `left` seconds to go, read at `now = 0`. */
const timer = (left: number, stopped = false): PublicTimer => ({
  id: "1",
  kind: "turn",
  owner: "nina",
  durationMs: 5000,
  endsAt: stopped ? null : left * 1000,
  remainingMs: left * 1000,
});

const meta = {
  title: "Components/CancelPill",
  component: CancelPill,
  args: { window: timer(5), now: 0, onCancel: fn() },
  render: (args) => (
    <div className="flex items-center gap-8 texture-stone p-10">
      <CancelPill {...args} />
      <PickActions
        window={args.window}
        now={args.now}
        onCancel={
          !isPaused(args.window, args.now) && args.window.remainingMs > 0
            ? args.onCancel
            : undefined
        }
      />
    </div>
  ),
} satisfies Meta<typeof CancelPill>;

export default meta;
type Story = StoryObj<typeof meta>;

const pill = (root: HTMLElement) =>
  root.querySelector<HTMLElement>('[data-part="cancel-pill"]')!;
const bar = (root: HTMLElement) =>
  root.querySelector<HTMLElement>('[data-part="cancel-bar"]')!;

/** Just opened: the whole ring, and the admin's whole bar beside it. */
export const Open: Story = {
  play: async ({ args, canvasElement, userEvent }) => {
    await expect(pill(canvasElement)).toHaveAccessibleName("Cancelar");
    await expect(pill(canvasElement)).toHaveAccessibleDescription(
      "5 segundos para cancelar",
    );
    await userEvent.click(pill(canvasElement));
    await expect(args.onCancel).toHaveBeenCalledOnce();
  },
};

export const Draining: Story = { args: { window: timer(3) } };

export const LastSecond: Story = {
  args: { window: timer(1) },
  play: async ({ canvasElement }) => {
    await expect(pill(canvasElement)).toHaveAccessibleDescription(
      "1 segundo para cancelar",
    );
  },
};

/** The clock is stopped: grey, still open, not usable. */
export const Paused: Story = {
  args: { window: timer(3, true) },
  play: async ({ canvasElement }) => {
    await expect(pill(canvasElement)).toBeVisible();
    await expect(pill(canvasElement)).toBeDisabled();
    await expect(pill(canvasElement).querySelectorAll("circle")[1]).toHaveClass(
      "stroke-iron-480",
    );
    await expect(bar(canvasElement)).toHaveClass("bg-iron-480");
  },
};

/** A card's scene plays: the clock is held, so it looks stopped and nothing drains. */
export const Held: Story = {
  args: { window: { ...timer(5), endsAt: 8000, heldUntil: 3000 } },
  play: async (context) => {
    await Paused.play!(context);
    const { canvasElement } = context;
    await expect(pill(canvasElement)).toHaveAccessibleDescription(
      "5 segundos para cancelar",
    );
    await expect(bar(canvasElement).getAnimations()).toHaveLength(0);
  },
};

/** Already closed as it mounts: nothing moves. */
export const Closed: Story = {
  args: { window: timer(0), enter: true },
  play: async ({ canvas, canvasElement }) => {
    await expect(pill(canvasElement).getAnimations()).toHaveLength(0);
    await expect(getComputedStyle(pill(canvasElement)).opacity).toBe("0");
    // Only the admin's is left, disabled.
    await expect(
      canvas.getByRole("button", { name: "Cancelar" }),
    ).toBeDisabled();
  },
};

/** The TV: the same look, nothing to click. */
export const Tv: Story = {
  args: { window: timer(3), onCancel: undefined },
  render: (args) => (
    <div className="texture-stone p-10">
      <CancelPill {...args} />
    </div>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("button")).toBeNull();
    await expect(
      canvas.getByRole("img", { name: "3 segundos para cancelar" }),
    ).toBeVisible();
  },
};

/** On the app's own clock. "Show" mounts it again. */
function Live({ window, ...args }: CancelPillProps) {
  const now = useNow();
  const [shown, setShown] = useState<PublicTimer | null>(null);
  return (
    <div className="flex items-center gap-8 texture-stone p-10">
      <button
        type="button"
        onClick={() =>
          setShown({ ...window, endsAt: Date.now() + window.remainingMs })
        }
      >
        Show
      </button>
      {shown && <CancelPill {...args} window={shown} now={now} />}
    </div>
  );
}

/** Card Steal's fresh window grows in, drains between ticks, and shrinks away when it closes. */
export const Entering: Story = {
  args: { window: timer(1.5), enter: true },
  render: (args) => <Live {...args} />,
  play: async ({ canvasElement, userEvent }) => {
    await userEvent.click(
      within(canvasElement).getByRole("button", { name: "Show" }),
    );
    const moving = () =>
      pill(canvasElement)
        .getAnimations()
        .map((a) => (a as CSSTransition).transitionProperty);
    await expect(moving()).toContain("opacity");
    await expect(moving()).toContain("scale");
    await waitFor(() => expect(pill(canvasElement)).toBeEnabled());
    await waitFor(() => expect(pill(canvasElement)).toHaveAttribute("inert"), {
      timeout: 4000,
    });
    await waitFor(() =>
      expect(getComputedStyle(pill(canvasElement)).opacity).toBe("0"),
    );
  },
};
