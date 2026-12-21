import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, waitFor } from "storybook/test";

import { IncomingCard } from "../components/IncomingCard/IncomingCard";
import { PlayerPanel, PlayerRow } from "../components/PlayerPanel/PlayerPanel";
import { RoundInfo } from "../components/RoundInfo/RoundInfo";
import { Stage } from "../components/Stage/Stage";
import { StageFooter } from "../components/StageFooter/StageFooter";
import { waitingOf } from "../components/StageFooter/wells";
import { StreakTray } from "../components/StreakTray/StreakTray";
import { WordBoard } from "../components/WordBoard/WordBoard";
import { toHeldCard } from "../engine/hand";
import type {
  CardId,
  CardSource,
  GameState,
  Letter,
  MessageKey,
  Player,
  PublicView,
} from "../engine/types";
import { publicView } from "../engine/view";
import { positionsOf } from "../engine/word";
import { makePlayer, makeRound, makeState } from "../fixtures";
import { t } from "../i18n";
import { AnimationLayer } from ".";
import EarnCardAnimation from "./anim-earn-card";

// Developer text, not game text.

/**
 * The TV's stage for the view after the event, as TvScreen draws it. The
 * full-hand choice shows once the animation is done (wire-incoming-card).
 */
function TvStage({ view, done }: { view: PublicView; done: boolean }) {
  const current = view.turn?.player ?? null;
  const player = view.players.find((p) => p.id === current);
  const pending = done ? view.pendingCards[0] : undefined;
  const owner = view.players.find((p) => p.id === pending?.player);
  return (
    <Stage
      players={
        <PlayerRow>
          {view.players.map((player) => {
            const isCurrent = player.id === current;
            return (
              <PlayerPanel
                key={player.id}
                player={player}
                layout="tv"
                role={
                  isCurrent
                    ? "current"
                    : player.id === view.nextPlayer
                      ? "next"
                      : undefined
                }
                maxWrongLetters={view.settings.maxWrongLetters}
                streak={
                  isCurrent &&
                  player.streak !== null && (
                    <StreakTray
                      streak={player.streak}
                      length={view.settings.streakLength}
                    />
                  )
                }
              />
            );
          })}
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
        />
      }
      overlay={
        pending &&
        owner && (
          <IncomingCard
            playerName={owner.name}
            card={pending.card}
            source={pending.source}
            hand={owner.hand}
            step="choose"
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
  const [event] = view.events;
  return (
    <main className="relative" style={{ width, height }}>
      <TvStage view={view} done={done} />
      <AnimationLayer>
        {event && !done && (
          <EarnCardAnimation
            key={run}
            event={event}
            view={view}
            onDone={() => setDone(true)}
          />
        )}
      </AnimationLayer>
      <button
        type="button"
        className="absolute top-2 left-2 z-50 bg-white px-2"
        onClick={() => {
          setDone(false);
          setRun(run + 1);
        }}
      >
        Replay
      </button>
    </main>
  );
}

const up = toHeldCard;

/** A round of `word` with `letters` called; the ones in the word are revealed. */
function round(word: string, letters: string, prizePosition: number | null) {
  const called = [...letters.toUpperCase()] as Letter[];
  return makeRound({
    word,
    category: "places",
    called,
    revealed: called.flatMap((letter) => positionsOf(word, letter)),
    prizePosition,
    startingPlayer: "bia",
  });
}

// The tv-round sample, after the event: Nina to play, Davi next.
const players: Player[] = [
  makePlayer("bia", { name: "Bia", score: 14, hand: [up("double")] }),
  makePlayer("leo", { name: "Leo", score: 9, hand: [up("card-steal")] }),
  makePlayer("nina", {
    name: "Nina",
    score: 17,
    roundPoints: 4,
    wrongLetters: 1,
    hand: [up("block")],
  }),
  makePlayer("davi", { name: "Davi", score: 6, hand: [up("pressure")] }),
  makePlayer("rui", { name: "Rui", score: 12 }),
];

/** The view after `player` earned `card` from `source`; a full hand keeps it pending. */
function earned(
  player: string,
  card: CardId,
  source: CardSource,
  options: {
    fullHand?: boolean;
    people?: Player[];
    prize?: boolean;
    /** The slot of Nina's waiting Double. */ double?: number;
    /** And of her Tudo ou nada. */ bet?: number;
  } = {},
): PublicView {
  const {
    fullHand = false,
    people = players,
    prize = false,
    double,
    bet,
  } = options;
  const state: GameState = makeState({
    players: people.map((p) =>
      p.id !== player
        ? p
        : fullHand
          ? { ...p, hand: [up("block"), up("x-ray"), up("shield")] }
          : { ...p, hand: [...p.hand, up(card)] },
    ),
    // "aeroporto" with the prize on its revealed "p" when the star was found
    round: round("aeroporto", prize ? "aotp" : "aot", prize ? 4 : 6),
    roundNumber: 3,
    turn: { player: "nina" },
    pendingCards: fullHand ? [{ id: 1, player, card, source }] : [],
    events: [{ id: 2, kind: "cardEarned", player, card, source, fullHand }],
    effects: (
      [
        ["double", double],
        ["all-or-nothing", bet],
      ] as const
    ).flatMap(([card, slot], i) =>
      slot === undefined
        ? []
        : {
            id: 10 + i,
            card,
            from: "nina",
            on: "nina",
            sinceRound: 3,
            spent: false,
            slot,
          },
    ),
    nextId: 3,
  });
  return publicView(state);
}

const meta = {
  title: "Animations/EarnCard",
  component: Replay,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof Replay>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The reference: Nina completes three and the Vida extra card comes out of the tray. */
export const Streak: Story = {
  args: { view: earned("nina", "extra-life", "streak") },
};

/** The star becomes the Dobro card. */
export const Prize: Story = {
  args: { view: earned("nina", "double", "prize", { prize: true }) },
};

/** Davi isn't the current player: the card goes to his name. */
export const LastPlace: Story = {
  args: { view: earned("davi", "toll", "lastPlace") },
};

/** The defense back pops in and never turns; no defense id in the DOM. */
export const FaceDownDefense: Story = {
  args: { view: earned("davi", "reverse", "lastPlace") },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.innerHTML).not.toContain(
      t("i18n-cards.reverse.name"),
    );
    await expect(canvasElement.innerHTML).not.toContain("reverse");
  },
};

/** Rare back, then the rare face with its pips. */
export const RareCard: Story = {
  args: { view: earned("nina", "all-or-nothing", "streak") },
};

/** Stolen: pops in at the center and drops into the thief's hand. */
export const Steal: Story = {
  args: { view: earned("nina", "x-ray", "steal") },
};

export const FullHandStreak: Story = {
  args: {
    view: earned("nina", "extra-life", "streak", { fullHand: true }),
  },
};

export const FullHandPrize: Story = {
  args: {
    view: earned("nina", "double", "prize", { fullHand: true, prize: true }),
  },
};

export const FullHandDefense: Story = {
  args: {
    view: earned("nina", "deflect", "prize", { fullHand: true, prize: true }),
  },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.innerHTML).not.toContain(
      t("i18n-cards.deflect.name"),
    );
    await expect(canvasElement.innerHTML).not.toContain("deflect");
  },
};

/** A last-place card into a small panel. */
export const EightPlayers: Story = {
  args: {
    view: earned("lia", "toll", "lastPlace", {
      people: [
        ...players,
        ...["Caio", "Lia", "Maria Eduarda Albuquerque"].map((name) =>
          makePlayer(name.toLowerCase(), { name, score: 3 }),
        ),
      ],
    }),
  },
};

/** A shop card plays in anim-shop: nothing drawn here. */
export const Skipped: Story = {
  args: { view: earned("nina", "x-ray", "shop") },
  play: async ({ canvasElement }) => {
    await expect(
      canvasElement.querySelector('[aria-hidden="true"] section'),
    ).toBeNull();
  },
};

/** A 21:9 window: the stage widens; the copies must reach its sides. */
export const Wide2560: Story = {
  args: { ...Streak.args, width: 2560, height: 1080 },
};

/** A 4:3 window: the stage grows taller; parts on the footer sit lower. */
export const Tall1440x1080: Story = {
  args: { ...Streak.args, width: 1440, height: 1080 },
};

/** Stolen beside a Double waiting in `double`: the card lands in `well`. */
const stealBeside = (
  double: number | undefined,
  well: number,
  people = players,
  bet?: number,
): Story => ({
  args: { view: earned("nina", "x-ray", "steal", { double, bet, people }) },
  play: async ({ canvasElement }) => {
    const flying = canvasElement.querySelector(".transform-3d")!;
    const target = canvasElement.querySelector(
      `[aria-label="${t("ui-stage-footer.hand")}"]`,
    )!.children[well]!.firstElementChild!;
    await expect(target).toHaveAccessibleName("Raio-X");
    await waitFor(
      () => {
        const a = flying.getBoundingClientRect();
        const b = target.getBoundingClientRect();
        for (const side of ["left", "top", "width"] as const)
          expect(Math.abs(a[side] - b[side])).toBeLessThan(2);
      },
      { timeout: 6000, interval: 16 },
    );
  },
});

export const StealBesideDoubleFirst: Story = stealBeside(0, 2);
export const StealBesideDoubleLast: Story = stealBeside(2, 1);

/** A third held card: the fourth place opens before it lands there. */
const twoHeld = players.map((p) =>
  p.id === "nina" ? { ...p, hand: [up("block"), up("second-chance")] } : p,
);
export const StealToFourthPlace: Story = stealBeside(0, 3, twoHeld);
/** The Double was played from the last of three. */
export const StealToFourthPlaceDoubleLast: Story = stealBeside(2, 3, twoHeld);

/** Beside a bet, and into the fifth place beside a Double too. */
export const StealBesideBet: Story = stealBeside(undefined, 2, players, 0);
export const StealToFifthPlace: Story = stealBeside(0, 4, twoHeld, 2);
