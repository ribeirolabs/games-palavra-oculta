import { describe, expect, it } from "vitest";
import { makePlayer, makeRound, makeState } from "../../fixtures";
import { continueStreakCards } from "../../fixtures/fix-streak-card-dismiss";
import { toHeldCard } from "../hand";
import { reduce } from "../reduce";
import type {
  ActionInput,
  ActiveEffect,
  CardDetails,
  CardId,
  GameState,
  Letter,
  Player,
} from "../types";
import { hostView, publicView } from "../view";
import { allOrNothingClosed, waitingAllOrNothing } from "./all-or-nothing";

// What the views say about All or Nothing: why it can't be played, and the
// played bet waiting in its well. The real cards, so Double stacks with it.
// "chocolate": c0 h1 o2 c3 o4 l5 a6 t7 e8

const act = (state: GameState, ...inputs: ActionInput[]) =>
  inputs.reduce(
    // The host presses Continuar on every streak card shown.
    (s, input) =>
      continueStreakCards(reduce(s, { ...input, now: 1000, seed: 1 }), 1000),
    state,
  );

const play = (state: GameState, card: CardId) =>
  act(state, { type: "playCard", player: "ana", card });
const call = (state: GameState, letter: Letter) =>
  act(state, { type: "callLetter", letter });
const judge = (state: GameState, correct: boolean) =>
  act(state, { type: "judgeGuess", correct });
const open = (state: GameState, details: CardDetails) =>
  act(state, { type: "openCardDetails", details });

const C = [0, 3];
const CH = [0, 1, 3];
const CO = [0, 2, 3, 4];
const COH = [0, 1, 2, 3, 4];

/** Ana's turn on "chocolate", holding `hand`, 2 points this round. */
function turn(
  revealed: number[] = CH,
  hand: CardId[] = ["all-or-nothing"],
  ana: Partial<Player> = {},
  overrides: Partial<GameState> = {},
): GameState {
  return makeState({
    players: [
      makePlayer("ana", {
        hand: hand.map(toHeldCard),
        roundPoints: 2,
        score: 10,
        ...ana,
      }),
      makePlayer("bruno"),
      makePlayer("carla"),
    ],
    round: makeRound({ word: "chocolate", revealed }),
    ...overrides,
  });
}

const effect = (
  card: CardId,
  slot: number | undefined,
  id: number,
): ActiveEffect => ({
  id,
  card,
  from: "ana",
  on: "ana",
  sinceRound: 1,
  spent: false,
  ...(slot === undefined ? {} : { slot }),
});
const bet = (slot?: number, id = 60) => effect("all-or-nothing", slot, id);
const double = (slot?: number, id = 50) => effect("double", slot, id);

const ana = (state: GameState) =>
  publicView(state).players.find((p) => p.id === "ana")!;
const betOf = (state: GameState) => ana(state).waitingAllOrNothing;
const doubleOf = (state: GameState) => ana(state).waitingDouble;
const closed = (state: GameState) => hostView(state).allOrNothingClosed;

describe("why All or Nothing can't be played", () => {
  it("above the limit with points, nothing blocks it", () => {
    expect(allOrNothingClosed(turn(CO))).toBeNull();
    expect(closed(turn(CO))).toBeNull();
  });

  it("exactly half hidden closes it", () => {
    const state = makeState({
      players: [makePlayer("ana", { roundPoints: 2 })],
      round: makeRound({ word: "morangos", revealed: [0, 1, 2, 6] }),
    });
    expect(closed(state)).toBe("half");
  });

  it("no points this round closes it", () => {
    expect(closed(turn(CH, undefined, { roundPoints: 0 }))).toBe("noPoints");
  });

  it("half hidden wins over no points", () => {
    expect(closed(turn(COH, undefined, { roundPoints: 0 }))).toBe("half");
  });

  it("a bet already on closes a second one", () => {
    const state = turn(CH, undefined, {}, { effects: [bet(0)] });
    expect(closed(state)).toBe("active");
  });

  it("a bet already on wins over no points", () => {
    const state = turn(CH, undefined, { roundPoints: 0 }, { effects: [bet()] });
    expect(closed(state)).toBe("active");
  });

  it("half hidden wins over a bet already on", () => {
    expect(closed(turn(COH, undefined, {}, { effects: [bet()] }))).toBe("half");
  });

  it("in a phrase, spaces and hyphens don't count", () => {
    // "pé-de-moleque": 11 letters; E and P shown leave 6 hidden.
    const state = makeState({
      players: [makePlayer("ana", { roundPoints: 2 })],
      round: makeRound({ word: "pé-de-moleque", revealed: [0, 1, 4, 9, 12] }),
    });
    expect(closed(state)).toBeNull();
    const half = {
      ...state,
      round: { ...state.round!, revealed: [0, 1, 3, 4, 9, 12] },
    };
    expect(closed(half)).toBe("half");
  });

  it("is null with no round or turn", () => {
    expect(closed(turn(CH, undefined, {}, { round: null }))).toBeNull();
    expect(
      closed(turn(CH, undefined, { roundPoints: 0 }, { turn: null })),
    ).toBeNull();
  });

  it("a correct letter that leaves half hidden closes it mid-turn", () => {
    const state = turn(CH);
    expect(closed(state)).toBeNull();
    expect(hostView(state).playable).toContain("all-or-nothing");
    const next = call(state, "O");
    expect(next.turn?.player).toBe("ana");
    expect(closed(next)).toBe("half");
    expect(hostView(next).playable).not.toContain("all-or-nothing");
  });

  it("follows the turn player during a Cut In guess", () => {
    // Bruno, the cutter, has no points this round; ana has 2.
    const phase = { kind: "cutInGuess", player: "bruno" } as const;
    expect(closed(turn(CH, undefined, {}, { phase }))).toBeNull();
    const on = turn(CH, undefined, {}, { phase, effects: [bet(0)] });
    expect(closed(on)).toBe("active");
  });

  it("follows the turn player in the pause after a miss", () => {
    const state = turn(CH, ["all-or-nothing", "second-chance"]);
    const missed = call(state, "Z");
    expect(missed.phase.kind).toBe("afterMiss");
    expect(closed(missed)).toBeNull();
    const on = call(play(state, "all-or-nothing"), "Z");
    expect(on.phase.kind).toBe("afterMiss");
    expect(closed(on)).toBe("active");
  });

  it("opens again once the bet is used up and nothing else blocks", () => {
    const state = turn(C, ["all-or-nothing", "second-chance"]);
    const missed = judge(play(state, "all-or-nothing"), false);
    const saved = play(missed, "second-chance");
    expect(saved.turn?.player).toBe("ana");
    expect(closed(saved)).toBe("noPoints");
    const lettered = call(saved, "T");
    expect(closed(lettered)).toBeNull();
  });
});

describe("the bet in the views", () => {
  it("played from index 1, it waits in well 1", () => {
    const next = play(turn(CH, ["x-ray", "all-or-nothing"]), "all-or-nothing");
    expect(betOf(next)).toEqual({ slot: 1, closed: false });
    expect(hostView(next).players[0]!.waitingAllOrNothing).toEqual({
      slot: 1,
      closed: false,
    });
    expect(waitingAllOrNothing(next, "ana")).toEqual({
      slot: 1,
      closed: false,
    });
  });

  it("is null for a player with no bet", () => {
    expect(betOf(turn())).toBeNull();
  });

  it("closes when the limit is reached, and stays", () => {
    const next = call(play(turn(CH), "all-or-nothing"), "O");
    expect(betOf(next)).toEqual({ slot: 0, closed: true });
    expect(next.effects.some((e) => e.card === "all-or-nothing")).toBe(true);
    expect(publicView(next).wordValue).toBe(2 * 4);
  });

  it("with a Double the word is worth ×6, and ×2 once the bet closes", () => {
    const both = play(
      play(turn(CH, ["double", "all-or-nothing"]), "double"),
      "all-or-nothing",
    );
    expect(publicView(both).wordValue).toBe(2 * 6 * 6);
    const shut = call(both, "O");
    expect(betOf(shut)?.closed).toBe(true);
    expect(publicView(shut).wordValue).toBe(2 * 4 * 2);
  });

  it("another player's Cut In guess leaves the bet out of the word value", () => {
    const played = play(turn(CH), "all-or-nothing");
    const cutIn: GameState = {
      ...played,
      phase: { kind: "cutInGuess", player: "bruno" },
    };
    expect(publicView(cutIn).wordValue).toBe(2 * 6);
    expect(betOf(cutIn)).toEqual({ slot: 0, closed: false });
  });

  it("a right guess uses it up", () => {
    const next = judge(play(turn(CH), "all-or-nothing"), true);
    expect(betOf(next)).toBeNull();
  });

  it("a wrong guess uses it up", () => {
    const next = judge(play(turn(CH), "all-or-nothing"), false);
    expect(betOf(next)).toBeNull();
  });

  it("a wrong letter ends it with the turn", () => {
    const next = call(play(turn(CH), "all-or-nothing"), "Z");
    expect(next.turn?.player).toBe("bruno");
    expect(betOf(next)).toBeNull();
  });

  it("the round end ends it", () => {
    const state = turn(CH, [], {}, { effects: [bet()] });
    const next = act(
      state,
      { type: "callLetter", letter: "O" },
      {
        type: "callLetter",
        letter: "L",
      },
      { type: "callLetter", letter: "A" },
      { type: "callLetter", letter: "T" },
      {
        type: "callLetter",
        letter: "E",
      },
    );
    expect(next.phase.kind).toBe("roundEnd");
    expect(betOf(next)).toBeNull();
  });

  it("passing the turn ends it and closes its open details", () => {
    const state = turn(CH, [], {}, { effects: [bet()] });
    const opened = open(state, {
      kind: "waiting",
      owner: "ana",
      card: "all-or-nothing",
    });
    expect(opened.pauseReasons).toContain("cardDetails");
    const next = act(opened, { type: "passTurn" });
    expect(betOf(next)).toBeNull();
    expect(next.cardDetails).toBeNull();
    expect(next.pauseReasons).not.toContain("cardDetails");
  });

  it("leaving on their turn with the bet's details open ends both", () => {
    const state = turn(CH, [], {}, { effects: [bet()] });
    const opened = open(state, {
      kind: "waiting",
      owner: "ana",
      card: "all-or-nothing",
    });
    const next = act(opened, { type: "playerLeaves", player: "ana" });
    expect(next.effects).toEqual([]);
    expect(next.cardDetails).toBeNull();
    expect(next.pauseReasons).not.toContain("cardDetails");
  });

  it("after a Second Chance, a second bet gets its own slot", () => {
    const state = turn(C, ["all-or-nothing", "second-chance"]);
    const first = play(state, "all-or-nothing");
    const id = first.effects[0]!.id;
    const saved = call(play(judge(first, false), "second-chance"), "T");
    // A second copy earned since, beside another card.
    const holding: GameState = {
      ...saved,
      players: saved.players.map((p) =>
        p.id === "ana"
          ? {
              ...p,
              hand: (["x-ray", "all-or-nothing"] as CardId[]).map(toHeldCard),
            }
          : p,
      ),
    };
    const again = play(holding, "all-or-nothing");
    const effects = again.effects.filter((e) => e.card === "all-or-nothing");
    expect(effects).toHaveLength(1);
    expect(effects[0]!.id).not.toBe(id);
    expect(betOf(again)).toEqual({ slot: 1, closed: false });
  });
});

describe("the wells of waiting cards", () => {
  it("the bet's effect stores the well it was played from", () => {
    const slotOf = (state: GameState) =>
      play(state, "all-or-nothing").effects.find(
        (e) => e.card === "all-or-nothing",
      )?.slot;
    expect(slotOf(turn(CH, ["x-ray", "all-or-nothing"]))).toBe(1);
    expect(
      slotOf(turn(CH, ["all-or-nothing"], {}, { effects: [double(0)] })),
    ).toBe(1);
  });

  it("a bet played beside a Double in well 0 takes well 1", () => {
    const state = turn(CH, ["all-or-nothing"], {}, { effects: [double(0)] });
    const next = play(state, "all-or-nothing");
    expect(betOf(next)?.slot).toBe(1);
    expect(doubleOf(next)?.slot).toBe(0);
  });

  it("a Double played beside a bet in well 0 takes well 1", () => {
    const state = turn(CH, ["double"], {}, { effects: [bet(0)] });
    const next = play(state, "double");
    expect(doubleOf(next)?.slot).toBe(1);
    expect(betOf(next)?.slot).toBe(0);
  });

  it("a Double from index 1 beside a bet in well 1 takes well 2", () => {
    const state = turn(CH, ["x-ray", "double"], {}, { effects: [bet(1)] });
    expect(doubleOf(play(state, "double"))?.slot).toBe(2);
  });

  it("a second Double joins the first one's well while a bet waits", () => {
    const state = turn(
      CH,
      ["x-ray", "double"],
      {},
      {
        effects: [double(0), bet(1)],
      },
    );
    const next = play(state, "double");
    expect(doubleOf(next)).toEqual({ slot: 0, times: 4 });
    expect(next.effects.filter((e) => e.card === "double")[1]?.slot).toBe(0);
    expect(betOf(next)?.slot).toBe(1);
  });

  it("a Double played after the bet closes skips the bet's well", () => {
    const state = turn(COH, ["double"], {}, { effects: [bet(0)] });
    expect(betOf(state)?.closed).toBe(true);
    expect(doubleOf(play(state, "double"))?.slot).toBe(1);
  });

  it("an old save with no slot counts as 0, and a bet sharing it moves on", () => {
    expect(betOf(turn(CH, [], {}, { effects: [bet()] }))?.slot).toBe(0);
    const shared = turn(CH, [], {}, { effects: [double(), bet()] });
    expect(doubleOf(shared)?.slot).toBe(0);
    expect(betOf(shared)?.slot).toBe(1);
  });

  it("with only Doubles, the slot is the hand index", () => {
    const next = play(turn(CH, ["x-ray", "x-ray", "double"]), "double");
    expect(doubleOf(next)?.slot).toBe(2);
  });
});

describe("the bet's details", () => {
  const at: CardDetails = {
    kind: "waiting",
    owner: "ana",
    card: "all-or-nothing",
  };

  it("open the waiting bet", () => {
    const next = open(turn(CH, [], {}, { effects: [bet()] }), at);
    expect(next.cardDetails).toEqual(at);
    // Played already: no rounds left to show, as a held one has.
    expect(publicView(next).cardDetails?.card).toEqual({
      faceDown: false,
      card: "all-or-nothing",
      roundsLeft: null,
    });
  });

  it("are refused with no bet waiting", () => {
    const state = turn(CH, [], {}, { effects: [double()] });
    expect(open(state, at)).toBe(state);
  });

  it("with no card, an old save opens the Double", () => {
    const state = turn(CH, [], {}, { effects: [double(), bet()] });
    const next = open(state, { kind: "waiting", owner: "ana" });
    expect(publicView(next).cardDetails?.card).toMatchObject({
      card: "double",
    });
  });

  it("with both waiting, opening one then the other switches", () => {
    const state = turn(CH, [], {}, { effects: [double(), bet()] });
    const first = open(state, { kind: "waiting", owner: "ana" });
    const second = open(first, at);
    expect(second).not.toBe(first);
    expect(publicView(second).cardDetails?.card).toMatchObject({
      card: "all-or-nothing",
    });
  });
});
