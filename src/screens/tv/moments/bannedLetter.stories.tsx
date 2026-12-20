import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, within } from "storybook/test";

import { defenses } from "../../../engine/deck";
import { reduce } from "../../../engine/reduce";
import { startTimer } from "../../../engine/timer";
import type {
  ActiveEffect,
  CardId,
  GameState,
  HeldCard,
  PauseReason,
  Player,
  RoundState,
} from "../../../engine/types";
import {
  makePlayer,
  makeRound,
  makeState,
  sampleSettings,
} from "../../../fixtures";
import { t } from "../../../i18n";
import { TvScreen, type TvScreenProps } from "../TvScreen";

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
const curse = (id: number, on: string): ActiveEffect => ({
  id,
  card: "curse",
  from: "davi",
  on,
  sinceRound: 1,
  spent: false,
});

const players = [
  makePlayer("bia", {
    name: "Bia",
    score: 14,
    hand: [down("shield"), up("double")],
  }),
  makePlayer("leo", { name: "Leo", score: 9, hand: [up("card-steal")] }),
  makePlayer("nina", {
    name: "Nina",
    score: 17,
    roundPoints: 4,
    streak: 1,
    hand: [up("block"), up("banned-letter"), down("shield")],
  }),
  makePlayer("davi", {
    name: "Davi",
    score: 6,
    hand: [down("shield"), up("cut-in")],
  }),
  makePlayer("rui", {
    name: "Rui",
    score: 12,
    hand: [up("x-ray"), up("curse"), down("shield")],
    out: true,
  }),
];

interface Setup {
  /** Over "aeroporto" with A, O and T shown, the star on T and U banned by Bia. */
  round?: Partial<RoundState>;
  /** Instead of the five above. */
  players?: Player[];
  /** What is left of the turn's 60 s. 38 s, as in the design frame. */
  leftMs?: number;
  /** A pause added after the play. */
  pause?: PauseReason;
  /** Applied last. */
  after?: Partial<GameState>;
}

/** Nina plays Banned Letter on her turn. */
function picking(setup: Setup, now: number): GameState {
  const turn = startTimer(
    makeState({
      settings: { ...sampleSettings, screenMode: "split" },
      players: setup.players ?? players,
      round: makeRound({
        word: "aeroporto",
        category: "places",
        revealed: [0, 3, 5, 7, 8],
        called: ["A", "O", "T", "M", "N", "S"],
        banned: [{ letter: "U", by: "bia" }],
        prizePosition: 7,
        startingPlayer: "bia",
        ...setup.round,
      }),
      roundNumber: 3,
      turn: { player: "nina", lettersCalled: 0, guesses: 0, cardsPlayed: 0 },
      effects: [curse(1, "leo"), curse(2, "nina")],
      nextId: 10,
    }),
    "turnTimer",
    { kind: "turn", owner: "nina", durationMs: 60_000 },
    now - 60_000 + (setup.leftMs ?? 38_000),
  );
  const played = reduce(turn, {
    type: "playCard",
    player: "nina",
    card: "banned-letter",
    now,
    seed: 1,
  });
  const paused = setup.pause
    ? {
        ...reduce(played, {
          type: "setPause",
          reason: setup.pause,
          paused: true,
          now,
          seed: 1,
        }),
        // As useGame keeps it.
        lastAction: played.lastAction,
      }
    : played;
  return { ...paused, ...setup.after };
}

/** Builds the state when the story opens, so the clock starts at 38 s. */
function Fresh({ setup }: { setup: Setup }) {
  const [state] = useState<TvScreenProps["state"]>(() =>
    picking(setup, Date.now()),
  );
  return <TvScreen state={state} />;
}

const meta = {
  title: "Screens/TV/BannedLetter",
  component: Fresh,
  parameters: { layout: "fullscreen" },
  args: { setup: {} },
} satisfies Meta<typeof Fresh>;

export default meta;
type Story = StoryObj<typeof meta>;

/** tv-banned-letter: the word and the alphabet as the stage draws them, with nothing to click and nothing hidden leaked. */
export const Choosing: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("usa Letra proibida")).toBeVisible();
    await expect(canvas.getByText("Qual letra?")).toBeVisible();
    await expect(canvas.getByText("segundos")).toBeVisible();
    // The footer's own, and the copy above the veil, which looks the same.
    const [own, copy] = canvas.getAllByRole("group", { name: "Letras" });
    await expect(copy!.outerHTML).toBe(own!.outerHTML);
    await expect(copy!.getBoundingClientRect().toJSON()).toEqual(
      own!.getBoundingClientRect().toJSON(),
    );
    await expect(
      within(copy!).getByRole("img", { name: "U: proibida" }),
    ).toBeVisible();
    await expect(canvas.queryByRole("button")).toBeNull();
    await expect(canvas.queryByRole("img", { name: /: [ERP]$/ })).toBeNull();
    const html = canvasElement.innerHTML.toLowerCase();
    await expect(html).not.toContain("aeroporto");
    for (const id of defenses) {
      await expect(html).not.toContain(id);
      await expect(html).not.toContain(
        t(`i18n-cards.${id}.name`).toLowerCase(),
      );
    }
  },
};

/** Decision 113: at zero the question stays. */
export const TimeUp: Story = {
  args: { setup: { leftMs: -1000 } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Qual letra?")).toBeVisible();
    await expect(canvas.getByText("segundos").parentElement).toHaveTextContent(
      /^0\s*segundos$/,
    );
  },
};

/** A pause shows only in the timer line. */
export const Paused: Story = {
  args: { setup: { pause: "manual" } },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByText("segundos · parado"),
    ).toBeVisible();
  },
};

/** Nina banned B, and it's still her turn (decision 117): no question, B banned in the footer. */
export const AfterBan: Story = {
  args: {
    setup: {
      round: {
        banned: [
          { letter: "U", by: "bia" },
          { letter: "B", by: "nina" },
        ],
      },
      after: { phase: { kind: "turn" } },
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByText("Qual letra?")).toBeNull();
    // Only the footer's alphabet, with no copy.
    await expect(
      canvas.getByRole("img", { name: "B: proibida" }),
    ).toBeVisible();
  },
};

export const LongName: Story = {
  args: {
    setup: {
      players: players.map((p) =>
        p.id === "nina" ? { ...p, name: "Maria Eduarda Albuquerque" } : p,
      ),
    },
  },
};
