import { beforeEach, describe, expect, it, vi } from "vitest";
import { cardWait, makePlayer, makeState } from "../fixtures";
import defenseHandlers from "./actions/playDefense";
import throughHandlers from "./actions/letAttackThrough";
import timerHandlers from "./actions/timerExpired";
import { toHeldCard } from "./hand";
import { startAttack } from "./reaction";
import { reduceWith } from "./reduce";
import { setPauseReason, startTimer } from "./timer";
import type {
  Action,
  Attack,
  CardDefinition,
  CardId,
  DefenseCardId,
  GameState,
  HeldCard,
} from "./types";

// Edge cases of the defense window across several actions. Fake cards follow
// the defense contract in playDefense.ts.
const { fakes } = vi.hoisted(() => ({
  fakes: {} as Partial<Record<string, CardDefinition>>,
}));
vi.mock("./cards", () => ({ getCard: (id: string) => fakes[id] }));

function defense(id: DefenseCardId, play: CardDefinition["play"]) {
  return {
    id,
    type: "reaction",
    timing: "defense",
    needs: "nothing",
    canPlay: () => true,
    play: vi.fn(play),
  } satisfies CardDefinition;
}

beforeEach(() => {
  fakes.block = {
    id: "block",
    type: "attack",
    timing: "turn",
    needs: "target",
    canPlay: () => true,
    play: vi.fn((state: GameState) => state),
  };
  fakes.shield = defense("shield", (s) => ({ ...s, phase: { kind: "turn" } }));
  fakes.deflect = defense("deflect", (s) =>
    s.phase.kind === "reaction"
      ? {
          ...s,
          phase: { kind: "choosingRedirectTarget", attack: s.phase.attack },
        }
      : s,
  );
  fakes.reverse = defense("reverse", (s) => {
    if (s.phase.kind !== "reaction") return s;
    const a = s.phase.attack;
    return {
      ...s,
      phase: {
        kind: "reaction",
        attack: {
          card: a.card,
          from: a.target,
          target: a.from,
          chain: [...a.chain, { by: a.target, defense: "reverse", to: a.from }],
        },
      },
    };
  });
});

const handlers = { ...defenseHandlers, ...throughHandlers, ...timerHandlers };
const run = (state: GameState, action: Action) =>
  reduceWith(handlers, state, action);
const defend = (card: DefenseCardId, now: number): Action => ({
  type: "playDefense",
  card,
  now,
  seed: 7,
});
const hand = (state: GameState, id: string) =>
  state.players.find((p) => p.id === id)!.hand;
const up = (card: CardId): HeldCard => ({ ...toHeldCard(card), faceUp: true });

const attack: Attack = {
  card: "block",
  from: "ana",
  target: "bruno",
  chain: [],
};

/** Ana's turn timer: 60 s from 0. Ana attacks bruno at `at`. */
function open(hands: Record<string, HeldCard[]>, at: number): GameState {
  const state = makeState({
    players: ["ana", "bruno", "carla"].map((id) =>
      makePlayer(id, { hand: hands[id] ?? [] }),
    ),
  });
  const timed = startTimer(
    state,
    "turnTimer",
    { kind: "turn", owner: "ana", durationMs: 60000 },
    0,
  );
  return startAttack(timed, attack, { now: at, seed: 1 });
}

describe("reaction window edge cases", () => {
  it("a reversed attack bounced back by a second Reverse lands on the first reverser", () => {
    const state = open(
      { ana: [toHeldCard("reverse")], bruno: [toHeldCard("reverse")] },
      0,
    );
    const onAna = run(state, defend("reverse", 1000));
    expect(onAna.phase).toMatchObject({
      kind: "reaction",
      attack: { from: "bruno", target: "ana" },
    });
    const back = run(onAna, defend("reverse", 2000));
    expect(back.events.map((e) => e.kind)).toEqual([
      "attackRedirected",
      "attackHit",
    ]);
    expect(fakes.block!.play).toHaveBeenLastCalledWith(
      expect.anything(),
      { player: "ana", card: "block" },
      { now: 2000, seed: 7 },
      { kind: "target", target: "bruno" },
    );
    expect(hand(back, "ana")).toEqual([]);
    expect(hand(back, "bruno")).toEqual([]);
    expect(back.phase).toEqual({ kind: "turn" });
    expect(back.pauseReasons).not.toContain("reaction");
  });

  it("a Reverse bounced back to a player who still holds a defense opens a third countdown", () => {
    const state = open(
      {
        ana: [toHeldCard("reverse")],
        bruno: [toHeldCard("reverse"), toHeldCard("shield")],
      },
      0,
    );
    const back = run(
      run(state, defend("reverse", 1000)),
      defend("reverse", 2000),
    );
    expect(back.phase).toMatchObject({
      kind: "reaction",
      attack: { from: "ana", target: "bruno" },
    });
    expect(back.countdown).toMatchObject({
      owner: "bruno",
      endsAt: 7000 + cardWait("reversed"),
    });
    expect(hand(back, "bruno")).toEqual([up("shield")]);
  });

  it("a chain of windows costs the attacker none of their turn time", () => {
    const state = open(
      { ana: [toHeldCard("shield")], bruno: [toHeldCard("reverse")] },
      20000,
    );
    const onAna = run(state, defend("reverse", 23000));
    const done = run(onAna, defend("shield", 26000));
    expect(done.phase).toEqual({ kind: "turn" });
    expect(done.turnTimer).toMatchObject({
      endsAt: 66000 + cardWait("shield"),
      remainingMs: 40000,
    });
  });

  it("the first countdown's expiry is stale once a Reverse opened a new one", () => {
    const state = open(
      { ana: [toHeldCard("shield")], bruno: [toHeldCard("reverse")] },
      0,
    );
    const onAna = run(state, defend("reverse", 1000));
    const stale = run(onAna, {
      type: "timerExpired",
      timerId: state.countdown!.id,
      now: 9000,
      seed: 3,
    });
    expect(stale).toBe(onAna);
    const atZero = run(onAna, {
      type: "timerExpired",
      timerId: onAna.countdown!.id,
      now: 9000,
      seed: 3,
    });
    expect(atZero).toBe(onAna);
  });

  it("a countdown expiry after a defense cancelled the attack changes nothing", () => {
    const state = open({ bruno: [toHeldCard("shield")] }, 0);
    const done = run(state, defend("shield", 1000));
    const late = run(done, {
      type: "timerExpired",
      timerId: state.countdown!.id,
      now: 6000,
      seed: 3,
    });
    expect(late).toBe(done);
  });

  it("a defense played twice in one window is refused the second time", () => {
    const state = open({ bruno: [toHeldCard("deflect")] }, 0);
    const deflected = run(state, defend("deflect", 1000));
    expect(run(deflected, defend("deflect", 1100))).toBe(deflected);
    expect(
      run(deflected, { type: "letAttackThrough", now: 1100, seed: 2 }),
    ).toBe(deflected);
  });

  it("an attack let through can't be defended or let through again", () => {
    const state = open({ bruno: [toHeldCard("shield")] }, 0);
    const hit = run(state, { type: "letAttackThrough", now: 1000, seed: 2 });
    expect(run(hit, defend("shield", 1100))).toBe(hit);
    expect(run(hit, { type: "letAttackThrough", now: 1100, seed: 2 })).toBe(
      hit,
    );
    expect(fakes.block!.play).toHaveBeenCalledTimes(1);
  });

  it("the attacker can't answer the window with their own defense", () => {
    const state = open(
      { ana: [toHeldCard("shield")], bruno: [toHeldCard("deflect")] },
      0,
    );
    const next = run(state, defend("shield", 1000));
    expect(next).toBe(state);
    expect(hand(state, "ana")).toEqual([toHeldCard("shield")]);
  });

  it("a revealed defense and a face-down one both answer the next attack", () => {
    const state = open(
      { bruno: [up("shield"), toHeldCard("double"), toHeldCard("deflect")] },
      0,
    );
    expect(hand(state, "bruno")).toEqual([
      up("shield"),
      toHeldCard("double"),
      up("deflect"),
    ]);
    expect(run(state, defend("deflect", 1000)).phase.kind).toBe(
      "choosingRedirectTarget",
    );
    expect(run(state, defend("shield", 1000)).phase.kind).toBe("turn");
  });

  it("a Reverse chain never turns a bystander's defense face up", () => {
    const state = open(
      {
        ana: [toHeldCard("shield")],
        bruno: [toHeldCard("reverse")],
        carla: [toHeldCard("capture")],
      },
      0,
    );
    const onAna = run(state, defend("reverse", 1000));
    const done = run(onAna, { type: "letAttackThrough", now: 2000, seed: 2 });
    expect(hand(onAna, "carla")).toEqual([toHeldCard("capture")]);
    expect(hand(done, "carla")).toEqual([toHeldCard("capture")]);
    expect(hand(done, "ana")).toEqual([up("shield")]);
  });

  it("opening a window tells which places turn up, and names no face-down defense", () => {
    const state = makeState({
      players: [
        makePlayer("ana"),
        makePlayer("bruno", { hand: [toHeldCard("capture")] }),
      ],
    });
    const { events } = startAttack(state, attack, { now: 0, seed: 1 });
    expect(events).toEqual([
      {
        id: expect.any(Number),
        kind: "defensesRevealed",
        attack,
        revealed: [0],
      },
    ]);
  });

  it("a defense waits for the host's pause to end", () => {
    const state = setPauseReason(
      open({ ana: [toHeldCard("shield")], bruno: [toHeldCard("reverse")] }, 0),
      "manual",
      true,
      2000,
    );
    expect(run(state, defend("reverse", 4000))).toBe(state);
    const resumed = setPauseReason(state, "manual", false, 10000);
    const onAna = run(resumed, defend("reverse", 11000));
    expect(onAna.phase).toMatchObject({
      kind: "reaction",
      attack: { from: "bruno", target: "ana" },
    });
  });

  it("letting an attack through waits for the host's pause to end", () => {
    const state = setPauseReason(
      open({ bruno: [toHeldCard("shield")] }, 20000),
      "manual",
      true,
      21000,
    );
    const through: Action = { type: "letAttackThrough", now: 30000, seed: 2 };
    expect(run(state, through)).toBe(state);
    const resumed = setPauseReason(state, "manual", false, 30000);
    const hit = run(resumed, { ...through, now: 31000 });
    expect(hit.phase).toEqual({ kind: "turn" });
    expect(hit.lastAction?.type).toBe("letAttackThrough");
  });

  it("the same chain with the same values gives the same game", () => {
    const play = () => {
      const state = open(
        { ana: [toHeldCard("shield")], bruno: [toHeldCard("reverse")] },
        0,
      );
      return run(run(state, defend("reverse", 1000)), defend("shield", 2000));
    };
    expect(play()).toEqual(play());
  });

  it("event and timer ids keep increasing through a chain", () => {
    const state = open(
      { ana: [toHeldCard("shield")], bruno: [toHeldCard("reverse")] },
      0,
    );
    const onAna = run(state, defend("reverse", 1000));
    const ids = [Number(state.countdown!.id), onAna.events[0]!.id];
    ids.push(Number(onAna.countdown!.id));
    expect(ids).toEqual([...ids].sort((a, b) => a - b));
    expect(new Set(ids).size).toBe(3);
  });
});
