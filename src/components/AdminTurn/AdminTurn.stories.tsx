import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";

import type {
  CardId,
  HeldCard,
  HostView,
  Letter,
  PublicTimer,
} from "../../engine/types";
import { letterWorth } from "../../engine/letterWorth";
import { publicView } from "../../engine/view";
import { makePlayer, makeRound, makeState } from "../../fixtures";
import { expectReason } from "../../fixtures/all-or-nothing-closed";
import { t } from "../../i18n";
import { waitingOf } from "../StageFooter/wells";
import { valueIconsOf } from "../ValueIcons/icons";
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
  {
    doubles = 0,
    slot = 0,
    bet,
    open = false,
    cursed = false,
  }: {
    doubles?: number;
    slot?: number;
    /** Tudo ou nada waits in this well. */
    bet?: number;
    /** More than half of the word is hidden: 4 of 6 letters, not 4 of 9. */
    open?: boolean;
    cursed?: boolean;
  } = {},
) {
  const v = publicView(
    makeState({
      players: [makePlayer("nina", { name: "Nina", hand })],
      round: makeRound({
        // Four letters hidden either way, "Vale 8": all but E and I of
        // "queijo", or but O, T and A of "bota preta".
        ...(open
          ? { word: "queijo", called: ["E", "I"], revealed: [2, 3] }
          : {
              word: "bota preta",
              called: ["A", "O", "T", "M", "N"],
              revealed: [1, 2, 3, 8, 9],
            }),
        banned: banned.map((letter) => ({ letter, by: "bruno" })),
      }),
      turn: { player: "nina" },
      effects: [
        ...Array.from({ length: doubles }, () => ["double", slot] as const),
        ...(bet === undefined ? [] : [["all-or-nothing", bet] as const]),
        ...(cursed ? [["curse", undefined] as const] : []),
      ].map(([card, slot], i) => ({
        id: i + 1,
        card,
        from: card === "curse" ? "bruno" : "nina",
        on: "nina",
        sinceRound: 1,
        spent: false,
        slot,
      })),
    }),
  );
  return {
    letters: v.letters,
    letterWorth: letterWorth(v),
    wordValue: v.wordValue,
    icons: valueIconsOf(v),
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
    onType: fn(),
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

/** No letter can be called: they are grey, and none is a button. */
const lettersOff: Story["play"] = async ({ canvas }) => {
  const letters = canvas.getByRole("group", { name: t("ui-alphabet.group") });
  await expect(letters).toHaveAttribute("aria-disabled", "true");
  await expect(within(letters).queryAllByRole("button")).toHaveLength(0);
};

export const Paused: Story = {
  args: { turnTimer: timer(45, true), paused: true, locked: true },
  play: lettersOff,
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
  play: lettersOff,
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
    await expect(
      canvas.getByText(t("ui-double-waiting.letterWorth")),
    ).toBeVisible();
    await expect(canvas.getByText("Vale 16")).toBeVisible();
    await expect(canvas.getByText(t("ui-double-waiting.hint"))).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Dobro" }));
    await expect(args.onOpenCard).toHaveBeenLastCalledWith("waiting");
    await userEvent.click(canvas.getByRole("button", { name: "Raio-X" }));
    await expect(args.onOpenCard).toHaveBeenLastCalledWith(0);
    // The icon, 8 px right of the value, opens the same details.
    const icon = canvas.getByRole("button", { name: "Dobro valendo: ×2" });
    const value = document.createRange();
    value.selectNode(canvas.getByText("Vale 16").firstChild!);
    await expect(
      icon.getBoundingClientRect().left - value.getBoundingClientRect().right,
    ).toBeCloseTo(8, 0);
    await userEvent.click(icon);
    await expect(args.onOpenCard).toHaveBeenLastCalledWith("waiting");
  },
};

/** Cursed: the next correct letter earns nothing, so no "Letra vale". The Double keeps its own marks. */
export const DoubleWaitingCursed: Story = {
  args: {
    ...view([up("x-ray"), down("shield")], ["G"], { doubles: 1, cursed: true }),
    playable: ["x-ray"],
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.queryByText(t("ui-double-waiting.letterWorth")),
    ).toBeNull();
    await expect(canvas.getAllByText("×2")).toHaveLength(1);
    await expect(
      canvas.getByRole("button", { name: "Dobro valendo: ×2" }),
    ).toBeVisible();
    await expect(canvas.getByText("Vale 16")).toBeVisible();
  },
};

/** Only the badges and the icon change: "×4", "Vale 32". */
export const TwoDoublesWaiting: Story = {
  args: {
    ...view([down("shield")], ["G"], { doubles: 2 }),
    playable: [],
  },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole("button", { name: "Dobro" })).toHaveLength(
      1,
    );
    await expect(canvas.getAllByText("×4")).toHaveLength(2);
    await expect(
      canvas.getByRole("button", { name: "Dobro valendo: ×4" }),
    ).toBeVisible();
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
    await expect(canvas.getAllByText("×2")).toHaveLength(2);
    // The icon has no label, and its click area is larger than it on purpose.
    const buttons = [...canvasElement.querySelectorAll("button")].filter(
      (button) => !button.dataset.part?.startsWith("icon-"),
    );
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

const betName = t("i18n-cards.all-or-nothing.name");

/** all-or-nothing-closed, case 2: "Valendo", "×3" on the card and three times the letters. */
export const BetWaiting: Story = {
  args: {
    ...view([up("x-ray"), down("shield")], [], { bet: 0, open: true }),
    playable: ["x-ray"],
  },
  play: async ({ args, canvas, userEvent }) => {
    await expect(
      canvas.getByRole("button", { name: t("ui-double-waiting.waiting") }),
    ).toBeDisabled();
    await expect(canvas.getByText("Vale 24")).toBeVisible();
    await expect(canvas.getByText(t("ui-bet-waiting.hint"))).toBeVisible();
    await expect(canvas.getAllByText(/^×/)).toHaveLength(1);
    await expect(canvas.getByText("×3")).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: betName }));
    await expect(args.onOpenCard).toHaveBeenLastCalledWith("bet");
    await userEvent.click(canvas.getByRole("button", { name: "Raio-X" }));
    await userEvent.click(
      canvas.getByRole("button", { name: "Tudo ou nada valendo: ×3" }),
    );
    await expect(args.onOpenCard).toHaveBeenLastCalledWith("bet");
    await userEvent.click(canvas.getByRole("button", { name: "Raio-X" }));
    await expect(args.onOpenCard).toHaveBeenLastCalledWith(0);
  },
};

/** Half of the word is open: it counts for nothing, and the word is worth its letters. */
export const BetWaitingClosed: Story = {
  args: {
    ...view([up("x-ray"), down("shield")], ["G"], { bet: 0 }),
    playable: ["x-ray"],
  },
  play: async ({ args, canvas, userEvent }) => {
    await expect(canvas.queryByText(/^×/)).toBeNull();
    await userEvent.click(
      canvas.getByRole("button", { name: "Tudo ou nada: vale normal" }),
    );
    await expect(args.onOpenCard).toHaveBeenLastCalledWith("bet");
    await expect(
      canvas.getByRole("button", { name: t("ui-bet-waiting.closed") }),
    ).toBeDisabled();
    await expect(canvas.getByText("Vale 8")).toBeVisible();
    await expect(
      canvas.getByText(t("all-or-nothing-closed.half")),
    ).toBeVisible();
  },
};

/** The button above opens half of the word, and undoes it: the card fades, and no card moves. */
export const BetClosesAndReopens: Story = {
  args: BetWaiting.args,
  render: function Closes(args) {
    const [closed, setClosed] = useState(false);
    return (
      <>
        <button type="button" onClick={() => setClosed(!closed)}>
          Host
        </button>
        <AdminTurn {...args} {...(closed && BetWaitingClosed.args)} />
      </>
    );
  },
  play: async ({ canvas, userEvent }) => {
    const card = () => canvas.getByRole("button", { name: betName });
    const box = JSON.stringify(card().getBoundingClientRect());
    const filter = () => getComputedStyle(card().parentElement!).filter;
    for (const [grey, label] of [
      ["brightness(0.7) saturate(0.3)", t("ui-bet-waiting.closed")],
      ["none", t("ui-double-waiting.waiting")],
    ] as const) {
      await userEvent.click(canvas.getByRole("button", { name: "Host" }));
      await expect(
        canvas.getByRole("button", { name: label }),
      ).toBeInTheDocument();
      await expect(
        card().parentElement!.getAnimations().length,
      ).toBeGreaterThan(0);
      await waitFor(() => expect(filter()).toBe(grey));
      await expect(JSON.stringify(card().getBoundingClientRect())).toBe(box);
    }
  },
};

/** Each in its own place with its badge, the Double's hint first and the icons in the order played. */
export const BetBesideDouble: Story = {
  args: {
    ...view([up("x-ray")], [], { bet: 0, doubles: 1, slot: 2, open: true }),
    playable: ["x-ray"],
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Vale 48")).toBeVisible();
    await expect(canvas.getByText("×3")).toBeVisible();
    const icons = canvas.getAllByRole("button", { name: /valendo/ });
    await expect(icons.map((el) => el.getAttribute("aria-label"))).toEqual([
      "Dobro valendo: ×2",
      "Tudo ou nada valendo: ×3",
    ]);
    const cards = ["Tudo ou nada", "Raio-X", "Dobro"].map((name) =>
      canvas.getByRole("button", { name }).getBoundingClientRect(),
    );
    await expect(cards.map((c) => c.x)).toEqual(
      cards.map((c) => c.x).sort((a, b) => a - b),
    );
    await expect(
      canvas.getByText(t("ui-double-waiting.hint")).getBoundingClientRect().y,
    ).toBeLessThan(
      canvas.getByText(t("ui-bet-waiting.hint")).getBoundingClientRect().y,
    );
  },
};
export const BetBesideDoubleClosed: Story = {
  args: {
    ...view([up("x-ray")], ["G"], { bet: 0, doubles: 1, slot: 2 }),
    playable: ["x-ray"],
  },
};

/** A second one in the hand says why it can't be played. */
export const BetWaitingWithAnother: Story = {
  args: {
    ...view([up("all-or-nothing", 2), up("block")], [], { bet: 1, open: true }),
    playable: ["block"],
    closedReason: "active",
  },
  play: ({ canvasElement }) => expectReason(canvasElement, "active"),
};

/** Five places: both waiting beside three held cards, with the longest names, in a center this wide. */
const fiveAt = (boxWidth: number, open: boolean): Story => ({
  args: {
    ...longest,
    ...view(
      [up("remove-3-letters", 1), down("shield"), up("second-chance")],
      [],
      { bet: 1, doubles: 1, slot: 3, open },
    ),
  },
  parameters: { boxWidth },
  play: async ({ canvas }) => {
    await document.fonts.ready;
    const cards = [
      t("i18n-cards.remove-3-letters.name"),
      betName,
      t("i18n-cards.faceDown.label"),
      "Dobro",
      t("i18n-cards.second-chance.name"),
    ].map((name) => canvas.getByRole("button", { name }));
    // Nothing is cut: not a name on its card, nor a button's label.
    for (const el of [
      ...cards.map((card) => card.querySelector('[data-part="card-name"]')!),
      ...cards.map((card) => card.closest(".flex-col")!.children[1]!),
    ]) {
      const text = document.createRange();
      text.selectNodeContents(el);
      const [inner, outer] = [text, el].map((e) => e.getBoundingClientRect());
      await expect(inner!.width).toBeLessThanOrEqual(outer!.width);
      await expect(inner!.height).toBeLessThanOrEqual(outer!.height);
    }
    // The buttons of cards in the same line are level, "Vale normal" on two lines too.
    const lines = new Map<number, DOMRect[]>();
    for (const card of cards) {
      const top = Math.round(card.parentElement!.getBoundingClientRect().top);
      const button = card.closest(".flex-col")!.children[1]!;
      lines.set(top, [
        ...(lines.get(top) ?? []),
        button.getBoundingClientRect(),
      ]);
    }
    for (const [first, ...rest] of lines.values())
      for (const box of rest) {
        await expect(box.top).toBeCloseTo(first!.top, 0);
        await expect(box.height).toBeCloseTo(first!.height, 0);
      }
  },
});
export const FivePlaces: Story = fiveAt(900, true);
export const FivePlacesClosed: Story = fiveAt(900, false);
export const FivePlaces1600: Story = fiveAt(1600, false);
export const FivePlaces640: Story = fiveAt(640, false);
export const FivePlaces400: Story = fiveAt(400, false);
export const FivePlaces340: Story = fiveAt(340, false);
export const FivePlaces300: Story = fiveAt(300, false);
export const BetWaiting340: Story = {
  args: BetWaitingClosed.args,
  parameters: { boxWidth: 340 },
};
export const BetWaiting400: Story = {
  args: BetWaiting.args,
  parameters: { boxWidth: 400 },
};

/** The guess is typed on the word: the letters fill it, and the rest is closed. */
export const TypingGuess: Story = {
  args: {
    canPass: true,
    typing: {
      left: 2,
      stopped: false,
      onCheck: fn(),
      onErase: fn(),
      onCancel: fn(),
      onLetter: fn(),
    },
  },
  play: async ({ canvas, args }) => {
    await expect(canvas.getByText("chuta", { exact: false })).toBeVisible();
    await expect(canvas.getByText("Faltam 2 letras")).toBeVisible();
    for (const name of [/^Conferir/, /^Passar a vez/, /^Jogar Bloqueio/])
      await expect(canvas.getByRole("button", { name })).toBeDisabled();
    // Banned: the word may still hold it.
    await userEvent.click(canvas.getByRole("button", { name: /\bG\b/ }));
    await expect(args.typing!.onLetter).toHaveBeenCalledWith("G");
    await expect(args.onLetter).not.toHaveBeenCalled();
  },
};

/** A narrow center, where everything stacks. */
export const TypingGuessFullNarrow: Story = {
  args: {
    typing: { ...TypingGuess.args!.typing!, left: 0, onLetter: undefined },
  },
  parameters: { boxWidth: 320 },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Pronto para conferir")).toBeVisible();
    await expect(
      canvas.getByRole("button", { name: /^Conferir/ }),
    ).toBeEnabled();
  },
};
