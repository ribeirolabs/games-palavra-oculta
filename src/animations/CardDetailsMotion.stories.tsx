import type { Meta, StoryObj } from "@storybook/react-vite";
import { StrictMode } from "react";
import { flushSync } from "react-dom";
import { expect, within } from "storybook/test";

import type { ActionInput, CardDetails, CardId } from "../engine/types";
import {
  aim,
  centre,
  fakeReducedMotion,
  near,
  pause,
  playCard,
  seek,
} from "../fixtures/anim-attack-open";
import {
  eventually,
  moves,
  type DoubleSetup,
  part,
  realHand,
  record,
  settled,
  shown,
  stageWorth,
  tilePoints,
} from "../fixtures/anim-double";
import { UndoGame } from "../fixtures/UndoGame";
import { t } from "../i18n";
import { FLY_UP } from "./anim-card-play.timing";
import { LANDS_AT } from "./anim-played-card.timing";
import { CLOSE, LANDED_AT, OPEN } from "./card-details.timing";
import { VD } from "./self-play";

// Developer text, not game text. "Host" plays the story's next action.

const meta = {
  title: "Animations/CardDetails",
  component: UndoGame,
  // As main.tsx runs the app: effects run twice on mount
  decorators: (Story) => (
    <StrictMode>
      <Story />
    </StrictMode>
  ),
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof UndoGame>;

export default meta;
type Story = StoryObj<typeof meta>;

const single = (story: Story): Story => ({
  ...story,
  args: { ...story.args!, single: true },
});
const open = (details: CardDetails): ActionInput => ({
  type: "openCardDetails",
  details,
});
const held = (owner: string, index: number) =>
  open({ kind: "hand", owner, index });
const close: ActionInput = { type: "closeCardDetails" };

/** Clicks, with the result on screen as this returns: the moves start in this frame. */
const press = (root: HTMLElement, name: string) =>
  flushSync(() => within(root).getByRole("button", { name }).click());
const act = (root: HTMLElement) => press(root, "Host");

const flying = (root: HTMLElement) => part(root, "flying-details");
const big = (root: HTMLElement) => part(root, "details-card");
const opacity = (el: Element | null) => el && getComputedStyle(el).opacity;
const ended = (root: HTMLElement) =>
  eventually(() => expect(part(root, "details-motion")).toBeNull());

/** A card in the footer's hand, by its well. */
const footer = (well: number) => (root: HTMLElement) =>
  realHand(root)?.children[well]?.firstElementChild;
const panel = (owner: string, index: number) => (root: HTMLElement) =>
  root.querySelector(`[data-hand="${owner}"]`)?.children[index];
const cardIn = (name: string) => (root: HTMLElement) =>
  part(root, name)?.querySelector(":scope > :is(button, [role=group])");

type PlaceOf = (root: HTMLElement) => Element | null | undefined;

/** It flies from its place to the big card's, and back. One card shows in every frame. */
const flies =
  (place: PlaceOf): Story["play"] =>
  async ({ canvasElement: root }) => {
    const small = centre(place(root)!);
    const cards = record(
      () => [place(root), big(root), flying(root)].filter(shown).length,
    );

    act(root);
    const rest = centre(big(root)!);
    seek(root, 0);
    await expect(near(centre(flying(root)!), small)).toBe(true);
    await expect(opacity(part(root, "small-face"))).toBe("1");
    await expect(opacity(part(root, "details-veil"))).toBe("0");
    seek(root, OPEN.card[0] - 0.0001);
    await expect(near(centre(flying(root)!), rest)).toBe(true);
    await expect(opacity(part(root, "small-face"))).toBe("0");
    await ended(root);
    await expect(shown(big(root))).toBe(true);

    act(root);
    seek(root, 0);
    await expect(near(centre(flying(root)!), rest)).toBe(true);
    seek(root, CLOSE.card[0] - 0.0001);
    await expect(near(centre(flying(root)!), small)).toBe(true);
    await expect(opacity(part(root, "details-veil"))).toBe("0");
    await ended(root);
    await expect(big(root)).toBeNull();
    await expect(near(centre(place(root)!), small)).toBe(true);
    await expect(cards.stop()).toEqual([1]);
  };

export const Footer: Story = {
  args: {
    setup: { hand: ["x-ray", "block"], doubles: 0 },
    opened: [],
    then: [held("nina", 1), close],
  },
  play: flies(footer(1)),
};
/** With its X, and the other players' offers still under it. */
export const FooterSingle: Story = {
  ...single(Footer),
  play: async (context) => {
    const root = context.canvasElement;
    const offers = record(() => shown(part(root, "cut-in")));
    await flies(footer(1))!(context);
    await expect(offers.stop()).toEqual([true]);
  },
};
export const FooterTall: Story = {
  ...Footer,
  globals: { viewport: { value: "1280x1024", isRotated: false } },
};
export const FooterWide: Story = {
  ...Footer,
  globals: { viewport: { value: "2560x1080", isRotated: false } },
};

/** Rui's Shield: it travels face down, and nothing names it. */
export const PanelFaceDown: Story = {
  args: { opened: [], then: [held("rui", 1), close] },
  play: async (context) => {
    const root = context.canvasElement;
    const named = record(() => /shield/i.test(root.innerHTML));
    await flies(panel("rui", 1))!(context);
    await expect(named.stop()).toEqual([false]);
  },
};

const attack = open({ kind: "attack" });
export const AttackPick: Story = {
  args: {
    setup: { hand: ["block"] },
    opened: [playCard("block")],
    then: [attack, close],
  },
  play: flies(cardIn("picker-card")),
};
export const AttackPickSingle = single(AttackPick);
export const AttackCountdown: Story = {
  args: {
    ...AttackPick.args!,
    opened: [playCard("block"), aim("rui")],
  },
  play: flies(cardIn("attack-card")),
};

export const WaitingDouble: Story = {
  args: {
    setup: { doubles: 2 },
    opened: [],
    then: [open({ kind: "waiting", owner: "nina" }), close],
  },
  play: flies(cardIn("waiting-double")),
};

/** From the full-hand choice, with its red mark. */
export const NewCard: Story = {
  args: {
    setup: { doubles: 0, streak: 2, hand: ["x-ray", "block", "toll"] },
    opened: [{ type: "callLetter", letter: "R" }],
    then: [open({ kind: "pending", id: 102 }), close],
  },
  play: flies(cardIn("new-card")),
};

const below = (root: HTMLElement) =>
  flying(root)!.getBoundingClientRect().top >=
  part(root, "stage")!.getBoundingClientRect().bottom;

/** Rui's card is under the round's results: it rises with the band. */
export const Rises: Story = {
  args: {
    opened: [{ type: "judgeGuess", correct: true }],
    then: [held("rui", 0), close],
  },
  play: async ({ canvasElement: root }) => {
    act(root);
    seek(root, 0);
    await expect(below(root)).toBe(true);
    await ended(root);
    await expect(shown(big(root))).toBe(true);
  },
};

/** Rui leaves with his card open: it drops with the band. */
export const Drops: Story = {
  args: {
    opened: [held("rui", 0)],
    then: [{ type: "playerLeaves", player: "rui" }],
  },
  play: async ({ canvasElement: root }) => {
    const rest = centre(big(root)!);
    act(root);
    seek(root, 0);
    await expect(near(centre(flying(root)!), rest)).toBe(true);
    seek(root, CLOSE.drop[0]);
    await expect(below(root)).toBe(true);
    await ended(root);
  },
};

/** The band goes on from where it is, and the new card is at rest. */
export const AnotherCard: Story = {
  args: { opened: [], then: [held("nina", 0), held("rui", 0)] },
  play: async ({ canvasElement: root }) => {
    act(root);
    seek(root, 0.2);
    const band = centre(part(root, "details-band")!);
    act(root);
    await expect(near(centre(part(root, "details-band")!), band)).toBe(true);
    await expect(flying(root)).toBeNull();
    await expect(shown(big(root))).toBe(true);
    await expect(big(root)!.textContent).toContain(t("i18n-cards.cut-in.name"));
    await expect(shown(footer(0)(root))).toBe(true);
    await expect(shown(panel("rui", 0)(root))).toBe(false);
    await settled(root);
  },
};

/** Closed halfway in: all goes back from where it is. */
export const ClosesHalfway: Story = {
  args: Footer.args!,
  play: async ({ canvasElement: root }) => {
    const now = () => [
      ...[flying(root), part(root, "details-band")].map((el) => centre(el!)),
      opacity(part(root, "details-veil")),
      opacity(part(root, "small-face")),
    ];
    act(root);
    seek(root, 0.15);
    const [card, band, veil, face] = now() as [
      ReturnType<typeof centre>,
      ReturnType<typeof centre>,
      string,
      string,
    ];
    act(root);
    const after = now() as [typeof card, typeof band, string, string];
    await expect(near(after[0], card)).toBe(true);
    await expect(near(after[1], band)).toBe(true);
    await expect(Number(after[2])).toBeCloseTo(Number(veil), 2);
    await expect(Number(after[3])).toBeCloseTo(Number(face), 2);
    await ended(root);
    await expect(shown(footer(1)(root))).toBe(true);
  },
};

/** The turn goes on under the closing, which ends at the first change. */
export const LetsGo: Story = {
  args: {
    ...Footer.args!,
    opened: [held("nina", 1)],
    then: [close],
    single: true,
  },
  play: async ({ canvasElement: root }) => {
    act(root);
    await expect(part(root, "details-motion")).not.toBeNull();
    press(root, t("ui-alphabet.call", { letter: "R" }));
    await expect(part(root, "details-motion")).toBeNull();
    // The letter's scene may cover it, but nothing of ours is left on it.
    await expect((footer(1)(root) as HTMLElement).style.opacity).toBe("");
  },
};

/** Opening the details ends a letter's scene, so nothing of it shows over the backdrop. */
export const DuringAScene: Story = {
  args: {
    ...Footer.args!,
    then: [{ type: "callLetter", letter: "R" }, held("nina", 1)],
  },
  play: async ({ canvasElement: root }) => {
    act(root);
    await eventually(() => expect(part(root, "board")).not.toBeNull());
    const { x, y } = centre(part(root, "board")!);
    act(root);
    await expect(part(root, "board")).toBeNull();
    await expect(document.elementFromPoint(x, y)).toBe(
      part(root, "details-veil"),
    );
    await ended(root);
  },
};

export const MenuHalfway: Story = {
  args: { opened: [], then: [held("nina", 0), pause("menu")], single: true },
  play: async ({ canvasElement: root }) => {
    act(root);
    await expect(part(root, "details-motion")).not.toBeNull();
    act(root);
    await expect(part(root, "details-motion")).toBeNull();
    await expect(shown(big(root))).toBe(true);
  },
};

/** No scene on opening, and the card's place is empty until the closing ends. */
export const MountedOpen: Story = {
  args: { ...Footer.args!, opened: [held("nina", 1)], then: [close] },
  play: async ({ canvasElement: root }) => {
    await expect(part(root, "details-motion")).toBeNull();
    await expect(shown(footer(1)(root))).toBe(false);
    act(root);
    await expect(shown(footer(1)(root))).toBe(false);
    await ended(root);
    await expect(shown(footer(1)(root))).toBe(true);
  },
};

export const ReducedMotion: Story = {
  args: Footer.args!,
  beforeEach: fakeReducedMotion,
  play: async ({ canvasElement: root }) => {
    act(root);
    await expect(moves(root)).toHaveLength(0);
    await expect(shown(big(root))).toBe(true);
    await expect(shown(footer(1)(root))).toBe(false);
    act(root);
    await expect(moves(root)).toHaveLength(0);
    await expect(big(root)).toBeNull();
    await expect(shown(footer(1)(root))).toBe(true);
  },
};

// ---------- Jogar

/** Opens the first card and waits for it to be in place. */
const opened = async (root: HTMLElement) => {
  act(root);
  await ended(root);
  return big(root)!.getBoundingClientRect();
};
const jogar = (root: HTMLElement) =>
  press(root, t("ui-admin-turn-controls.play"));
/** The same corner and width: the scene's card has the small one's shape. */
const startsAt = (card: Element, box: DOMRect) => {
  const { left, top, width } = card.getBoundingClientRect();
  return Math.hypot(left - box.left, top - box.top, width - box.width) < 2;
};

/** The big card goes where the scene takes its own card, which starts in the same place. */
const fliesOn =
  (
    name: "pick-card" | "picker-card" | "card",
    play: (root: HTMLElement) => void = jogar,
  ): Story["play"] =>
  async ({ canvasElement: root }) => {
    const from = await opened(root);
    play(root);
    const card = part(root, name)!;
    seek(root, 0);
    await expect(startsAt(flying(root)!, from)).toBe(true);
    await expect(startsAt(card, from)).toBe(true);
    const veil = part(root, "pick-veil") ?? part(root, "veil");
    if (veil) await expect(opacity(veil)).not.toBe("0");
    seek(root, FLY_UP - 0.0001);
    await expect(near(centre(flying(root)!), centre(card))).toBe(true);
    await expect(opacity(part(root, "small-face"))).toBe("1");
    await ended(root);
    await settled(root);
  };

const plays = (hand: CardId[], setup: DoubleSetup = {}): Story => ({
  args: {
    setup: { doubles: 0, hand, ...setup },
    opened: [],
    then: [held("nina", 0)],
    single: true,
  },
});

export const PlaysXRay: Story = {
  ...plays(["x-ray", "block"]),
  play: fliesOn("pick-card"),
};
export const PlaysBlock: Story = {
  ...plays(["block", "x-ray"]),
  play: fliesOn("picker-card"),
};
export const PlaysRemoveLetters: Story = {
  ...plays(["remove-3-letters", "x-ray"]),
  play: fliesOn("card"),
};

/** The host closes and plays in two saves: the play starts from the closing. */
export const PlaysInTwoStates: Story = {
  args: {
    setup: { doubles: 0, hand: ["x-ray", "block"] },
    opened: [],
    then: [held("nina", 0), close, playCard("x-ray")],
  },
  play: fliesOn("pick-card", (root) => {
    act(root);
    seek(root, 0);
    act(root);
  }),
};

/**
 * It goes to its lifted place, and only then its badge pops and its icon leaves.
 * The number and the closed tiles' points wait for the icon.
 */
const lands =
  (
    place: string,
    icon: string,
    from: number,
    to: number,
    points: [before: string, after: string],
  ): Story["play"] =>
  async ({ canvasElement: root }) => {
    const box = await opened(root);
    const start = performance.now();
    let counted = 0;
    const values = record(() => {
      const value = stageWorth(root);
      if (!counted && value !== String(from)) counted = performance.now();
      return value;
    });
    jogar(root);
    const card = cardIn(place)(root)!;
    const badge = () =>
      card
        .closest('[data-part^="waiting-"]')!
        .querySelector('[data-part="double-badge"]');
    const lifted = centre(card);
    seek(root, 0);
    await expect(startsAt(flying(root)!, box)).toBe(true);
    // Lifted from the start: no rise.
    await expect(near(centre(card), lifted)).toBe(true);
    seek(root, LANDED_AT - 0.0001);
    await expect(near(centre(flying(root)!), lifted)).toBe(true);
    await expect(shown(card)).toBe(false);
    await expect(opacity(badge())).toBe("0");
    await expect(shown(part(root, "flying-icon"))).toBe(false);
    seek(root, LANDED_AT + 0.05);
    await expect(Number(opacity(badge()))).toBeGreaterThan(0);
    await expect(shown(part(root, "flying-icon"))).toBe(true);
    seek(root, LANDED_AT + LANDS_AT - 0.01);
    await expect(tilePoints(root)).toBe(points[0]);
    await expect(shown(part(root, "flying-icon"))).toBe(true);
    seek(root, LANDED_AT + LANDS_AT + 0.01);
    await expect(tilePoints(root)).toBe(points[1]);
    await expect(shown(part(root, "flying-icon"))).toBe(false);
    await expect(shown(part(root, icon))).toBe(true);
    seek(root, 0);
    await ended(root);
    await expect(shown(card)).toBe(true);
    await eventually(() => expect(stageWorth(root)).toBe(String(to)));
    await settled(root);
    await expect(values.stop()[0]).toBe(String(from));
    await expect(counted - start).toBeGreaterThanOrEqual(
      (LANDED_AT + LANDS_AT) * 1000,
    );
  };
export const PlaysDouble: Story = {
  ...plays(["double", "x-ray"]),
  play: lands("waiting-double", "icon-waiting", 8, 16, ["", "+2"]),
};
/** Behind the first, whose place it doesn't take. */
export const PlaysSecondDouble: Story = {
  ...plays(["double", "x-ray"], { doubles: 1 }),
  play: lands("second-double", "icon-waiting", 16, 32, ["+2", "+4"]),
};
export const PlaysAllOrNothing: Story = {
  ...plays(["all-or-nothing", "x-ray"], { called: "at" }),
  play: lands("waiting-bet", "icon-bet", 14, 42, ["", ""]),
};

/** It flies to Nina's guesses left, and is gone as it lands. */
export const PlaysExtraLife: Story = {
  ...plays(["extra-life"]),
  play: async ({ canvasElement: root }) => {
    const from = await opened(root);
    jogar(root);
    seek(root, 0);
    await expect(startsAt(flying(root)!, from)).toBe(true);
    seek(root, VD.fly - 0.0001);
    const counter = [
      ...root.querySelectorAll(
        '[data-part="players"] > :nth-child(3) [role="img"]',
      ),
    ].find(
      (el) =>
        el.getAttribute("aria-label") ===
        t("ui-player-panel.guesses", { left: 3, max: 3 }),
    )!;
    const [a, b] = [centre(flying(root)!), centre(counter)];
    await expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(1.5);
    await expect(Number(opacity(flying(root)))).toBeLessThan(0.01);
    seek(root, 0);
    await ended(root);
  },
};

/** After it, a card played from the hand starts at its well. */
export const ThenFromTheHand: Story = {
  args: {
    ...PlaysExtraLife.args!,
    setup: { doubles: 0, hand: ["extra-life", "x-ray"] },
    then: [held("nina", 0), playCard("x-ray")],
  },
  play: async ({ canvasElement: root }) => {
    await opened(root);
    jogar(root);
    await ended(root);
    const well = footer(0)(root)!.getBoundingClientRect();
    act(root);
    seek(root, 0);
    await expect(startsAt(part(root, "pick-card")!, well)).toBe(true);
    await settled(root);
  },
};

/** A target picked while the card still flies: the board takes it on from where it is. */
export const EarlyTarget: Story = {
  ...PlaysBlock,
  play: async ({ canvasElement: root }) => {
    await opened(root);
    jogar(root);
    seek(root, 0.2);
    const card = centre(part(root, "picker-card")!);
    press(root, t("ui-target-picker.attack", { name: "Rui" }));
    await expect(near(centre(part(root, "picker-card")!), card)).toBe(true);
    await expect(flying(root)).toBeNull();
    await settled(root);
  },
};
