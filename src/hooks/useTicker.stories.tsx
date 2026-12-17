import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import type { PublicTimer } from "../engine/types";
import type { Dispatch } from "../storage/useGame";
import { useNow, useTicker } from "./useTicker";

const DURATION_MS = 3000;

function Demo() {
  const [timer, setTimer] = useState<PublicTimer | null>(null);
  const [log, setLog] = useState<string[]>([]);
  const [started, setStarted] = useState(0);
  const now = useNow(100);

  const dispatch: Dispatch = (action) =>
    setLog((l) => [
      ...l,
      `${((Date.now() - started) / 1000).toFixed(2)} s: ${JSON.stringify(action)}`,
    ]);
  useTicker({ turnTimer: null, countdown: timer }, dispatch);

  const left =
    timer === null
      ? 0
      : timer.endsAt === null
        ? timer.remainingMs
        : Math.max(0, timer.endsAt - now);

  const start = () => {
    const at = Date.now();
    setStarted(at);
    setTimer({
      id: `shop-${at}`,
      kind: "shop",
      owner: null,
      durationMs: DURATION_MS,
      endsAt: at + DURATION_MS,
      remainingMs: DURATION_MS,
    });
  };
  const pause = () =>
    setTimer((t) =>
      t?.endsAt
        ? {
            ...t,
            endsAt: null,
            remainingMs: Math.max(0, t.endsAt - Date.now()),
          }
        : t,
    );
  const resume = () =>
    setTimer((t) =>
      t && t.endsAt === null ? { ...t, endsAt: Date.now() + t.remainingMs } : t,
    );

  const button = "rounded border border-iron-440 px-3 py-1";
  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2">
        <button type="button" className={button} onClick={start}>
          Start
        </button>
        <button type="button" className={button} onClick={pause}>
          Pause
        </button>
        <button type="button" className={button} onClick={resume}>
          Resume
        </button>
      </div>
      <p>
        {timer?.id ?? "no timer"}: {(left / 1000).toFixed(1)} s left
        {timer?.endsAt === null && " (paused)"}
      </p>
      <ol aria-label="Dispatched" className="list-decimal pl-6">
        {log.map((entry, i) => (
          <li key={i}>{entry}</li>
        ))}
      </ol>
    </div>
  );
}

const meta = {
  title: "Hooks/useTicker",
  component: Demo,
} satisfies Meta<typeof Demo>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Countdown: Story = {};
