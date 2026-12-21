import { describe, expect, it } from "vitest";
import { makePlayer, makeRound, makeState } from "../../fixtures";
import { toHeldCard } from "../hand";
import { reduce } from "../reduce";
import type {
  ActionInput,
  ActiveEffect,
  CardId,
  DefenseCardId,
  GameState,
  Player,
  PlayerId,
} from "../types";
import { hostView } from "../view";

const effect = (card: CardId, from: PlayerId, on: PlayerId): ActiveEffect => ({
  id: 90,
  card,
  from,
  on,
  sinceRound: 1,
  spent: false,
});

type Hands = Partial<Record<PlayerId, CardId[]>>;

// "jabuticaba" with J, B and C revealed, ana to play.
function game(
  hands: Hands = {},
  effects: ActiveEffect[] = [],
  players: Partial<Record<PlayerId, Partial<Player>>> = {},
): GameState {
  return makeState({
    players: ["ana", "bruno", "carla"].map((id) =>
      makePlayer(id, {
        hand: (hands[id] ?? []).map(toHeldCard),
        ...players[id],
      }),
    ),
    round: makeRound({
      word: "jabuticaba",
      revealed: [0, 2, 6, 8],
      called: ["J", "B", "C"],
    }),
    effects,
    nextId: 100,
  });
}

const act = (state: GameState, ...actions: ActionInput[]) =>
  actions.reduce((s, a) => reduce(s, { ...a, now: 1000, seed: 1 }), state);
const tolled = (state: GameState) =>
  hostView(state)
    .players.filter((p) => p.tolled)
    .map((p) => p.id);

const tollBruno: ActionInput[] = [
  { type: "playCard", player: "ana", card: "toll" },
  { type: "chooseTarget", target: "bruno" },
];
const defend = (card: DefenseCardId): ActionInput => ({
  type: "playDefense",
  card,
});
const redirect = (target: PlayerId): ActionInput => ({
  type: "chooseRedirectTarget",
  target,
});
const guess = (correct: boolean): ActionInput => ({
  type: "judgeGuess",
  correct,
});

/** Runs a scripted sequence, checking who is marked after every step. */
function steps(state: GameState, ...script: [ActionInput, PlayerId[]][]) {
  return script.reduce((s, [action, marked], i) => {
    const next = act(s, action);
    expect(next, `step ${i + 1} was refused`).not.toBe(s);
    expect(tolled(next), `after step ${i + 1}`).toEqual(marked);
    return next;
  }, state);
}

describe("toll mark edge cases", () => {
  it("marks nobody along a chain, and only the deflector once a Reverse after a Deflect lands", () => {
    steps(
      game({ ana: ["toll"], bruno: ["deflect"], carla: ["reverse"] }),
      [tollBruno[0]!, []],
      [tollBruno[1]!, []],
      [defend("deflect"), []],
      [redirect("carla"), []],
      [defend("reverse"), ["bruno"]],
    );
  });

  it("goes to the attacker when the only other redirect target leaves during the pick", () => {
    const picking = act(
      game({ ana: ["toll"], bruno: ["deflect"] }),
      ...tollBruno,
      defend("deflect"),
    );
    expect(picking.phase.kind).toBe("choosingRedirectTarget");
    steps(picking, [{ type: "playerLeaves", player: "carla" }, ["ana"]]);
  });

  it("stays on a target who goes out on a Cut In miss, until someone else cuts in right", () => {
    const state = game(
      { bruno: ["cut-in"], carla: ["cut-in"] },
      [effect("toll", "ana", "bruno")],
      { bruno: { wrongGuesses: 1 } },
    );
    const next = steps(
      state,
      [{ type: "playCard", player: "bruno", card: "cut-in" }, ["bruno"]],
      [guess(false), ["bruno"]],
      [{ type: "playCard", player: "carla", card: "cut-in" }, ["bruno"]],
      [guess(true), []],
    );
    expect(next.players[1]).toMatchObject({ id: "bruno", out: true });
  });

  it("is gone when the last player still in leaves and the round ends", () => {
    const state = game({}, [effect("toll", "carla", "bruno")], {
      bruno: { out: true },
      carla: { out: true },
    });
    expect(tolled(state)).toEqual(["bruno"]);
    const next = steps(state, [{ type: "playerLeaves", player: "ana" }, []]);
    expect(next.phase.kind).toBe("roundEnd");
  });

  it("doesn't come back in the next round, not even on a player who joined, while a Curse does", () => {
    const state = game({}, [
      effect("toll", "ana", "bruno"),
      effect("curse", "ana", "bruno"),
    ]);
    const next = steps(
      state,
      [guess(true), []],
      [{ type: "playerJoins", name: "Dani" }, []],
      [{ type: "nextRound" }, []],
      [{ type: "closeLastPlaceCards" }, []],
    );
    expect(next.phase.kind).toBe("turn");
    expect(next.players).toHaveLength(4);
    expect(hostView(next).players[1]?.cursed).toBe(true);
  });

  // cards.md: until the round ends. The admin keeps its player list at the podium.
  it("is gone at the podium when the host ends the game in the middle of a round", () => {
    const state = game({}, [effect("toll", "ana", "bruno")]);
    const over = act(state, { type: "endGame" });
    expect(over.phase.kind).toBe("podium");
    expect(tolled(over)).toEqual([]);
  });

  it("isn't in the new game after one that ended under a Toll", () => {
    const state = game({}, [effect("toll", "ana", "bruno")]);
    const again = act(state, { type: "endGame" }, { type: "playAgain" });
    expect(again.phase.kind).toBe("turn");
    expect(tolled(again)).toEqual([]);
  });
});
