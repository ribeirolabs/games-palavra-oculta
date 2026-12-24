import type { Meta, StoryObj } from "@storybook/react-vite";
import { useEffect, useState, type ComponentType } from "react";
import { expect, userEvent, waitFor } from "storybook/test";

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
import { t } from "../i18n";
import { AnimationLayer, AnimationQueue, type AnimationProps } from ".";
import ShopSkipAnimation, {
  ShopNotice,
  ShopNoticeExit,
} from "./anim-shop-skip";
import { noticeShown } from "./anim-shop-skip.timing";

// Developer text, not game text. "Replay" plays the action again; the notice
// stories' "Continuar" gives the round, as its action does.

/** How many scenes mounted since the story started. */
const mounted = { n: 0 };
const counted = (Scene: ComponentType<AnimationProps>) =>
  function Counted(props: AnimationProps) {
    useEffect(() => {
      mounted.n += 1;
    }, []);
    return <Scene {...props} />;
  };
const files = {
  "anim-shop-skip": counted(ShopSkipAnimation),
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

/** Bia with the X-Ray a Comum gave her, and Davi able to pay. */
const afterBuying = () =>
  players({ bia: 7, davi: 9 }).map((p) =>
    p.id === "bia" ? { ...p, hand: [up("x-ray")] } : p,
  );

/** The shop with `index` on their turn: a payer has a full clock, and a buyer waiting for Continuar none. */
const shopAt = (
  index: number,
  events: GameEvent[] = [],
  scores?: Partial<Record<string, number>>,
  bought?: "common",
) => {
  const list = bought ? afterBuying() : players(scores);
  const broke = list[index]!.score < 2;
  return publicView(
    state({
      players: list,
      phase: { kind: "shop", order, index, option: null, bought },
      countdown:
        broke || bought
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

const noticePhase: GameState["phase"] = {
  kind: "shop",
  order,
  index: order.length,
  option: null,
  nobodyCanBuy: true,
};
/** Waiting on the notice's Continuar. */
const waiting = (events: GameEvent[], over: Partial<GameState> = {}) =>
  publicView(
    state({ phase: noticePhase, events, nextId: events.length + 1, ...over }),
  );
/** Continuar's result: the round, with no event. */
const continued = round([], { lastAction: { type: "closeNobodyCanBuy" } });
/** The round's results, before the shop. */
const results = (over: Partial<GameState> = {}) => publicView(state(over));

const skip = (id: number, player: string): GameEvent => ({
  id,
  kind: "shopSkipped",
  player,
});
/** The "nobody can buy" notice comes up. */
const notice = (id: number): GameEvent => ({
  id,
  kind: "shopSkipped",
  player: null,
  reason: "nobodyCanBuy",
});
/** Continuar after a purchase of a Comum. */
const goOn = (player: string): GameEvent => ({
  id: 1,
  kind: "shopContinued",
  player,
  option: "common",
});

/** What the screen shows under the layer: the shopper's shop, the notice once the scenes are done, or the round. */
function Under({ view, resting }: { view: PublicView; resting: boolean }) {
  const { phase } = view;
  const shopper =
    phase.kind === "shop" && !noticeShown(view)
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
            bought={view.phase.kind === "shop" ? view.phase.bought : undefined}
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
  const resting = idle === view.events && noticeShown(view);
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
          <ShopNoticeExit view={view} />
        </AnimationLayer>
      </main>
    </div>
  );
}

const meta = {
  title: "Animations/ShopSkip",
  component: Replay,
  parameters: { layout: "fullscreen" },
  beforeEach: () => {
    mounted.n = 0;
  },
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
  play: async (context) => {
    await plays(context);
    const dim = context.canvasElement.querySelectorAll(".brightness-36");
    await expect(dim).toHaveLength(4);
  },
};

/** Rui skips, and Bia rolls in: the cards light up and the clock pops in at 15. */
export const PayerAfterBroke: Story = {
  args: { before: shopAt(2), after: shopAt(3, [skip(1, "rui")]) },
  play: async (context) => {
    await plays(context);
    await expect(
      context.canvas.getByRole("timer", {
        name: t("ui-countdown-ring.label", { n: 15 }),
      }),
    ).toBeVisible();
  },
};

const nobody = { nina: 0, bia: 1 };

/** The notice is up once its scenes end. */
const noticeUp: Story["play"] = async (context) => {
  await plays(context);
  await expect(context.canvasElement.textContent).toContain(
    t("shop-leave-rules.nobodyCanBuy"),
  );
};
const exit = (root: HTMLElement) =>
  root.querySelector('[data-part="notice-exit"]');

/** Nobody can pay at the opening: the veil, then the notice, no "Fecha a loja". Continuar plays its exit. */
export const NoticeAtOpening: Story = {
  args: {
    before: results({ players: players(nobody) }),
    after: waiting([notice(1)], { players: players(nobody) }),
    closed: continued,
  },
  play: async (context) => {
    await noticeUp(context);
    await userEvent.click(
      context.canvas.getByRole("button", { name: "Continuar" }),
    );
    await expect(exit(context.canvasElement)).not.toBeNull();
    await waitFor(() => expect(exit(context.canvasElement)).toBeNull(), {
      timeout: 5_000,
    });
  },
};

/** Nina skips with only broke players after her: the tap, the close, then the notice. */
export const NoticeMidShop: Story = {
  args: {
    before: shopAt(0, [], { bia: 1 }),
    after: waiting([skip(1, "nina"), notice(2)], {
      players: players({ bia: 1 }),
    }),
    closed: continued,
  },
  play: noticeUp,
};

/** Bia's purchase waits as the last payer leaves: her hand's table closes, then the notice. */
export const NoticeAfterPurchase: Story = {
  args: {
    before: shopAt(3, [], undefined, "common"),
    after: waiting([notice(1)], { players: afterBuying() }),
    closed: continued,
  },
  play: noticeUp,
};

/** Nina's purchase goes on to Davi, who can pay: the options come in with his row, and the clock. */
export const ContinueToPayer: Story = {
  args: {
    before: shopAt(0, [], undefined, "common"),
    after: shopAt(1, [goOn("nina")], { davi: 9 }),
  },
  play: async (context) => {
    await plays(context);
    await expect(context.canvas.getByRole("timer")).toBeVisible();
  },
};

/** Davi's goes on to broke Rui: the options come in dim, with no clock. */
export const ContinueToBroke: Story = {
  args: {
    before: shopAt(1, [], undefined, "common"),
    after: shopAt(2, [goOn("davi")]),
  },
  play: async (context) => {
    await plays(context);
    await expect(context.canvas.queryByRole("timer")).toBeNull();
  },
};

/** Bia, the last shopper, skips: "Fecha a loja", and the round is there. */
export const CloseAfterLastSkip: Story = {
  args: { before: shopAt(3), after: round([skip(1, "bia")]) },
  play: plays,
};

/** Bia, the last shopper, bought: Continuar's tap, then "Fecha a loja". */
export const CloseAfterLastPurchase: Story = {
  args: {
    before: shopAt(3, [], undefined, "common"),
    after: round([goOn("bia")], { players: afterBuying() }),
  },
  play: plays,
};

/** No shop: nothing plays. */
export const RoundStartNoShop: Story = {
  args: { before: results(), after: round([]) },
  play: async (context) => {
    await plays(context);
    await expect(mounted.n).toBe(0);
  },
};

export const BrokeTurnReducedMotion: Story = {
  ...BrokeTurn,
  beforeEach: fakeReducedMotion,
};

/** The notice shows at once, and Continuar takes it away with no exit. */
export const NoticeAtOpeningReducedMotion: Story = {
  ...NoticeAtOpening,
  beforeEach: fakeReducedMotion,
  play: async (context) => {
    await noticeUp(context);
    await userEvent.click(
      context.canvas.getByRole("button", { name: "Continuar" }),
    );
    await expect(exit(context.canvasElement)).toBeNull();
  },
};

export const CloseAfterLastPurchaseReducedMotion: Story = {
  ...CloseAfterLastPurchase,
  beforeEach: fakeReducedMotion,
};
