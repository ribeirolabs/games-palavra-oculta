import { describe, expect, it, vi } from "vitest";
import { makeState } from "../fixtures";
import setPauseHandlers from "./actions/setPause";
import { heldByHost, mergeHandlers, reduce, reduceWith } from "./reduce";
import type {
  Action,
  ActionHandlers,
  ActionInput,
  GameEvent,
  GameState,
  PauseReason,
} from "./types";

const meta = { now: 0, seed: 1 };
const undo: Action = { type: "undo", ...meta };
const passTurn: Action = { type: "passTurn", ...meta };
const event: GameEvent = { id: 1, kind: "shopSkipped", player: "ana" };

describe("reduce", () => {
  it("returns the state unchanged for undo", () => {
    const state = makeState();
    const handler = vi.fn(() => makeState({ roundNumber: 9 }));
    expect(reduceWith({ undo: handler }, state, undo)).toBe(state);
    expect(handler).not.toHaveBeenCalled();
  });

  it("returns the state unchanged for an action with no handler", () => {
    const state = makeState();
    const action: Action = { type: "callLetter", letter: "A", ...meta };
    expect(reduceWith({}, state, action)).toBe(state);
  });

  it("sets lastAction on a handled action", () => {
    const handlers: ActionHandlers = {
      passTurn: (s) => ({ ...s, roundNumber: 2 }),
    };
    const next = reduceWith(handlers, makeState(), passTurn);
    expect(next.roundNumber).toBe(2);
    expect(next.lastAction?.type).toBe("passTurn");
  });

  it("changes nothing when the handler refuses the action", () => {
    const state = makeState({ events: [event] });
    const next = reduceWith({ passTurn: (s) => s }, state, passTurn);
    expect(next).toBe(state);
    expect(next.lastAction).toBeNull();
    expect(next.events).toEqual([event]);
  });

  it("clears the events of the previous action", () => {
    const state = makeState({ events: [event] });
    const handlers: ActionHandlers = {
      passTurn: (s) => ({ ...s, roundNumber: 2 }),
    };
    expect(reduceWith(handlers, state, passTurn).events).toEqual([]);
  });

  it("keeps the handler's own events", () => {
    const handlers: ActionHandlers = {
      passTurn: (s) => ({ ...s, events: [...s.events, event] }),
    };
    expect(reduceWith(handlers, makeState(), passTurn).events).toEqual([event]);
  });

  it("merges the handler maps of two files", () => {
    const a = vi.fn();
    const b = vi.fn();
    const merged = mergeHandlers({
      "./actions/a.ts": { default: { passTurn: a } },
      "./actions/b.ts": { default: { undo: b } },
    });
    expect(merged).toEqual({ passTurn: a, undo: b });
  });

  it("throws naming both files when two handle the same action", () => {
    expect(() =>
      mergeHandlers({
        "./actions/a.ts": { default: { passTurn: (s) => s } },
        "./actions/b.ts": { default: { passTurn: (s) => s } },
      }),
    ).toThrow(/passTurn.*\.\/actions\/a\.ts.*\.\/actions\/b\.ts/);
  });

  it("returns the state unchanged for undo through the real handlers", () => {
    const state = makeState();
    expect(reduce(state, undo)).toBe(state);
  });

  it.each(["playerAway", "playerBack"] as const)(
    "%s leaves the state unchanged for now",
    (type) => {
      const state = makeState();
      expect(reduce(state, { type, player: "ana", ...meta })).toBe(state);
    },
  );
});

// rules.md, Turns: the game refuses player moves while the host holds it.
const playerActions: ActionInput[] = [
  { type: "callLetter", letter: "A" },
  { type: "guessWord", guess: "x" },
  { type: "judgeGuess", correct: true },
  { type: "playCard", player: "ana", card: "double" },
  { type: "chooseTarget", target: "bruno" },
  { type: "choosePosition", position: 0 },
  { type: "chooseLetter", letter: "B" },
  { type: "chooseSteal", from: "bruno", card: "double" },
  { type: "chooseRedirectTarget", target: "carla" },
  { type: "playDefense", card: "shield" },
  { type: "letAttackThrough" },
  { type: "declineAfterMiss" },
  { type: "resolveIncomingCard", pending: 1, discard: "new" },
  { type: "shopChoose", option: "common" },
  { type: "shopBuy" },
  { type: "shopSkip" },
];
const hostActions: ActionInput[] = [
  { type: "passTurn" },
  { type: "endGame" },
  { type: "nextRound" },
  { type: "playerLeaves", player: "bruno" },
  { type: "playerAway", player: "bruno" },
  { type: "playerBack", player: "bruno" },
  { type: "playerJoins", name: "dani" },
  { type: "setScreenMode", mode: "split" },
  { type: "setTickSeconds", seconds: 5 },
  { type: "closeCardDetails" },
];

const act = (input: ActionInput): Action => ({ ...input, ...meta }) as Action;
const accept = (s: GameState): GameState => ({ ...s, roundNumber: 99 });
const fakeHandlers = (inputs: ActionInput[]) =>
  Object.fromEntries(
    inputs.map((a) => [a.type, vi.fn(accept)]),
  ) as ActionHandlers;
const pausedFor = (...pauseReasons: PauseReason[]) =>
  makeState({ pauseReasons });

describe("the host's pause gate", () => {
  it.each(["manual", "menu", "peek"] as const)(
    "the host's pause refuses every player action (%s)",
    (reason) => {
      const handlers = fakeHandlers(playerActions);
      const state = pausedFor(reason);
      for (const input of playerActions) {
        const next = reduceWith(handlers, state, act(input));
        expect(next, input.type).toBe(state);
        expect(next.lastAction).toBeNull();
        expect(handlers[input.type], input.type).not.toHaveBeenCalled();
      }
    },
  );

  it("two host reasons at once still refuse", () => {
    const handlers = fakeHandlers(playerActions);
    const state = pausedFor("manual", "peek");
    expect(reduceWith(handlers, state, act(playerActions[0]!))).toBe(state);
  });

  it.each([
    ["with card details open", ["cardDetails"]],
    ["during the defense countdown", ["reaction"]],
    ["during the pause after a miss", ["afterMiss"]],
    ["when nothing is paused", []],
  ] as [string, PauseReason[]][])(
    "player actions go through %s",
    (_, reasons) => {
      const handlers = fakeHandlers(playerActions);
      for (const input of playerActions) {
        const next = reduceWith(handlers, pausedFor(...reasons), act(input));
        expect(next.roundNumber, input.type).toBe(99);
      }
    },
  );

  it("the host can always resume", () => {
    const input: ActionInput = {
      type: "setPause",
      reason: "manual",
      paused: false,
    };
    const next = reduceWith(
      fakeHandlers([input]),
      pausedFor("manual"),
      act(input),
    );
    expect(next.roundNumber).toBe(99);
  });

  it("the host still acts while paused", () => {
    const handlers = fakeHandlers(hostActions);
    for (const input of hostActions) {
      const next = reduceWith(handlers, pausedFor("menu"), act(input));
      expect(next.roundNumber, input.type).toBe(99);
    }
  });

  it("the locking reasons are the host's three", () => {
    expect(heldByHost).toEqual(["manual", "menu", "peek"]);
  });

  it("a timer tick still runs while paused", () => {
    const input: ActionInput = { type: "timerExpired", timerId: "t" };
    const handlers = fakeHandlers([input]);
    reduceWith(handlers, pausedFor("peek"), act(input));
    expect(handlers.timerExpired).toHaveBeenCalled();
  });

  it("undo is untouched while paused", () => {
    const state = pausedFor("manual");
    expect(reduceWith(fakeHandlers([{ type: "undo" }]), state, undo)).toBe(
      state,
    );
  });

  it("resuming lets play go on", () => {
    const call = act({ type: "callLetter", letter: "A" });
    const handlers = {
      ...setPauseHandlers,
      ...fakeHandlers([{ type: "callLetter", letter: "A" }]),
    };
    const paused = pausedFor("manual");
    expect(reduceWith(handlers, paused, call)).toBe(paused);
    const resumed = reduceWith(
      handlers,
      paused,
      act({ type: "setPause", reason: "manual", paused: false }),
    );
    expect(resumed.pauseReasons).toEqual([]);
    expect(reduceWith(handlers, resumed, call).roundNumber).toBe(99);
  });
});
