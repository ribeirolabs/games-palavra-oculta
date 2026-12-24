import { describe, expect, it } from "vitest";

import { makePlayer, makeState } from "../fixtures";
import { restore } from "../storage/history";
import { config } from "./config";
import { defenses } from "./deck";
import { hideUnrevealed, isRevealing, revealTimes } from "./defenseReveal";
import { reduce } from "./reduce";
import { startTimer, timeLeft } from "./timer";
import type { ActionInput, CardId, GameState, HeldCard } from "./types";
import { hostView, publicView } from "./view";

const held = (card: CardId, faceUp = false): HeldCard => ({
  card,
  faceUp,
  roundsLeft: null,
});
const up = (card: CardId) => held(card, true);

const at0 = 10_000;
const play = (state: GameState, now: number, ...actions: ActionInput[]) =>
  actions.reduce((s, a) => reduce(s, { ...a, now, seed: 1 }), state);

type Hands = Partial<Record<"ana" | "bruno" | "carla", HeldCard[]>>;

/** Ana's turn, with a Block in hand. */
function start(hands: Hands, ids = ["ana", "bruno", "carla"]): GameState {
  return startTimer(
    makeState({
      players: ids.map((id) =>
        makePlayer(id, {
          hand: [
            ...(id === "ana" ? [up("block")] : []),
            ...(hands[id as keyof Hands] ?? []),
          ],
        }),
      ),
    }),
    "turnTimer",
    { kind: "turn", owner: "ana", durationMs: 60_000 },
    at0,
  );
}

/** Ana's Block on Bruno, picked at `at0`. */
const attacked = (hands: Hands, ids?: string[]) =>
  play(
    start(hands, ids),
    at0,
    { type: "playCard", player: "ana", card: "block" },
    { type: "chooseTarget", target: "bruno" },
  );

const waitOf = (state: GameState) => state.countdown!.heldUntil! - at0;
const handAt = (state: GameState, now: number, id = "bruno") =>
  hideUnrevealed(publicView(state), now)
    .players.find((p) => p.id === id)!
    .hand.map((c) => (c.faceDown ? "down" : c.card));
const revealedOf = (state: GameState) =>
  state.events.flatMap((e) =>
    e.kind === "defensesRevealed" ? [e.revealed] : [],
  );

describe("the wait", () => {
  it("counts the 5 seconds after one card's reveal", () => {
    const state = attacked({ bruno: [held("shield")] });
    expect(waitOf(state)).toBe(1730);
    expect(state.countdown!.endsAt).toBe(at0 + 1730 + 5000);
    expect(timeLeft(state.countdown!, at0 + 1000)).toBe(5000);
    expect(timeLeft(state.countdown!, at0 + 2730)).toBe(4000);
  });

  it("counts the 5 seconds after three cards' reveal", () => {
    const state = attacked({
      bruno: [held("shield"), held("reverse"), held("capture")],
    });
    expect(waitOf(state)).toBe(2210);
    expect(
      revealTimes(state.phase, state.countdown).map((r) => r.turnsAt - at0),
    ).toEqual([1370, 1610, 1850]);
  });

  it("turns only the hidden ones of a mix, by their place in the hand", () => {
    const state = attacked({
      bruno: [up("shield"), held("reverse"), up("double"), held("capture")],
    });
    expect(state.phase).toMatchObject({ revealed: [1, 3] });
    expect(revealedOf(state)).toEqual([[1, 3]]);
    expect(waitOf(state)).toBe(1970);
    expect(handAt(state, at0)).toEqual(["shield", "down", "double", "down"]);
    expect(handAt(state, at0 + 1500)).toEqual([
      "shield",
      "reverse",
      "double",
      "down",
    ]);
  });

  it("waits for nothing with every defense already open", () => {
    const state = attacked({ bruno: [up("shield")] });
    expect(state.countdown).toMatchObject({ endsAt: at0 + 5000 });
    expect(state.countdown!.heldUntil).toBeUndefined();
    expect(state.phase).not.toHaveProperty("revealed");
    expect(revealedOf(state)).toEqual([]);
    expect(hostView(state).playable).toEqual(["shield"]);
  });
});

describe("a chain", () => {
  const hands: Hands = {
    ana: [held("shield")],
    bruno: [held("reverse"), held("deflect")],
    carla: [held("capture")],
  };

  it("reveals the new target's after a Reverse's scene, and its event comes after the redirect's", () => {
    const state = play(attacked(hands), at0, {
      type: "playDefense",
      card: "reverse",
    });
    expect(state.events.map((e) => e.kind)).toEqual([
      "attackRedirected",
      "defensesRevealed",
    ]);
    expect(waitOf(state)).toBe(
      Math.round(
        (config.cardWaitSeconds.reversed +
          config.defenseRevealSeconds.suspense +
          config.defenseRevealSeconds.turn) *
          1000,
      ),
    );
    expect(handAt(state, at0, "ana")).toEqual(["down"]);
    expect(handAt(state, at0)).toEqual(["deflect"]);
  });

  it("reveals the new target's after a Deflect's pick, as after any pick", () => {
    const state = play(
      attacked(hands),
      at0,
      { type: "playDefense", card: "deflect" },
      { type: "chooseRedirectTarget", target: "carla" },
    );
    expect(waitOf(state)).toBe(1730);
    expect(handAt(state, at0, "carla")).toEqual(["down"]);
  });

  it("waits for a Deflect with nobody to pick", () => {
    const state = play(
      attacked({ ...hands, carla: [] }, ["ana", "bruno"]),
      at0,
      { type: "playDefense", card: "deflect" },
    );
    expect(waitOf(state)).toBe(2380 + 1160);
  });

  it("waits for a redirect's scene with every new defense open", () => {
    const state = play(attacked({ ...hands, ana: [up("shield")] }), at0, {
      type: "playDefense",
      card: "reverse",
    });
    expect(waitOf(state)).toBe(2030);
    expect(revealedOf(state)).toEqual([]);
    expect(state.phase).not.toHaveProperty("revealed");
  });
});

describe("what the room can tell", () => {
  it("never names a card before its turn, in the hand, details, playable or events", () => {
    for (const card of defenses) {
      const state = attacked({ bruno: [held(card)] });
      const open = play(state, at0 + 100, {
        type: "openCardDetails",
        details: { kind: "hand", owner: "bruno", index: 0 },
      });
      for (const s of [state, open])
        for (const view of [publicView(s), hostView(s)]) {
          const seen = hideUnrevealed(view, at0 + 1419);
          expect(JSON.stringify(seen)).not.toContain(`"${card}"`);
        }
      expect(
        hideUnrevealed(publicView(open), at0 + 1420).cardDetails?.card,
      ).toMatchObject({ card });
    }
  });

  it("takes the same time for all four defenses", () => {
    const times = defenses.map((card) => {
      const { phase, countdown } = attacked({ bruno: [held(card)] });
      return JSON.stringify([revealTimes(phase, countdown), countdown]);
    });
    expect(new Set(times).size).toBe(1);
  });

  it("plays nothing until the end, or two copies with one open would tell", () => {
    const state = attacked({ bruno: [up("shield"), held("shield")] });
    const view = hostView(state);
    expect(state.phase).toMatchObject({ revealed: [1] });
    expect(handAt(state, at0)).toEqual(["shield", "down"]);
    expect(hideUnrevealed(view, at0 + 1729).playable).toEqual([]);
    const after = hideUnrevealed(view, at0 + 1730);
    expect(after.playable).toEqual(["shield", "shield"]);
    expect(after.countdown!.heldUntil).toBeUndefined();
  });

  it("leaves the public view with no playable cards of its own", () => {
    const state = attacked({ bruno: [held("shield")] });
    expect(hideUnrevealed(publicView(state), at0)).not.toHaveProperty(
      "playable",
    );
  });
});

describe("cut short", () => {
  it("gives the full 5 seconds after a pause in the middle", () => {
    const pause = (paused: boolean): ActionInput => ({
      type: "setPause",
      reason: "manual",
      paused,
    });
    const paused = play(
      attacked({ bruno: [held("shield")] }),
      at0 + 700,
      pause(true),
    );
    expect(paused.countdown).toMatchObject({ endsAt: null, remainingMs: 5000 });
    expect(isRevealing(paused.countdown!)).toBe(false);
    // It still turns at its time.
    expect(handAt(paused, at0 + 1419)).toEqual(["down"]);
    expect(handAt(paused, at0 + 1420)).toEqual(["shield"]);

    const resumed = play(paused, at0 + 900, pause(false));
    expect(resumed.countdown!.endsAt).toBe(at0 + 900 + 5000);
    expect(handAt(resumed, at0 + 900)).toEqual(["shield"]);
  });

  it("has them face down again after an undo", () => {
    const before = start({ bruno: [held("shield")] });
    const state = attacked({ bruno: [held("shield")] });
    const undone = restore({ state: before, at: at0 }, state, at0 + 500);
    expect(handAt(undone, at0 + 500)).toEqual(["down"]);
    expect(undone.countdown).toBeNull();
  });

  it("has them just open when the last other target leaves from the menu", () => {
    const picking = play(
      attacked({ ana: [held("shield")], bruno: [held("deflect")] }),
      at0,
      { type: "playDefense", card: "deflect" },
      { type: "setPause", reason: "menu", paused: true },
      { type: "playerLeaves", player: "carla" },
    );
    expect(picking.phase).toMatchObject({
      kind: "reaction",
      attack: { target: "ana" },
    });
    expect(picking.phase).not.toHaveProperty("revealed");
    expect(picking.countdown).toMatchObject({ endsAt: null });
    expect(revealedOf(picking)).toEqual([]);
    expect(handAt(picking, at0, "ana")).toEqual(["shield"]);
  });

  it("shows an older save's cards", () => {
    const state = attacked({ bruno: [held("shield")] });
    if (state.phase.kind !== "reaction") throw new Error("no countdown");
    const old: GameState = {
      ...state,
      phase: { kind: "reaction", attack: state.phase.attack },
      countdown: { ...state.countdown!, heldUntil: undefined },
    };
    const view = publicView(old);
    expect(hideUnrevealed(view, at0)).toBe(view);
  });
});
