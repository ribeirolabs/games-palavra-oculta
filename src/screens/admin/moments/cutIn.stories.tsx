import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, userEvent, within } from "storybook/test";

import { reduce } from "../../../engine/reduce";
import { startTimer } from "../../../engine/timer";
import type {
  ActionInput,
  CardId,
  GameState,
  HeldCard,
  Player,
} from "../../../engine/types";
import {
  makePlayer,
  makeRound,
  makeState,
  sampleSettings,
} from "../../../fixtures";
import { crowd, longRound } from "../../../fixtures/ui-admin-moments-smaller";
import type { Dispatch } from "../../../storage/useGame";
import { AdminScreen } from "../AdminScreen";
import { at, expectPage, viewport } from "../pageCheck";

const up = (card: CardId): HeldCard => ({
  card,
  faceUp: true,
  roundsLeft: null,
});
const down = (card: CardId = "shield"): HeldCard => ({
  card,
  faceUp: false,
  roundsLeft: null,
});

const players: Player[] = [
  makePlayer("bia", { name: "Bia", score: 14, hand: [down(), up("double")] }),
  makePlayer("leo", { name: "Leo", score: 9, hand: [up("card-steal")] }),
  makePlayer("nina", {
    name: "Nina",
    score: 17,
    hand: [up("remove-1-letter"), up("block")],
  }),
  makePlayer("davi", {
    name: "Davi",
    score: 6,
    hand: [up("cut-in"), down()],
  }),
  makePlayer("rui", { name: "Rui", score: 12, hand: [up("x-ray")] }),
];

/** Adds the card to the hands that don't have it. */
const withCard = (list: Player[], card: CardId, ids: string[]) =>
  list.map((p) =>
    ids.includes(p.id) && !p.hand.some((c) => c.card === card)
      ? { ...p, hand: [...p.hand, up(card)] }
      : p,
  );

/** Nina's turn in split mode, before her first letter: Davi holds Cut In. */
function game(overrides?: Partial<GameState>): GameState {
  return makeState({
    settings: { ...sampleSettings, screenMode: "split", maxWrongLetters: 3 },
    players,
    round: makeRound({
      word: "salvador",
      category: "places",
      revealed: [0, 1, 2, 4],
      called: ["S", "A", "L", "E", "I"],
      prizePosition: 6,
      startingPlayer: "bia",
    }),
    turn: { player: "nina", lettersCalled: 0, guesses: 0, cardsPlayed: 0 },
    roundNumber: 3,
    nextId: 10,
    ...overrides,
  });
}

/** Starts Nina's clock at 58 s when the story opens, then applies `then`. */
function Live({
  state,
  then,
  dispatch,
}: {
  state: GameState;
  then: ActionInput[];
  dispatch: Dispatch;
}) {
  const [live] = useState(() => {
    const now = Date.now();
    const started = startTimer(
      state,
      "turnTimer",
      { kind: "turn", owner: "nina", durationMs: 60_000 },
      now - 2_000,
    );
    return then.reduce(
      (s, action) => reduce(s, { ...action, now, seed: 1 }),
      started,
    );
  });
  return <AdminScreen state={live} dispatch={dispatch} />;
}

const cutIn: ActionInput = { type: "playCard", player: "davi", card: "cut-in" };
const pause: ActionInput = { type: "setPause", reason: "manual", paused: true };

const meta = {
  title: "Screens/Admin/CutIn",
  component: Live,
  parameters: { layout: "fullscreen", viewport },
  args: { state: game(), then: [], dispatch: fn() },
} satisfies Meta<typeof Live>;

export default meta;
type Story = StoryObj<typeof meta>;

const names = (canvasElement: HTMLElement, label: RegExp) =>
  within(canvasElement)
    .getAllByRole("button", { name: label })
    .map((button) => button.textContent);

/** One line, with only Cut In. */
export const Offer: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Furou a fila")).toBeVisible();
    await expect(canvas.queryByText("Jogou Pressão")).toBeNull();
    await expect(names(canvasElement, /fura a fila$/)).toEqual(["Davi"]);
    await userEvent.click(
      canvas.getByRole("button", { name: "Davi fura a fila" }),
    );
    await expect(args.dispatch).toHaveBeenCalledWith(cutIn);
  },
};

/** pressure-anytime, "Painel do host: só Pressão". */
export const PressureOnly: Story = {
  args: {
    state: game({
      players: players.map((p) =>
        p.id === "davi" ? { ...p, hand: [up("pressure"), down()] } : p,
      ),
    }),
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByText("Furou a fila")).toBeNull();
    await expect(canvas.getByText("Jogou Pressão")).toBeVisible();
    await userEvent.click(
      canvas.getByRole("button", { name: "Davi joga Pressão" }),
    );
    await expect(args.dispatch).toHaveBeenCalledWith({
      type: "playCard",
      player: "davi",
      card: "pressure",
    });
  },
};

/** Davi and Bia have Cut In; Davi, Leo and Bia, Pressure. In turn order after Nina. */
const both = game({
  players: withCard(
    withCard(players, "cut-in", ["bia"]).map((p) =>
      p.id === "bia" ? { ...p, hand: p.hand.slice(1) } : p,
    ),
    "pressure",
    ["bia", "leo", "davi"],
  ),
});

/** host-panel-pressure-anytime: a line per card, in one box. */
export const Both: Story = {
  args: { state: both },
  play: async ({ canvasElement, args }) => {
    await expect(names(canvasElement, /fura a fila$/)).toEqual(["Davi", "Bia"]);
    await expect(names(canvasElement, /joga Pressão$/)).toEqual([
      "Davi",
      "Bia",
      "Leo",
    ]);
    await userEvent.click(
      within(canvasElement).getByRole("button", { name: "Bia joga Pressão" }),
    );
    await expect(args.dispatch).toHaveBeenCalledWith({
      type: "playCard",
      player: "bia",
      card: "pressure",
    });
  },
};

const many: Player[] = [
  ...players.slice(0, 4),
  makePlayer("maria", { name: "Maria Clara", score: 3 }),
  makePlayer("gui", { name: "Guilherme", score: 8 }),
];

/** The box is whole at the bottom of the window, outside the scroll, with every name inside it and nothing spilling out. */
async function fitsBox(canvasElement: HTMLElement) {
  const root = canvasElement.querySelector<HTMLElement>(
    '[data-part="cut-in"]',
  )!;
  await expect(root.scrollWidth).toBeLessThanOrEqual(root.clientWidth);
  const box = root.getBoundingClientRect();
  await expect(box.bottom).toBeLessThanOrEqual(window.innerHeight);
  for (const button of within(root).getAllByRole("button")) {
    const r = button.getBoundingClientRect();
    await expect(r.left).toBeGreaterThanOrEqual(box.left);
    await expect(r.right).toBeLessThanOrEqual(box.right);
    await expect(r.top).toBeGreaterThanOrEqual(box.top);
    await expect(r.bottom).toBeLessThanOrEqual(box.bottom);
  }
}

const eight: Player[] = [
  ...many,
  makePlayer("caio", { name: "Caio", score: 2 }),
  makePlayer("lia", { name: "Lia", score: 5 }),
];
const seven = eight.map((p) => p.id).filter((id) => id !== "nina");
const sevenOfEach = eight.map((p) =>
  seven.includes(p.id) ? { ...p, hand: [up("cut-in"), up("pressure")] } : p,
);

/** pressure-anytime, "Sete de cada": seven short names fit on one line. */
export const SevenHolders: Story = {
  args: { state: game({ players: sevenOfEach }) },
  globals: at("1440x900"),
  play: async ({ canvasElement }) => {
    const order = [
      "Davi",
      "Maria Clara",
      "Guilherme",
      "Caio",
      "Lia",
      "Bia",
      "Leo",
    ];
    await expect(names(canvasElement, /fura a fila$/)).toEqual(order);
    await expect(names(canvasElement, /joga Pressão$/)).toEqual(order);
    await fitsBox(canvasElement);
    const tops = within(canvasElement)
      .getAllByRole("button", { name: /fura a fila$/ })
      .map((button) => button.offsetTop);
    await expect(new Set(tops).size).toBe(1);
  },
};

/** The same box in a short window: everything can still be reached. */
export const SevenHolders960x600: Story = {
  args: SevenHolders.args,
  globals: at("960x600"),
  play: async ({ canvasElement }) => {
    await fitsBox(canvasElement);
    await expectPage(canvasElement);
  },
};

export const SevenHolders2560x1080: Story = {
  ...SevenHolders960x600,
  globals: at("2560x1080"),
};

/** A very narrow center: the names go under each line's title. */
export const SevenHolders480x600: Story = {
  args: SevenHolders.args,
  globals: at("480x600"),
  play: ({ canvasElement }) => expectPage(canvasElement),
};

const longNames = players.map((p) =>
  p.id === "davi"
    ? { ...p, name: "Maria Eduarda Albuquerque" }
    : p.id === "bia"
      ? { ...p, name: "João Pedro Vasconcelos" }
      : p,
);

/** Two long names in each line, whole. */
export const LongNames: Story = {
  args: {
    state: game({
      players: longNames.map((p) =>
        p.id === "davi" || p.id === "bia"
          ? { ...p, hand: [up("cut-in"), up("pressure")] }
          : p,
      ),
    }),
  },
  play: async ({ canvasElement }) => {
    await expect(names(canvasElement, /fura a fila$/)).toEqual([
      "Maria Eduarda Albuquerque",
      "João Pedro Vasconcelos",
    ]);
    await fitsBox(canvasElement);
  },
};

export const LongNames960x600: Story = {
  ...SevenHolders960x600,
  args: LongNames.args,
};

/** pressure-anytime, "As duas, em pausa": grey, every name disabled. */
export const Paused: Story = {
  args: { state: both, then: [pause] },
  play: async ({ canvasElement }) => {
    for (const button of within(canvasElement).getAllByRole("button", {
      name: /fura a fila$|joga Pressão$/,
    }))
      await expect(button).toBeDisabled();
  },
};

/** Nina is at the wrong-letter limit: her alphabet is disabled, and Davi can still cut in. */
export const AtLetterLimit: Story = {
  args: {
    state: game({
      players: players.map((p) =>
        p.id === "nina" ? { ...p, wrongLetters: 3 } : p,
      ),
    }),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const letters = canvas.getByRole("group", { name: "Letras" });
    await expect(within(letters).queryAllByRole("button")).toHaveLength(0);
    await expect(
      canvas.getByRole("button", { name: "Davi fura a fila" }),
    ).toBeEnabled();
  },
};

const stillOffered: Story["play"] = async ({ canvasElement, args }) => {
  const canvas = within(canvasElement);
  await expect(
    canvas.getByRole("button", { name: "Leo joga Pressão" }),
  ).toBeEnabled();
  await userEvent.click(
    canvas.getByRole("button", { name: "Davi fura a fila" }),
  );
  await expect(args.dispatch).toHaveBeenCalledWith(cutIn);
};

/** After Nina's first letter both lines are still there. */
export const AfterFirstLetter: Story = {
  args: {
    state: {
      ...both,
      turn: { player: "nina", lettersCalled: 1, guesses: 0, cardsPlayed: 0 },
    },
  },
  play: stillOffered,
};

/** After Nina plays a card both lines are still there. */
export const AfterCard: Story = {
  args: {
    state: {
      ...both,
      turn: { player: "nina", lettersCalled: 0, guesses: 0, cardsPlayed: 1 },
    },
  },
  play: stillOffered,
};

/** host-panel-cut-in-judging: Nina's clock stopped, Acertou and Errou for Davi. */
export const Guess: Story = {
  args: { then: [cutIn] },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByRole("heading", { name: "Davi fura a fila" }),
    ).toBeVisible();
    const note = canvas.getByText("Chuta agora");
    await expect(note).toBeVisible();
    await expect(getComputedStyle(note).color).toBe("rgb(169, 200, 221)");
    const number = canvas.getByRole("timer").lastElementChild!;
    await expect(getComputedStyle(number).color).toBe("rgb(196, 185, 161)");
    await expect(canvas.getByText("Em pausa")).toBeVisible();
    await userEvent.keyboard("{Shift>}{Enter}{/Shift}");
    await expect(args.dispatch).toHaveBeenCalledWith({
      type: "judgeGuess",
      correct: true,
      by: "davi",
    });
    await userEvent.click(canvas.getByRole("button", { name: "Errou" }));
    await expect(args.dispatch).toHaveBeenCalledWith({
      type: "judgeGuess",
      correct: false,
      by: "davi",
    });
  },
};

/** The guess while the host pauses: Acertou and Errou are off, and so are their keys. */
export const GuessPaused: Story = {
  args: { then: [cutIn, pause] },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByRole("button", { name: "Acertou" }),
    ).toBeDisabled();
    await userEvent.keyboard("{Shift>}{Enter}{/Shift}");
    await expect(args.dispatch).not.toHaveBeenCalled();
  },
};

/** A card's details are open: the offers wait under them. */
export const UnderDetails: Story = {
  args: { state: { ...both, cardDetails: { owner: "nina", index: 1 } } },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).queryByText(/Furou a fila|Jogou Pressão/),
    ).toBeNull();
  },
};

/** Davi, with a long name, guesses among eight; the host's pause locks it. */
const longGuess = {
  state: game({
    players: crowd("block").map((p) =>
      p.id === "davi" ? { ...p, hand: [up("cut-in"), down()] } : p,
    ),
    round: makeRound({ ...longRound, startingPlayer: "nina" }),
  }),
  then: [cutIn],
};

/** Judging a long name's guess in a window of this size. */
const pageAt = (size: Parameters<typeof at>[0]): Story => ({
  args: longGuess,
  globals: at(size),
  play: ({ canvasElement }) => expectPage(canvasElement),
});

export const Page1024x768: Story = pageAt("1024x768");
export const Page1440x900: Story = pageAt("1440x900");
export const Page960x600: Story = pageAt("960x600");

export const GuessPaused960x600: Story = {
  args: { ...longGuess, then: [cutIn, pause] },
  globals: at("960x600"),
  play: async ({ canvas, canvasElement }) => {
    await expectPage(canvasElement);
    for (const name of ["Acertou", "Errou"])
      await expect(canvas.getByRole("button", { name })).toBeDisabled();
  },
};
