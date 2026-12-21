import { describe, expect, it } from "vitest";

import {
  makePlayer,
  makeRound,
  makeState,
  sampleSettings,
} from "../../fixtures";
import { down, reacting, up } from "../../fixtures/wire-reaction";
import { ticksFor } from "../../sounds/cues";
import { followUp, noHistory, restore } from "../../storage/history";
import { config, tickSeconds } from "../config";
import { defenses } from "../deck";
import { reduce } from "../reduce";
import { createRng, pick, type Rng } from "../rng";
import { startTimer, timeLeft } from "../timer";
import type {
  ActionInput,
  CardId,
  DefenseCardId,
  GameState,
  Letter,
  PauseReason,
  Timer,
} from "../types";
import { hostView } from "../view";
import { newLobby } from "./lobby";

const act = (state: GameState, action: ActionInput, now = 0, seed = 1) =>
  reduce(state, { ...action, now, seed });
const pause = (paused: boolean, reason: PauseReason = "menu"): ActionInput => ({
  type: "setPause",
  reason,
  paused,
});
const set = (seconds: number): ActionInput => ({
  type: "setTickSeconds",
  seconds,
});
/** When each tick plays, in seconds from `now`. */
const ticks = (timer: Timer | null, now = 0, last = 10) =>
  ticksFor(timer, last, now)
    .filter(({ name }) => name === "timer-tick")
    .map(({ at }) => Number(at.toFixed(3)));

const older = { ...sampleSettings };
delete older.tickSeconds;

describe("a length that isn't a choice", () => {
  const wrong = [7, -5, 10.5, NaN, Infinity, "10", "", null, [10]] as number[];

  it.each([
    ["with a length chosen", sampleSettings],
    ["in an older save", older],
  ])("is refused in a turn and in the lobby, %s", (_, settings) => {
    const turn = makeState({ settings });
    const lobby = { ...newLobby(), settings };
    for (const seconds of wrong) {
      expect(act(turn, set(seconds)), String(seconds)).toBe(turn);
      expect(
        act(lobby, {
          type: "updateSettings",
          // The good value next to it is refused too.
          settings: { shop: true, tickSeconds: seconds },
        }),
        String(seconds),
      ).toBe(lobby);
    }
  });
});

it("the words page stays as it was when the length changes", () => {
  const page = act(
    ["Ana", "Bia"].reduce(
      (state, name) => act(state, { type: "addPlayer", name }),
      newLobby(),
    ),
    { type: "openWords" },
  );
  expect(page.phase).toEqual({ kind: "lobby", checking: true });
  const next = act(page, set(15));
  expect(next.words).toEqual(page.words);
  expect(next.phase).toEqual(page.phase);
  const game = act(next, { type: "createGame" });
  expect(game.phase.kind).not.toBe("lobby");
  expect(tickSeconds(game.settings)).toBe(15);
});

it("a pause just after a countdown opens doesn't tick its first second again", () => {
  const open = reacting({ path: "countdown" }, "split", 0);
  expect(ticks(open.countdown)[0]).toBe(0);
  // Paused with 4.9 s left: the tick of the 5 has played.
  const resumed = act(act(open, pause(true), 100), pause(false), 3000);
  expect(ticks(resumed.countdown, 3000)).toEqual([0.9, 1.9, 2.9, 3.9]);
});

/**
 * Whole games with attack chains, Pressure, Cut In, misses, full hands, the
 * shop, players leaving, pauses and undo. Every scene and move lasts a
 * multiple of 10 ms, so stepping by 10 ms meets every whole second.
 */
describe("random games with the length changed along the way", () => {
  const cards: CardId[] = [
    "pressure",
    "pressure",
    "block",
    "card-steal",
    "banned-letter",
    "second-chance",
    "cut-in",
    "all-or-nothing",
    "x-ray",
    ...defenses,
  ];
  const letters = [..."ABCDEGIJOPQRSTUV"] as Letter[];
  const holds: PauseReason[] = ["manual", "menu", "peek"];
  const slots = ["turnTimer", "countdown"] as const;

  function move(s: GameState, rng: Rng): ActionInput {
    const view = hostView(s);
    const roll = rng();
    const held = s.pauseReasons.find((r) => holds.includes(r));
    if (held)
      return roll < 0.4
        ? set(pick(rng, config.tickSeconds.choices))
        : pause(false, held);
    if (s.cardDetails) return { type: "closeCardDetails" };
    if (roll < 0.15) return pause(true, pick(rng, holds));
    if (roll < 0.18) {
      const owner = pick(rng, s.players).id;
      const details = { kind: "hand", owner, index: 0 } as const;
      return { type: "openCardDetails", details };
    }
    if (roll < 0.19)
      return { type: "playerLeaves", player: pick(rng, s.players).id };
    const { phase } = s;
    const waiting = s.pendingCards[0];
    if (view.lastPlaceCards) return { type: "closeLastPlaceCards" };
    if (waiting)
      return {
        type: "resolveIncomingCard",
        pending: waiting.id,
        discard: pick(rng, ["new", 0, 1] as const),
      };
    switch (phase.kind) {
      case "choosingTarget":
        return { type: "chooseTarget", target: pick(rng, view.targets) };
      case "choosingRedirectTarget":
        return {
          type: "chooseRedirectTarget",
          target: pick(rng, view.targets),
        };
      case "choosingPosition":
        return { type: "choosePosition", position: Math.floor(rng() * 13) };
      case "choosingLetter":
        return { type: "chooseLetter", letter: pick(rng, letters) };
      case "choosingSteal": {
        const from = pick(rng, s.players);
        const card = from.hand[0]?.card ?? "double";
        return { type: "chooseSteal", from: from.id, card };
      }
      case "reaction":
        return view.playable.length > 0 && rng() < 0.7
          ? {
              type: "playDefense",
              card: pick(rng, view.playable) as DefenseCardId,
            }
          : { type: "letAttackThrough" };
      case "afterMiss":
        return rng() < 0.7
          ? { type: "playCard", player: phase.player, card: "second-chance" }
          : { type: "declineAfterMiss" };
      case "cutInGuess":
        return { type: "judgeGuess", correct: rng() < 0.3 };
      case "shop":
        if (phase.option === null)
          return rng() < 0.6
            ? {
                type: "shopChoose",
                option: pick(rng, ["defense", "common", "uncommon"] as const),
              }
            : { type: "shopSkip" };
        return { type: "shopBuy", discard: 0 };
      case "roundEnd":
        return { type: "nextRound" };
    }
    if (view.cutIn[0] && rng() < 0.15)
      return { type: "playCard", player: view.cutIn[0], card: "cut-in" };
    if (view.pressure[0] && rng() < 0.3)
      return { type: "playCard", player: view.pressure[0], card: "pressure" };
    if (view.playable.length > 0 && rng() < 0.5)
      return {
        type: "playCard",
        player: s.turn!.player,
        card: pick(rng, view.playable),
      };
    if (rng() < 0.1) return { type: "judgeGuess", correct: rng() < 0.3 };
    if (rng() < 0.2) return { type: "passTurn" };
    return { type: "callLetter", letter: pick(rng, letters) };
  }

  function start(rng: Rng, shop: boolean): GameState {
    const hand = () =>
      [...new Set([0, 1, 2].map(() => pick(rng, cards)))].map((card) =>
        (defenses as readonly CardId[]).includes(card) ? down(card) : up(card),
      );
    return startTimer(
      makeState({
        settings: { ...older, shop, gameEnd: { kind: "endless" } },
        players: ["ana", "bruno", "carla", "davi"].map((id, i) =>
          makePlayer(id, { hand: hand(), score: 3 * i, roundPoints: 2 }),
        ),
        round: makeRound({ prizePosition: 4 }),
        nextId: 100,
      }),
      "turnTimer",
      { kind: "turn", owner: "ana", durationMs: 60_000 },
      0,
    );
  }

  /** What the scope stops, whatever the timers say. */
  const silent = (s: GameState) =>
    s.pendingCards.length > 0 ||
    s.cardDetails !== null ||
    s.pauseReasons.some((r) => holds.includes(r)) ||
    ["roundEnd", "podium", "cutInGuess"].includes(s.phase.kind);

  /** The moments a running clock shows a whole second among the last ones. */
  function wholeSeconds(s: GameState, from: number, to: number): number[] {
    const last = tickSeconds(s.settings) * 1000;
    return slots.flatMap((slot) => {
      const timer = s[slot];
      if (!timer) return [];
      const found: number[] = [];
      for (let at = from; at < to; at += 10) {
        const left = timeLeft(timer, at);
        if (left === 0) break;
        if (
          left <= last &&
          left % 1000 === 0 &&
          timeLeft(timer, at + 10) < left
        )
          found.push(at);
      }
      return found;
    });
  }

  function randomGame(seed: number, seen: Record<string, number>) {
    const rng = createRng(seed, "ticks");
    let state = start(rng, seed % 2 === 0);
    let now = 0;
    const undoable: { state: GameState; at: number }[] = [];
    const planned = { turnTimer: [], countdown: [] } as Record<
      (typeof slots)[number],
      number[]
    >;
    const keys = { turnTimer: "", countdown: "" };
    const count = (name: string) => (seen[name] = (seen[name] ?? 0) + 1);

    for (let step = 0; step < 120; step++) {
      // As useTicks: a new plan only when a timer or the length changes.
      for (const slot of slots) {
        const timer = state[slot];
        const seconds = tickSeconds(state.settings);
        const key = JSON.stringify([
          timer?.id,
          timer?.endsAt,
          timer?.heldUntil,
          seconds,
        ]);
        if (key === keys[slot]) continue;
        keys[slot] = key;
        planned[slot] = ticksFor(timer, seconds, now)
          .filter(({ name }) => name === "timer-tick")
          .map(({ at }) => Math.round(now + at * 1000));
      }

      const story = `seed ${seed}, step ${step}, ${state.phase.kind}`;
      const next =
        now + pick(rng, [0, 10, 300, 1000, 1700, 3400, 5000, 9250, 48_000]);
      const played = slots.flatMap((slot) =>
        planned[slot].filter((at) => at >= now && at < next),
      );
      expect(played, story).toEqual(wholeSeconds(state, now, next));
      if (silent(state)) expect(played, story).toEqual([]);
      // Two clocks never run together.
      expect(
        slots.filter((s) => state[s]?.endsAt != null).length,
        story,
      ).toBeLessThan(2);
      if (played.length > 0) count(`ticks in ${state.phase.kind}`);
      now = next;

      // From the menu, the length changes and nothing else does.
      const menu = act(state, pause(true), now);
      const seconds = tickSeconds(state.settings) === 5 ? 15 : 5;
      expect(act(menu, set(seconds), now), story).toEqual({
        ...menu,
        events: [],
        settings: { ...menu.settings, tickSeconds: seconds },
        lastAction: { ...set(seconds), now, seed: 1 },
      });
      count(
        state.pendingCards.length > 0
          ? "set in a full hand"
          : `set in ${state.phase.kind}`,
      );

      const due = state.countdown;
      if (due?.onExpire && due.endsAt !== null && now >= due.endsAt) {
        state = act(
          state,
          { type: "timerExpired", timerId: due.id },
          now,
          step,
        );
        continue;
      }
      if (undoable.length > 0 && rng() < 0.06) {
        const length = tickSeconds(state.settings);
        state = restore(undoable.pop()!, state, now);
        expect(tickSeconds(state.settings), story).toBe(length);
        count("undo");
        continue;
      }
      const action = move(state, rng);
      const after = act(state, action, now, step);
      if (
        after !== state &&
        !noHistory.has(action.type) &&
        !followUp.has(action.type)
      )
        undoable.push({ state, at: now });
      if (after !== state) count(action.type);
      state = after;
    }
  }

  it("every running clock ticks once at each of its last seconds, and only then", () => {
    const seen: Record<string, number> = {};
    for (let seed = 1; seed <= 120; seed++) randomGame(seed, seen);
    // The games reach what they are here for.
    for (const name of [
      "ticks in turn",
      "ticks in reaction",
      "ticks in afterMiss",
      "ticks in shop",
      "set in a full hand",
      "set in reaction",
      "set in choosingRedirectTarget",
      "set in afterMiss",
      "set in cutInGuess",
      "set in roundEnd",
      "set in shop",
      "setTickSeconds",
      "playerLeaves",
      "undo",
    ])
      expect(seen[name] ?? 0, name).toBeGreaterThan(10);
  }, 30_000);
});
