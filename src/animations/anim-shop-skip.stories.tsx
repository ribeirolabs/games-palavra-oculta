import type { Meta, StoryObj } from "@storybook/react-vite";
import { useEffect, useState } from "react";
import { expect, waitFor } from "storybook/test";

import { Shop } from "../components/Shop/Shop";
import { Stage } from "../components/Stage/Stage";
import { WordBoard } from "../components/WordBoard/WordBoard";
import type {
  CardId,
  GameEvent,
  GameState,
  HeldCard,
  PublicView,
} from "../engine/types";
import { publicView } from "../engine/view";
import { makePlayer, makeRound, makeState } from "../fixtures";
import { fakeReducedMotion } from "../fixtures/anim-attack-open";
import { AnimationQueue, AnimationLayer } from ".";
import ShopAnimation from "./anim-shop";
import ShopSkipAnimation, { ShopNotice } from "./anim-shop-skip";
import {
  noticeEvent,
  SHOP_NOTICE,
  SHOP_NOTICE_CLOSED,
} from "./anim-shop-skip.timing";

// Developer text, not game text. "Replay" plays the action again; the notice
// stories' "Continuar" sends its placeholder event.

const files = {
  "anim-shop": ShopAnimation,
  "anim-shop-skip": ShopSkipAnimation,
};

const up = (card: CardId): HeldCard => ({
  card,
  faceUp: true,
  roundsLeft: null,
});
const down = (card: CardId): HeldCard => ({
  card,
  faceUp: false,
  roundsLeft: null,
});

const order = ["nina", "davi", "rui", "bia"];
/** The design's four: Nina 17, Davi 1, Rui 0, Bia 9. A face-down shield must never reach the DOM. */
const players = (scores: Partial<Record<string, number>> = {}) => [
  makePlayer("nina", {
    name: "Nina",
    score: scores.nina ?? 17,
    hand: [up("block"), up("double")],
  }),
  makePlayer("davi", {
    name: "Davi",
    score: scores.davi ?? 1,
    hand: [down("shield"), up("curse")],
  }),
  makePlayer("rui", {
    name: "Rui",
    score: scores.rui ?? 0,
    hand: [up("pressure"), up("x-ray"), up("block")],
  }),
  makePlayer("bia", { name: "Bia", score: scores.bia ?? 9 }),
];

const state = (over: Partial<GameState>) =>
  makeState({
    settings: { ...makeState().settings, shop: true },
    players: players(),
    roundNumber: 3,
    round: makeRound(),
    turn: null,
    phase: { kind: "roundEnd", end: { kind: "nobody" } },
    events: [],
    nextId: 1,
    ...over,
  });

/** The shop with `index` on their turn: a payer has a full clock. */
const shopAt = (
  index: number,
  events: GameEvent[] = [],
  scores?: Partial<Record<string, number>>,
) => {
  const list = players(scores);
  const broke = list[index]!.score < 2;
  return publicView(
    state({
      players: list,
      phase: { kind: "shop", order, index, option: null },
      countdown: broke
        ? null
        : {
            id: "1",
            kind: "shop",
            owner: null,
            durationMs: 15_000,
            endsAt: 15_000,
            remainingMs: 15_000,
          },
      events,
      nextId: events.length + 1,
    }),
  );
};

/** The round under way: the shop is over. */
const round = (events: GameEvent[] = [], over: Partial<GameState> = {}) =>
  publicView(
    state({
      roundNumber: 4,
      phase: { kind: "turn" },
      turn: { player: "nina" },
      events,
      nextId: events.length + 1,
      ...over,
    }),
  );

/** Waiting on the notice, phase left as the action found it. */
const waiting = (events: GameEvent[], over: Partial<GameState> = {}) =>
  publicView(state({ events, nextId: events.length + 1, ...over }));

const skip = (id: number, player: string): GameEvent => ({
  id,
  kind: "shopSkipped",
  player,
});
/** Bia buys a Comum and gets X-Ray, 9 → 7. */
const purchase = (id: number): GameEvent[] => [
  {
    id,
    kind: "shopBought",
    player: "bia",
    option: "common",
    discarded: null,
    discardedIndex: null,
  },
  {
    id: id + 1,
    kind: "cardEarned",
    player: "bia",
    card: "x-ray",
    source: "shop",
    fullHand: false,
  },
];
const bought = () =>
  players({ bia: 7 }).map((p) =>
    p.id === "bia" ? { ...p, hand: [up("x-ray")] } : p,
  );

/** What the screen shows under the layer: the shopper's shop, the notice once the scenes are done, or the round. */
function Under({ view, resting }: { view: PublicView; resting: boolean }) {
  const { phase } = view;
  const shopper =
    phase.kind === "shop"
      ? view.players.find((p) => p.id === phase.order[phase.index])
      : undefined;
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
        shopper ? (
          <Shop
            player={shopper}
            prices={view.settings.shopPrices}
            option={null}
            timer={view.countdown}
            now={0}
          />
        ) : (
          resting && (
            <div className="relative size-full">
              <div className="absolute inset-0 bg-iron-975/[.985]" />
              <ShopNotice />
            </div>
          )
        )
      }
    />
  );
}

/** Mounts `before`, then plays the action that gives `after`. */
function Replay({
  before,
  after,
  closed,
  width = 1920,
  height = 1080,
}: {
  before: PublicView;
  after: PublicView;
  /** The notice's Continuar gives this view. */
  closed?: PublicView;
  width?: number;
  height?: number;
}) {
  const [run, setRun] = useState(0);
  const [view, setView] = useState(before);
  const [idle, setIdle] = useState<PublicView["events"] | null>(null);
  useEffect(() => {
    setView(before);
    const timer = setTimeout(() => setView(after));
    return () => clearTimeout(timer);
  }, [run, before, after]);
  const events: readonly { kind: string }[] = view.events;
  const resting =
    idle === view.events && events.some((e) => e.kind === SHOP_NOTICE);
  const done = view === after && idle === view.events;
  return (
    <div>
      <button type="button" onClick={() => setRun(run + 1)}>
        Replay
      </button>{" "}
      <output data-done={done || undefined}>{done && "done"}</output>{" "}
      {closed && (
        <button type="button" onClick={() => setView(closed)}>
          Continuar
        </button>
      )}
      <main className="relative texture-stone" style={{ width, height }}>
        <Under view={view} resting={resting} />
        <AnimationLayer>
          <AnimationQueue
            key={run}
            view={view}
            files={files}
            onIdle={setIdle}
          />
        </AnimationLayer>
      </main>
    </div>
  );
}

const meta = {
  title: "Animations/ShopSkip",
  component: Replay,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof Replay>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The action's scenes all end, and the shield never shows. */
const plays: Story["play"] = async ({ canvasElement }) => {
  await waitFor(
    () => expect(canvasElement.querySelector("[data-done]")).not.toBeNull(),
    { timeout: 10_000 },
  );
  await expect(canvasElement.innerHTML).not.toContain("shield");
};

/** Nina skips, and Davi, who can pay, rolls in: the clock goes back to 15. */
export const ChosenSkip: Story = {
  args: {
    before: shopAt(0, [], { davi: 9 }),
    after: shopAt(1, [skip(1, "nina")], { davi: 9 }),
  },
  play: plays,
};

/** Nina skips, and broke Davi rolls in: the clock leaves and the cards dim. */
export const BrokeTurn: Story = {
  args: { before: shopAt(0), after: shopAt(1, [skip(1, "nina")]) },
  play: async (context) => {
    await plays(context);
    await expect(context.canvasElement.textContent).toContain(
      "Davi não tem pontos suficientes",
    );
    await expect(context.canvas.queryByRole("timer")).toBeNull();
  },
};

/** Davi skips, and broke Rui rolls in: the cards stay dim. */
export const SecondBroke: Story = {
  args: { before: shopAt(1), after: shopAt(2, [skip(1, "davi")]) },
  play: plays,
};

/** Rui skips, and Bia rolls in: the cards light up and the clock pops in at 15. */
export const PayerAfterBroke: Story = {
  args: { before: shopAt(2), after: shopAt(3, [skip(1, "rui")]) },
  play: plays,
};

const nobody = { nina: 0, bia: 1 };

/** Nobody can pay at the opening: the veil, then the notice, no "Fecha a loja". */
export const NoticeAtOpening: Story = {
  args: {
    before: waiting([], { players: players(nobody) }),
    after: waiting([noticeEvent(1, SHOP_NOTICE)], { players: players(nobody) }),
    closed: round([noticeEvent(2, SHOP_NOTICE_CLOSED)]),
  },
  play: plays,
};

/** Nina skips with only broke players after her: the tap, the close, then the notice. */
export const NoticeMidShop: Story = {
  args: {
    before: shopAt(0, [], { bia: 1 }),
    after: waiting([skip(1, "nina"), noticeEvent(2, SHOP_NOTICE)], {
      players: players({ bia: 1 }),
    }),
    closed: round([noticeEvent(3, SHOP_NOTICE_CLOSED)]),
  },
  play: plays,
};

/** Bia buys, and nobody after her can: anim-shop closes with the veil kept, then the notice. */
export const NoticeAfterPurchase: Story = {
  args: {
    before: shopAt(3),
    after: waiting([...purchase(1), noticeEvent(3, SHOP_NOTICE)], {
      players: bought(),
    }),
    closed: round([noticeEvent(4, SHOP_NOTICE_CLOSED)]),
  },
  play: plays,
};

/** Bia, the last shopper, skips: "Fecha a loja", and the round is there. */
export const CloseAfterLastSkip: Story = {
  args: { before: shopAt(3), after: round([skip(1, "bia")]) },
  play: plays,
};

/** Bia, the last shopper, buys: the purchase, then "Fecha a loja". */
export const CloseAfterLastPurchase: Story = {
  args: {
    before: shopAt(3),
    after: round(purchase(1), { players: bought() }),
  },
  play: plays,
};

/** No shop: nothing plays. */
export const RoundStartNoShop: Story = {
  args: { before: waiting([]), after: round([]) },
  play: plays,
};

export const BrokeTurnReducedMotion: Story = {
  ...BrokeTurn,
  beforeEach: fakeReducedMotion,
};

export const NoticeAtOpeningReducedMotion: Story = {
  ...NoticeAtOpening,
  beforeEach: fakeReducedMotion,
};

export const CloseAfterLastPurchaseReducedMotion: Story = {
  ...CloseAfterLastPurchase,
  beforeEach: fakeReducedMotion,
};
