import type { Meta, StoryObj } from "@storybook/react-vite";
import { useEffect, useState } from "react";
import type { PublicGameEvent, PublicView } from "../engine/types";
import { AnimationQueue, type AnimationProps } from ".";

// Developer text, not game text.

function Fake({ event, onDone }: AnimationProps) {
  useEffect(() => {
    const timer = setTimeout(onDone, 500);
    return () => clearTimeout(timer);
  }, [onDone]);
  return (
    <p>
      Playing {event.kind} #{event.id}
    </p>
  );
}

// No `anim-attack-defend`, so `attackHit` is skipped.
const files = { "anim-letter": Fake, "anim-earn-card": Fake };

function actionEvents(nextId: number): PublicGameEvent[] {
  return [
    {
      id: nextId,
      kind: "letterRevealed",
      player: "ana",
      letter: "A",
      positions: [1],
      prize: false,
      points: 1,
    },
    {
      id: nextId + 1,
      kind: "attackHit",
      attack: { card: "block", from: "ana", target: "bia", chain: [] },
    },
    {
      id: nextId + 2,
      kind: "cardEarned",
      player: "ana",
      card: { faceDown: false, card: "shield", roundsLeft: null },
      source: "streak",
      fullHand: false,
    },
  ];
}

interface Entry {
  events: PublicGameEvent[];
  nextId: number;
}

function Demo() {
  // Starts with one event already in the view, which must not play.
  const [history, setHistory] = useState<Entry[]>([
    { events: actionEvents(1).slice(0, 1), nextId: 2 },
  ]);
  const current = history[history.length - 1]!; // never empty
  const push = (entry: Entry) => setHistory((h) => [...h, entry]);

  // The queue reads only `events`; a full view isn't needed here.
  const view = { events: current.events } as unknown as PublicView;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2">
        <button
          className="border px-2"
          onClick={() =>
            push({
              events: actionEvents(current.nextId),
              nextId: current.nextId + 3,
            })
          }
        >
          Action
        </button>
        <button
          className="border px-2"
          onClick={() => push({ events: [], nextId: current.nextId })}
        >
          Action with no events
        </button>
        <button
          className="border px-2"
          disabled={history.length < 2}
          onClick={() =>
            // As storage-undo will: the previous state, with no events
            setHistory((h) => {
              const previous = h[h.length - 2]!; // Undo is disabled below two
              return [...h.slice(0, -2), { ...previous, events: [] }];
            })
          }
        >
          Undo
        </button>
      </div>
      <p>
        Events: {current.events.map((e) => `${e.kind} #${e.id}`).join(", ")}
        {current.events.length === 0 && "none"} · nextId {current.nextId}
      </p>
      <AnimationQueue view={view} files={files} />
    </div>
  );
}

const meta = {
  title: "App/Animations",
  component: Demo,
} satisfies Meta<typeof Demo>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Queue: Story = {};
