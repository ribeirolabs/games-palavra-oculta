import type { Meta, StoryObj } from "@storybook/react-vite";
import { useEffect, useState } from "react";
import { expect, within } from "storybook/test";

import { SLIDE, type TurnSlide } from "../../animations/turn-slide.timing";

import type { PublicTimer } from "../../engine/types";
import { timelineNow } from "../marks";
import { TurnTimer } from "./TurnTimer";

/** A turn timer at `now = 0` with `leftMs` to go, running or paused. */
function turn(
  leftMs: number,
  paused = false,
  durationMs = 60_000,
): PublicTimer {
  return {
    id: "1",
    kind: "turn",
    owner: null,
    durationMs,
    endsAt: paused ? null : leftMs,
    remainingMs: leftMs,
  };
}

const meta = {
  title: "Components/TurnTimer",
  component: TurnTimer,
  args: { now: 0, timer: turn(60_000) },
  decorators: (Story) => (
    // The current player's panel, so the disc's overlap shows.
    <div className="relative mb-24 h-53.5 w-110 texture-wood shadow-float">
      <div className="absolute inset-x-0 bottom-0">
        <Story />
      </div>
    </div>
  ),
} satisfies Meta<typeof TurnTimer>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Full: Story = {};

export const Running: Story = { args: { timer: turn(45_000) } };

export const Warning: Story = { args: { timer: turn(12_000) } };

export const LastSecond: Story = { args: { timer: turn(400) } };

export const Zero: Story = { args: { timer: turn(0) } };

export const Paused: Story = { args: { timer: turn(45_000, true) } };

/** Waits for a streak card's scene: looks paused, though its end is set. */
export const Held: Story = {
  args: {
    timer: { ...turn(45_000), endsAt: 53_000, heldUntil: 8_000 },
  },
};

export const PausedInWarning: Story = { args: { timer: turn(8_000, true) } };

export const PausedAtZero: Story = { args: { timer: turn(0, true) } };

export const Pressure: Story = { args: { timer: turn(3_000, false, 5_000) } };

/** The real clock lives only here: the component always gets `now` from its caller. */
function LiveTimer() {
  const [now, setNow] = useState(0);
  useEffect(() => {
    const start = performance.now();
    let frame = requestAnimationFrame(function tick(time) {
      // A 20-second turn, then two seconds at zero, then again.
      setNow((time - start) % 22_000);
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  return <TurnTimer timer={turn(20_000, false, 20_000)} now={now} />;
}

export const Live: Story = { render: () => <LiveTimer /> };

// ---------- The plate on its way

/** The timer with a slide that sets off as it mounts, or held while `held`. */
function Sliding({
  timer,
  slide,
  held = false,
}: {
  timer: PublicTimer;
  slide: Omit<TurnSlide, "start" | "chained">;
  held?: boolean;
}) {
  const [start] = useState(() => (held ? null : timelineNow()));
  return (
    <TurnTimer
      timer={timer}
      now={0}
      slide={{ ...slide, start, chained: false }}
    />
  );
}

const passing = { from: "nina", to: "davi", seconds: null } as const;

/** The bar's fill and what moves it. */
const fillOf = (root: HTMLElement) =>
  within(root).getByRole("progressbar").firstElementChild as HTMLElement;
const timingOf = (el: Element) =>
  el.getAnimations().map((a) => a.effect!.getTiming());

/** The old 70% goes to the new turn's full bar in the slide's 0.55 s. */
export const Glide: Story = {
  render: () => (
    <Sliding timer={turn(60_000)} slide={{ ...passing, bar: 0.7 }} />
  ),
  play: async ({ canvasElement: root }) => {
    const [timing] = timingOf(fillOf(root));
    await expect(timing).toMatchObject({
      duration: SLIDE.go * 1000,
      fill: "backwards",
    });
    const [glide] = fillOf(root).getAnimations();
    await expect(
      (glide!.effect as KeyframeEffect).getKeyframes().map((k) => k.width),
    ).toEqual(["70%", "100%"]);
  },
};

/** The same player's new turn: the bar refills in 0.3 s, and nothing else moves. */
export const Refill: Story = {
  render: () => (
    <Sliding
      timer={turn(60_000)}
      slide={{ ...passing, from: "davi", bar: 0.2 }}
    />
  ),
  play: async ({ canvasElement: root }) => {
    await expect(timingOf(fillOf(root))).toMatchObject([
      { duration: SLIDE.refill * 1000 },
    ]);
    await expect(within(root).queryByRole("timer")).toBeNull();
  },
};

/** Out of the warning: the old 4 shrinks away in 0.12 s, and the red fades into gold. */
export const WarningOut: Story = {
  render: () => (
    <Sliding
      timer={turn(60_000)}
      slide={{ ...passing, bar: 4 / 60, seconds: 4 }}
    />
  ),
  play: async ({ canvasElement: root }) => {
    const old = root.querySelector('[aria-hidden="true"] [role="timer"]')!;
    await expect(old).toHaveTextContent("4");
    await expect(timingOf(old.parentElement!)).toMatchObject([
      { duration: SLIDE.out * 1000 },
    ]);
    const red = fillOf(root).nextElementSibling!;
    await expect(timingOf(red)).toMatchObject([
      { duration: SLIDE.go * 1000, fill: "forwards" },
    ]);
  },
};

/** Into Pressure's warning: the new countdown waits for the plate to land. */
export const WarningIn: Story = {
  render: () => (
    <Sliding
      timer={turn(5_000, false, 5_000)}
      slide={{ ...passing, bar: 0.5 }}
    />
  ),
  play: async ({ canvasElement: root }) => {
    const disc = within(root).getByRole("timer");
    await expect(timingOf(disc.parentElement!)).toMatchObject([
      { duration: SLIDE.go * 1000, fill: "backwards" },
    ]);
  },
};

/** Paused, and the slide held for the scenes: grey, at the old width. */
export const PausedGlide: Story = {
  render: () => (
    <Sliding timer={turn(45_000, true)} slide={{ ...passing, bar: 0.4 }} held />
  ),
  play: async ({ canvasElement: root }) => {
    const [glide] = fillOf(root).getAnimations();
    await expect(glide!.playState).toBe("paused");
    await expect(getComputedStyle(fillOf(root)).width).toBe(
      `${0.4 * fillOf(root).parentElement!.clientWidth}px`,
    );
  },
};
