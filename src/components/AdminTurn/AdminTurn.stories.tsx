import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn } from "storybook/test";

import type {
  CardId,
  HeldCard,
  HostView,
  Letter,
  PublicTimer,
} from "../../engine/types";
import { publicView } from "../../engine/view";
import { makePlayer, makeRound, makeState } from "../../fixtures";
import { expectReason } from "../../fixtures/all-or-nothing-closed";
import { t } from "../../i18n";
import { waitingOf } from "../StageFooter/wells";
import { AdminTurn } from "./AdminTurn";

const now = 0;

/** The 60 s turn timer with `left` to go, read at `now = 0`. */
function timer(left: number, paused = false): PublicTimer {
  return {
    id: "1",
    kind: "turn",
    owner: null,
    durationMs: 60_000,
    endsAt: paused ? null : left * 1000,
    remainingMs: left * 1000,
  };
}

const up = (card: CardId, roundsLeft: number | null = null): HeldCard => ({
  card,
  faceUp: true,
  roundsLeft,
});
const down = (card: CardId): HeldCard => ({
  card,
  faceUp: false,
  roundsLeft: null,
});

/** The letters, word value, masked hand and waiting Doubles the view gives for this round. */
function view(
  hand: HeldCard[],
  banned: Letter[] = ["G"],
  { doubles = 0, slot = 0 } = {},
) {
  const v = publicView(
    makeState({
      players: [makePlayer("nina", { name: "Nina", hand })],
      round: makeRound({
        word: "bota preta",
        called: ["A", "O", "T", "M", "N"],
        // O, T and A of "bota preta": four letters hidden, "Vale 8".
        revealed: [1, 2, 3, 8, 9],
        banned: banned.map((letter) => ({ letter, by: "bruno" })),
      }),
      turn: { player: "nina" },
      effects: Array.from({ length: doubles }, (_, i) => ({
        id: i + 1,
        card: "double" as const,
        from: "nina",
        on: "nina",
        sinceRound: 1,
        spent: false,
        slot,
      })),
    }),
  );
  return {
    letters: v.letters,
    wordValue: v.wordValue,
    hand: v.players[0]!.hand,
    waiting: waitingOf(v.players[0]),
  };
}

const main = view([up("block"), up("x-ray"), down("shield")]);

const meta = {
  title: "Components/AdminTurn",
  component: AdminTurn,
  parameters: { layout: "fullscreen" },
  args: {
    playerName: "Nina",
    turnTimer: timer(45),
    now,
    paused: false,
    locked: false,
    canPass: false,
    canCallLetters: true,
    ...main,
    playable: ["block", "x-ray"],
    onPause: fn(),
    onPass: fn(),
    onLetter: fn(),
    onCorrect: fn(),
    onWrong: fn(),
    onPlay: fn(),
    onOpenCard: fn(),
    shortcuts: ["Space"],
  },
  // The admin's center, under the word.
  decorators: [
    (Story, { parameters }) => (
      <div
        className="texture-stone"
        style={{ width: (parameters.boxWidth as number | undefined) ?? 900 }}
      >
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof AdminTurn>;

export default meta;
type Story = StoryObj<typeof meta>;

const passButton = () => ({
  name: new RegExp(`^${t("ui-admin-turn-controls.pass")}`),
});

const shortcutsShown = (root: HTMLElement) =>
  [...root.querySelectorAll("[aria-keyshortcuts]")].map((el) =>
    el.getAttribute("aria-keyshortcuts"),
  );

/** Only Pausar has a key: Space, which the admin binds. */
export const Turn: Story = {
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByRole("button", passButton())).toBeDisabled();
    await expect(shortcutsShown(canvasElement)).toEqual(["Space"]);
    await expect(
      canvasElement.querySelector("[aria-keyshortcuts]")?.textContent,
    ).toMatch(new RegExp(t("ui-admin-turn-controls.pause")));
  },
};

/** Nothing bound, as under the menu or the word peek: no chip at all. */
export const NoShortcuts: Story = {
  args: { shortcuts: [] },
  play: async ({ canvas, canvasElement }) => {
    await expect(shortcutsShown(canvasElement)).toEqual([]);
    await expect(
      canvas.queryByText(t("ui-admin-turn-controls.keySpace")),
    ).toBeNull();
  },
};

export const TimerAtZero: Story = {
  args: { turnTimer: timer(0), canPass: true },
};

export const LastFifteenSeconds: Story = { args: { turnTimer: timer(12) } };

export const Paused: Story = {
  args: { turnTimer: timer(45, true), paused: true, locked: true },
};

export const BannedLetter: Story = {
  args: view([up("block"), up("x-ray"), down("shield")], ["G", "R"]),
};

const removed: Letter[] = ["B", "K", "Z"];

/** A card has just removed B, K and Z. */
export const LettersRemoved: Story = {
  args: {
    letters: {
      ...main.letters,
      ...Object.fromEntries(removed.map((letter) => [letter, "removed"])),
    },
    highlight: removed,
  },
  play: async ({ canvas }) => {
    const lit = canvas
      .getAllByRole("img")
      .filter((key) => key.getAnimations().length > 0);
    await expect(lit.map((key) => key.textContent)).toEqual(removed);
  },
};

export const FaceDownCards: Story = {
  args: { ...view([down("shield"), down("deflect"), down("reverse")]) },
  play: async ({ canvas }) => {
    await expect(
      canvas.queryByRole("button", {
        name: new RegExp(t("ui-admin-turn-controls.play")),
      }),
    ).toBeNull();
  },
};

export const NothingPlayable: Story = {
  args: { ...view([up("cut-in"), up("shield")]), playable: [] },
};

export const LetterLimited: Story = {
  args: { canCallLetters: false, canPass: true },
};

export const RareCardExpiring: Story = {
  args: {
    ...view([up("all-or-nothing", 1), up("block")]),
    playable: ["all-or-nothing", "block"],
  },
};

export const EmptyHand: Story = { args: { ...view([]), playable: [] } };

export const LongName: Story = {
  args: { playerName: "Maria Eduarda Albuquerque" },
};

/** The letter keys in the first row. */
const firstRow = (root: HTMLElement) => {
  const keys = [
    ...root.querySelector(`[aria-label="${t("ui-alphabet.group")}"]`)!.children,
  ];
  const top = keys[0]!.getBoundingClientRect().top;
  return keys.filter((key) => key.getBoundingClientRect().top === top).length;
};

const longest = {
  playerName: "João Pedro de Oliveira Santos",
  ...view([up("toll", 2), up("remove-3-letters", 1), down("shield")]),
  playable: ["toll", "remove-3-letters"] as CardId[],
};

/** Stacked: the letters on top, nine per row. */
export const Stacked640: Story = {
  args: longest,
  parameters: { boxWidth: 640 },
  play: async ({ canvasElement }) => {
    await expect(firstRow(canvasElement)).toBe(9);
  },
};

/** Narrower: seven per row again, and the buttons under the title. */
export const Narrow460: Story = {
  args: longest,
  parameters: { boxWidth: 460 },
  play: async ({ canvasElement }) => {
    await expect(firstRow(canvasElement)).toBe(7);
  },
};

export const Clicks: Story = {
  args: { canPass: true },
  play: async ({ args, canvas, userEvent }) => {
    const button = (name: string | RegExp) =>
      canvas.getByRole("button", { name });

    await userEvent.click(button(t("ui-alphabet.callAdmin", { letter: "B" })));
    await expect(args.onLetter).toHaveBeenCalledExactlyOnceWith("B");
    await userEvent.click(button(t("ui-admin-turn-controls.correct")));
    await expect(args.onCorrect).toHaveBeenCalledOnce();
    await userEvent.click(button(t("ui-admin-turn-controls.wrong")));
    await expect(args.onWrong).toHaveBeenCalledOnce();
    await userEvent.click(
      button(
        t("ui-admin-turn-controls.playCard", {
          card: t("i18n-cards.block.name"),
        }),
      ),
    );
    await expect(args.onPlay).toHaveBeenCalledExactlyOnceWith("block");
    await userEvent.click(
      button(new RegExp(`^${t("ui-admin-turn-controls.pause")}`)),
    );
    await expect(args.onPause).toHaveBeenCalledOnce();
    await userEvent.click(button(passButton().name));
    await expect(args.onPass).toHaveBeenCalledOnce();
    await userEvent.click(button(t("i18n-cards.block.name")));
    await expect(args.onOpenCard).toHaveBeenCalledExactlyOnceWith(0);
    await expect(
      canvas.queryByRole("button", {
        name: t("ui-admin-turn-controls.faceDown"),
      }),
    ).toBeNull();
  },
};

/** host-panel-responsive-double: Dobro lifted in its place, "Valendo", "Vale 16". */
export const DoubleWaiting: Story = {
  args: {
    ...view([up("x-ray"), down("shield")], ["G"], { doubles: 1 }),
    playable: ["x-ray"],
  },
  play: async ({ args, canvas, userEvent }) => {
    await expect(
      canvas.getByRole("button", { name: t("ui-double-waiting.waiting") }),
    ).toBeDisabled();
    await expect(canvas.getByText("Vale 16")).toBeVisible();
    await expect(canvas.getByText(t("ui-double-waiting.hint"))).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Dobro" }));
    await expect(args.onOpenCard).toHaveBeenLastCalledWith("waiting");
    await userEvent.click(canvas.getByRole("button", { name: "Raio-X" }));
    await expect(args.onOpenCard).toHaveBeenLastCalledWith(0);
  },
};

/** Only the badges change: "×4", "Vale 32". */
export const TwoDoublesWaiting: Story = {
  args: {
    ...view([down("shield")], ["G"], { doubles: 2 }),
    playable: [],
  },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole("button", { name: "Dobro" })).toHaveLength(
      1,
    );
    await expect(canvas.getAllByText("×4")).toHaveLength(3);
    await expect(canvas.getByText("Vale 32")).toBeVisible();
  },
};

/** No card held, and the Double played from the middle: it keeps its place. */
export const DoubleWaitingAlone: Story = {
  args: {
    ...view([], ["G"], { doubles: 1, slot: 1 }),
    playable: [],
  },
};

/** host-panel-double-full-hand: three held cards beside it, in a fourth column. */
export const FourPlaces: Story = {
  args: {
    ...view([up("x-ray"), down("shield"), up("second-chance")], ["G"], {
      doubles: 1,
    }),
    playable: ["x-ray"],
  },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getAllByText("×2")).toHaveLength(3);
    const buttons = [...canvasElement.querySelectorAll("button")];
    for (const button of buttons)
      await expect(button.scrollWidth).toBeLessThanOrEqual(button.clientWidth);
  },
};
/** Played after a bet that waits in the third place: the fourth is there with no, one or two cards held. */
export const DoubleInFourthPlace: Story = {
  render: (args) => (
    <>
      {[[], [up("x-ray")], [up("x-ray"), down("shield")]].map((hand) => (
        <AdminTurn
          key={hand.length}
          {...args}
          {...view(hand, ["G"], { doubles: 1, slot: 3 })}
        />
      ))}
    </>
  ),
  play: async ({ canvas }) => {
    const doubles = canvas.getAllByRole("button", { name: "Dobro" });
    await expect(doubles).toHaveLength(3);
    for (const double of doubles) await expect(double).toBeVisible();
    await expect(
      canvas.getAllByRole("button", { name: t("ui-double-waiting.waiting") }),
    ).toHaveLength(3);
  },
};
export const FourPlacesTwoDoubles: Story = {
  args: {
    ...view([up("x-ray"), down("shield"), up("second-chance")], ["G"], {
      doubles: 2,
    }),
    playable: ["x-ray"],
  },
};
const fourLongest = {
  ...longest,
  ...view(
    [up("remove-3-letters", 1), down("shield"), up("second-chance")],
    ["G"],
    { doubles: 1 },
  ),
};
export const FourPlaces1600: Story = {
  args: fourLongest,
  parameters: { boxWidth: 1600 },
};
export const FourPlaces640: Story = {
  args: fourLongest,
  parameters: { boxWidth: 640 },
};
export const FourPlaces460: Story = {
  args: fourLongest,
  parameters: { boxWidth: 460 },
};
export const FourPlaces320: Story = {
  args: fourLongest,
  parameters: { boxWidth: 320 },
};

export const DoubleWaitingPaused: Story = {
  args: {
    ...DoubleWaiting.args,
    turnTimer: timer(45, true),
    paused: true,
    locked: true,
  },
};

/** The boxes of the letters' title row: title, "Letra vale" and legend. */
const lettersRow = (root: HTMLElement) => {
  const row = root.querySelector(
    `[aria-label="${t("ui-alphabet.group")}"]`,
  )!.previousElementSibling!;
  return {
    row: row.getBoundingClientRect(),
    parts: [...row.children].map((el) => el.getBoundingClientRect()),
  };
};

const waitingLongest = {
  ...longest,
  ...view([up("remove-3-letters", 1), down("shield")], ["G"], { doubles: 1 }),
};

export const DoubleWaiting640: Story = {
  args: waitingLongest,
  parameters: { boxWidth: 640 },
};

export const DoubleWaiting460: Story = {
  args: waitingLongest,
  parameters: { boxWidth: 460 },
};

/** Too narrow for the row: only the legend drops, still at the right. */
export const DoubleWaitingLegendDrops: Story = {
  args: waitingLongest,
  parameters: { boxWidth: 400 },
  play: async ({ canvasElement }) => {
    await document.fonts.ready;
    const { row, parts } = lettersRow(canvasElement);
    const [title, worth, legend] = parts;
    await expect(worth!.top).toBeLessThan(title!.bottom);
    await expect(worth!.left - title!.right).toBeCloseTo(12, 0);
    await expect(legend!.top).toBeGreaterThanOrEqual(title!.bottom);
    await expect(legend!.right).toBeCloseTo(row.right, 0);
  },
};

type Reason = HostView["allOrNothingClosed"];

const playBet = () => ({
  name: t("ui-admin-turn-controls.playCard", {
    card: t("i18n-cards.all-or-nothing.name"),
  }),
});

/** Nina holds Tudo ou nada, which can't be played for this reason. */
const closedFor = (closedReason: Reason): Story => ({
  args: {
    ...view([up("all-or-nothing", 2), up("x-ray"), down("shield")]),
    playable: ["x-ray"],
    closedReason,
  },
  play: async ({ canvas, canvasElement }) => {
    const bet = canvas.getByRole("button", playBet());
    await expect(bet).toBeDisabled();
    await expectReason(canvasElement, closedReason);
    await expect(bet).toHaveAccessibleDescription(
      t(`all-or-nothing-closed.${closedReason!}`),
    );
    // Only under Tudo ou nada, not under Raio-X beside it.
    const reasons = canvasElement.querySelectorAll(
      '[data-part="closed-reason"]',
    );
    await expect(reasons).toHaveLength(1);
    await expect(bet.parentElement).toContainElement(reasons[0] as HTMLElement);
    await expect(
      canvas.getByRole("button", {
        name: t("ui-admin-turn-controls.playCard", {
          card: t("i18n-cards.x-ray.name"),
        }),
      }),
    ).not.toHaveAttribute("aria-describedby");
  },
});

/** all-or-nothing-closed: the reason under the greyed Jogar. */
export const BetClosedHalf: Story = closedFor("half");
export const BetClosedActive: Story = closedFor("active");
export const BetClosedNoPoints: Story = closedFor("noPoints");

/** Paused with nothing else against it: Jogar is grey, and no reason shows. */
export const BetPaused: Story = {
  args: {
    ...BetClosedHalf.args,
    playable: ["all-or-nothing", "x-ray"],
    closedReason: null,
    paused: true,
    locked: true,
  },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByRole("button", playBet())).toBeDisabled();
    await expectReason(canvasElement, null);
  },
};

/** The button above switches between `closedReason` and none. */
const switches = (closedReason: Reason, startsClosed: boolean): Story => ({
  args: BetClosedHalf.args,
  render: function Switch(args) {
    const [closed, setClosed] = useState(startsClosed);
    return (
      <>
        <button type="button" onClick={() => setClosed(!closed)}>
          Host
        </button>
        <AdminTurn
          {...args}
          playable={closed ? ["x-ray"] : ["all-or-nothing", "x-ray"]}
          closedReason={closed ? closedReason : null}
        />
      </>
    );
  },
  play: async ({ canvas, canvasElement, userEvent }) => {
    await document.fonts.ready;
    const bet = canvas.getByRole("button", playBet());
    const boxes = () =>
      [...canvasElement.querySelectorAll("button, [data-part]")].map((el) =>
        JSON.stringify(el.getBoundingClientRect()),
      );
    const before = boxes();
    await expectReason(canvasElement, startsClosed ? closedReason : null);
    await userEvent.click(canvas.getByRole("button", { name: "Host" }));
    // Both fade: the text and Jogar's colors.
    await expect(bet.getAnimations().length).toBeGreaterThan(0);
    await expect(
      canvas
        .getByText(t(`all-or-nothing-closed.${closedReason!}`))
        .getAnimations().length,
    ).toBeGreaterThan(0);
    await expectReason(canvasElement, startsClosed ? null : closedReason);
    if (startsClosed) await expect(bet).toBeEnabled();
    else await expect(bet).toBeDisabled();
    await expect(boxes()).toEqual(before);
  },
});

/** A correct letter opens half of the word: Jogar and the reason fade, and nothing moves. */
export const BetClosesMidTurn: Story = switches("half", false);
/** The bet already on is used up: the reason fades out and Jogar comes back. */
export const BetReasonClears: Story = switches("active", true);

/** The longest reason in a center this wide, with three places or, beside a Double, four. */
const closedAt = (boxWidth: number, places: 3 | 4): Story => ({
  args: {
    ...longest,
    ...view(
      [up("all-or-nothing", 2), up("remove-3-letters", 1), down("shield")],
      ["G"],
      { doubles: places - 3 },
    ),
    playable: ["remove-3-letters"],
    closedReason: "half",
  },
  parameters: { boxWidth },
  play: ({ canvasElement }) => expectReason(canvasElement, "half"),
});

export const BetClosed300: Story = closedAt(300, 3);
export const BetClosed340: Story = closedAt(340, 3);
export const BetClosed400: Story = closedAt(400, 3);
export const BetClosed1600: Story = closedAt(1600, 3);
export const BetClosedFourPlaces300: Story = closedAt(300, 4);
export const BetClosedFourPlaces340: Story = closedAt(340, 4);
export const BetClosedFourPlaces400: Story = closedAt(400, 4);
export const BetClosedFourPlaces900: Story = closedAt(900, 4);
