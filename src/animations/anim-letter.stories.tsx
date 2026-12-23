import type { Meta, StoryObj } from "@storybook/react-vite";
import { useCallback, useState } from "react";
import { expect, waitFor, within } from "storybook/test";

import { PlayerPanel, PlayerRow } from "../components/PlayerPanel/PlayerPanel";
import { RoundInfo } from "../components/RoundInfo/RoundInfo";
import { Stage } from "../components/Stage/Stage";
import { StageFooter } from "../components/StageFooter/StageFooter";
import { waitingOf } from "../components/StageFooter/wells";
import { StreakTray } from "../components/StreakTray/StreakTray";
import { WordBoard } from "../components/WordBoard/WordBoard";
import { toHeldCard } from "../engine/hand";
import { reduce } from "../engine/reduce";
import type {
  ActionInput,
  ActiveEffect,
  GameState,
  Letter,
  MessageKey,
  Player,
  PublicGameEvent,
  PublicView,
  Settings,
} from "../engine/types";
import { publicView } from "../engine/view";
import { positionsOf } from "../engine/word";
import { makePlayer, makeRound, makeState, sampleSettings } from "../fixtures";
import {
  act,
  atStart,
  badgePops,
  doubleGame,
  doubleLeaves,
  eventually,
  handCards,
  near,
  offers,
  offersAtOnce,
  oldPile,
  part,
  pointBadges,
  realBet,
  realHand,
  realPile,
  record,
  results,
  settled,
  shown,
  showsPoints,
  stageScore,
  stageWorth,
  staysPut,
  goOn,
  undo,
} from "../fixtures/anim-double";
import { DoubleGame } from "../fixtures/DoubleGame";
import { still } from "../fixtures/idle";
import { t } from "../i18n";
import { AnimationLayer } from ".";
import LetterAnimation from "./anim-letter";
import { panelScore, tileOf } from "./motion";

// Developer text, not game text.

/** The TV stage in the after view, with the animation on the layer above it. */
function TvStage({
  view,
  before,
  single = false,
}: {
  view: PublicView;
  before?: PublicView;
  single?: boolean;
}) {
  const [run, setRun] = useState(0);
  const [playing, setPlaying] = useState(true);
  const onDone = useCallback(() => setPlaying(false), []);
  const current = view.turn?.player ?? null;
  const player = view.players.find((p) => p.id === current);
  const event = view.events[0];

  return (
    <div>
      <button
        type="button"
        onClick={() => {
          setRun(run + 1);
          setPlaying(true);
        }}
      >
        Replay
      </button>
      <main className="relative h-[1080px] w-[1920px]">
        <Stage
          players={
            <PlayerRow>
              {view.players.map((player) => (
                <PlayerPanel
                  key={player.id}
                  player={player}
                  layout="tv"
                  role={
                    player.id === current
                      ? "current"
                      : player.id === view.nextPlayer
                        ? "next"
                        : undefined
                  }
                  maxWrongLetters={view.settings.maxWrongLetters}
                  streak={
                    player.id === current &&
                    player.streak !== null && (
                      <StreakTray
                        streak={player.streak}
                        length={view.settings.streakLength}
                      />
                    )
                  }
                />
              ))}
            </PlayerRow>
          }
          word={
            <WordBoard
              look="stage"
              tiles={view.tiles}
              prizePosition={view.prizePosition}
            />
          }
          info={
            <RoundInfo
              hint={
                view.category === null
                  ? null
                  : t(`categories.${view.category}` as MessageKey)
              }
              round={view.roundNumber}
              gameEnd={view.settings.gameEnd}
              worth={view.wordValue}
            />
          }
          footer={
            <StageFooter
              letters={view.letters}
              hand={player?.hand ?? []}
              waiting={waitingOf(player)}
              onLetter={single ? () => {} : undefined}
            />
          }
        />
        <AnimationLayer>
          {playing && event && (
            <LetterAnimation
              key={run}
              event={event}
              view={view}
              before={before}
              onDone={onDone}
            />
          )}
        </AnimationLayer>
      </main>
    </div>
  );
}

// The tv-round sample: Nina to play, Davi next, Rui out.
const players: Player[] = [
  makePlayer("bia", { name: "Bia", score: 14 }),
  makePlayer("leo", { name: "Leo", score: 9, wrongLetters: 1 }),
  makePlayer("nina", {
    name: "Nina",
    score: 17,
    roundPoints: 4,
    streak: 1,
    wrongLetters: 1,
  }),
  makePlayer("davi", { name: "Davi", score: 6 }),
  makePlayer("rui", { name: "Rui", score: 12, out: true }),
];

interface Game {
  word?: string;
  called?: string;
  prizePosition?: number | null;
  settings?: Partial<Settings>;
  players?: Player[];
  effects?: ActiveEffect[];
}

/** Nina to play on `word`, with `called` already called. */
function game({
  word = "aeroporto",
  called = "aotmns",
  prizePosition = null,
  settings,
  players: list = players,
  effects = [],
}: Game = {}): GameState {
  const letters = [...called.toUpperCase()] as Letter[];
  return makeState({
    settings: { ...sampleSettings, screenMode: "split", ...settings },
    players: list,
    round: makeRound({
      word,
      category: "places",
      called: letters,
      revealed: letters.flatMap((l) => positionsOf(word, l)),
      prizePosition,
      startingPlayer: "bia",
    }),
    roundNumber: 3,
    turn: { player: "nina" },
    effects,
    nextId: 100,
  });
}

/** The view after Nina calls `letter`. */
function after(letter: Letter, setup?: Game): PublicView {
  return publicView(
    reduce(game(setup), { type: "callLetter", letter, now: 0, seed: 1 }),
  );
}

/** A card changed what the letter scored, or how it was found. */
function retold(
  view: PublicView,
  change: Partial<Extract<PublicGameEvent, { kind: "letterRevealed" }>>,
  lastActionType = view.lastActionType,
): PublicView {
  const was = view.events.find((e) => e.kind === "letterRevealed");
  // The stage shows what the edited event scored, not what the engine did.
  const extra =
    was?.kind === "letterRevealed" && change.points !== undefined
      ? change.points - was.points
      : 0;
  return {
    ...view,
    lastActionType,
    players: view.players.map((p) =>
      p.id === was?.player
        ? {
            ...p,
            score: p.score + extra,
            roundPoints: p.roundPoints + extra,
          }
        : p,
    ),
    events: view.events.map((event) =>
      event.kind === "letterRevealed" ? { ...event, ...change } : event,
    ),
  };
}

const meta = {
  title: "Animations/Letter",
  component: TvStage,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof TvStage>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The reference: R at two positions of a nine-letter word. */
export const Right: Story = { args: { view: after("R") } };

export const RightOneTile: Story = { args: { view: after("P") } };

export const RightFourTiles: Story = {
  args: { view: after("A", { word: "barbatana", called: "tn" }) },
};

export const Wrong: Story = {
  args: { view: after("Z", { settings: { maxWrongLetters: 3 } }) },
};

export const WrongNoLimit: Story = { args: { view: after("Z") } };

export const Star: Story = {
  args: { view: after("T", { called: "aoms", prizePosition: 7 }) },
};

export const StarTwice: Story = {
  args: { view: after("R", { prizePosition: 6 }) },
};

/** Two "+0" chips that fade, no score bump, a diamond. */
export const Cursed: Story = {
  args: { view: retold(after("R"), { points: 0 }) },
};

export const Double: Story = {
  args: { view: retold(after("R"), { points: 4 }) },
};

/** Two "+1" chips and no diamond. */
export const XRayTwoTiles: Story = {
  args: { view: retold(after("R"), { points: 2 }, "choosePosition") },
};

export const XRayOneTile: Story = {
  args: { view: retold(after("P"), { points: 0 }, "choosePosition") },
};

/** The star turns away with its tile and doesn't float. */
export const XRayOnThePrize: Story = {
  args: {
    view: retold(
      after("P", { prizePosition: 4 }),
      { points: 0, prize: false },
      "choosePosition",
    ),
  },
};

export const ShopOn: Story = {
  args: { view: after("R", { settings: { shop: true } }) },
};

export const LongPhrase: Story = {
  args: {
    view: after("C", { word: "pão de queijo com café", called: "aoe" }),
  },
};

export const EightPlayers: Story = {
  args: {
    view: after("R", {
      players: [
        "Bia",
        "Maria Eduarda Albuquerque",
        "Nina",
        "Davi",
        "Rui",
        "Leo",
        "Caio",
        "Lia",
      ].map((name, i) =>
        makePlayer(name === "Nina" ? "nina" : `p${i}`, {
          name,
          score: i * 3,
          streak: name === "Nina" ? 1 : 0,
        }),
      ),
    }),
  },
};

/** The trays on screen that count `count` of 3: the real one and the scene's. */
const traysAt = (root: HTMLElement, count: number) =>
  within(root).queryAllByRole("img", {
    name: t("ui-streak-tray.label", { count, length: 3 }),
    hidden: true,
  });

/** The new diamond stays empty until it lands, after the points. */
export const FillsDiamond: Story = {
  args: { view: after("R", { settings: { streakLength: 3 } }) },
  play: async ({ canvasElement }) => {
    const trays = (count: number) => traysAt(canvasElement, count);
    const real = trays(2)[0]!;
    await waitFor(() => expect(trays(1)).toHaveLength(1));
    const copy = trays(1)[0]!;
    const [a, b] = [copy, real].map((el) => el.getBoundingClientRect());
    for (const side of ["left", "top", "width", "height"] as const)
      await expect(Math.abs(a![side] - b![side])).toBeLessThan(1);
    await eventually(() => expect(trays(1)).toHaveLength(0));
    // It filled in the scene, not by the scene's end.
    await expect(copy.isConnected).toBe(true);
  },
};

/** The letter completes the streak: the tray fills as the last diamond lands, though its card spent it. */
export const CompletesStreak: Story = {
  args: {
    view: after("R", {
      settings: { streakLength: 3 },
      players: players.map((p) => (p.id === "nina" ? { ...p, streak: 2 } : p)),
    }),
  },
  play: async ({ canvasElement }) => {
    const tray = (count: number) => traysAt(canvasElement, count);
    await waitFor(() => expect(tray(2)).toHaveLength(1));
    await expect(tray(3)).toHaveLength(0);
    await eventually(() => expect(tray(3)).toHaveLength(1));
    const full = tray(3)[0]!.getBoundingClientRect();
    const real = tray(0)[0]!.getBoundingClientRect();
    for (const side of ["left", "top", "width", "height"] as const)
      await expect(Math.abs(full[side] - real[side])).toBeLessThan(1);
  },
};

/**
 * Nina's panel keeps her old 17 and +4 until the last number reaches the score,
 * then adds the letter's points.
 */
const panelWaits =
  (points: number, tiles: number): Story["play"] =>
  async ({ canvasElement }) => {
    const gain = (n: number) =>
      within(canvasElement)
        .queryAllByRole("img", {
          name: t("ui-player-panel.roundPoints", { n }),
          hidden: true,
        })
        .some(shown);
    await eventually(() =>
      expect(part(canvasElement, "before-players")).not.toBeNull(),
    );
    await expect(stageScore(canvasElement)).toBe("17");
    await expect(gain(4)).toBe(true);
    await expect(gain(4 + points)).toBe(false);
    // Never a frame without a score on screen.
    const scores = record(() => stageScore(canvasElement));
    await eventually(() => expect(gain(4 + points)).toBe(true));
    const chip = part(canvasElement, `chip-${tiles - 1}`)!;
    const score = [...canvasElement.querySelectorAll('[data-part="players"]')]
      .map((row) => panelScore(row.parentElement, 2))
      .find(shown)!;
    const middle = (el: Element) => {
      const { x, y, width, height } = el.getBoundingClientRect();
      return [x + width / 2, y + height / 2] as const;
    };
    const [a, b] = [middle(chip), middle(score)];
    await expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeLessThan(40);
    await expect(score.textContent).toBe(String(17 + points));
    await expect(scores.stop()).toEqual(["17", String(17 + points)]);
  };

const before = publicView(game());

export const PanelWaitsForPoints: Story = {
  args: { view: after("R"), before },
  play: panelWaits(2, 2),
};

export const PanelWaitsForDoubledPoints: Story = {
  args: { view: retold(after("R"), { points: 4 }), before },
  play: panelWaits(4, 2),
};

/** Clickable alphabet, so the cover is a clickable key. */
export const SingleScreen: Story = {
  args: { view: after("R"), single: true },
};

const doubleWaiting: Game = {
  players: players.map((p) =>
    p.id === "nina" ? { ...p, hand: [toHeldCard("x-ray")] } : p,
  ),
  effects: [
    {
      id: 1,
      card: "double",
      from: "nina",
      on: "nina",
      sinceRound: 3,
      spent: false,
      slot: 0,
    },
  ],
};

/** The old hand has the Double, lifted, until the letter shows its result. Then the real one does. */
export const DoubleWaiting: Story = {
  args: {
    view: after("R", doubleWaiting),
    before: publicView(game(doubleWaiting)),
  },
  play: async ({ canvasElement }) => {
    const pops = badgePops(canvasElement);
    await waitFor(() => expect(shown(oldPile(canvasElement))).toBe(true));
    await expect(shown(realPile(canvasElement))).toBe(false);
    // By its label: the real hand is hidden, so it has no role.
    const well = canvasElement
      .querySelector(`[aria-label="${t("ui-stage-footer.hand")}"]`)!
      .children[0]!.getBoundingClientRect();
    const lifted = oldPile(canvasElement)!.getBoundingClientRect();
    await expect(Math.abs(lifted.left - 6 - well.left)).toBeLessThan(1);
    await expect(Math.abs(lifted.top + 22 - well.top)).toBeLessThan(1);
    await eventually(() => expect(shown(realPile(canvasElement))).toBe(true));
    await expect(shown(oldPile(canvasElement))).toBe(false);
    await eventually(() => expect(oldPile(canvasElement)).toBeNull());
    await expect(pops.stop()).toBe(1);
  },
};

// With an active Double, on the real screens. "Host" plays the story's action.

type DoubleStory = StoryObj<typeof DoubleGame>;
const onSingle = (story: DoubleStory): DoubleStory => ({
  ...story,
  render: (args) => <DoubleGame {...args} single />,
});
const call = (letter: Letter): ActionInput => ({ type: "callLetter", letter });
const at = (position: number): ActionInput => ({
  type: "choosePosition",
  position,
});

/** The score keeps 17 until the card lands, then counts up once to `total`. */
const scoresTo =
  (total: number): DoubleStory["play"] =>
  async ({ canvasElement }) => {
    const scores = record(() => stageScore(canvasElement));
    const early = record(
      () => shown(oldPile(canvasElement)) && stageScore(canvasElement) !== "17",
    );
    await act(canvasElement);
    await doubleLeaves(canvasElement);
    await eventually(() =>
      expect(stageScore(canvasElement)).toBe(String(total)),
    );
    await expect(early.stop()).toEqual([false]);
    const seen = scores.stop().map(Number);
    await expect(seen).toEqual([...new Set(seen)].sort((a, b) => a - b));
    await expect(realPile(canvasElement)).toBeFalsy();
  };

/** The card never moves, and the score goes to each of `totals`. The badge pops once for each that scores. */
const keeps =
  (...totals: number[]): DoubleStory["play"] =>
  async ({ canvasElement }) => {
    const scores = record(() => stageScore(canvasElement));
    let last = 17;
    for (const total of totals) {
      const pops = badgePops(canvasElement);
      await staysPut(canvasElement);
      await expect(stageScore(canvasElement)).toBe(String(total));
      await expect(pops.stop()).toBe(total > last ? 1 : 0);
      last = total;
    }
    await expect([...new Set(scores.stop())]).toEqual([
      ...new Set(["17", ...totals.map(String)]),
    ]);
    await expect(shown(realPile(canvasElement))).toBe(true);
  };

/** The middle of an element's text, and its width. */
const textBox = (el: Element) => {
  const range = document.createRange();
  range.selectNodeContents(el);
  const { x, y, width, height } = range.getBoundingClientRect();
  return { x: x + width / 2, y: y + height / 2, width };
};
/** Before `play`, whose letter opens the `tile`-th closed tile first: its number starts on that tile's badge, as large. */
const risesFrom =
  (tile: number, play: DoubleStory["play"]): DoubleStory["play"] =>
  async (context) => {
    const { canvasElement: root } = context;
    await document.fonts.ready;
    const badge = textBox(pointBadges(root)[tile]!);
    const chip = () => part(root, "chip-0");
    const starts: ReturnType<typeof textBox>[] = [];
    const shows = record(() => {
      const el = chip();
      if (!shown(el) || starts.length > 0) return !!el;
      starts.push(atStart(el!, (el) => textBox(el.firstElementChild!)));
      return true;
    });
    await play!(context);
    shows.stop();
    for (const side of ["x", "y", "width"] as const)
      await expect(Math.abs(starts[0]![side] - badge[side])).toBeLessThan(1.5);
  };

/** The letter scores double, and the card stays for the next one. Each number rises from its tile's badge, and the other tiles keep theirs. */
export const DoubleHit: DoubleStory = {
  args: { actions: [call("R")] },
  render: (args) => <DoubleGame {...args} />,
  // The turning tiles would move the badges it starts on.
  beforeEach: still,
  play: showsPoints(
    ["+2"],
    risesFrom(1, async (context) => {
      await keeps(21)!(context);
      await expect(pointBadges(context.canvasElement)).toHaveLength(2);
    }),
  ),
};
export const DoubleHitSingle = onSingle(DoubleHit);

/** The next letter is doubled too. */
export const DoubleHitTwice: DoubleStory = {
  ...DoubleHit,
  args: { actions: [call("R"), call("P")] },
  play: keeps(21, 23),
};

/** Only this query is faked, and only while the story runs. */
const reduceMotion = () => {
  const real = window.matchMedia;
  window.matchMedia = (query) =>
    query === "(prefers-reduced-motion: reduce)"
      ? ({ matches: true } as MediaQueryList)
      : real.call(window, query);
  return () => {
    window.matchMedia = real;
  };
};

/** No scene: nothing pops. */
export const DoubleHitReducedMotion: DoubleStory = {
  ...DoubleHit,
  beforeEach: reduceMotion,
  play: async ({ canvasElement }) => {
    const pops = badgePops(canvasElement);
    await act(canvasElement);
    await eventually(() => expect(stageScore(canvasElement)).toBe("21"));
    await new Promise((resolve) => setTimeout(resolve, 300));
    await expect(shown(realPile(canvasElement))).toBe(true);
    await expect(pops.stop()).toBe(0);
  },
};

/** Eight players and a long name: the row is zoomed. */
export const DoubleHitCrowd: DoubleStory = {
  ...DoubleHit,
  args: { setup: { crowd: true }, actions: [call("R")] },
};
export const DoubleHitCrowdSingle = onSingle(DoubleHitCrowd);

export const DoubleHitFour: DoubleStory = {
  ...DoubleHit,
  args: { setup: { doubles: 2 }, actions: [call("R")] },
  play: showsPoints(["+4"], risesFrom(1, keeps(25))),
};

/** From a badge on a small tile, in the second row. */
export const DoubleHitLongPhrase: DoubleStory = {
  ...DoubleHit,
  args: {
    setup: { word: "quem não tem cão caça com gato", called: "aeo" },
    actions: [call("G")],
  },
  play: showsPoints(["+2"], risesFrom(11, keeps(19))),
};

/** The star's card lands in the hand beside the Double. */
export const DoubleHitStar: DoubleStory = {
  ...DoubleHit,
  args: { setup: { prizePosition: 4 }, actions: [call("P")] },
  play: async (context) => {
    const { canvasElement } = context;
    const caption = () => canvasElement.querySelector('[data-part="caption"]');
    const early = record(() => !!oldPile(canvasElement) && !!caption());
    await showsPoints(["+2"], risesFrom(2, keeps(19)))(context);
    await eventually(() => expect(caption()).toBeTruthy());
    await goOn(canvasElement);
    await eventually(() => expect(caption()).toBeNull());
    await expect(early.stop()).toEqual([false]);
    await expect(
      realHand(canvasElement)!.querySelectorAll('[role="img"][aria-label]')
        .length,
    ).toBeGreaterThan(0);
    await expect(shown(realPile(canvasElement))).toBe(true);
  },
};

/** The streak's card is the third held one: its place opens with Continuar. */
export const DoubleFourthPlace: DoubleStory = {
  ...DoubleHit,
  args: {
    setup: { streak: 2, hand: ["second-chance", "block"] },
    actions: [call("R")],
  },
  play: async ({ canvasElement }) => {
    const card = () => handCards(canvasElement).get("Segunda chance")!;
    const old = card().getBoundingClientRect();
    await act(canvasElement);
    await eventually(() => expect(shown(realHand(canvasElement))).toBe(true));
    await goOn(canvasElement);
    await eventually(() =>
      expect(realHand(canvasElement)!.children).toHaveLength(4),
    );
    await expect(near(atStart(card()), old)).toBe(true);
    await eventually(() =>
      expect(
        [...realHand(canvasElement)!.children].map((well) =>
          shown(well.firstElementChild),
        ),
      ).toEqual([true, true, true, true]),
    );
    await eventually(() =>
      expect(card().getBoundingClientRect().width).toBeLessThan(old.width - 9),
    );
  },
};
export const DoubleFourthPlaceSingle = onSingle(DoubleFourthPlace);

/** The letter completes the streak and turns the star: two cards, each with its Continuar, from one held card to three. */
export const DoubleEarnsTwo: DoubleStory = {
  ...DoubleHit,
  args: {
    setup: { streak: 2, prizePosition: 4, hand: ["second-chance"] },
    actions: [call("P")],
  },
  play: async ({ canvasElement }) => {
    const card = () => handCards(canvasElement).get("Segunda chance")!;
    const wells = () => [...realHand(canvasElement)!.children];
    await act(canvasElement);
    await eventually(() => expect(shown(realHand(canvasElement))).toBe(true));
    // One card at a time fills its place, each when it lands.
    const filled = record(() =>
      wells()
        .map((well) => (shown(well.firstElementChild) ? "x" : "-"))
        .join(""),
    );
    const lands = async (place: number) =>
      eventually(() => {
        // Continuar's scene flies it, in anim-discard.
        const a = canvasElement
          .querySelector('[data-part="new-card"]')!
          .getBoundingClientRect();
        const b = wells()[place]!.firstElementChild!.getBoundingClientRect();
        for (const side of ["left", "top", "width"] as const)
          expect(Math.abs(a[side] - b[side])).toBeLessThan(2);
      });
    // The streak card takes the empty place.
    await goOn(canvasElement);
    await lands(2);
    await eventually(() => expect(filled.seen.at(-1)).toBe("xxx"));
    // The prize card opens a fourth one.
    const old = card().getBoundingClientRect();
    await goOn(canvasElement);
    await eventually(() => expect(wells()).toHaveLength(4));
    await expect(near(atStart(card()), old)).toBe(true);
    await lands(3);
    await eventually(() => expect(filled.seen.at(-1)).toBe("xxxx"));
    await settled(canvasElement);
    await expect(filled.stop()).toEqual(["xx-", "xxx", "xxx-", "xxxx"]);
  },
};
export const DoubleEarnsTwoSingle = onSingle(DoubleEarnsTwo);

/** The last letter: the old row and hand stay until the round end's scene. */
export const DoubleHitCompletes: DoubleStory = {
  ...DoubleHit,
  args: { setup: { called: "aotmsep" }, actions: [call("R")] },
  play: async (context) => {
    const { canvasElement } = context;
    const early = record(
      () => !!oldPile(canvasElement) && shown(results(canvasElement)),
    );
    await showsPoints(["+2", ""], scoresTo(21))(context);
    await eventually(() => expect(shown(results(canvasElement))).toBe(true));
    await expect(early.stop()).toEqual([false]);
  },
};
export const DoubleHitCompletesSingle = onSingle(DoubleHitCompletes);

/** It drops once the word has said no; then the next hand and the offer. */
const misses: DoubleStory["play"] = async ({ canvasElement }) => {
  const early = record(
    () =>
      shown(oldPile(canvasElement)) &&
      (shown(realHand(canvasElement)) || shown(offers(canvasElement))),
  );
  await act(canvasElement);
  await doubleLeaves(canvasElement);
  await eventually(() => expect(shown(realHand(canvasElement))).toBe(true));
  await expect(early.stop()).toEqual([false]);
  await expect(realPile(canvasElement)).toBeFalsy();
};

export const DoubleMiss: DoubleStory = {
  ...DoubleHit,
  args: { actions: [call("Z")] },
  play: showsPoints(["+2", ""], misses, true),
};
/** With Rui's Cut In offer. */
export const DoubleMissSingle = onSingle(DoubleMiss);

/** The turn may go on, so the card stays and the offer comes as soon as the word said no. */
const staysWithOffer = async (root: HTMLElement) => {
  const piles = record(
    () =>
      shown(oldPile(root)) &&
      Number(getComputedStyle(oldPile(root)!).opacity) < 1,
  );
  await staysPut(root);
  await expect(piles.stop()).toEqual([false]);
  await expect(shown(realPile(root))).toBe(true);
  await expect(shown(offers(root))).toBe(true);
};

export const DoubleMissWithOffer: DoubleStory = {
  ...DoubleHit,
  args: { setup: { hand: ["second-chance"] }, actions: [call("Z")] },
  play: showsPoints(["+2"], ({ canvasElement }) =>
    staysWithOffer(canvasElement),
  ),
};

/** "Usar" comes with it, in the host's line. */
export const DoubleMissWithOfferSingle: DoubleStory = {
  ...onSingle(DoubleMissWithOffer),
  play: ({ canvasElement }) => offersAtOnce(canvasElement),
};

/** Nothing to score, and the card stays. The Curse is lifted: the points come to the tiles still closed as the scene ends. */
export const DoubleCursed: DoubleStory = {
  ...DoubleHit,
  args: { setup: { cursed: true }, actions: [call("R")] },
  play: async (context) => {
    const { canvasElement: root } = context;
    const during = record(() => !!oldPile(root) && pointBadges(root).length);
    await showsPoints(["", "+2"], keeps(17))(context);
    const seen = during.stop().filter((count) => count !== false);
    await expect(seen.slice(0, 3)).toEqual([0, 1, 2]);
    await expect(pointBadges(root)).toHaveLength(2);
  },
};

export const DoubleXRayScores: DoubleStory = {
  ...DoubleHit,
  args: { setup: { picking: true }, actions: [at(2)] },
  play: showsPoints(["", "+2"], keeps(21)),
};

/** X-Ray at the wrong-letter limit: until the letter lands, its key is grey like the others. */
export const XRayAtLimitSingle: DoubleStory = {
  render: (args) => <DoubleGame {...args} />,
  args: {
    single: true,
    start: (mode, now) => {
      const game = doubleGame({ doubles: 0, picking: true }, mode, now);
      return {
        ...game,
        settings: { ...game.settings, maxWrongLetters: 2 },
        players: game.players.map((p) =>
          p.id === "nina" ? { ...p, wrongLetters: 2 } : p,
        ),
      };
    },
    actions: [at(2)],
  },
  play: async ({ canvasElement }) => {
    await act(canvasElement);
    await eventually(() => expect(part(canvasElement, "cover")).not.toBeNull());
    const cover = part(canvasElement, "cover")!.firstElementChild!;
    // B isn't in the word, and nobody called it.
    const free = tileOf(canvasElement, "B")!;
    for (const look of ["color", "backgroundColor", "opacity"] as const)
      await expect(getComputedStyle(cover)[look]).toBe(
        getComputedStyle(free)[look],
      );
    await expect(getComputedStyle(free).opacity).toBe("0.6");
    await eventually(() => expect(part(canvasElement, "cover")).toBeNull());
  },
};

export const DoubleXRayScoresCursed: DoubleStory = {
  ...DoubleHit,
  args: { setup: { picking: true, cursed: true }, actions: [at(2)] },
  play: showsPoints([""], keeps(21)),
};

export const DoubleXRayScoresNothing: DoubleStory = {
  ...DoubleHit,
  args: { setup: { picking: true }, actions: [at(4)] },
  play: showsPoints(["", "+2"], keeps(17)),
};

/** The round end covers it where it was. */
export const DoubleXRayEndsRound: DoubleStory = {
  ...DoubleHit,
  args: { setup: { picking: true, called: "aotmser" }, actions: [at(4)] },
  play: showsPoints(["", "+2", ""], ({ canvasElement }) =>
    staysPut(canvasElement),
  ),
};

/** How far over its place the bet that shows is, at the stage's size, and its colors. */
const betNow = (root: HTMLElement) => {
  const bet = [
    ...root.querySelectorAll<HTMLElement>('[data-part="waiting-bet"]'),
  ].find(shown);
  if (!bet) return null;
  const { top, filter } = getComputedStyle(bet);
  return { lift: -parseFloat(top), grey: filter };
};
const settledGrey = "brightness(0.7) saturate(0.3)";
const inColor = (grey: string) =>
  grey === "none" || grey === "brightness(1) saturate(1)";
/** The bet's icon and badge as they show: "gold ×3", then "grey" once closed. */
const betMarks = (root: HTMLElement) => {
  const icon = [...root.querySelectorAll('[data-part="icon-bet"]')].find(shown);
  const badge = [
    ...root.querySelectorAll(
      '[data-part="waiting-bet"] [data-part="double-badge"]',
    ),
  ].some(shown);
  const gold = icon && getComputedStyle(icon).color === "rgb(240, 212, 138)";
  return `${gold ? "gold" : "grey"}${badge ? " ×3" : ""}`;
};

/**
 * The bet, its badge and its icon stay as they were until the word's value
 * starts to count from `from` to `to`; then it drops once and goes grey, the
 * badge goes and the icon turns grey. Undone, all are back at once.
 */
const betDrops =
  (from: string, to: string): DoubleStory["play"] =>
  async ({ canvasElement }) => {
    await expect(betNow(canvasElement)).toEqual({ lift: 28, grey: "none" });
    const frames: { lift: number; worth: string; at: number }[] = [];
    const marks = record(() => betMarks(canvasElement));
    const watch = record(() => {
      const bet = betNow(canvasElement);
      const worth = stageWorth(canvasElement);
      if (bet) frames.push({ lift: bet.lift, worth, at: performance.now() });
      if (bet?.lift === 28) return inColor(bet.grey) ? "lifted" : "grey";
      return bet ? "drops" : "gone";
    });
    await act(canvasElement);
    await eventually(() =>
      expect(betNow(canvasElement)).toEqual({ lift: 8, grey: settledGrey }),
    );
    await expect(watch.stop()).toEqual(["lifted", "drops"]);

    const lifts = frames.map(({ lift }) => lift);
    await expect(lifts).toEqual([...lifts].sort((a, b) => b - a));
    // Together: the first frames of the count barely change the number.
    const falls = frames.findIndex(({ worth }) => worth !== from);
    const drops = frames.findIndex(({ lift }) => lift < 28);
    await expect(Math.abs(frames[drops]!.at - frames[falls]!.at)).toBeLessThan(
      200,
    );

    await settled(canvasElement);
    await expect(stageWorth(canvasElement)).toBe(to);
    // The badge goes before the icon is edge-on, where it changes color.
    await expect(marks.stop()).toEqual(["gold ×3", "gold", "grey"]);
    await undo(canvasElement);
    await eventually(() =>
      expect(betNow(canvasElement)).toEqual({ lift: 28, grey: "none" }),
    );
    await expect(stageWorth(canvasElement)).toBe(from);
    await expect(betMarks(canvasElement)).toBe("gold ×3");
  };

const oldBet = (root: HTMLElement) =>
  root.querySelector('[data-part="before"] [data-part="waiting-bet"]');

/** A wrong letter: the bet drops, then the next hand and the offer come, and the number counts down to 14 or 8. */
const betMisses =
  (from: string, to: string): DoubleStory["play"] =>
  async (context) => {
    const { canvasElement: root } = context;
    const early = record(
      () =>
        shown(oldBet(root)) && (shown(realHand(root)) || shown(offers(root))),
    );
    await expect(stageWorth(root)).toBe(from);
    await act(root);
    await eventually(() => expect(shown(oldBet(root))).toBe(true));
    await eventually(() => expect(shown(oldBet(root))).toBe(false));
    await eventually(() => expect(shown(realHand(root))).toBe(true));
    await expect(early.stop()).toEqual([false]);
    const icons = root.querySelectorAll('[data-part^="icon-"][aria-label]');
    await expect([...icons].some((icon) => shown(icon))).toBe(false);
    await eventually(() => expect(stageWorth(root)).toBe(to));
  };

/** A wrong letter ends the turn: the bet and its icon drop once the word has said no. */
export const BetMiss: DoubleStory = {
  render: (args) => <DoubleGame {...args} />,
  args: {
    setup: { doubles: 0, betSlot: 0, called: "at" },
    actions: [call("Z")],
  },
  play: betMisses("42", "14"),
};
export const BetMissSingle = onSingle(BetMiss);

export const BetMissClosed: DoubleStory = {
  ...BetMiss,
  args: { setup: { doubles: 0, betSlot: 0 }, actions: [call("Z")] },
  play: betMisses("8", "8"),
};

export const BetMissBesideDouble: DoubleStory = {
  ...BetMiss,
  args: { setup: { betSlot: 1, called: "at" }, actions: [call("Z")] },
  play: betMisses("84", "14"),
};
export const BetMissBesideDoubleSingle = onSingle(BetMissBesideDouble);

/** Segunda chance can still keep the turn, so the bet stays. */
export const BetMissWithOffer: DoubleStory = {
  ...BetMiss,
  args: {
    setup: { betSlot: 1, called: "at", hand: ["second-chance"] },
    actions: [call("Z")],
  },
  play: async ({ canvasElement }) => {
    await staysWithOffer(canvasElement);
    await expect(shown(realBet(canvasElement))).toBe(true);
    await expect(stageWorth(canvasElement)).toBe("84");
  },
};

/** The last letter: the bet drops, still in gold, and the number stays until the round end. The score goes from 17 to `score`. */
const completes =
  (worth: string, score: string): DoubleStory["play"] =>
  async ({ canvasElement: root }) => {
    const during = <T,>(read: () => T) =>
      record(() => (oldBet(root) ? read() : null));
    const values = during(() => stageWorth(root));
    const icons = during(() => {
      const icon = root.querySelector(
        '[data-part="before"] [data-part="icon-bet"]',
      )!;
      return getComputedStyle(icon).color;
    });
    const early = during(() => shown(results(root)));
    const scores = during(() => stageScore(root));
    await act(root);
    await eventually(() => expect(shown(oldBet(root))).toBe(true));
    await eventually(() => expect(shown(oldBet(root))).toBe(false));
    await eventually(() => expect(shown(results(root))).toBe(true));
    await expect(new Set(values.stop())).toEqual(new Set([null, worth]));
    await expect(new Set(icons.stop())).toEqual(
      new Set([null, "rgb(240, 212, 138)"]),
    );
    await expect(early.stop()).not.toContain(true);
    const seen = scores.stop().filter((value) => value !== null);
    await expect(seen[0]).toBe("17");
    await expect(seen.at(-1)).toBe(score);
  };

/** An open bet when a letter completes the word: "ovo" with only its O's left. */
export const BetCompletes: DoubleStory = {
  ...BetMiss,
  args: {
    setup: { doubles: 0, betSlot: 0, word: "ovo", called: "v" },
    actions: [call("O")],
  },
  play: completes("12", "19"),
};
export const BetCompletesSingle = onSingle(BetCompletes);

/** The Double's icon still goes to the score. */
export const BetCompletesBesideDouble: DoubleStory = {
  ...BetMiss,
  args: {
    setup: { betSlot: 1, word: "ovo", called: "v" },
    actions: [call("O")],
  },
  play: completes("24", "21"),
};
export const BetCompletesBesideDoubleSingle = onSingle(
  BetCompletesBesideDouble,
);

/** One count, from the old value to the new, and no frame shows the new one before it starts. */
const countsDown =
  (from: number, to: number): DoubleStory["play"] =>
  async ({ canvasElement }) => {
    const values = record(() => stageWorth(canvasElement));
    await act(canvasElement);
    await eventually(() => expect(stageWorth(canvasElement)).toBe(String(to)));
    await settled(canvasElement);
    const seen = values.stop().map(Number);
    await expect(seen[0]).toBe(from);
    await expect(seen.at(-1)).toBe(to);
    // The last one, for good: no frame before it was already there.
    await expect(seen.indexOf(to)).toBe(seen.length - 1);
    await expect(seen.length).toBe(from - to + 1);
  };

/** "Palavra vale" counts down once, after the last tile. */
export const CountsDown: DoubleStory = {
  render: (args) => <DoubleGame {...args} />,
  args: { setup: { doubles: 0, called: "at" }, actions: [call("P")] },
  play: countsDown(14, 12),
};
export const CountsDownSingle = onSingle(CountsDown);

export const CountsDownThreeTiles: DoubleStory = {
  ...CountsDown,
  args: { setup: { doubles: 0, called: "at" }, actions: [call("O")] },
  play: countsDown(14, 8),
};
export const CountsDownThreeTilesSingle = onSingle(CountsDownThreeTiles);

export const CountsDownStar: DoubleStory = {
  ...CountsDown,
  args: {
    setup: { doubles: 0, called: "at", prizePosition: 4 },
    actions: [call("P")],
  },
};

export const CountsDownXRay: DoubleStory = {
  ...CountsDown,
  args: {
    setup: { doubles: 0, called: "at", picking: true },
    actions: [at(3)],
  },
  play: countsDown(14, 8),
};

/** all-or-nothing-closed: O leaves 4 of 9 hidden, so the bet drops as "Palavra vale" falls. */
export const BetDrops: DoubleStory = {
  render: (args) => <DoubleGame {...args} />,
  args: {
    setup: { doubles: 0, betSlot: 0, called: "at" },
    actions: [call("O")],
  },
  play: betDrops("42", "8"),
};
export const BetDropsSingle = onSingle(BetDrops);

/** X-Ray opens half of the word: the same drop. */
export const BetDropsOnXRay: DoubleStory = {
  ...BetDrops,
  args: {
    setup: { doubles: 0, betSlot: 0, called: "at", picking: true },
    actions: [at(3)],
  },
};
export const BetDropsOnXRaySingle = onSingle(BetDropsOnXRay);

/** Only the bet drops: the Double stays lifted. */
export const BetDropsBesideDouble: DoubleStory = {
  ...BetDrops,
  args: {
    setup: { doubles: 1, betSlot: 1, called: "at" },
    actions: [call("O")],
  },
  play: async (context) => {
    const { canvasElement } = context;
    const { top } = realPile(canvasElement)!.getBoundingClientRect();
    await betDrops("84", "16")!(context);
    await expect(realPile(canvasElement)!.getBoundingClientRect().top).toBe(
      top,
    );
  },
};

/** The letter also earns the third held card: the fifth place opens with Continuar. */
export const BetDropsAsFifthPlaceOpens: DoubleStory = {
  ...BetDrops,
  args: {
    setup: {
      doubles: 1,
      betSlot: 1,
      called: "at",
      streak: 2,
      hand: ["second-chance", "block"],
    },
    actions: [call("O")],
  },
  play: async ({ canvasElement }) => {
    const old = realBet(canvasElement)!.getBoundingClientRect();
    await act(canvasElement);
    await eventually(() => expect(shown(realHand(canvasElement))).toBe(true));
    await expect(near(atStart(realBet(canvasElement)!), old)).toBe(true);
    await goOn(canvasElement);
    await eventually(() =>
      expect(realHand(canvasElement)!.children).toHaveLength(5),
    );
    await eventually(() =>
      expect(betNow(canvasElement)).toEqual({ lift: 8, grey: settledGrey }),
    );
  },
};

/** The letter earns two cards beside both waiting ones, each with its Continuar: from three places to five. */
export const BetEarnsTwo: DoubleStory = {
  ...BetDrops,
  args: {
    setup: {
      doubles: 1,
      betSlot: 1,
      called: "at",
      streak: 2,
      prizePosition: 4,
      hand: ["second-chance"],
    },
    actions: [call("P")],
  },
  play: async ({ canvasElement }) => {
    // Not by name: an earned card can be another Double.
    const cards = () => [
      realPile(canvasElement) as HTMLElement,
      realBet(canvasElement)!,
      handCards(canvasElement).get("Segunda chance")!,
    ];
    await act(canvasElement);
    await eventually(() => expect(shown(realHand(canvasElement))).toBe(true));
    // Each Continuar opens a place, the cards moving over from where they were.
    for (const places of [4, 5]) {
      await settled(canvasElement);
      const old = cards().map((card) => card.getBoundingClientRect());
      await goOn(canvasElement);
      await eventually(() =>
        expect(realHand(canvasElement)!.children).toHaveLength(places),
      );
      for (const [i, card] of cards().entries())
        await expect(near(atStart(card), old[i]!)).toBe(true);
    }
  },
};

/** No scene: the bet is in its new place at once. */
export const BetDropsReducedMotion: DoubleStory = {
  ...BetDrops,
  beforeEach: reduceMotion,
  play: async ({ canvasElement }) => {
    const lifts = record(() => betNow(canvasElement)?.lift);
    await act(canvasElement);
    await eventually(() =>
      expect(betNow(canvasElement)).toEqual({ lift: 8, grey: settledGrey }),
    );
    await new Promise((resolve) => setTimeout(resolve, 100));
    await expect(lifts.stop()).toEqual([28, 8]);
  },
};
