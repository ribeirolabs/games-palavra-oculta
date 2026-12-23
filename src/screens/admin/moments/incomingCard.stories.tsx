import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";

import { defenses } from "../../../engine/deck";
import { reduce } from "../../../engine/reduce";
import { startTimer } from "../../../engine/timer";
import type { CardId, GameState, HeldCard } from "../../../engine/types";
import {
  makePlayer,
  makeRound,
  makeState,
  sampleSettings,
} from "../../../fixtures";
import { crowd, longRound } from "../../../fixtures/ui-admin-moments-smaller";
import { t } from "../../../i18n";
import { AdminScreen } from "../AdminScreen";
import { at, expectPage, viewport } from "../pageCheck";

const up = (card: CardId): HeldCard => ({
  card,
  faceUp: true,
  roundsLeft: null,
});
const full = [up("block"), up("x-ray"), up("double")];

const NAMES = ["Nina", "Leo", "Davi"];
const EIGHT = [
  ...NAMES,
  "Bia",
  "Rui",
  "Ana",
  "Caio",
  "Maria Eduarda Albuquerque",
];

/** Nina to play in split mode with a full hand, one letter short of a streak card. */
function game(state?: Partial<GameState>, names = NAMES): GameState {
  const base = makeState({
    settings: { ...sampleSettings, screenMode: "split" },
    players: names.map((name, i) =>
      makePlayer(name.toLowerCase().replace(/\s.*/, ""), {
        name,
        score: 8 - i,
        ...(name === "Nina" && { streak: 2, hand: full }),
      }),
    ),
    round: makeRound({
      word: "queijo",
      revealed: [0, 1, 2],
      called: ["Q", "U", "E"],
    }),
    turn: { player: "nina" },
    nextId: 100,
    ...state,
  });
  if (base.phase.kind !== "turn") return base;
  return startTimer(
    base,
    "turnTimer",
    { kind: "turn", owner: "nina", durationMs: 60_000 },
    Date.now() - 15_000,
  );
}

/** A card already waiting for Nina, as after a reload. */
const waiting = (card: CardId, state?: Partial<GameState>, names?: string[]) =>
  game(
    {
      pendingCards: [{ id: 7, player: "nina", card, source: "streak" }],
      pauseReasons: ["incomingCard"],
      ...state,
    },
    names,
  );

/** Nina has room: her streak card is only shown, until Continuar. */
const room = () =>
  game().players.map((p) =>
    p.id === "nina" ? { ...p, hand: [up("block")] } : p,
  );
const shown = (state?: Partial<GameState>) =>
  waiting("remove-1-letter", { players: room(), ...state });

/** Every action goes through the engine, with the same draw on every run. */
function Live({ start = game }: { start?: () => GameState }) {
  const [state, setState] = useState(start);
  return (
    <AdminScreen
      state={state}
      dispatch={(action) =>
        setState((s) => reduce(s, { ...action, now: Date.now(), seed: 1 }))
      }
    />
  );
}

const sent = (type: string, rest: object = {}) =>
  expect.objectContaining({ type, ...rest });

const choiceIn = (canvasElement: HTMLElement) =>
  within(canvasElement).getByRole("region", {
    name: t("ui-incoming-card.region"),
  });
/** "Sai ..." for each hand card, then Recusar. */
const optionsIn = (canvasElement: HTMLElement) =>
  within(choiceIn(canvasElement)).getAllByRole("button", {
    name: /^(Sai|Recusar)/,
  });

const meta = {
  title: "Screens/Admin/IncomingCard",
  component: AdminScreen,
  parameters: { layout: "fullscreen", viewport },
  args: { state: waiting("remove-1-letter"), dispatch: fn() },
} satisfies Meta<typeof AdminScreen>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Only who earned a card shows at once; the card and its choice wait for the TV's reveal. */
export const LiveStreakFullHand: Story = {
  render: () => <Live />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      canvas.getByRole("button", {
        name: t("ui-alphabet.callAdmin", { letter: "I" }),
      }),
    );
    await expect(canvasElement).toHaveTextContent("Nina ganhou uma carta");
    await expect(canvas.queryByText("Qual carta sai?")).toBeNull();
    await canvas.findByText("Qual carta sai?", {}, { timeout: 10_000 });
    await expect(optionsIn(canvasElement)).toHaveLength(4);
    for (const option of optionsIn(canvasElement))
      await expect(option).toBeEnabled();
    await userEvent.click(canvas.getByRole("button", { name: /^Sai Raio-X/ }));
    await expect(
      await canvas.findByRole("button", { name: /^Pausar/ }),
    ).toBeVisible();
    await expect(canvas.queryByText("Qual carta sai?")).toBeNull();
    // The player rows come before the turn controls, and only Nina holds cards.
    const names = canvas
      .getAllByRole("button")
      .map((button) => button.getAttribute("aria-label"));
    const first = names.indexOf("Bloqueio");
    const row = names.slice(first, first + 3);
    await expect(row).not.toContain("Raio-X");
    await expect(row[2]).toBe("Dobro");
  },
};

/** No keys here: only the click refuses. */
export const Refuse: Story = {
  args: { dispatch: fn() },
  play: async ({ args, canvasElement }) => {
    await userEvent.keyboard("1{Escape} ");
    await expect(args.dispatch).not.toHaveBeenCalled();
    await expect(
      choiceIn(canvasElement).querySelector("[aria-keyshortcuts]"),
    ).toBeNull();
    await userEvent.click(optionsIn(canvasElement).at(-1)!);
    await expect(args.dispatch).toHaveBeenCalledExactlyOnceWith({
      type: "resolveIncomingCard",
      pending: 7,
      discard: "new",
    });
  },
};

/** The waiting card opens on the TV. */
export const OpenDetails: Story = {
  args: { dispatch: fn() },
  play: async ({ args, canvasElement }) => {
    await userEvent.click(
      within(choiceIn(canvasElement)).getByRole("button", {
        name: "Eliminar 1 letra",
      }),
    );
    await expect(args.dispatch).toHaveBeenCalledExactlyOnceWith(
      sent("openCardDetails", { details: { kind: "pending", id: 7 } }),
    );
  },
};

/** The waiting card's details take the center; Esc only closes them. */
export const UnderCardDetails: Story = {
  args: {
    state: reduce(waiting("remove-1-letter"), {
      type: "openCardDetails",
      details: { kind: "pending", id: 7 },
      now: Date.now(),
      seed: 0,
    }),
    dispatch: fn(),
  },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    // It rises in.
    await waitFor(() =>
      expect(canvas.getByText("Eliminar 1 letra na TV")).toBeVisible(),
    );
    await expect(canvas.queryByText("Qual carta sai?")).toBeNull();
    await userEvent.keyboard("{Escape}");
    await expect(args.dispatch).toHaveBeenCalledExactlyOnceWith(
      sent("closeCardDetails"),
    );
  },
};

/** The host's pause came first: a click on Continuar lifts it, and no key does. */
export const PausedByHost: Story = {
  args: {
    state: waiting("remove-1-letter", {
      pauseReasons: ["incomingCard", "manual"],
    }),
    dispatch: fn(),
  },
  play: async ({ args, canvasElement }) => {
    for (const option of optionsIn(canvasElement))
      await expect(option).toBeDisabled();
    await userEvent.keyboard("1{Escape} ");
    await expect(args.dispatch).not.toHaveBeenCalled();
    // The exact name: no "Espaço" chip.
    const resume = within(canvasElement).getByRole("button", {
      name: "Continuar",
    });
    await expect(resume).toHaveTextContent(/^Continuar$/);
    await expect(resume).not.toHaveAttribute("aria-keyshortcuts");
    await userEvent.click(resume);
    await expect(args.dispatch).toHaveBeenCalledExactlyOnceWith(
      sent("setPause", { reason: "manual", paused: false }),
    );
  },
};

/** A last-place card between rounds. */
export const AtRoundEnd: Story = {
  args: {
    state: waiting("toll", {
      phase: { kind: "roundEnd", end: { kind: "nobody" } },
      turn: null,
      pendingCards: [
        { id: 7, player: "nina", card: "toll", source: "lastPlace" },
      ],
    }),
  },
  play: async ({ canvasElement }) => {
    await expect(choiceIn(canvasElement)).toHaveTextContent(
      "Carta do último lugar",
    );
  },
};

/** A waiting Shield: "Fica com Defesa", never which one. */
export const FaceDownIncoming: Story = {
  args: { state: waiting("shield") },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getAllByText("Fica com Defesa"),
    ).toHaveLength(3);
    for (const id of defenses) {
      await expect(canvasElement.innerHTML).not.toContain(id);
      await expect(canvasElement.innerHTML).not.toContain(
        t(`i18n-cards.${id}.name`),
      );
    }
  },
};

/** The choice beside the full player column. */
export const EightPlayers: Story = {
  args: { state: waiting("remove-1-letter", {}, EIGHT) },
};

/** The longest content: the host's pause, a full hand and four options. */
const longest = waiting("remove-1-letter", {
  players: crowd("second-chance"),
  round: makeRound(longRound),
  pauseReasons: ["incomingCard", "manual"],
});

/** The longest content in a window of this size. */
const pageAt = (size: Parameters<typeof at>[0]): Story => ({
  args: { state: longest },
  globals: at(size),
  play: ({ canvasElement }) => expectPage(canvasElement),
});

export const Page1024x768: Story = pageAt("1024x768");
export const Page1440x900: Story = pageAt("1440x900");
/** The options wrap to two rows of two instead of shrinking. */
export const Page960x600: Story = {
  ...pageAt("960x600"),
  play: async ({ canvasElement }) => {
    await expectPage(canvasElement);
    const tops = optionsIn(canvasElement).map((option) => option.offsetTop);
    await expect(tops[1]).toBe(tops[0]);
    await expect(tops[2]).toBeGreaterThan(tops[0]!);
    await expect(tops[3]).toBe(tops[2]);
  },
};

/** The held card's Continuar, by its exact name. */
const continueIn = (canvasElement: HTMLElement) =>
  within(canvasElement).getByRole("button", {
    name: t("ui-host-controls.resume"),
  });

/** A streak card with room in the hand: only shown, with Continuar and no choice. Clicks only. */
export const HeldStreakCard: Story = {
  args: { state: shown(), dispatch: fn() },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvasElement).toHaveTextContent("Nina ganhou uma carta");
    await expect(canvas.getByText(t("ui-incoming-card.streak"))).toBeVisible();
    await expect(canvas.queryByText("Qual carta sai?")).toBeNull();
    await expect(
      canvas.queryByRole("button", { name: /^(Sai|Recusar)/ }),
    ).toBeNull();
    const goOn = continueIn(canvasElement);
    await expect(goOn).toBeEnabled();
    await expect(goOn).not.toHaveAttribute("aria-keyshortcuts");
    await userEvent.keyboard("{Enter} {Escape}");
    await expect(args.dispatch).not.toHaveBeenCalled();
    await userEvent.click(goOn);
    await expect(args.dispatch).toHaveBeenCalledExactlyOnceWith({
      type: "resolveIncomingCard",
      pending: 7,
      discard: 1,
    });
  },
};

/** The held card itself waits for the TV's reveal, as its Continuar does. */
export const LiveHeldStreakCard: Story = {
  render: () => <Live start={() => game({ players: room() })} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    // Continuar and, once shown, the new card.
    const moment = () =>
      continueIn(canvasElement).parentElement!.querySelectorAll("button");
    await userEvent.click(
      canvas.getByRole("button", {
        name: t("ui-alphabet.callAdmin", { letter: "I" }),
      }),
    );
    await expect(canvasElement).toHaveTextContent("Nina ganhou uma carta");
    await expect(continueIn(canvasElement)).toBeDisabled();
    await expect(moment()).toHaveLength(1);
    await waitFor(() => expect(continueIn(canvasElement)).toBeEnabled(), {
      timeout: 10_000,
    });
    await expect(moment()).toHaveLength(2);
  },
};
