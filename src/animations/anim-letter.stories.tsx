import type { Meta, StoryObj } from "@storybook/react-vite";
import { useCallback, useState } from "react";
import { expect, waitFor, within } from "storybook/test";

import { PlayerPanel, PlayerRow } from "../components/PlayerPanel/PlayerPanel";
import { RoundInfo } from "../components/RoundInfo/RoundInfo";
import { Stage } from "../components/Stage/Stage";
import { StageFooter } from "../components/StageFooter/StageFooter";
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
  doubleLeaves,
  eventually,
  offers,
  offersAfterDouble,
  oldPile,
  realHand,
  realPile,
  record,
  results,
  shown,
  stageScore,
} from "../fixtures/anim-double";
import { DoubleGame } from "../fixtures/DoubleGame";
import { t } from "../i18n";
import { AnimationLayer } from ".";
import LetterAnimation from "./anim-letter";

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
              waiting={player?.waitingDouble}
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
    turn: { player: "nina", lettersCalled: 0, guesses: 0, cardsPlayed: 0 },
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

/** The letter completes the streak: the tray looks full, though its card spent it. */
export const CompletesStreak: Story = {
  args: {
    view: after("R", {
      settings: { streakLength: 3 },
      players: players.map((p) => (p.id === "nina" ? { ...p, streak: 2 } : p)),
    }),
  },
  play: async ({ canvasElement }) => {
    const tray = (count: number) =>
      within(canvasElement).queryAllByRole("img", {
        name: t("ui-streak-tray.label", { count, length: 3 }),
        hidden: true,
      });
    await waitFor(() => expect(tray(3)).toHaveLength(1));
    const full = tray(3)[0]!.getBoundingClientRect();
    const real = tray(0)[0]!.getBoundingClientRect();
    for (const side of ["left", "top", "width", "height"] as const)
      await expect(Math.abs(full[side] - real[side])).toBeLessThan(1);
  },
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

/** The old hand keeps the waiting Double, lifted, until the letter shows its result. */
export const DoubleWaiting: Story = {
  args: {
    view: after("R", doubleWaiting),
    before: publicView(game(doubleWaiting)),
  },
  play: async ({ canvasElement }) => {
    const pile = () =>
      canvasElement.querySelector(
        '[data-part="before"] [data-part="waiting-double"]',
      );
    // Already used up in the state, so only the copy has it.
    await waitFor(() => expect(pile()).toBeVisible());
    await expect(
      canvasElement.querySelectorAll('[data-part="waiting-double"]'),
    ).toHaveLength(1);
    // By its label: the real hand is hidden, so it has no role.
    const well = canvasElement
      .querySelector(`[aria-label="${t("ui-stage-footer.hand")}"]`)!
      .children[0]!.getBoundingClientRect();
    const lifted = pile()!.getBoundingClientRect();
    await expect(Math.abs(lifted.left - 6 - well.left)).toBeLessThan(1);
    await expect(Math.abs(lifted.top + 22 - well.top)).toBeLessThan(1);
    await waitFor(() => expect(pile()).not.toBeVisible(), { timeout: 5000 });
  },
};

// With a waiting Double, on the real screens. "Host" plays the story's action.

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

export const DoubleHit: DoubleStory = {
  args: { actions: [call("R")] },
  render: (args) => <DoubleGame {...args} />,
  play: scoresTo(21),
};
export const DoubleHitSingle = onSingle(DoubleHit);

/** Eight players and a long name: the row is zoomed. */
export const DoubleHitCrowd: DoubleStory = {
  ...DoubleHit,
  args: { setup: { crowd: true }, actions: [call("R")] },
};
export const DoubleHitCrowdSingle = onSingle(DoubleHitCrowd);

export const DoubleHitFour: DoubleStory = {
  ...DoubleHit,
  args: { setup: { doubles: 2 }, actions: [call("R")] },
  play: scoresTo(25),
};

/** The star's card lands in the hand after the Double has left it. */
export const DoubleHitStar: DoubleStory = {
  ...DoubleHit,
  args: { setup: { prizePosition: 4 }, actions: [call("P")] },
  play: async (context) => {
    const { canvasElement } = context;
    const caption = () => canvasElement.querySelector('[data-part="caption"]');
    const early = record(() => !!oldPile(canvasElement) && !!caption());
    await scoresTo(19)!(context);
    await eventually(() => expect(caption()).toBeTruthy());
    await eventually(() => expect(caption()).toBeNull());
    await expect(early.stop()).toEqual([false]);
    await expect(
      realHand(canvasElement)!.querySelectorAll('[role="img"][aria-label]')
        .length,
    ).toBeGreaterThan(0);
  },
};

/** The last letter: the old row and hand stay until the round end's scene. */
export const DoubleHitCompletes: DoubleStory = {
  ...DoubleHit,
  args: { setup: { called: "aotmsep" }, actions: [call("R")] },
  play: async (context) => {
    const { canvasElement } = context;
    const early = record(
      () => !!oldPile(canvasElement) && shown(results(canvasElement)),
    );
    await scoresTo(21)!(context);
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
  play: misses,
};
/** With Rui's Cut In offer. */
export const DoubleMissSingle = onSingle(DoubleMiss);

export const DoubleMissWithOffer: DoubleStory = {
  ...DoubleHit,
  args: { setup: { hand: ["second-chance"] }, actions: [call("Z")] },
  play: misses,
};

/** "Usar" waits in the host's line too. */
export const DoubleMissWithOfferSingle: DoubleStory = {
  ...onSingle(DoubleMissWithOffer),
  play: ({ canvasElement }) => offersAfterDouble(canvasElement),
};

/** Nothing to score: the card drops as the letter lands. */
export const DoubleCursed: DoubleStory = {
  ...DoubleHit,
  args: { setup: { cursed: true }, actions: [call("R")] },
  play: async (context) => {
    const scores = record(() => stageScore(context.canvasElement));
    await misses!(context);
    await expect(scores.stop()).toEqual(["17"]);
  },
};

export const DoubleXRayScores: DoubleStory = {
  ...DoubleHit,
  args: { setup: { picking: true }, actions: [at(2)] },
  play: scoresTo(21),
};

export const DoubleXRayScoresCursed: DoubleStory = {
  ...DoubleHit,
  args: { setup: { picking: true, cursed: true }, actions: [at(2)] },
  play: scoresTo(21),
};

/** The card never moves, in the old hand or the real one. */
const staysPut: DoubleStory["play"] = async ({ canvasElement }) => {
  const pile = () =>
    [oldPile(canvasElement), realPile(canvasElement)].find(shown);
  const tops = record(() => {
    const el = pile();
    return el ? Math.round(el.getBoundingClientRect().top) : null;
  });
  await act(canvasElement);
  await eventually(() => expect(shown(oldPile(canvasElement))).toBe(true));
  await eventually(() => expect(oldPile(canvasElement)).toBeNull());
  const seen = tops.stop().filter((top) => top !== null);
  await expect(new Set(seen).size).toBe(1);
};

export const DoubleXRayScoresNothing: DoubleStory = {
  ...DoubleHit,
  args: { setup: { picking: true }, actions: [at(4)] },
  play: async (context) => {
    await staysPut!(context);
    await expect(shown(realPile(context.canvasElement))).toBe(true);
  },
};

/** The round end covers it where it was. */
export const DoubleXRayEndsRound: DoubleStory = {
  ...DoubleHit,
  args: { setup: { picking: true, called: "aotmser" }, actions: [at(4)] },
  play: staysPut,
};
