import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, userEvent, within } from "storybook/test";

import { defenses } from "../../../engine/deck";
import { reduce } from "../../../engine/reduce";
import { setPauseReason, startTimer } from "../../../engine/timer";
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
import { expectResultsBehind } from "../../../fixtures/round-end-behind";
import { t } from "../../../i18n";
import { SingleScreen } from "../SingleScreen";

const up = (card: HeldCard["card"], roundsLeft: number | null = null) =>
  ({ card, faceUp: true, roundsLeft }) satisfies HeldCard;
const down = (card: HeldCard["card"]) =>
  ({ card, faceUp: false, roundsLeft: null }) satisfies HeldCard;

const NAMES = ["Nina", "Leo", "Bia", "Davi", "Rui"];
const EIGHT = [...NAMES, "Ana", "Caio", "Maria Eduarda Albuquerque"];

const players = (names: string[], overrides: Record<string, Partial<Player>>) =>
  names.map((name) => {
    const id = name.toLowerCase().replace(/\s.*/, "");
    return makePlayer(id, { name, ...overrides[id] });
  });

/** Nina to play, 45 s left, then `details` opened as the host would. */
function open(
  details: CardDetails,
  {
    names = NAMES,
    hands = {},
    state,
  }: {
    names?: string[];
    hands?: Record<string, Partial<Player>>;
    state?: Partial<GameState>;
  } = {},
): GameState {
  const base = makeState({
    settings: { ...sampleSettings, screenMode: "single" },
    players: players(names, {
      nina: { score: 8, hand: [up("toll", 2), down("capture")] },
      leo: { score: 2, hand: [up("block")] },
      ...hands,
    }),
    round: makeRound({
      revealed: [0, 1, 2, 4, 5, 9, 12],
      called: ["P", "A", "O", "D", "E", "S"],
    }),
    turn: { player: "nina" },
    nextId: 100,
    ...state,
  });
  const now = Date.now();
  const timed = startTimer(
    base,
    "turnTimer",
    { kind: "turn", owner: "nina", durationMs: 60_000 },
    now - 15_000,
  );
  return show(timed, details);
}

const show = (state: GameState, details: CardDetails) =>
  reduce(state, {
    type: "openCardDetails",
    details,
    now: Date.now(),
    seed: 0,
  });

const sent = (type: string, rest: object = {}) =>
  expect.objectContaining({ type, ...rest });

const meta = {
  title: "Screens/Single/CardDetails",
  component: SingleScreen,
  parameters: { layout: "fullscreen" },
  args: {
    state: open({ kind: "hand", owner: "nina", index: 0 }),
    dispatch: fn(),
  },
} satisfies Meta<typeof SingleScreen>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Nina's Toll with 2 rounds left: the X, "Fechar" and Esc each close it. */
export const HandCard: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("O tempo está parado")).toBeVisible();
    const [x, line] = canvas.getAllByRole("button", { name: /^Fechar/ });
    await userEvent.click(x!);
    await expect(args.dispatch).toHaveBeenLastCalledWith(
      sent("closeCardDetails"),
    );
    await userEvent.click(line!);
    await userEvent.keyboard("{Escape}");
    await expect(args.dispatch).toHaveBeenCalledTimes(3);
    for (const call of (args.dispatch as ReturnType<typeof fn>).mock.calls)
      await expect(call[0]).toEqual(sent("closeCardDetails"));
  },
};

/** Nina's face-down Capture: only "Defesa", never which one. */
export const FaceDown: Story = {
  args: { state: open({ kind: "hand", owner: "nina", index: 1 }) },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvasElement.innerHTML).not.toMatch(/capture/i);
    for (const id of defenses)
      await expect(
        canvas.getAllByText(t(`i18n-cards.${id}.name`)),
      ).toHaveLength(1);
  },
};

/** The full-hand choice waits under the details: Esc only closes them. */
export const WaitingCard: Story = {
  args: {
    state: open(
      { kind: "pending", id: 7 },
      {
        hands: {
          nina: { hand: [up("block"), up("x-ray"), up("double")] },
        },
        state: {
          pendingCards: [
            {
              id: 7,
              player: "nina",
              card: "remove-1-letter",
              source: "streak",
            },
          ],
          pauseReasons: ["incomingCard"],
        },
      },
    ),
  },
  play: async ({ args }) => {
    await userEvent.keyboard("{Escape}");
    await expect(args.dispatch).toHaveBeenCalledOnce();
    await expect(args.dispatch).toHaveBeenCalledWith(sent("closeCardDetails"));
  },
};

/** The new card opened from a full-hand choice after the round: the results stay behind. */
export const AtRoundEnd: Story = {
  args: {
    state: open(
      { kind: "pending", id: 7 },
      {
        hands: {
          nina: { hand: [up("block"), up("x-ray"), up("double")] },
        },
        state: {
          phase: { kind: "roundEnd", end: { kind: "guessed", by: "leo" } },
          turn: null,
          pendingCards: [
            { id: 7, player: "nina", card: "toll", source: "lastPlace" },
          ],
          pauseReasons: ["incomingCard"],
        },
      },
    ),
  },
  play: async ({ canvasElement }) => {
    const choice = within(canvasElement).getByLabelText(
      t("ui-incoming-card.region"),
    );
    await expectResultsBehind(choice);
    const dialog = within(canvasElement).getByRole("dialog", {
      name: t("ui-card-details.dialog"),
    });
    await expect(dialog).toBeVisible();
    // Over the results, with no stone between them.
    const { x, y, width, height } = canvasElement
      .querySelector('[data-part="round-end"]')!
      .getBoundingClientRect();
    await expect(
      dialog.contains(document.elementFromPoint(x + width / 2, y + height / 2)),
    ).toBe(true);
    const area = dialog.closest('[data-part="stage"]')!.parentElement!;
    await expect(getComputedStyle(area).backgroundImage).toBe("none");
  },
};

/** Leo's Block on Nina, opened from the countdown once wire-reaction lands. */
export const AttackCard: Story = {
  args: {
    state: open(
      { kind: "attack" },
      {
        state: {
          phase: {
            kind: "reaction",
            attack: { card: "block", from: "leo", target: "nina", chain: [] },
          },
        },
      },
    ),
  },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByText("Carta de Leo"),
    ).toBeInTheDocument();
  },
};

/** The game menu above: the details go inert and Esc belongs to the menu. */
export const UnderMenu: Story = {
  args: {
    state: setPauseReason(
      open({ kind: "hand", owner: "nina", index: 0 }),
      "menu",
      true,
      Date.now(),
    ),
  },
  play: async ({ args }) => {
    await userEvent.keyboard("{Escape}");
    await expect(args.dispatch).toHaveBeenCalledWith(
      sent("setPause", { reason: "menu", paused: false }),
    );
    await expect(args.dispatch).not.toHaveBeenCalledWith(
      sent("closeCardDetails"),
    );
  },
};

/** The peek above: Esc doesn't close the details under it. */
export const UnderPeek: Story = {
  args: {
    state: setPauseReason(
      open({ kind: "hand", owner: "nina", index: 0 }),
      "peek",
      true,
      Date.now(),
    ),
  },
  play: async ({ args }) => {
    await userEvent.keyboard("{Escape}");
    await expect(args.dispatch).not.toHaveBeenCalledWith(
      sent("closeCardDetails"),
    );
  },
};

/** Eight players; the card belongs to the longest name. */
export const EightPlayersLongName: Story = {
  args: {
    state: open(
      { kind: "hand", owner: "maria", index: 0 },
      {
        names: EIGHT,
        hands: { maria: { hand: [up("cut-in", 3)] } },
      },
    ),
  },
};

/** Tudo ou nada opened from Nina's hand: Jogar is grey, with this reason beside it. */
const betClosed = (
  setup: BetSetup,
  reason: "half" | "active" | "noPoints",
): Story => ({
  args: {
    state: show(betGame("single", setup), {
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
    // One line, 16 px left of Jogar and level with it, and nothing on the bar is cut.
    const box = canvasElement
      .querySelector('[data-part="closed-reason"]')!
      .getBoundingClientRect();
    const jogar = play.getBoundingClientRect();
    await expect(box.height).toBeCloseTo(22, 0);
    await expect(jogar.left - box.right).toBeCloseTo(16, 0);
    await expect(box.top + box.bottom).toBeCloseTo(jogar.top + jogar.bottom, 0);
    for (const status of canvasElement.querySelectorAll("[data-status]"))
      await expect(status.scrollWidth).toBeLessThanOrEqual(status.clientWidth);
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

/** The longest reason in a small window. */
export const BetClosed1024: Story = {
  ...BetClosedHalf,
  globals: { viewport: { value: "1024x768", isRotated: false } },
};

/** It closes with its details open: the bar stays 90 px, and no button moves. */
export const BetClosesInDetails: Story = {
  render: function Closes(args) {
    const hand = { kind: "hand", owner: "nina", index: 0 } as const;
    const [state, setState] = useState(() => betGame("single"));
    return (
      <>
        <SingleScreen {...args} state={state} />
        <div className="fixed top-0 left-0 z-50 flex gap-2">
          <button type="button" onClick={() => setState(show(state, hand))}>
            Open
          </button>
          <button
            type="button"
            onClick={() =>
              setState(show(betGame("single", { called: "aeo" }), hand))
            }
          >
            Host
          </button>
        </div>
      </>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const boxes = () => {
      const bars = canvasElement.querySelectorAll(
        '[data-part="host-controls"]',
      );
      const bar = bars[bars.length - 1]!;
      return [bar, ...bar.querySelectorAll("button, [data-status]")].map((el) =>
        JSON.stringify(el.getBoundingClientRect()),
      );
    };
    await userEvent.click(canvas.getByRole("button", { name: "Open" }));
    await document.fonts.ready;
    const play = canvas.getByRole("button", { name: /^Jogar$/ });
    await expect(play).toBeEnabled();
    await expectReason(canvasElement, null);
    const before = boxes();
    await expect(JSON.parse(before[0]!)).toMatchObject({ height: 90 });
    await userEvent.click(canvas.getByRole("button", { name: "Host" }));
    await expectReason(canvasElement, "half");
    await expect(play).toBeDisabled();
    await expect(boxes()).toEqual(before);
  },
};

/** The bet already on, opened after half of the word is open: Jogar is grey, and no reason shows. */
export const PlayedBetClosed: Story = {
  args: {
    state: show(betGame("single", { called: "aeo", bet: true, hand: [] }), {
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

/** As after a reload: Tudo ou nada's details are open from the first render, and Jogar is enabled. */
export const OpenFromReload: Story = {
  args: {
    state: show(betGame("single"), { kind: "hand", owner: "nina", index: 0 }),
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
    state: show(
      refusedGame("single", "toll", { leo: { out: true }, bia: { out: true } }),
      { kind: "hand", owner: "nina", index: 0 },
    ),
  },
  globals: { viewport: { value: "1024x768", isRotated: false } },
  play: async ({ canvasElement }) => {
    await expectRefusal(canvasElement, "toll");
  },
};

/** Card Steal, and only Bia, who is away, has a card to take. */
export const RefusedOnlyAway: Story = {
  args: {
    state: show(
      refusedGame("single", "card-steal", {
        bia: { away: true, hand: [up("double")] },
      }),
      { kind: "hand", owner: "nina", index: 0 },
    ),
  },
  globals: { viewport: { value: "1024x768", isRotated: false } },
  play: async ({ canvasElement }) => {
    await expectRefusal(canvasElement, "onlyAway");
  },
};
