import { describe, expect, it } from "vitest";
import {
  HAND_LENGTH,
  TRAY_HAND_LENGTH,
} from "../../animations/anim-earn-card.timing";
import { discardSteps } from "../../animations/anim-discard.timing";
import { makePlayer, makeRound, makeState } from "../../fixtures";
import { restore } from "../../storage/history";
import { config } from "../config";
import { reduce } from "../reduce";
import { isPaused, startTimer, timeLeft } from "../timer";
import type { ActionInput, CardId, GameState, RoundState } from "../types";

// getting-cards.md, Streak, and rules.md, Turns: a streak card is shown until
// the host continues, and the turn timer waits for it.

/** The letter is called at `T`, with 30 seconds left: it gives 10 back. */
const T = 30000;
const LEFT = 40000;
const { keep, card } = config.choiceWaitSeconds;

const act = (s: GameState, action: ActionInput, now = T) =>
  reduce(s, { ...action, now, seed: 1 });
const left = (s: GameState, now: number) => timeLeft(s.turnTimer!, now);
const handOf = (s: GameState) =>
  s.players.find((p) => p.id === "ana")!.hand.map((h) => h.card);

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
/** Continuar: the waiting card goes into the hand's empty slot. */
const proceed = (s: GameState, now = T) =>
  act(
    s,
    {
      type: "resolveIncomingCard",
      pending: s.pendingCards[0]!.id,
      discard: handOf(s).length,
    },
    now,
  );
const full: CardId[] = ["second-chance", "remove-1-letter", "pressure"];

describe("a streak card is shown until Continuar", () => {
  it("the scenes after Continuar fit the timer's wait", () => {
    for (const nextRound of [false, true])
      expect(keep + 1e-9).toBeGreaterThanOrEqual(
        discardSteps(2, nextRound).length,
      );
    expect(card).toBeGreaterThanOrEqual(
      Math.max(HAND_LENGTH, TRAY_HAND_LENGTH),
    );
  });

  it("the card waits until Continuar, even with room in the hand", () => {
    const s = callE(table(["pressure"]));
    expect(handOf(s)).toEqual(["pressure"]);
    expect(s.pendingCards).toEqual([
      expect.objectContaining({ player: "ana", source: "streak" }),
    ]);
    expect(s.pauseReasons).toEqual(["incomingCard"]);

    const after = proceed(s, T + 90000);
    expect(after.pendingCards).toEqual([]);
    expect(handOf(after)).toEqual(["pressure", s.pendingCards[0]!.card]);
    expect(after.pauseReasons).toEqual([]);
  });

  it("the timer is stopped until Continuar, however long it takes, then waits for the card's flight", () => {
    const s = callE(table());
    expect(left(s, T + 90000)).toBe(LEFT);
    expect(isPaused(s.turnTimer!, T + 90000)).toBe(true);

    const at = T + 90000;
    const after = proceed(s, at);
    const end = at + Math.round(keep * 1000);
    expect(isPaused(after.turnTimer!, end - 1)).toBe(true);
    expect(isPaused(after.turnTimer!, end)).toBe(false);
    expect(left(after, end)).toBe(LEFT);
    expect(left(after, end + 1000)).toBe(LEFT - 1000);
  });

  it("nothing else can happen while the card waits", () => {
    const s = callE(table(["double"]));
    const refused: ActionInput[] = [
      { type: "callLetter", letter: "O" },
      { type: "guessWord", guess: "pão de queijo" },
      { type: "playCard", player: "ana", card: "double" },
      { type: "passTurn" },
    ];
    for (const action of refused) expect(act(s, action, T + 1000)).toBe(s);
  });

  it("the prize card of the same letter is drawn after Continuar", () => {
    const s = callE(table([], { prizePosition: 5 }));
    expect(s.pendingCards).toHaveLength(1);
    expect(handOf(s)).toEqual([]);
    expect(s.heldBack).toEqual([{ kind: "prizeDraw", player: "ana" }]);

    const at = T + 5000;
    const after = proceed(s, at);
    expect(after.heldBack ?? []).toEqual([]);
    const [streak, prize] = handOf(after);
    expect(streak).toBe(s.pendingCards[0]!.card);
    expect(prize).toBeDefined();
    expect(prize).not.toBe(streak);
    expect(after.events).toContainEqual(
      expect.objectContaining({ kind: "cardEarned", source: "prize" }),
    );
    // The flight to the hand, then the prize card's scene.
    expect(after.turnTimer?.heldUntil).toBe(
      at + Math.round((keep + card) * 1000),
    );
  });

  it("a letter that earns no streak card doesn't stop the timer", () => {
    const s = callE(table([], {}, 0));
    expect(s.pendingCards).toEqual([]);
    expect(left(s, T + 1000)).toBe(LEFT - 1000);
  });

  it("the last letter with a streak blocks the next round until Continuar", () => {
    // Only the E's are hidden: the letter completes the word.
    const revealed = [0, 1, 2, 4, 7, 8, 10, 11, 12];
    const s = callE(table([], { revealed }));
    expect(s.phase.kind).toBe("roundEnd");
    expect(s.pendingCards).toHaveLength(1);
    expect(act(s, { type: "nextRound" }, T + 1000)).toBe(s);

    const after = proceed(s, T + 1000);
    expect(handOf(after)).toHaveLength(1);
    // Accepted: the round's next steps (the last-place card first) go on.
    expect(act(after, { type: "nextRound" }, T + 2000)).not.toBe(after);
  });

  it("a right guess with a streak blocks the next round until Continuar", () => {
    const s = act(table(), { type: "guessWord", guess: "pão de queijo" });
    expect(s.phase.kind).toBe("roundEnd");
    expect(s.pendingCards).toEqual([
      expect.objectContaining({ player: "ana", source: "streak" }),
    ]);
    expect(act(s, { type: "nextRound" }, T + 1000)).toBe(s);

    const after = proceed(s, T + 1000);
    // Accepted: the round's next steps (the last-place card first) go on.
    expect(act(after, { type: "nextRound" }, T + 2000)).not.toBe(after);
  });

  it.each<["new" | number]>([["new"], [0]])(
    "with a full hand, it is the discard choice (%s), with no extra Continuar",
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
      const { refuse } = config.choiceWaitSeconds;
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

  it("under the host's pause Continuar waits for the resume, and the time left is kept", () => {
    const pause = (s: GameState, paused: boolean, now: number) =>
      act(s, { type: "setPause", reason: "manual", paused }, now);
    const paused = pause(callE(table()), true, T + 2000);
    expect(proceed(paused, T + 3000)).toBe(paused);
    const resumed = pause(paused, false, T + 4000);
    expect(left(resumed, T + 50000)).toBe(LEFT);
    const after = proceed(resumed, T + 50000);
    expect(left(after, T + 50000 + keep * 1000 + 1000)).toBe(LEFT - 1000);
  });

  it("an undo back to the shown card keeps the timer stopped", () => {
    const held = callE(table());
    const next = proceed(held, T + 2000);
    const s = restore({ state: held, at: T + 2000 }, next, T + 3000);
    expect(s.pendingCards).toHaveLength(1);
    expect(left(s, T + 90000)).toBe(LEFT);
  });
});
