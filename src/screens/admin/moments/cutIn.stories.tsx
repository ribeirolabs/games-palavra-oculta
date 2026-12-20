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
import type { Dispatch } from "../../../storage/useGame";
import { AdminScreen } from "../AdminScreen";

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

const withCutIn = (list: Player[], ids: string[]) =>
  list.map((p) =>
    ids.includes(p.id) && !p.hand.some((c) => c.card === "cut-in")
      ? { ...p, hand: [...p.hand, up("cut-in")] }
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
  parameters: { layout: "fullscreen" },
  args: { state: game(), then: [], dispatch: fn() },
} satisfies Meta<typeof Live>;

export default meta;
type Story = StoryObj<typeof meta>;

/** host-panel, "Começo da vez, com Fura-fila": one holder. */
export const Offer: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByText("Até a primeira letra ou carta de Nina"),
    ).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Davi chutou" }));
    await expect(args.dispatch).toHaveBeenCalledWith(cutIn);
  },
};

/** host-panel-cut-in-two-holders: Davi then Bia, in seat order after Nina. */
export const TwoHolders: Story = {
  args: { state: game({ players: withCutIn(players, ["bia"]) }) },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Quem chutou com Fura-fila?")).toBeVisible();
    const davi = canvas.getByRole("button", { name: "Davi" });
    const bia = canvas.getByRole("button", { name: "Bia" });
    await expect(
      davi.compareDocumentPosition(bia) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    await userEvent.click(bia);
    await expect(args.dispatch).toHaveBeenCalledWith({
      type: "playCard",
      player: "bia",
      card: "cut-in",
    });
  },
};

const many: Player[] = [
  ...players.slice(0, 4),
  makePlayer("maria", { name: "Maria Clara", score: 3 }),
  makePlayer("gui", { name: "Guilherme", score: 8 }),
];

/** The banner stays 18 px from the bottom, every name button inside its box, nothing spilling out. */
async function fitsBanner(canvasElement: HTMLElement, names: string[]) {
  const canvas = within(canvasElement);
  const buttons = names.map((name) => canvas.getByRole("button", { name }));
  const root = buttons[0]!.closest<HTMLElement>(".absolute")!;
  await expect(getComputedStyle(root).bottom).toBe("18px");
  await expect(root.scrollWidth).toBeLessThanOrEqual(root.clientWidth);
  const box = root.getBoundingClientRect();
  for (const button of buttons) {
    const r = button.getBoundingClientRect();
    await expect(r.left).toBeGreaterThanOrEqual(box.left);
    await expect(r.right).toBeLessThanOrEqual(box.right);
    await expect(r.top).toBeGreaterThanOrEqual(box.top);
    await expect(r.bottom).toBeLessThanOrEqual(box.bottom);
  }
  return root;
}

/** host-panel-cut-in-many-holders: three names on a second row, 130 px high, its bottom at y 882. */
export const ManyHolders: Story = {
  args: { state: game({ players: withCutIn(many, ["maria", "gui"]) }) },
  play: async ({ canvasElement }) => {
    const root = await fitsBanner(canvasElement, [
      "Davi",
      "Maria Clara",
      "Guilherme",
    ]);
    // Computed, so the board's zoom doesn't matter: on the 1440×900 board a
    // 130 px banner 18 px from the bottom ends at y 882.
    await expect(getComputedStyle(root).height).toBe("130px");
  },
};

const eight: Player[] = [
  ...many,
  makePlayer("caio", { name: "Caio", score: 2 }),
  makePlayer("lia", { name: "Lia", score: 5 }),
];

/** Eight players, seven holders: the names wrap onto more rows and the banner grows upward. */
export const SevenHolders: Story = {
  args: {
    state: game({
      players: withCutIn(eight, ["bia", "leo", "maria", "gui", "caio", "lia"]),
    }),
  },
  play: async ({ canvasElement }) => {
    await fitsBanner(canvasElement, [
      "Davi",
      "Maria Clara",
      "Guilherme",
      "Caio",
      "Lia",
      "Bia",
      "Leo",
    ]);
  },
};

const longNames = players.map((p) =>
  p.id === "davi"
    ? { ...p, name: "Maria Eduarda Albuquerque" }
    : p.id === "bia"
      ? { ...p, name: "João Pedro Vasconcelos" }
      : p,
);

/** Two long names: they wrap, and a name too long for a row is cut short. */
export const LongNames: Story = {
  args: { state: game({ players: withCutIn(longNames, ["bia"]) }) },
  play: async ({ canvasElement }) => {
    await fitsBanner(canvasElement, [
      "Maria Eduarda Albuquerque",
      "João Pedro Vasconcelos",
    ]);
  },
};

/** host-panel-cut-in-paused: grey, the button disabled. */
export const Paused: Story = {
  args: { then: [pause] },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByText("Volta quando o jogo continuar"),
    ).toBeVisible();
    await expect(
      canvas.getByRole("button", { name: "Davi chutou" }),
    ).toBeDisabled();
  },
};

/** host-panel-cut-in-paused-two-holders: both names disabled. */
export const PausedTwoHolders: Story = {
  args: {
    state: game({ players: withCutIn(players, ["bia"]) }),
    then: [pause],
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Quem chutou com Fura-fila?")).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Davi" })).toBeDisabled();
    await expect(canvas.getByRole("button", { name: "Bia" })).toBeDisabled();
  },
};

/**
 * Nina hit the wrong-letter limit earlier, so no letter of hers can close Cut In:
 * it stays open until she plays a card or her turn ends. The disabled alphabet and her HUD say she can't call letters,
 * and the subtitle reads "Até Nina jogar carta, chutar ou passar".
 */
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
      canvas.getByRole("button", { name: "Davi chutou" }),
    ).toBeEnabled();
    await expect(
      canvas.getByText("Até Nina jogar carta, chutar ou passar"),
    ).toBeVisible();
  },
};

/** After Nina plays a card the offer is closed. */
export const AfterCard: Story = {
  args: {
    state: game({
      turn: { player: "nina", lettersCalled: 0, guesses: 0, cardsPlayed: 1 },
    }),
  },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).queryByText("Davi pode usar Fura-fila"),
    ).toBeNull();
  },
};

/** host-panel-cut-in-judging: Nina's clock stopped, Acertou and Errou for Davi. */
export const Guess: Story = {
  args: { then: [cutIn] },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Davi fura a fila")).toBeVisible();
    await expect(canvas.getByText("Chuta agora")).toBeVisible();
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

/** A card's details are open: the banner waits under them. */
export const UnderDetails: Story = {
  args: { state: game({ cardDetails: { owner: "nina", index: 1 } }) },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).queryByText("Davi pode usar Fura-fila"),
    ).toBeNull();
  },
};
