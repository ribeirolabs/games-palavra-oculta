import { describe, expect, it, vi } from "vitest";
import { makeState } from "../fixtures";
import { mergeHandlers, reduce, reduceWith } from "./reduce";
import type { Action, ActionHandlers, GameEvent } from "./types";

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
});
