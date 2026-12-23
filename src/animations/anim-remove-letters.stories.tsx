import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";

import type { ActionInput, CardId, Letter } from "../engine/types";
import {
  act,
  atStart,
  doubleGame,
  type DoubleSetup,
  eventually,
  handCards,
  moves,
  near,
  part,
  realBet,
  realPile,
  record,
  settled,
  shown,
  stageWord,
  undo,
} from "../fixtures/anim-double";
import { DoubleGame } from "../fixtures/DoubleGame";
import { t } from "../i18n";
import { BACKDROP_OUT } from "./anim-ban-letter.timing";
import { BRIGHT_HOLD } from "./anim-remove-letters.timing";
import { tileOf } from "./motion";

// Developer text, not game text. "Host" plays the story's actions, "Back" undoes them.

const play = (card: CardId): ActionInput => ({
  type: "playCard",
  player: "nina",
  card,
});
const one = play("remove-1-letter");

const meta = {
  title: "Animations/RemoveLetters",
  component: DoubleGame,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof DoubleGame>;

export default meta;
type Story = StoryObj<typeof meta>;

const single = (story: Story): Story => ({
  ...story,
  args: { ...story.args!, single: true } as Story["args"],
});
const at = (story: Story, value: string): Story => ({
  ...story,
  globals: { viewport: { value, isRotated: false } },
});

const alphabet = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"] as Letter[];
const all = (root: HTMLElement, name: string) => [
  ...root.querySelectorAll<HTMLElement>(`[data-part="${name}"]`),
];
const boxOf = (el: Element) => el.getBoundingClientRect();
/** The letters the real alphabet shows as removed, in order. */
const removed = (root: HTMLElement) =>
  alphabet.filter((letter) => {
    const label = t("ui-alphabet.removed", { letter });
    const tile = tileOf(root, letter)!;
    return (tile.firstElementChild ?? tile).ariaLabel === label;
  });
const opacity = (el: Element) => Number(getComputedStyle(el).opacity);

/** The scene is up, over the real screen. Returns its letters. */
const starts = async (root: HTMLElement, before: Letter[] = []) => {
  await eventually(() => expect(part(root, "bright")).not.toBeNull());
  return removed(root).filter((letter) => !before.includes(letter));
};

/** No copy and no style stays. */
const gone = async (root: HTMLElement) => {
  for (const name of ["veil", "cover", "bright", "ring", "card", "badge-strip"])
    await expect(part(root, name)).toBeNull();
  await expect(
    root.querySelector(
      '[style*="visibility"], [style*="opacity"], [style*="translate"], [style*="scale"]',
    ),
  ).toBeNull();
};

/**
 * The card leaves its well and the hand closes the gap. Each letter looks
 * unused until a card lands on it, then shows big and bright, and all of it
 * leaves.
 */
const removes = async (root: HTMLElement, card: CardId, count: number) => {
  const old = new Map(
    [...handCards(root)].map(([name, el]) => [name, boxOf(el)]),
  );
  const pile = realPile(root);
  const pileBox = pile && boxOf(pile);
  const placeWidth = pile && boxOf(pile.parentElement!).width;
  const badge = pile?.querySelector<HTMLElement>('[data-part="double-badge"]');
  const badgeBox = badge && boxOf(badge);
  const before = removed(root);
  await act(root);
  const letters = await starts(root, before);
  await expect(letters).toHaveLength(count);

  const cards = all(root, "card");
  const covers = all(root, "cover");
  const brights = all(root, "bright");
  for (const copies of [cards, covers, brights])
    await expect(copies).toHaveLength(count);
  const name = t(`i18n-cards.${card}.name`);
  await expect(near(atStart(cards[0]!), old.get(name)!)).toBe(true);
  for (const [held, el] of handCards(root))
    await expect(near(atStart(el), old.get(held)!)).toBe(true);
  // From five places, the badge starts as small as it was there.
  if (badge) await expect(near(atStart(badge), badgeBox!)).toBe(true);

  const tiles = letters.map((letter) => boxOf(tileOf(root, letter)!));
  for (const [i, letter] of letters.entries()) {
    await expect(covers[i]).toHaveTextContent(letter);
    await expect(brights[i]).toHaveTextContent(letter);
    await expect(near(boxOf(covers[i]!), tiles[i]!)).toBe(true);
  }

  // The veil ends where the footer starts.
  const footer = root
    .querySelector(`[aria-label="${t("ui-stage-footer.hand")}"]`)!
    .parentElement!.getBoundingClientRect();
  const veil = boxOf(part(root, "veil")!);
  await expect(Math.abs(veil.bottom - footer.top)).toBeLessThan(1);
  const bet = realBet(root);
  if (bet) await expect(boxOf(bet).top).toBeGreaterThan(veil.bottom);

  // Covered or bright at every frame: never the plain red key before the end.
  const bare = record(() =>
    brights.some(
      (bright, i) =>
        bright.isConnected && opacity(bright) === 0 && opacity(covers[i]!) < 1,
    ),
  );
  for (const [i, tile] of tiles.entries()) {
    // The card lands centered on the key, as high as it.
    await eventually(() => expect(opacity(covers[i]!)).toBe(0));
    const landed = boxOf(cards[i]!);
    await expect(landed.height / tile.height).toBeCloseTo(1, 1);
    await expect(Math.abs(landed.y - tile.y)).toBeLessThan(2);
    await expect(
      Math.abs(landed.x + landed.width / 2 - tile.x - tile.width / 2),
    ).toBeLessThan(2);
  }
  await eventually(() => {
    for (const [i, tile] of tiles.entries())
      expect(boxOf(brights[i]!).height / tile.height).toBeCloseTo(1.35, 1);
  });
  await expect(bare.stop()).toEqual([false]);

  if (pile && pileBox) {
    // It stays put, or its place grew: from one of five, or from one of four.
    const grew = { 5: 138.75 / 108.6, 4: 189 / 138.75 }[old.size];
    if (!grew) await expect(near(boxOf(pile), pileBox)).toBe(true);
    await expect(boxOf(pile.parentElement!).width / placeWidth!).toBeCloseTo(
      grew ?? 1,
      2,
    );
    // A copy of its badge is over the veil, exactly on the real one.
    const strip = part(root, "badge-strip")!;
    await expect(
      near(
        boxOf(part(strip, "double-badge")!),
        boxOf(part(pile as HTMLElement, "double-badge")!),
      ),
    ).toBe(true);
    await expect(Math.abs(boxOf(strip).bottom - footer.top)).toBeLessThan(1);
    await expect(
      part(root, "veil")!.compareDocumentPosition(strip) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  }

  const rests = pile && boxOf(pile);
  await eventually(() => expect(part(root, "bright")).toBeNull());
  await settled(root);
  if (pile) await expect(near(boxOf(pile), rests!)).toBe(true);
  await gone(root);
  await expect(removed(root)).toEqual([...before, ...letters].sort());
};

const story = (card: CardId, count: number, setup: DoubleSetup): Story => ({
  args: { setup: { doubles: 0, ...setup }, actions: [play(card)] },
  play: ({ canvasElement }) => removes(canvasElement, card, count),
});
const oneFrom = (hand: CardId[], setup?: DoubleSetup) =>
  story("remove-1-letter", 1, { hand, ...setup });

/** Both cards to its right slide one well. */
export const One = oneFrom(["remove-1-letter", "x-ray", "block"]);
export const OneSingle = single(One);
/** Nina is at the wrong-letter limit: until the card lands, its letter is grey like the others. */
export const OneAtLimitSingle: Story = {
  args: {
    single: true,
    start: (mode, now) => {
      const game = doubleGame(
        { doubles: 0, hand: ["remove-1-letter", "x-ray"] },
        mode,
        now,
      );
      return {
        ...game,
        settings: { ...game.settings, maxWrongLetters: 2 },
        players: game.players.map((p) =>
          p.id === "nina" ? { ...p, wrongLetters: 2 } : p,
        ),
      };
    },
    actions: [one],
  },
  play: async ({ canvasElement }) => {
    await act(canvasElement);
    const [letter] = await starts(canvasElement);
    // A free key that stays free, whichever letter went.
    const free = tileOf(canvasElement, letter === "B" ? "C" : "B")!;
    const cover = part(canvasElement, "cover")!.firstElementChild!;
    for (const look of ["color", "backgroundColor", "opacity"] as const)
      await expect(getComputedStyle(cover)[look]).toBe(
        getComputedStyle(free)[look],
      );
    await expect(getComputedStyle(free).opacity).toBe("0.6");
    await eventually(() => expect(part(canvasElement, "bright")).toBeNull());
    await gone(canvasElement);
  },
};
export const OneMiddleWell = oneFrom(["x-ray", "remove-1-letter", "block"]);
export const OneMiddleWellSingle = single(OneMiddleWell);
/** Nothing slides. */
export const OneLastWell = oneFrom(["x-ray", "block", "remove-1-letter"]);
export const OneLastWellSingle = single(OneLastWell);

export const OneWithDouble = oneFrom(["remove-1-letter", "x-ray"], {
  doubles: 1,
});
export const OneWithDoubleSingle = single(OneWithDouble);
export const OneWithTwoDoubles = oneFrom(["x-ray", "remove-1-letter"], {
  doubles: 2,
});
export const OneWithTwoDoublesSingle = single(OneWithTwoDoubles);

/** Played from four places: the others close the gap and grow. */
export const OneFromFour = oneFrom(
  ["x-ray", "remove-1-letter", "second-chance"],
  { doubles: 1 },
);
export const OneFromFourSingle = single(OneFromFour);
/** With a bet too: from five places to four. */
export const OneFromFive = oneFrom(
  ["x-ray", "remove-1-letter", "second-chance"],
  { doubles: 1, betSlot: 2, called: "at" },
);
/** Only a bet waits: no strip, since the lifted card stays under the veil's end. */
export const OneWithBet = oneFrom(["x-ray", "remove-1-letter"], {
  betSlot: 0,
  called: "at",
});
export const OneWithBetSingle = single(OneWithBet);

export const OneWide = at(OneWithDouble, "2560x1080");
export const OneWideSingle = at(OneWithDoubleSingle, "2560x1080");
export const OneTall = at(OneWithDouble, "1440x1080");
export const OneTallSingle = at(OneWithDoubleSingle, "1440x1080");

const three = play("remove-3-letters");
const threeFrom = (hand: CardId[], setup?: DoubleSetup, count = 3) =>
  story("remove-3-letters", count, { hand, ...setup });

/** The card spreads into three, which land from left to right. */
export const Three = threeFrom(["remove-3-letters", "x-ray", "block"]);
export const ThreeSingle = single(Three);
export const ThreeMiddleWell = threeFrom([
  "x-ray",
  "remove-3-letters",
  "block",
]);
export const ThreeMiddleWellSingle = single(ThreeMiddleWell);
export const ThreeLastWell = threeFrom(["x-ray", "block", "remove-3-letters"]);
export const ThreeLastWellSingle = single(ThreeLastWell);

export const ThreeWithDouble = threeFrom(["remove-3-letters", "x-ray"], {
  doubles: 1,
});
export const ThreeWithDoubleSingle = single(ThreeWithDouble);
export const ThreeWithTwoDoubles = threeFrom(["x-ray", "remove-3-letters"], {
  doubles: 2,
});
export const ThreeWithTwoDoublesSingle = single(ThreeWithTwoDoubles);

export const ThreeWide = at(ThreeWithDouble, "2560x1080");
export const ThreeWideSingle = at(ThreeWithDoubleSingle, "2560x1080");
export const ThreeTall = at(ThreeWithDouble, "1440x1080");
export const ThreeTallSingle = at(ThreeWithDoubleSingle, "1440x1080");

/** Every letter not in "aeroporto" is used but these. */
const onlyLeft = (letters: string): DoubleSetup => ({
  called: [..."abcdfghijklmnqstuvwxyz"]
    .filter((letter) => !letters.includes(letter))
    .join(""),
});
/** Two letters left: two cards, both tilted. */
export const ThreeWithTwoLeft = threeFrom(
  ["remove-3-letters", "x-ray"],
  onlyLeft("cv"),
  2,
);
export const ThreeWithTwoLeftSingle = single(ThreeWithTwoLeft);
/** One letter left: the card doesn't spread. */
export const ThreeWithOneLeft = threeFrom(
  ["remove-3-letters", "x-ray"],
  onlyLeft("v"),
  1,
);
export const ThreeWithOneLeftSingle = single(ThreeWithOneLeft);

const cut = (
  actions: ActionInput[],
  after: (root: HTMLElement) => Promise<void>,
  setup?: DoubleSetup,
): Story => ({
  args: {
    setup: { doubles: 0, hand: ["remove-1-letter", "double"], ...setup },
    actions: [one, ...actions],
  },
  play: async ({ canvasElement }) => {
    await act(canvasElement);
    await starts(canvasElement);
    await after(canvasElement);
  },
});

/** This scene is over, and anim-letter's plays. */
const letterPlays = async (root: HTMLElement, letter: Letter) => {
  await eventually(() => expect(part(root, "token")).toHaveTextContent(letter));
  await expect(part(root, "bright")).toBeNull();
  await expect(removed(root)).toHaveLength(1);
};

/** A letter called during the scene ends it. */
export const LetterDuring = cut(
  [{ type: "callLetter", letter: "E" }],
  async (root) => {
    await act(root);
    await letterPlays(root, "E");
  },
);
/** The click goes through the scene, and a covered letter does nothing. */
export const LetterClickedSingle = single(
  cut([], async (root) => {
    const [letter] = removed(root);
    const middle = (l: Letter) => {
      const { x, y, width, height } = boxOf(tileOf(root, l)!);
      return document.elementFromPoint(x + width / 2, y + height / 2)!;
    };
    await expect(tileOf(root, letter!)!.contains(middle(letter!))).toBe(true);
    await userEvent.click(middle(letter!));
    await expect(part(root, "bright")).not.toBeNull();
    await userEvent.click(middle("E"));
    await letterPlays(root, "E");
  }),
);
export const LetterTypedSingle = single(
  cut([], async (root) => {
    await userEvent.keyboard("e");
    await letterPlays(root, "E");
  }),
);

/** Another card ends it too, and plays its own scene. */
export const CardDuring = cut([play("double")], async (root) => {
  await act(root);
  await eventually(() => expect(shown(realPile(root))).toBe(true));
  await expect(part(root, "bright")).toBeNull();
  await settled(root);
  await gone(root);
});
export const CardDuringSingle = single(CardDuring);

/** Pressure ends it: its target pick opens on a clean stage. */
export const PressureDuring = cut(
  [play("pressure")],
  async (root) => {
    await act(root);
    await eventually(() => expect(part(root, "bright")).toBeNull());
    await expect(
      within(root).getByRole("region", { name: "Escolha do alvo" }),
    ).toBeVisible();
    await gone(root);
  },
  { hand: ["remove-1-letter", "pressure"] },
);
export const PressureDuringSingle = single(PressureDuring);

/** Another one ends it and starts over, with only its own letters. */
export const RemoveAgain = cut(
  [three],
  async (root) => {
    // The hand has closed the gap.
    await eventually(() => {
      for (const card of handCards(root).values())
        for (const move of card.getAnimations())
          expect(move.playState).toBe("finished");
    });
    await expect(part(root, "bright")).not.toBeNull();
    await removes(root, "remove-3-letters", 3);
  },
  { hand: ["remove-1-letter", "remove-3-letters"] },
);
export const RemoveAgainSingle = single(RemoveAgain);

/** Played while a letter's scene still runs: that one ends, and this starts from its result. */
export const DuringLetter: Story = {
  args: {
    setup: { doubles: 0, hand: ["remove-1-letter", "x-ray"] },
    actions: [{ type: "callLetter", letter: "E" }, one],
  },
  play: async ({ canvasElement }) => {
    await act(canvasElement);
    await eventually(() => expect(part(canvasElement, "token")).not.toBeNull());
    await removes(canvasElement, "remove-1-letter", 1);
    await expect(stageWord(canvasElement)).toContain("E");
  },
};

/** The next player's hand and turn are there at once. */
export const TurnPassed = cut(
  [{ type: "passTurn" }],
  async (root) => {
    await act(root);
    await eventually(() => expect(part(root, "bright")).toBeNull());
    await settled(root);
    await gone(root);
    await expect([...handCards(root).keys()]).toContain(
      t("i18n-cards.toll.name"),
    );
  },
  { timeUp: true },
);

/** Chutar opens under the scene, which plays on: the word can be typed at once. */
export const GuessDuringSingle = single(
  cut([], async (root) => {
    await userEvent.click(
      within(root).getByRole("button", {
        name: new RegExp(`^${t("ui-host-controls.guessWord")}`),
      }),
    );
    await userEvent.keyboard("e");
    // One of the four hidden letters is in.
    await expect(
      within(root).getByText(t("ui-host-controls.lettersLeft", { n: 3 })),
    ).toBeVisible();
    await expect(part(root, "bright")).not.toBeNull();
    await expect(
      within(root).getByRole("button", {
        name: t("ui-host-controls.cancel"),
      }),
    ).toBeVisible();
    await eventually(() => expect(part(root, "bright")).toBeNull());
    await expect(part(root, "token")).toBeNull();
  }),
);

/** The menu ends it, with the letter red. */
export const MenuDuring = cut(
  [{ type: "setPause", reason: "menu", paused: true }],
  async (root) => {
    await act(root);
    await eventually(() => expect(part(root, "bright")).toBeNull());
    await gone(root);
    await expect(moves(root)).toHaveLength(0);
    await expect(removed(root)).toHaveLength(1);
  },
);
export const MenuDuringSingle = single(MenuDuring);

/** Undone in the scene: the letter and the card are back at once, and it plays again from the well. */
export const Undone = cut([], async (root) => {
  await undo(root);
  await eventually(() => expect(part(root, "bright")).toBeNull());
  await settled(root);
  await gone(root);
  await expect(removed(root)).toEqual([]);
  await expect(handCards(root).size).toBe(2);
  await removes(root, "remove-1-letter", 1);
});
export const UndoneSingle = single(Undone);

/** Only the bright letters, at their own size. Only this query is faked, and only while the story runs. */
export const ReducedMotion: Story = {
  args: Three.args,
  beforeEach: () => {
    const real = window.matchMedia;
    window.matchMedia = (query) =>
      query === "(prefers-reduced-motion: reduce)"
        ? ({ matches: true } as MediaQueryList)
        : real.call(window, query);
    return () => {
      window.matchMedia = real;
    };
  },
  play: async ({ canvasElement: root }) => {
    await act(root);
    const letters = await starts(root);
    const start = performance.now();
    for (const name of ["veil", "cover", "ring", "card"])
      await expect(part(root, name)).toBeNull();
    for (const [i, bright] of all(root, "bright").entries()) {
      await expect(shown(bright)).toBe(true);
      await expect(near(boxOf(bright), boxOf(tileOf(root, letters[i]!)!))).toBe(
        true,
      );
    }
    await eventually(() => expect(part(root, "bright")).toBeNull());
    await expect((performance.now() - start) / 1000).toBeGreaterThan(
      BRIGHT_HOLD + BACKDROP_OUT - 0.2,
    );
    await gone(root);
    await expect(removed(root)).toEqual(letters);
  },
};
