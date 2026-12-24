import { describe, expect, it } from "vitest";
import { cardWait, makeRound, makePlayer, makeState } from "../fixtures";
import { openShop } from "./getting/shop";
import { toHeldCard } from "./hand";
import { startAttack } from "./reaction";
import { reduce } from "./reduce";
import { startTimer } from "./timer";
import type { Action, GameState, PauseReason } from "./types";

// rules.md, Turns: the host's pause, the menu and the peek refuse player
// moves until the host resumes, and stop every countdown. These run the real
// handlers through `reduce`, across several actions.

const host: PauseReason[] = ["manual", "menu", "peek"];
const setPause = (
  reason: PauseReason,
  paused: boolean,
  now: number,
): Action => ({
  type: "setPause",
  reason,
  paused,
  now,
  seed: 1,
});
const pause = (reason: PauseReason, now: number) => setPause(reason, true, now);
const resume = (reason: PauseReason, now: number) =>
  setPause(reason, false, now);
const expire = (state: GameState, now: number): Action => ({
  type: "timerExpired",
  timerId: (state.countdown ?? state.turnTimer)!.id,
  now,
  seed: 2,
});
const xRay: Action = {
  type: "playCard",
  player: "ana",
  card: "x-ray",
  now: 5000,
  seed: 3,
};

/** Ana's turn, 60 s from 0, with an X-Ray in hand. */
function turn(): GameState {
  return startTimer(
    makeState({
      players: [
        makePlayer("ana", { hand: [toHeldCard("x-ray")] }),
        makePlayer("bruno", { hand: [toHeldCard("shield")] }),
        makePlayer("carla"),
      ],
    }),
    "turnTimer",
    { kind: "turn", owner: "ana", durationMs: 60000 },
    0,
  );
}

/** The shop opens at 0: ana, then bruno, then carla, 15 s each, all able to pay. */
function shop(): GameState {
  const players = ["ana", "bruno", "carla"].map((id) =>
    makePlayer(id, { score: 10 }),
  );
  return openShop(
    makeState({
      roundNumber: 1,
      round: makeRound({ startingPlayer: "carla" }),
      players,
    }),
    { now: 0, seed: 1 },
  );
}

describe("pause gate edge cases", () => {
  it.each(host)(
    "a card refused during the %s pause is accepted once the host resumes",
    (reason) => {
      const paused = reduce(turn(), pause(reason, 1000));
      expect(reduce(paused, xRay)).toBe(paused);
      const played = reduce(reduce(paused, resume(reason, 2000)), xRay);
      expect(played.phase).toMatchObject({ kind: "choosingPosition" });
      expect(played.lastAction?.type).toBe("playCard");
    },
  );

  it("a refused move keeps the last accepted action and its events", () => {
    const paused = reduce(turn(), pause("manual", 1000));
    const refused = reduce(paused, xRay);
    expect(refused.lastAction?.type).toBe("setPause");
    expect(refused.events).toBe(paused.events);
  });

  it("lifting the host's pause while the menu is still open keeps moves refused and time stopped", () => {
    const both = reduce(
      reduce(turn(), pause("manual", 1000)),
      pause("menu", 2000),
    );
    const menuOnly = reduce(both, resume("manual", 3000));
    expect(menuOnly.turnTimer).toMatchObject({
      endsAt: null,
      remainingMs: 59000,
    });
    expect(reduce(menuOnly, xRay)).toBe(menuOnly);
  });

  it("closing card details while the word peek is on keeps moves refused and time stopped", () => {
    const peek = reduce(turn(), pause("peek", 1000));
    const details = reduce(peek, {
      type: "openCardDetails",
      details: { owner: "bruno", index: 0 },
      now: 2000,
      seed: 1,
    });
    expect(details.pauseReasons).toEqual(["peek", "cardDetails"]);
    const closed = reduce(details, {
      type: "closeCardDetails",
      now: 3000,
      seed: 1,
    });
    expect(closed.turnTimer?.endsAt).toBeNull();
    expect(reduce(closed, xRay)).toBe(closed);
  });

  it("the host can't clear a window's pause to slip a move through", () => {
    const paused = reduce(turn(), pause("manual", 1000));
    for (const reason of ["cardDetails", "reaction", "afterMiss"] as const) {
      expect(reduce(paused, resume(reason, 2000))).toBe(paused);
    }
  });

  it("a turn timer's zero passing during the pause changes nothing, and the turn keeps its seconds", () => {
    const paused = reduce(turn(), pause("manual", 50000));
    expect(reduce(paused, expire(paused, 70000))).toBe(paused);
    const resumed = reduce(paused, resume("manual", 90000));
    expect(resumed.turnTimer).toMatchObject({ endsAt: 100000 });
  });

  describe("defense countdown", () => {
    /** Ana attacks bruno at 10 s: his countdown starts. */
    const window = () =>
      startAttack(
        turn(),
        { card: "block", from: "ana", target: "bruno", chain: [] },
        { now: 10000, seed: 1 },
      );
    const through: Action = { type: "letAttackThrough", now: 0, seed: 4 };

    it("a pause during the countdown stops it, and the attacker's turn stays stopped after the resume", () => {
      const open = window();
      const left = open.countdown!.endsAt! - 12000;
      const paused = reduce(open, pause("menu", 12000));
      expect(paused.countdown).toMatchObject({
        endsAt: null,
        remainingMs: left,
      });
      expect(reduce(paused, expire(paused, 999999))).toBe(paused);
      const resumed = reduce(paused, resume("menu", 30000));
      expect(resumed.countdown?.endsAt).toBe(30000 + left);
      // Still the defense window: the attacker's time waits for it.
      expect(resumed.turnTimer?.endsAt).toBeNull();
    });

    it("the host can't let an attack through during the word peek, only after it", () => {
      const paused = reduce(window(), pause("peek", 12000));
      expect(reduce(paused, { ...through, now: 13000 })).toBe(paused);
      const hit = reduce(reduce(paused, resume("peek", 14000)), {
        ...through,
        now: 15000,
      });
      expect(hit.phase).toEqual({ kind: "turn" });
      expect(hit.pauseReasons).toEqual([]);
      // Ana gets back the 50 s she had when she attacked.
      expect(hit.turnTimer?.endsAt).toBe(
        15000 + 50000 + cardWait("letThrough"),
      );
    });

    it("an attack let through after the host resumed keeps the menu's pause if the menu is still open", () => {
      const both = reduce(
        reduce(window(), pause("manual", 12000)),
        pause("menu", 12500),
      );
      const menuOnly = reduce(both, resume("manual", 13000));
      expect(reduce(menuOnly, { ...through, now: 14000 })).toBe(menuOnly);
    });
  });

  describe("after-miss window", () => {
    it("a pause stops the after-miss countdown and refuses declining it until the resume", () => {
      const missed = startTimer(
        { ...turn(), phase: { kind: "afterMiss", player: "ana", cards: [] } },
        "countdown",
        {
          kind: "afterMiss",
          owner: "ana",
          durationMs: 10000,
          onExpire: { type: "passTurn" },
        },
        0,
      );
      const paused = reduce(missed, pause("manual", 4000));
      expect(paused.countdown).toMatchObject({
        endsAt: null,
        remainingMs: 6000,
      });
      expect(reduce(paused, expire(paused, 20000))).toBe(paused);
      expect(
        reduce(paused, { type: "declineAfterMiss", now: 5000, seed: 1 }),
      ).toBe(paused);
      const resumed = reduce(paused, resume("manual", 30000));
      expect(resumed.countdown?.endsAt).toBe(36000);
    });
  });

  describe("shop", () => {
    it.each(host)(
      "the %s pause refuses a skip and the shop timer can't skip for the player",
      (reason) => {
        const paused = reduce(shop(), pause(reason, 5000));
        expect(reduce(paused, { type: "shopSkip", now: 6000, seed: 1 })).toBe(
          paused,
        );
        expect(reduce(paused, expire(paused, 60000))).toBe(paused);
        expect(paused.phase).toMatchObject({ kind: "shop", index: 0 });
      },
    );

    it("a shopper keeps the seconds they had when the host paused", () => {
      const paused = reduce(shop(), pause("manual", 5000));
      const resumed = reduce(paused, resume("manual", 100000));
      expect(reduce(resumed, expire(resumed, 109999))).toBe(resumed);
      const skipped = reduce(resumed, expire(resumed, 110000));
      expect(skipped.phase).toMatchObject({ kind: "shop", index: 1 });
      expect(skipped.countdown).toMatchObject({
        owner: "bruno",
        endsAt: 110000 + 1590 + 15000,
      });
    });

    it("a shop timer that hit zero just before the pause skips at the resume, not during the pause", () => {
      // The tick at 15 s was missed; the host pauses at 16 s.
      const paused = reduce(shop(), pause("menu", 16000));
      expect(paused.countdown).toMatchObject({ endsAt: null, remainingMs: 0 });
      expect(reduce(paused, expire(paused, 16500))).toBe(paused);
      const resumed = reduce(paused, resume("menu", 40000));
      const skipped = reduce(resumed, expire(resumed, 40000));
      expect(skipped.phase).toMatchObject({ kind: "shop", index: 1 });
    });

    it("the host can still end the game from the menu during the shop", () => {
      const paused = reduce(shop(), pause("menu", 5000));
      const ended = reduce(paused, { type: "endGame", now: 6000, seed: 1 });
      expect(ended.phase).toMatchObject({ kind: "podium" });
      expect(ended.countdown).toBeNull();
    });

    it("the last skip with card details open starts the round with its first turn's time held", () => {
      const last: GameState = {
        ...shop(),
        phase: {
          kind: "shop",
          order: ["ana", "bruno", "carla"],
          index: 2,
          option: null,
        },
        players: [
          makePlayer("ana"),
          makePlayer("bruno"),
          makePlayer("carla", { hand: [toHeldCard("shield")] }),
        ],
      };
      const details = reduce(last, {
        type: "openCardDetails",
        details: { owner: "carla", index: 0 },
        now: 1000,
        seed: 1,
      });
      const started = reduce(details, { type: "shopSkip", now: 2000, seed: 5 });
      expect(started.phase).toEqual({ kind: "turn" });
      expect(started.roundNumber).toBe(2);
      expect(started.turnTimer?.endsAt).toBeNull();
      expect(started.events.map((e) => e.kind)).toEqual(["shopSkipped"]);
    });
  });

  it("a full-hand choice waits for the peek to end", () => {
    const waiting: GameState = {
      ...turn(),
      pendingCards: [
        { id: 1, player: "ana", card: "double", source: "streak" },
      ],
    };
    const choice: Action = {
      type: "resolveIncomingCard",
      pending: 1,
      discard: 1,
      now: 3000,
      seed: 1,
    };
    const paused = reduce(waiting, pause("peek", 2000));
    expect(reduce(paused, choice)).toBe(paused);
    const kept = reduce(reduce(paused, resume("peek", 2500)), choice);
    expect(kept.pendingCards).toEqual([]);
    expect(kept.players[0]!.hand.map((h) => h.card)).toEqual([
      "x-ray",
      "double",
    ]);
  });

  it("the same moves around a pause give the same game", () => {
    const play = () =>
      [
        pause("manual", 1000),
        xRay,
        resume("manual", 2000),
        pause("peek", 3000),
        resume("peek", 4000),
        xRay,
      ].reduce(reduce, turn());
    expect(play()).toEqual(play());
  });
});
