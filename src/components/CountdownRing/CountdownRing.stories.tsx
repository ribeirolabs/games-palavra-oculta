import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect } from "storybook/test";

import { timeLeft } from "../../engine/timer";
import type { PublicTimer, TimerKind } from "../../engine/types";
import { useNow } from "../../hooks/useTicker";
import { CountdownRing } from "./CountdownRing";
import type { RingSize } from "./variants";

const now = 0;

/** A running timer of `total` seconds with `left` to go, read at `now = 0`. */
function timer(
  left: number,
  total: number,
  kind: TimerKind = "reaction",
  paused = false,
): PublicTimer {
  return {
    id: "1",
    kind,
    owner: null,
    durationMs: total * 1000,
    endsAt: paused ? null : left * 1000,
    remainingMs: left * 1000,
  };
}

const meta = {
  title: "Components/CountdownRing",
  component: CountdownRing,
  args: { timer: timer(5, 5), now, size: "lg" },
} satisfies Meta<typeof CountdownRing>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Reverse just played (tv-attack). */
export const Five: Story = {};

export const Three: Story = { args: { timer: timer(3, 5) } };

export const Zero: Story = { args: { timer: timer(0, 5) } };

export const Paused: Story = {
  args: { timer: timer(3, 5, "reaction", true) },
};

export const AfterMiss: Story = {
  args: { timer: timer(4, 5, "afterMiss"), size: "md" },
};

export const Shop: Story = {
  render: () => (
    <div className="flex gap-8">
      <CountdownRing timer={timer(12, 15, "shop")} now={now} size="sm" />
      <CountdownRing timer={timer(4, 15, "shop")} now={now} size="sm" />
    </div>
  ),
};

export const Admin: Story = {
  render: () => (
    <div className="flex gap-8">
      <CountdownRing
        timer={timer(45, 60, "turn")}
        now={now}
        size="xs"
        warnSeconds={15}
      />
      <CountdownRing
        timer={timer(12, 60, "turn")}
        now={now}
        size="xs"
        warnSeconds={15}
      />
      <CountdownRing
        timer={timer(45, 60, "turn", true)}
        now={now}
        size="xs"
        warnSeconds={15}
      />
    </div>
  ),
};

export const Sizes: Story = {
  render: () => (
    <div className="flex items-center gap-8">
      {(["lg", "md", "sm", "xs"] as const).map((size) => (
        <CountdownRing key={size} timer={timer(3, 5)} now={now} size={size} />
      ))}
    </div>
  ),
};

/** The admin's ring: 66 px, 52 in a short window and 37 beside a Cut In guess. */
export const AdminSizes: Story = {
  render: () => (
    <div className="flex items-center gap-8">
      <CountdownRing timer={timer(45, 60, "turn")} now={now} size="xs" />
      <CountdownRing
        timer={timer(45, 60, "turn")}
        now={now}
        size="xs"
        className="[--ring:52px]"
      />
      <CountdownRing
        timer={timer(58, 60, "turn", true)}
        now={now}
        size="xs"
        quiet
        className="[--ring:37px]"
      />
    </div>
  ),
  play: async ({ canvas }) => {
    const rings = canvas.getAllByRole("timer");
    await expect(rings.map((ring) => ring.offsetWidth)).toEqual([66, 52, 37]);
    await expect(
      rings.map((ring) =>
        Math.round(
          parseFloat(getComputedStyle(ring.lastElementChild!).fontSize),
        ),
      ),
    ).toEqual([29, 23, 16]);
  },
};

/** host-panel-cut-in-judging: the stopped 37 px ring, quiet and not. */
export const AdminQuiet: Story = {
  render: () => (
    <div className="flex items-center gap-8">
      {[true, false].map((quiet) => (
        <CountdownRing
          key={String(quiet)}
          timer={timer(58, 60, "turn", true)}
          now={now}
          size="xs"
          quiet={quiet}
          className="[--ring:37px]"
        />
      ))}
    </div>
  ),
};

const RUN_SECONDS = 5;

/** A ring on the app's own clock, which ticks every 250 ms. */
function LiveRing({ size }: { size: RingSize }) {
  const now = useNow();
  const [live, setLive] = useState<PublicTimer>(() => ({
    ...timer(RUN_SECONDS, RUN_SECONDS),
    endsAt: Date.now() + RUN_SECONDS * 1000,
  }));
  const toggle = () =>
    setLive((was) =>
      was.endsAt === null
        ? { ...was, endsAt: Date.now() + was.remainingMs }
        : { ...was, endsAt: null, remainingMs: timeLeft(was, Date.now()) },
    );
  return (
    <div className="flex flex-col items-center gap-4">
      <CountdownRing timer={live} now={now} size={size} />
      <button type="button" onClick={toggle}>
        {live.endsAt === null ? "Resume" : "Pause"}
      </button>
    </div>
  );
}

/** How much of the arc is drawn, in svg units. */
const drawn = (ring: HTMLElement) =>
  parseFloat(
    getComputedStyle(ring.querySelectorAll("circle")[2]!).strokeDasharray,
  );

/** The arc's length on each of the next `count` frames. */
async function sample(ring: HTMLElement, count: number) {
  const lengths: number[] = [];
  for (let i = 0; i < count; i++) {
    await new Promise(requestAnimationFrame);
    lengths.push(drawn(ring));
  }
  return lengths;
}

/** Runs a 5-second countdown: the arc drains between ticks. Remount the story to start it again. */
export const Live: Story = {
  render: () => <LiveRing size="lg" />,
  play: async ({ canvas }) => {
    const lengths = await sample(canvas.getByRole("timer"), 30);
    // The clock ticks about twice in 30 frames, so a jumping arc would show 3 lengths.
    await expect(new Set(lengths).size).toBeGreaterThan(15);
    await expect(lengths).toEqual([...lengths].sort((a, b) => b - a));
  },
};

/** Paused after a second: the arc stands still until "Resume". */
export const LivePaused: Story = {
  render: () => <LiveRing size="lg" />,
  play: async ({ canvas, userEvent }) => {
    await new Promise((done) => setTimeout(done, 1000));
    await userEvent.click(canvas.getByRole("button", { name: "Pause" }));
    const lengths = await sample(canvas.getByRole("timer"), 30);
    await expect(new Set(lengths).size).toBe(1);
  },
};

/** Every size running. */
export const LiveSizes: Story = {
  render: () => (
    <div className="flex items-center gap-8">
      {(["lg", "md", "sm", "xs"] as const).map((size) => (
        <LiveRing key={size} size={size} />
      ))}
    </div>
  ),
};
