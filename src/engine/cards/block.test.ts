import { describe, expect, it } from "vitest";
import { makePlayer, makeState } from "../../fixtures";
import { toHeldCard } from "../hand";
import { landAttack } from "../reaction";
import { redirectAttack } from "../redirect";
import { reduce } from "../reduce";
import type {
  ActionInput,
  ActiveEffect,
  Attack,
  CardId,
  GameState,
  PlayerId,
} from "../types";
import { hostView, publicView } from "../view";
import { getCard } from "./index";

const meta = { now: 1000, seed: 1 };

const act = (state: GameState, action: ActionInput, now = 1000) =>
  reduce(state, { ...action, now, seed: 1 } as Parameters<typeof reduce>[1]);

/** `passTurn` is only accepted at zero, so it runs when the timer ends. */
const pass = (s: GameState) =>
  act(s, { type: "passTurn" }, s.turnTimer?.endsAt ?? 1000);

/** Ana, bruno and carla, ana to play; `hands` lists face-up cards. */
function setup(
  hands: Partial<Record<PlayerId, CardId[]>> = { ana: ["block"] },
  out: PlayerId[] = [],
): GameState {
  return makeState({
    players: ["ana", "bruno", "carla"].map((id) =>
      makePlayer(id, {
        hand: (hands[id] ?? []).map((card) => ({
          ...toHeldCard(card),
          faceUp: true,
        })),
        out: out.includes(id),
      }),
    ),
  });
}

const blockOn = (from: PlayerId, target: PlayerId) => (s: GameState) =>
  act(act(s, { type: "playCard", player: from, card: "block" }), {
    type: "chooseTarget",
    target,
  });

const blockBruno = blockOn("ana", "bruno");

const blocks = (s: GameState) => s.effects.filter((e) => e.card === "block");

const blocked = (s: GameState, id: PlayerId) =>
  publicView(s).players.find((p) => p.id === id)!.blocked;

const waiting = (on: PlayerId, spent = false): ActiveEffect => ({
  id: 90,
  card: "block",
  from: "ana",
  on,
  sinceRound: 1,
  spent,
});

describe("block", () => {
  it("is registered as a turn attack that needs a target", () => {
    expect(getCard("block")).toMatchObject({
      type: "attack",
      timing: "turn",
      needs: "target",
    });
  });

  it("the target loses their next turn", () => {
    const next = pass(blockBruno(setup()));
    expect(next.turn?.player).toBe("carla");
  });

  it("the target's events come after the play's", () => {
    const open = act(setup({ ana: ["block"], bruno: ["shield"] }), {
      type: "playCard",
      player: "ana",
      card: "block",
    });
    expect(open.events).toMatchObject([
      { kind: "cardPlayed", player: "ana", card: "block", index: 0 },
    ]);
    const hit = act(act(open, { type: "chooseTarget", target: "bruno" }), {
      type: "letAttackThrough",
    });
    expect(hit.events).toMatchObject([{ kind: "attackHit" }]);
    expect(hit.events[0]!.id).toBeGreaterThan(open.events[0]!.id);
  });

  it("the view marks the player blocked until the lost turn", () => {
    const state = blockBruno(setup());
    expect(blocked(state, "bruno")).toBe(true);
    expect(blocked(pass(state), "bruno")).toBe(false);
  });

  it("the view's next player skips a blocked player", () => {
    expect(publicView(blockBruno(setup())).nextPlayer).toBe("carla");
  });

  it("the turn after the lost one is played", () => {
    const next = pass(pass(pass(blockBruno(setup()))));
    expect(next.turn?.player).toBe("bruno");
    expect(blocks(next)).toEqual([]);
  });

  it("not twice in a row: a player still waiting to lose a turn", () => {
    const state = makeState({
      ...setup({ carla: ["block"] }),
      turn: { player: "carla" },
      effects: [waiting("bruno")],
    });
    const choosing = act(state, {
      type: "playCard",
      player: "carla",
      card: "block",
    });
    expect(choosing.phase.kind).toBe("choosingTarget");
    expect(act(choosing, { type: "chooseTarget", target: "bruno" })).toBe(
      choosing,
    );
    expect(hostView(choosing).targets).toEqual(["ana"]);
  });

  it("not twice in a row: a player who has just lost a turn", () => {
    const skipped = pass(
      blockBruno(setup({ ana: ["block"], carla: ["block"] })),
    );
    expect(skipped.turn?.player).toBe("carla");
    const choosing = act(skipped, {
      type: "playCard",
      player: "carla",
      card: "block",
    });
    expect(act(choosing, { type: "chooseTarget", target: "bruno" })).toBe(
      choosing,
    );
  });

  it("a player can be blocked again once they have played", () => {
    const played = pass(
      pass(pass(blockBruno(setup({ ana: ["block"], carla: ["block"] })))),
    );
    expect(played.turn?.player).toBe("bruno");
    const carlaTurn = pass(played);
    expect(carlaTurn.turn?.player).toBe("carla");
    const next = blockOn("carla", "bruno")(carlaTurn);
    expect(blocks(next)).toMatchObject([{ on: "bruno", spent: false }]);
  });

  it("a Block cancelled by Shield doesn't count", () => {
    const state = setup({ ana: ["block"], carla: ["block"] });
    const withShield: GameState = {
      ...state,
      players: state.players.map((p) =>
        p.id === "bruno" ? { ...p, hand: [toHeldCard("shield")] } : p,
      ),
    };
    const attacked = blockBruno(withShield);
    expect(attacked.phase.kind).toBe("reaction");
    const shielded = act(attacked, { type: "playDefense", card: "shield" });
    expect(blocks(shielded)).toEqual([]);
    expect(blocked(shielded, "bruno")).toBe(false);

    const carlaTurn = pass(pass(shielded));
    expect(carlaTurn.turn?.player).toBe("carla");
    const next = blockOn("carla", "bruno")(carlaTurn);
    expect(blocks(next)).toMatchObject([{ on: "bruno", spent: false }]);
  });

  it("a captured Block doesn't block", () => {
    const state = setup();
    const withCapture: GameState = {
      ...state,
      players: state.players.map((p) =>
        p.id === "bruno" ? { ...p, hand: [toHeldCard("capture")] } : p,
      ),
    };
    const captured = act(blockBruno(withCapture), {
      type: "playDefense",
      card: "capture",
    });
    expect(blocks(captured)).toEqual([]);
    expect(
      captured.players.find((p) => p.id === "bruno")!.hand.map((h) => h.card),
    ).toEqual(["block"]);
  });

  it("a Block on an out player carries into the next round", () => {
    const state = blockOn("ana", "carla")(setup({ ana: ["block"] }, ["carla"]));
    const back = pass(pass(state));
    expect(back.turn?.player).toBe("ana");
    expect(blocks(back)).toMatchObject([{ on: "carla", spent: false }]);

    const ended = act(back, { type: "judgeGuess", correct: true });
    expect(ended.phase.kind).toBe("roundEnd");
    const started = act(act(ended, { type: "nextRound" }), {
      type: "closeLastPlaceCards",
    });
    expect(started.turn?.player).toBe("bruno");
    expect(pass(started).turn?.player).toBe("ana");
  });

  it("a Block at round end carries into the next round", () => {
    const ended = act(blockBruno(setup()), {
      type: "judgeGuess",
      correct: true,
    });
    expect(ended.phase.kind).toBe("roundEnd");
    const started = act(act(ended, { type: "nextRound" }), {
      type: "closeLastPlaceCards",
    });
    expect(started.round?.startingPlayer).toBe("bruno");
    expect(started.turn?.player).toBe("carla");
  });

  it("a reversed Block costs the attacker their next turn, not this one", () => {
    const attack: Attack = {
      card: "block",
      from: "ana",
      target: "bruno",
      chain: [],
    };
    const landed = landAttack(
      setup({}),
      redirectAttack(attack, "reverse", "ana"),
      meta,
    );
    expect(landed.turn?.player).toBe("ana");
    expect(blocks(landed)).toMatchObject([{ on: "ana", spent: false }]);
    const lap = pass(pass(pass(landed)));
    expect(lap.turn?.player).toBe("bruno");
  });

  it("a deflected Block can't land on a player who just lost a turn", () => {
    const state = makeState({
      ...setup({}),
      phase: {
        kind: "choosingRedirectTarget",
        attack: { card: "block", from: "ana", target: "bruno", chain: [] },
      },
      effects: [waiting("carla", true)],
    });
    expect(act(state, { type: "chooseRedirectTarget", target: "carla" })).toBe(
      state,
    );
  });

  it("Block can't be played with nobody to block", () => {
    const state = makeState({
      players: [makePlayer("ana"), makePlayer("bruno")],
      effects: [waiting("bruno")],
    });
    expect(getCard("block")?.canPlay(state, "ana")).toBe(false);
  });

  it("Block can't be played when the only player to pick is away", () => {
    const state = (away: boolean) =>
      makeState({
        players: [
          makePlayer("ana"),
          makePlayer("bruno"),
          makePlayer("carla", { away }),
        ],
        effects: [waiting("bruno")],
      });
    expect(getCard("block")?.canPlay(state(true), "ana")).toBe(false);
    expect(getCard("block")?.canPlay(state(false), "ana")).toBe(true);
  });
});
