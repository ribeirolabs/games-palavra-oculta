import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor } from "storybook/test";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Stage } from "../components/Stage/Stage";
import { StageFooter } from "../components/StageFooter/StageFooter";
import { toHeldCard } from "../engine/hand";
import type { PublicGameEvent, PublicView } from "../engine/types";
import { publicView } from "../engine/view";
import { makePlayer, makeRound, makeState } from "../fixtures";
import { t } from "../i18n";
import { AnimationLayer, AnimationQueue, type AnimationProps } from ".";
import { home, partsRoot, place, timeline, toLayer } from "./motion";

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

/** Outlines the stage's word box and moves a card outline, as an `anim-*` file would. */
function Outline() {
  const root = useRef<HTMLDivElement>(null);
  const word = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const layer = root.current;
    const target = partsRoot(layer)?.querySelector('[aria-label="word"]');
    if (!layer || !word.current || !card.current) return;
    if (target) {
      const box = toLayer(target, layer);
      Object.assign(word.current.style, {
        left: `${box.x}px`,
        top: `${box.y}px`,
        width: `${box.w}px`,
        height: `${box.h}px`,
      });
    }
    const from = home(card.current, layer);
    const { play, stop } = timeline();
    play(
      card.current,
      [place(from, 100, 100, 1), place(from, 1000, 400, 2, 10)],
      0.3,
      1,
    );
    return stop; // Never calls onDone, so it stays.
  }, []);

  return (
    <div ref={root} className="absolute inset-0">
      <div ref={word} className="absolute border-4 border-wrong-200" />
      <div
        ref={card}
        className="absolute top-0 left-0 h-[252px] w-[186px] border-4 border-wrong-200"
      />
    </div>
  );
}

const layerFiles = { "anim-letter": Outline };

function LayerDemo({ width, height }: { width: number; height: number }) {
  const [clicks, setClicks] = useState(0);
  // Events seen on mount don't play, so the event arrives after it, once the
  // layer has fitted and mounted the queue.
  const [events, setEvents] = useState<PublicGameEvent[]>([]);
  useEffect(() => {
    const timer = setTimeout(() => setEvents(actionEvents(1).slice(0, 1)));
    return () => clearTimeout(timer);
  }, []);
  const view = { events } as unknown as PublicView;

  const box = (label?: string) => (
    <div aria-label={label} className="size-full border-2 border-dashed" />
  );

  return (
    <main className="relative" style={{ width, height }}>
      <Stage
        players={null}
        word={box("word")}
        info={box()}
        footer={
          <button
            className="m-8 border-2 px-8 py-4 text-4xl text-white"
            onClick={() => setClicks(clicks + 1)}
          >
            Clicks: {clicks}
          </button>
        }
      />
      <AnimationLayer>
        <AnimationQueue view={view} files={layerFiles} />
      </AnimationLayer>
    </main>
  );
}

type LayerStory = StoryObj<typeof LayerDemo>;

/** Where the stage's word slot and footer land in the layer, in its px. */
const layer = (
  width: number,
  height: number,
  { x = 100, y = 304, w = 1720, bottom = 1080 } = {},
): LayerStory => ({
  name: `Layer ${width}×${height}`,
  args: { width, height },
  parameters: { layout: "fullscreen" },
  render: (args) => <LayerDemo {...args} />,
  // Guards the layer's fit against drifting from Stage's.
  play: async ({ canvasElement }) => {
    const word = canvasElement.querySelector('[aria-label="word"]')!;
    const layer = canvasElement.querySelector('[aria-hidden="true"] > div')!;
    // The stage's word slot, in canvas px
    const box = toLayer(word, layer);
    for (const [value, expected] of [
      [box.x, x],
      [box.y, y],
      [box.w, w],
      [box.h, 390],
    ])
      await expect(value).toBeCloseTo(expected!, 0);
    // The footer, pinned to the bottom, ends where the layer ends
    const footer = canvasElement.querySelector("button")!.parentElement!;
    const end = toLayer(footer, layer);
    await expect(end.y + end.h).toBeCloseTo(bottom, 0);
    // And the outline drawn in the layer lands on it on screen
    await waitFor(() => {
      const outline = layer.querySelector(".border-wrong-200")!;
      const a = outline.getBoundingClientRect();
      const b = word.getBoundingClientRect();
      for (const k of ["x", "y", "width", "height"] as const)
        expect(a[k]).toBeCloseTo(b[k], 0);
    });
  },
});

export const Layer1920: LayerStory = layer(1920, 1080);
export const Layer1280: LayerStory = layer(1280, 720);
/** 16:10: the stage and the layer grow taller. */
export const Layer1440: LayerStory = layer(1440, 900, { y: 364, bottom: 1200 });
/** 21:9: the stage widens around its centre; the layer stays 1920 wide. */
export const Layer2560: LayerStory = layer(2560, 1080, { x: -220, w: 2360 });
/** 4:3, the tallest the stage grows: the layer is 1440 tall, the word 180 px lower. */
export const Layer4x3: LayerStory = layer(1440, 1080, { y: 484, bottom: 1440 });

const streakView = (events: "before" | "after") =>
  publicView(
    makeState({
      players: [
        makePlayer("ana", {
          hand: (events === "after"
            ? (["block", "shield"] as const)
            : (["block"] as const)
          ).map((card) => toHeldCard(card)),
        }),
        makePlayer("bia"),
      ],
      round: makeRound({}),
      turn: { player: "ana", lettersCalled: 1, guesses: 0, cardsPlayed: 0 },
      events:
        events === "before"
          ? []
          : [
              {
                id: 1,
                kind: "letterRevealed",
                player: "ana",
                letter: "O",
                positions: [2, 12],
                prize: false,
                points: 2,
              },
              {
                id: 2,
                kind: "cardEarned",
                player: "ana",
                card: "shield",
                source: "streak",
                fullHand: false,
              },
            ],
      nextId: 3,
    }),
  );

function QueuedCardDemo() {
  const [view, setView] = useState(() => streakView("before"));
  useEffect(() => {
    const timer = setTimeout(() => setView(streakView("after")), 100);
    return () => clearTimeout(timer);
  }, []);
  const hand = view.players[0]!.hand;
  return (
    <main className="relative" style={{ width: 1920, height: 1080 }}>
      <Stage
        players={null}
        word={null}
        info={null}
        footer={<StageFooter letters={view.letters} hand={hand} />}
      />
      <AnimationLayer>
        <AnimationQueue view={view} files={files} />
      </AnimationLayer>
    </main>
  );
}

/** A streak's card stays out of the hand while its letter plays; the held one stays. */
export const QueuedCard: StoryObj<typeof QueuedCardDemo> = {
  parameters: { layout: "fullscreen" },
  render: () => <QueuedCardDemo />,
  play: async ({ canvasElement }) => {
    const card = (i: number) =>
      canvasElement.querySelector(
        `[aria-label="${t("ui-stage-footer.hand")}"]`,
      )!.children[i]!.firstElementChild;
    const playing = (text: string) =>
      waitFor(() => expect(canvasElement.textContent).toContain(text));

    await playing("letterRevealed");
    await expect(card(0)).toBeVisible();
    await expect(card(1)).not.toBeVisible();
    await playing("cardEarned");
    await expect(card(1)).toBeVisible();
  },
};
