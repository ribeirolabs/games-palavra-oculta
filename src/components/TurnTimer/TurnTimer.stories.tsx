import type { Meta, StoryObj } from "@storybook/react-vite";
import { useEffect, useState } from "react";

import type { PublicTimer } from "../../engine/types";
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
