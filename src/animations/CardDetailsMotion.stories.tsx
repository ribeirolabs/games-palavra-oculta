import type { Meta, StoryObj } from "@storybook/react-vite";
import { StrictMode } from "react";
import { flushSync } from "react-dom";
import { expect, within } from "storybook/test";

import type { ActionInput, CardDetails } from "../engine/types";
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
  part,
  realHand,
  record,
  settled,
  shown,
} from "../fixtures/anim-double";
import { UndoGame } from "../fixtures/UndoGame";
import { t } from "../i18n";
import { CLOSE, OPEN } from "./card-details.timing";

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
  root.querySelector("main")!.getBoundingClientRect().bottom;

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
