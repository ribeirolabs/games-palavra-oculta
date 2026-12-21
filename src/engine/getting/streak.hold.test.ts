import { describe, expect, it } from "vitest";
import {
  HAND_LENGTH,
  TRAY_HAND_LENGTH,
} from "../../animations/anim-earn-card.timing";
import { discardSteps } from "../../animations/anim-discard.timing";
import { letterSteps } from "../../animations/anim-letter.timing";
import { makePlayer, makeRound, makeState } from "../../fixtures";
import { restore } from "../../storage/history";
import { config } from "../config";
import { reduce } from "../reduce";
import { isPaused, startTimer, timeLeft } from "../timer";
import type { ActionInput, CardId, GameState, RoundState } from "../types";

// rules.md, Turns: the turn timer waits for the scenes of a streak card.

/** The letter is called at `T`, with 30 seconds left: it gives 10 back. */
const T = 30000;
const LEFT = 40000;
const { letter, nextTile, card } = config.streakWaitSeconds;

const act = (s: GameState, action: ActionInput, now = T) =>
  reduce(s, { ...action, now, seed: 1 });
const left = (s: GameState, now: number) => timeLeft(s.turnTimer!, now);

/** Ana's turn on "pão de queijo", one letter from a streak card. */
function table(
  hand: CardId[] = [],
  round: Partial<RoundState> = {},
  streak = 2,
): GameState {
  return startTimer(
    makeState({
      players: [
        makePlayer("ana", {
          streak,
          hand: hand.map((id) => ({
            card: id,
            faceUp: true,
            roundsLeft: null,
          })),
        }),
        makePlayer("bruno"),
      ],
      round: makeRound({ prizePosition: null, ...round }),
    }),
    "turnTimer",
    { kind: "turn", owner: "ana", durationMs: 60000 },
    0,
  );
}

const callE = (s: GameState) => act(s, { type: "callLetter", letter: "E" });
const full: CardId[] = ["second-chance", "remove-1-letter", "pressure"];

describe("the turn timer while a streak card is won", () => {
  it("covers the scenes' real lengths", () => {
    expect(card).toBeGreaterThanOrEqual(
      Math.max(HAND_LENGTH, TRAY_HAND_LENGTH),
    );
    for (const tiles of [1, 2, 5])
      for (const prize of [false, true])
        expect(letter + nextTile * (tiles - 1) + 1e-9).toBeGreaterThanOrEqual(
          letterSteps(tiles, prize).length,
        );
  });

  it("stops until the scenes end, then counts on by itself", () => {
    const s = callE(table());
    const end = T + Math.round((letter + nextTile + card) * 1000);
    expect(s.pendingCards).toEqual([]);
    expect([T, end - 1, end, end + 1000].map((now) => left(s, now))).toEqual([
      LEFT,
      LEFT,
      LEFT,
      LEFT - 1000,
    ]);
    expect(isPaused(s.turnTimer!, end - 1)).toBe(true);
    expect(isPaused(s.turnTimer!, end)).toBe(false);
  });

  it("waits for the prize card of the same letter too", () => {
    const s = callE(table([], { prizePosition: 5 }));
    expect(s.turnTimer?.heldUntil).toBe(
      T + Math.round((letter + nextTile + 2 * card) * 1000),
    );
  });

  it("a letter that earns no streak card doesn't stop it", () => {
    const s = callE(table([], {}, 0));
    expect(left(s, T + 1000)).toBe(LEFT - 1000);
  });

  it.each<["new" | number]>([["new"], [0]])(
    "with a full hand, waits for the choice (%s), however long it takes, then for its scene",
    (discard) => {
      const waiting = callE(table(full));
      expect(waiting.pendingCards).toHaveLength(1);
      expect(left(waiting, T + 90000)).toBe(LEFT);

      const at = T + 90000;
      const pending = waiting.pendingCards[0]!.id;
      const s = act(
        waiting,
        { type: "resolveIncomingCard", pending, discard },
        at,
      );
      expect(s.pendingCards).toEqual([]);
      const { keep, refuse } = config.choiceWaitSeconds;
      const wait = discard === "new" ? refuse : keep;
      for (const nextRound of [false, true])
        expect(wait + 1e-9).toBeGreaterThanOrEqual(
          discardSteps(discard, nextRound).length,
        );
      const end = at + wait * 1000;
      expect(isPaused(s.turnTimer!, end - 1)).toBe(true);
      expect(isPaused(s.turnTimer!, end)).toBe(false);
      expect(left(s, end)).toBe(LEFT);
      expect(left(s, end + 1000)).toBe(LEFT - 1000);
    },
  );

  it("the next letter cuts the scene, so the timer runs again", () => {
    const s = act(
      callE(table()),
      { type: "callLetter", letter: "O" },
      T + 2000,
    );
    expect(left(s, T + 2000)).toBe(LEFT + 10000);
    expect(left(s, T + 3000)).toBe(LEFT + 9000);
  });

  it("the host's pause during the scene keeps the time left", () => {
    const pause = (s: GameState, paused: boolean, now: number) =>
      act(s, { type: "setPause", reason: "manual", paused }, now);
    const paused = pause(callE(table()), true, T + 2000);
    expect(left(paused, T + 50000)).toBe(LEFT);
    const s = pause(paused, false, T + 3000);
    expect(left(s, T + 4000)).toBe(LEFT - 1000);
  });

  it("an undo back into the scene brings the time back, running", () => {
    const held = callE(table());
    const next = act(held, { type: "callLetter", letter: "O" }, T + 2000);
    const s = restore({ state: held, at: T + 2000 }, next, T + 3000);
    expect(left(s, T + 4000)).toBe(LEFT - 1000);
  });
});
