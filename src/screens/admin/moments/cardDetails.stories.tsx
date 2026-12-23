import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";

import { reduce } from "../../../engine/reduce";
import { startTimer } from "../../../engine/timer";
import type {
  CardDetails,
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
import {
  betGame,
  expectReason,
  type BetSetup,
} from "../../../fixtures/all-or-nothing-closed";
import {
  expectRefusal,
  refusedGame,
} from "../../../fixtures/card-refusal-reason";
import { crowd, longRound } from "../../../fixtures/ui-admin-moments-smaller";
import { t } from "../../../i18n";
import type { Dispatch } from "../../../storage/useGame";
import { AdminScreen } from "../AdminScreen";
import { at, expectPage, viewport } from "../pageCheck";

const up = (card: HeldCard["card"], roundsLeft: number | null = null) =>
  ({ card, faceUp: true, roundsLeft }) satisfies HeldCard;
const down = (card: HeldCard["card"]) =>
  ({ card, faceUp: false, roundsLeft: null }) satisfies HeldCard;

const NAMES = ["Nina", "Leo", "Bia", "Davi", "Rui"];
const EIGHT = [...NAMES, "Ana", "Caio", "Maria Eduarda Albuquerque"];

const players = (names: string[]): Player[] =>
  names.map((name) => {
    const id = name.toLowerCase().replace(/\s.*/, "");
    const hands: Record<string, HeldCard[]> = {
      nina: [up("block"), up("x-ray"), down("capture")],
      leo: [up("block")],
      davi: [up("cut-in", 2)],
    };
    return makePlayer(id, { name, score: 4, hand: hands[id] ?? [] });
  });

/** Davi to play in split mode, 45 s left. */
function game({
  names = NAMES,
  turnOf = "davi",
  state,
}: {
  names?: string[];
  turnOf?: string;
  state?: Partial<GameState>;
} = {}): GameState {
  const base = makeState({
    settings: { ...sampleSettings, screenMode: "split" },
    players: players(names),
    round: makeRound({
      revealed: [0, 1, 2, 4, 5, 9, 12],
      called: ["P", "A", "O", "D", "E", "S"],
    }),
    turn: { player: turnOf },
    ...state,
  });
  if (base.phase.kind !== "turn" && base.phase.kind !== "reaction") return base;
  return startTimer(
    base,
    "turnTimer",
    { kind: "turn", owner: turnOf, durationMs: 60_000 },
    Date.now() - 15_000,
  );
}

const open = (state: GameState, details: CardDetails) =>
  reduce(state, {
    type: "openCardDetails",
    details,
    now: Date.now(),
    seed: 0,
  });

/** The line under the title. */
const ownerLine = (canvasElement: HTMLElement) =>
  within(canvasElement).getByRole("heading", { name: / na TV$/ })
    .nextElementSibling;

const sent = (type: string, rest: object = {}) =>
  expect.objectContaining({ type, ...rest });

const meta = {
  title: "Screens/Admin/CardDetails",
  component: AdminScreen,
  parameters: { layout: "fullscreen", viewport },
  args: {
    state: open(game(), { kind: "hand", owner: "davi", index: 0 }),
    dispatch: fn(),
  },
} satisfies Meta<typeof AdminScreen>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Davi's Cut In with the turn clock paused at 45 s; the button and Esc close it. */
export const HandCard: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    // It fades in.
    await waitFor(() =>
      expect(canvas.getByText("Fura-fila na TV")).toBeVisible(),
    );
    await expect(ownerLine(canvasElement)).toHaveTextContent(
      "Carta de Davi. O tempo da vez está parado",
    );
    // No turn controls under the details.
    await expect(canvas.queryByRole("button", { name: /Pausar/ })).toBeNull();
    await userEvent.click(canvas.getByRole("button", { name: /Fechar na TV/ }));
    await userEvent.keyboard("{Escape}");
    await expect(args.dispatch).toHaveBeenCalledTimes(2);
    for (const call of (args.dispatch as ReturnType<typeof fn>).mock.calls)
      await expect(call[0]).toEqual(sent("closeCardDetails"));
  },
};

/** Nina's face-down Capture: "Defesa na TV", never which one. */
export const FaceDown: Story = {
  args: { state: open(game(), { kind: "hand", owner: "nina", index: 2 }) },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByText("Defesa na TV"),
    ).toBeInTheDocument();
    await expect(canvasElement.innerHTML).not.toMatch(/capture/i);
  },
};

/** Leo's Block on Nina, as `AdminCountdown`'s `onOpenAttack` will open it. */
export const AttackCard: Story = {
  args: {
    state: open(
      game({
        turnOf: "nina",
        state: {
          phase: {
            kind: "reaction",
            attack: { card: "block", from: "leo", target: "nina", chain: [] },
          },
        },
      }),
      { kind: "attack" },
    ),
  },
  play: async ({ canvasElement }) => {
    await expect(ownerLine(canvasElement)).toHaveTextContent(/^Carta de Leo/);
  },
};

/** At the round's end: no turn clock, so no ring and no "parado". */
export const AtRoundEnd: Story = {
  args: {
    state: open(
      game({
        state: {
          phase: {
            kind: "roundEnd",
            end: { kind: "guessed", by: "nina" },
          },
          turn: null,
        },
      }),
      { kind: "hand", owner: "nina", index: 0 },
    ),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(ownerLine(canvasElement)).toHaveTextContent(/^Carta de Nina$/);
    await expect(canvas.queryByRole("timer")).toBeNull();
  },
};

/** The eight-row list beside the details. */
export const EightPlayers: Story = {
  args: {
    state: open(game({ names: EIGHT }), {
      kind: "hand",
      owner: "davi",
      index: 0,
    }),
  },
};

/** Nothing open: the second card in the turn controls opens it. */
export const OpenFromTurn: Story = {
  args: { state: game({ turnOf: "nina" }) },
  play: async ({ args, canvasElement }) => {
    // The first one is in Nina's player row, the last one in the turn controls.
    const cards = within(canvasElement).getAllByRole("button", {
      name: "Raio-X",
    });
    await userEvent.click(cards.at(-1)!);
    await expect(args.dispatch).toHaveBeenCalledWith(
      sent("openCardDetails", {
        details: { kind: "hand", owner: "nina", index: 1 },
      }),
    );
  },
};

/** Every action goes through the engine, and is recorded by `dispatch`. */
function Live({ dispatch }: { dispatch: Dispatch }) {
  const [state, setState] = useState(() => game({ turnOf: "nina" }));
  return (
    <AdminScreen
      state={state}
      dispatch={(action) => {
        dispatch(action);
        setState((s) => reduce(s, { ...action, now: Date.now(), seed: 1 }));
      }}
    />
  );
}

/** Opened from the turn controls, Nina's X-Ray fades in, and plays from its details too. */
export const PlayFromDetails: Story = {
  render: (args) => <Live dispatch={args.dispatch} />,
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const cards = canvas.getAllByRole("button", { name: "Raio-X" });
    await userEvent.click(cards.at(-1)!);
    const title = canvas.getByText("Raio-X na TV");
    await expect(
      title.closest('[class*="starting:"]')!.getAnimations(),
    ).toHaveLength(2);
    await waitFor(() => expect(title).toBeVisible());
    const play = canvas.getByRole("button", { name: /^Jogar$/ });
    await expect(play).toBeEnabled();
    await userEvent.click(play);
    const calls = (args.dispatch as ReturnType<typeof fn>).mock.calls;
    await expect(calls.slice(-2).map((c) => c[0])).toEqual([
      sent("closeCardDetails"),
      sent("playCard", { player: "nina", card: "x-ray" }),
    ]);
  },
};

/** Nina's face-down Capture has no Jogar. */
export const FaceDownNoPlay: Story = {
  args: {
    state: open(game({ turnOf: "nina" }), {
      kind: "hand",
      owner: "nina",
      index: 2,
    }),
  },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).queryByRole("button", { name: /^Jogar$/ }),
    ).toBeNull();
  },
};

const long = (details: CardDetails) =>
  open(
    game({
      turnOf: "nina",
      state: { players: crowd("block"), round: makeRound(longRound) },
    }),
    details,
  );

/** A rare card with its expiry and a long owner name in a window of this size. */
const pageAt = (size: Parameters<typeof at>[0]): Story => ({
  args: { state: long({ kind: "hand", owner: "davi", index: 0 }) },
  globals: at(size),
  play: ({ canvasElement }) => expectPage(canvasElement),
});

export const Page1024x768: Story = pageAt("1024x768");
export const Page1440x900: Story = pageAt("1440x900");
export const Page960x600: Story = pageAt("960x600");

/** Nothing names the face-down Shield. */
export const FaceDown960x600: Story = {
  args: { state: long({ kind: "hand", owner: "davi", index: 2 }) },
  globals: at("960x600"),
  play: ({ canvasElement }) => expectPage(canvasElement),
};

/** Tudo ou nada opened from Nina's hand: Jogar is grey, with this reason under it. */
const betClosed = (
  setup: BetSetup,
  reason: "half" | "active" | "noPoints",
): Story => ({
  args: {
    state: open(betGame("split", setup), {
      kind: "hand",
      owner: "nina",
      index: 0,
    }),
  },
  play: async ({ canvasElement }) => {
    const play = within(canvasElement).getByRole("button", { name: /^Jogar$/ });
    await expect(play).toBeDisabled();
    await expectReason(canvasElement, reason);
    await expect(play).toHaveAccessibleDescription(
      t(`all-or-nothing-closed.${reason}`),
    );
    await expectPage(canvasElement);
  },
});

export const BetClosedHalf: Story = betClosed({ called: "aeo" }, "half");
export const BetClosedActive: Story = betClosed({ bet: true }, "active");
export const BetClosedNoPoints: Story = betClosed(
  { roundPoints: 0 },
  "noPoints",
);
/** Half open and no points: the half-open one shows. */
export const BetClosedBoth: Story = betClosed(
  { called: "aeo", roundPoints: 0 },
  "half",
);

/** The bet already on, opened after half of the word is open: Jogar is grey, and no reason shows. */
export const PlayedBetClosed: Story = {
  args: {
    state: open(betGame("split", { called: "aeo", bet: true, hand: [] }), {
      kind: "waiting",
      owner: "nina",
      card: "all-or-nothing",
    }),
  },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole("button", { name: /^Jogar$/ }),
    ).toBeDisabled();
    await expectReason(canvasElement, null);
  },
};

/** The narrowest window, with the longest reason. */
export const BetClosed960x600: Story = {
  ...BetClosedHalf,
  globals: at("960x600"),
};

/** As after a reload: Tudo ou nada's details are open from the first render, and Jogar is enabled. */
export const OpenFromReload: Story = {
  args: {
    state: open(betGame("split"), { kind: "hand", owner: "nina", index: 0 }),
  },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole("button", { name: /^Jogar$/ }),
    ).toBeEnabled();
    await expectReason(canvasElement, null);
  },
};

/** Toll with everyone else out of the round: the longest reason, in a small window. */
export const RefusedToll: Story = {
  args: {
    state: open(
      refusedGame("split", "toll", { leo: { out: true }, bia: { out: true } }),
      { kind: "hand", owner: "nina", index: 0 },
    ),
  },
  globals: at("960x600"),
  play: async ({ canvasElement }) => {
    await expectRefusal(canvasElement, "toll");
    await expectPage(canvasElement);
  },
};

/** Card Steal, and only Bia, who is away, has a card to take. */
export const RefusedOnlyAway: Story = {
  args: {
    state: open(
      refusedGame("split", "card-steal", {
        bia: { away: true, hand: [up("double")] },
      }),
      { kind: "hand", owner: "nina", index: 0 },
    ),
  },
  globals: at("960x600"),
  play: async ({ canvasElement }) => {
    await expectRefusal(canvasElement, "onlyAway");
    await expectPage(canvasElement);
    // The longest title keeps one line beside it, and the card fits.
    const title = within(canvasElement).getByText("Roubo de carta na TV");
    await expect(title.clientHeight).toBeLessThan(40);
    const body = title.closest('[class*="@container"]')!.lastElementChild!;
    await expect(body.scrollHeight).toBeLessThanOrEqual(body.clientHeight);
  },
};

/** Block with someone to pick: Jogar is enabled, and no reason shows. */
export const RefusableCanPlay: Story = {
  args: {
    state: open(refusedGame("split", "block"), {
      kind: "hand",
      owner: "nina",
      index: 0,
    }),
  },
  play: async ({ canvasElement }) => {
    const play = within(canvasElement).getByRole("button", { name: /^Jogar$/ });
    await expect(play).toBeEnabled();
    await expect(play).not.toHaveAccessibleDescription();
  },
};
