import { expect, waitFor } from "storybook/test";

import { startTimer } from "../engine/timer";
import type { GameState, HeldCard, Letter, ScreenMode } from "../engine/types";
import { positionsOf } from "../engine/word";
import { t } from "../i18n";
import { makePlayer, makeRound, makeState, sampleSettings } from ".";
import { down, up } from "./wire-reaction";

export interface BetSetup {
  /** Letters called on "aeroporto": "ae" leaves 7 of 9 hidden, "aeo" 4. */
  called?: string;
  roundPoints?: number;
  /** A Tudo ou nada Nina already played. */
  bet?: boolean;
  hand?: HeldCard[];
}

/** Nina to play with 45 s left, holding Tudo ou nada first. */
export function betGame(
  screenMode: ScreenMode,
  {
    called = "ae",
    roundPoints = 2,
    bet = false,
    hand = [up("all-or-nothing"), up("x-ray"), down("shield")],
  }: BetSetup = {},
): GameState {
  const letters = [...called.toUpperCase()] as Letter[];
  return startTimer(
    makeState({
      settings: { ...sampleSettings, screenMode },
      players: [
        makePlayer("nina", { name: "Nina", score: 12, roundPoints, hand }),
        makePlayer("leo", { name: "Leo", score: 9 }),
        makePlayer("bia", { name: "Bia", score: 6 }),
      ],
      round: makeRound({
        word: "aeroporto",
        category: "places",
        called: letters,
        revealed: letters.flatMap((l) => positionsOf("aeroporto", l)),
        startingPlayer: "nina",
      }),
      turn: { player: "nina" },
      effects: bet
        ? [
            {
              id: 1,
              card: "all-or-nothing",
              from: "nina",
              on: "nina",
              sinceRound: 1,
              spent: false,
            },
          ]
        : [],
      nextId: 100,
    }),
    "turnTimer",
    { kind: "turn", owner: "nina", durationMs: 60_000 },
    Date.now() - 15_000,
  );
}

/** Once the fades end, only this reason shows, whole; none when null. */
export async function expectReason(
  root: HTMLElement,
  reason: "half" | "active" | "noPoints" | null,
) {
  await waitFor(() => {
    const texts = [
      ...root.querySelectorAll<HTMLElement>('[data-part="closed-reason"] > *'),
    ];
    const shown = texts.filter((el) =>
      el.checkVisibility({ opacityProperty: true, visibilityProperty: true }),
    );
    expect(shown.map((el) => el.textContent)).toEqual(
      reason ? [t(`all-or-nothing-closed.${reason}`)] : [],
    );
    for (const el of shown) {
      expect(getComputedStyle(el).opacity).toBe("1");
      expect(el.scrollWidth).toBeLessThanOrEqual(el.clientWidth);
    }
  });
}
