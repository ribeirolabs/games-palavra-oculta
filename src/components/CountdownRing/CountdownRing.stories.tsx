import type { Meta, StoryObj } from "@storybook/react-vite";
import { useEffect, useState } from "react";
import { expect } from "storybook/test";

import type { PublicTimer, TimerKind } from "../../engine/types";
import { CountdownRing } from "./CountdownRing";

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

function LiveRing() {
  const [start] = useState(() => performance.now());
  const [clock, setClock] = useState(start);
  useEffect(() => {
    let frame = requestAnimationFrame(function tick(time) {
      setClock(time);
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  const live: PublicTimer = { ...timer(5, 5), endsAt: start + 5000 };
  return <CountdownRing timer={live} now={clock} size="lg" />;
}

/** Runs a 5-second countdown; remount the story to start it again. */
export const Live: Story = { render: () => <LiveRing /> };
