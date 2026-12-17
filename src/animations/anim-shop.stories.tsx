import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";

import { Shop } from "../components/Shop/Shop";
import { Stage } from "../components/Stage/Stage";
import { WordBoard } from "../components/WordBoard/WordBoard";
import type {
  CardId,
  GameEvent,
  HeldCard,
  PublicView,
  ShopOption,
} from "../engine/types";
import { publicView } from "../engine/view";
import { makePlayer, makeRound, makeState } from "../fixtures";
import { AnimationLayer } from ".";
import ShopAnimation from "./anim-shop";

// Developer text, not game text.

const up = (card: CardId, roundsLeft: number | null = null): HeldCard => ({
  card,
  faceUp: true,
  roundsLeft,
});
const down = (card: CardId): HeldCard => ({
  card,
  faceUp: false,
  roundsLeft: null,
});

interface Purchase {
  name?: string;
  /** The buyer's score after paying. */
  score: number;
  /** The hand after: the discard gone, the bought card last. */
  hand: HeldCard[];
  option: ShopOption;
  discarded?: { card: CardId; index: number };
  /** Davi buys next; otherwise the new round has started. */
  next?: boolean;
}

/** The view right after a purchase, with its two events. */
function after({
  name = "Nina",
  score,
  hand,
  option,
  discarded,
  next = true,
}: Purchase): PublicView {
  const bought = hand[hand.length - 1]!;
  const events: GameEvent[] = [
    {
      id: 1,
      kind: "shopBought",
      player: "nina",
      option,
      discarded: discarded?.card ?? null,
      discardedIndex: discarded?.index ?? null,
    },
    {
      id: 2,
      kind: "cardEarned",
      player: "nina",
      card: bought.card,
      source: "shop",
      fullHand: discarded !== undefined,
    },
  ];
  return publicView(
    makeState({
      settings: { ...makeState().settings, shop: true },
      players: [
        makePlayer("nina", { name, score, hand }),
        makePlayer("davi", { name: "Davi", score: 9, hand: [up("shield")] }),
      ],
      roundNumber: next ? 3 : 4,
      round: makeRound(),
      turn: next
        ? null
        : { player: "nina", lettersCalled: 0, guesses: 0, cardsPlayed: 0 },
      phase: next
        ? { kind: "shop", order: ["nina", "davi"], index: 1, option: null }
        : { kind: "turn" },
      countdown: next
        ? {
            id: "1",
            kind: "shop",
            owner: null,
            durationMs: 15_000,
            endsAt: 15_000,
            remainingMs: 15_000,
          }
        : null,
      events,
      nextId: 3,
    }),
  );
}

/** What the screen shows under the layer: Davi's shop, or the new round. */
function Under({ view }: { view: PublicView }) {
  const davi = view.players.find((p) => p.id === "davi")!;
  return (
    <Stage
      players={null}
      word={
        <WordBoard
          look="stage"
          tiles={view.tiles}
          prizePosition={view.prizePosition}
        />
      }
      info={null}
      footer={null}
      overlay={
        view.phase.kind === "shop" && (
          <Shop
            player={davi}
            prices={view.settings.shopPrices}
            option={null}
            timer={view.countdown}
            now={0}
          />
        )
      }
    />
  );
}

/** The window: 1920×1080 by default, wider or taller to check the fit. */
interface Size {
  width?: number;
  height?: number;
}

function Replay({
  view,
  width = 1920,
  height = 1080,
}: { view: PublicView } & Size) {
  const [run, setRun] = useState(0);
  const [done, setDone] = useState(false);
  const [doneCalls, setDoneCalls] = useState(0);
  const event = view.events[0]!;
  return (
    <div>
      <button
        type="button"
        onClick={() => {
          setRun(run + 1);
          setDone(false);
        }}
      >
        Replay
      </button>{" "}
      onDone: {doneCalls}
      <main className="relative texture-stone" style={{ width, height }}>
        <Under view={view} />
        <AnimationLayer>
          {!done && (
            <ShopAnimation
              key={run}
              event={event}
              view={view}
              onDone={() => {
                setDone(true);
                setDoneCalls((n) => n + 1);
              }}
            />
          )}
        </AnimationLayer>
      </main>
    </div>
  );
}

const meta = {
  title: "Animations/Shop",
  component: Replay,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof Replay>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Nina buys an Incomum and gets X-Ray, 17 → 13. Davi is next: the result holds 1 s. */
export const Buy: Story = {
  args: {
    view: after({
      score: 13,
      hand: [up("block"), up("x-ray")],
      option: "uncommon",
    }),
  },
};

/** The design's full hold, then the new round. */
export const BuyLastBuyer: Story = {
  args: {
    view: after({
      score: 13,
      hand: [up("block"), up("x-ray")],
      option: "uncommon",
      next: false,
    }),
  },
};

/** 17 → 15, the defense back all the way: no defense id anywhere in the DOM. */
export const BuyDefense: Story = {
  args: {
    view: after({
      score: 15,
      hand: [up("block"), down("reverse")],
      option: "defense",
      next: false,
    }),
  },
};

/** X-Ray at slot 0 thrown away, Dobro bought: the cards close up when the layer goes. */
export const FullHandFirstCard: Story = {
  args: {
    view: after({
      score: 13,
      hand: [up("block"), down("reverse"), up("double")],
      option: "uncommon",
      discarded: { card: "x-ray", index: 0 },
    }),
  },
};

export const FullHandLastCard: Story = {
  args: {
    view: after({
      score: 13,
      hand: [up("block"), up("x-ray"), up("double")],
      option: "uncommon",
      discarded: { card: "remove-1-letter", index: 2 },
    }),
  },
};

/** The face-down defense falls as its back. */
export const FullHandDefenseThrownAway: Story = {
  args: {
    view: after({
      score: 15,
      hand: [up("block"), up("x-ray"), up("pressure")],
      option: "common",
      discarded: { card: "reverse", index: 2 },
    }),
  },
};

export const Rare: Story = {
  args: {
    view: after({
      score: 10,
      hand: [up("block"), up("toll", 3)],
      option: "rare",
    }),
  },
};

export const LongName: Story = {
  args: {
    view: after({
      name: "Maria Eduarda Albuquerque",
      score: 13,
      hand: [up("block"), up("x-ray")],
      option: "uncommon",
    }),
  },
};

/** Nothing is drawn; onDone is called at once. */
export const Skipped: Story = {
  args: {
    view: {
      ...after({ score: 17, hand: [up("block")], option: "common" }),
      events: [{ id: 1, kind: "shopSkipped", player: "nina" }],
    },
  },
};

/** A 21:9 window: the stage widens; the copies must reach its sides. */
export const Wide2560: Story = {
  args: { ...Buy.args, width: 2560, height: 1080 },
};

/** A 4:3 window: the stage grows taller; parts on the footer sit lower. */
export const Tall1440x1080: Story = {
  args: { ...Buy.args, width: 1440, height: 1080 },
};
