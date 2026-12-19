import type { Meta, StoryObj } from "@storybook/react-vite";
import { useCallback, useState } from "react";
import { expect, waitFor, within } from "storybook/test";

import { PlayerPanel, PlayerRow } from "../components/PlayerPanel/PlayerPanel";
import { RoundInfo } from "../components/RoundInfo/RoundInfo";
import { Stage } from "../components/Stage/Stage";
import { StageFooter } from "../components/StageFooter/StageFooter";
import { StreakTray } from "../components/StreakTray/StreakTray";
import { WordBoard } from "../components/WordBoard/WordBoard";
import { reduce } from "../engine/reduce";
import type {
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
import { t } from "../i18n";
import { AnimationLayer } from ".";
import LetterAnimation from "./anim-letter";

// Developer text, not game text.

/** The TV stage in the after view, with the animation on the layer above it. */
function TvStage({
  view,
  single = false,
}: {
  view: PublicView;
  single?: boolean;
}) {
  const [run, setRun] = useState(0);
  const [playing, setPlaying] = useState(true);
  const onDone = useCallback(() => setPlaying(false), []);
  const current = view.turn?.player ?? null;
  const hand = view.players.find((p) => p.id === current)?.hand ?? [];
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
              hand={hand}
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
}

/** The view after Nina calls `letter` on `word`, with `called` already called. */
function after(
  letter: Letter,
  {
    word = "aeroporto",
    called = "aotmns",
    prizePosition = null,
    settings,
    players: list = players,
  }: Game = {},
): PublicView {
  const letters = [...called.toUpperCase()] as Letter[];
  const state = makeState({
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
    nextId: 100,
  });
  return publicView(
    reduce(state, { type: "callLetter", letter, now: 0, seed: 1 }),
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
