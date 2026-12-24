import { describe, expect, it } from "vitest";
import {
  makePlayer,
  makeRound,
  makeState,
  sampleSettings,
} from "../../fixtures";
import { config } from "../config";
import { toHeldCard } from "../hand";
import { reduce } from "../reduce";
import { startTimer } from "../timer";
import type {
  ActionInput,
  Attack,
  CardId,
  GameState,
  HeldCard,
  Player,
} from "../types";

// Real reduce and real cards: a skip can come at any step.

const act = (state: GameState, action: ActionInput, now = 1000) =>
  reduce(state, { ...action, now, seed: 7 });
const skip = (state: GameState, now = 1000) =>
  act(state, { type: "skipWord" }, now);
const run = (state: GameState, ...actions: ActionInput[]) =>
  actions.reduce((s, a) => {
    const next = act(s, a);
    // A refused step would make the test check nothing.
    expect(next, a.type).not.toBe(s);
    return next;
  }, state);

const hand = (...cards: CardId[]): HeldCard[] => cards.map(toHeldCard);
const handOf = (state: GameState, id: string) =>
  state.players.find((p) => p.id === id)!.hand;

/** Ana's turn, its timer running since 0. */
function game(
  hands: Record<string, HeldCard[]> = {},
  overrides: Partial<GameState> = {},
): GameState {
  const players = ["ana", "bruno", "carla"].map((id) =>
    makePlayer(id, { score: 5, roundPoints: 2, hand: hands[id] ?? [] }),
  );
  return startTimer(
    makeState({ players, nextId: 100, ...overrides }),
    "turnTimer",
    { kind: "turn", owner: "ana", durationMs: 60_000 },
    0,
  );
}

const skipped = { kind: "nobody", skipped: true };

describe("Word skipped: the round ends as if every player were out", () => {
  it("same reveal, points, streaks and next starter as the last player going out", () => {
    const players = [
      makePlayer("ana", {
        score: 9,
        roundPoints: 3,
        streak: 2,
        wrongGuesses: 1,
      }),
      makePlayer("bruno", { score: 4, out: true }),
      makePlayer("carla", { streak: 1, streakFrozen: true, out: true }),
    ];
    const state = game(
      {},
      { players, round: makeRound({ revealed: [0, 1] }), roundNumber: 0 },
    );
    const out = act(state, { type: "judgeGuess", correct: false });
    const next = skip(state);

    expect(out.phase).toMatchObject({ kind: "roundEnd" });
    expect(next.phase).toEqual({ ...out.phase, end: skipped });
    const same = ({
      id,
      score,
      roundPoints,
      streak,
      streakFrozen,
      hand,
    }: Player) => ({ id, score, roundPoints, streak, streakFrozen, hand });
    expect(next.players.map(same)).toEqual(out.players.map(same));
    expect(next.players[0]).toMatchObject({ score: 9, streak: 0, out: false });
    expect([next.turn, next.turnTimer, next.countdown]).toEqual([
      null,
      null,
      null,
    ]);
    const starter = (s: GameState) =>
      act(s, { type: "nextRound" }).round?.startingPlayer;
    expect(starter(next)).toBe("bruno");
    expect(starter(next)).toBe(starter(out));
  });

  it("counts toward a Rounds game", () => {
    const last = skip(game({}, { roundNumber: 5 }));
    expect(act(last, { type: "nextRound" }).phase.kind).toBe("podium");
  });

  it("the last-place card and the shop follow", () => {
    const players = [9, 7, 1].map((score, i) =>
      makePlayer(["ana", "bruno", "carla"][i]!, { score }),
    );
    const settings = { ...sampleSettings, shop: true };
    const shown = act(skip(game({}, { players, settings })), {
      type: "nextRound",
    });
    expect(handOf(shown, "carla")).toHaveLength(1);
    expect(act(shown, { type: "closeLastPlaceCards" }).phase.kind).toBe("shop");
  });

  it("an active All or Nothing doesn't wipe the round's points", () => {
    const bet = run(game({ ana: hand("all-or-nothing") }), {
      type: "playCard",
      player: "ana",
      card: "all-or-nothing",
    });
    const next = skip(bet);
    expect(next.players[0]).toMatchObject({ score: 5, roundPoints: 2 });
    expect(next.events).toContainEqual(
      expect.objectContaining({ kind: "allOrNothingEnded", outcome: "lost" }),
    );
    expect(next.effects).toEqual([]);
  });

  it("a Double ends unscored, during a Cut In guess too", () => {
    const doubled = run(game({ ana: hand("double"), bruno: hand("cut-in") }), {
      type: "playCard",
      player: "ana",
      card: "double",
    });
    const cutIn = run(doubled, {
      type: "playCard",
      player: "bruno",
      card: "cut-in",
    });
    for (const state of [doubled, cutIn])
      expect(skip(state).events).toContainEqual(
        expect.objectContaining({
          kind: "doubleEnded",
          player: "ana",
          scored: false,
        }),
      );
  });
});

describe("Word skipped: only while a word is in play", () => {
  it.each<[string, Partial<GameState>]>([
    ["lobby", { phase: { kind: "lobby" }, round: null, turn: null }],
    [
      "round end",
      { phase: { kind: "roundEnd", end: { kind: "nobody" } }, turn: null },
    ],
    [
      "shop",
      {
        phase: { kind: "shop", order: ["ana"], index: 0, option: null },
        turn: null,
      },
    ],
    ["podium", { phase: { kind: "podium", winners: ["ana"] }, turn: null }],
  ])("refused in the %s", (_, overrides) => {
    const state = makeState(overrides);
    expect(skip(state)).toBe(state);
  });

  it("refused while a card waits for a choice or Continuar", () => {
    const pendingCards = [
      { id: 1, player: "ana", card: "block", source: "streak" } as const,
    ];
    for (const ana of [[], hand("shield", "double", "x-ray")]) {
      const state = game(
        { ana },
        { pendingCards, pauseReasons: ["incomingCard"] },
      );
      expect(skip(state)).toBe(state);
    }
  });

  it("works with the menu open, whose pause stays until it closes", () => {
    const open = run(game(), {
      type: "setPause",
      reason: "menu",
      paused: true,
    });
    const next = skip(open);
    expect(next.phase).toMatchObject({ kind: "roundEnd", end: skipped });
    expect(next.pauseReasons).toEqual(["menu"]);
  });

  it("the host's own pause carries into the next round", () => {
    const manual = { type: "setPause", reason: "manual" } as const;
    const held = run(game({}, { roundNumber: 0 }), { ...manual, paused: true });
    const next = run(skip(held), { type: "nextRound" });
    expect(next.phase.kind).toBe("turn");
    expect(next.turnTimer?.endsAt).toBeNull();
    const resumed = run(next, { ...manual, paused: false });
    expect(resumed.turnTimer?.endsAt).toBe(61_000);
  });
});

describe("Word skipped: a card still open goes back to who played it", () => {
  /** A count no fresh card has. */
  const rare = (card: CardId): HeldCard => ({
    ...toHeldCard(card),
    roundsLeft: 1,
  });
  const play = (player: string, card: CardId): ActionInput => ({
    type: "playCard",
    player,
    card,
  });
  const at = (target: string): ActionInput => ({
    type: "chooseTarget",
    target,
  });

  const ended = (state: GameState) => {
    const next = skip(state);
    expect(next.phase).toMatchObject({ kind: "roundEnd", end: skipped });
    expect(next.pauseReasons).toEqual([]);
    expect(next.countdown).toBeNull();
    expect(next.effects).toEqual([]);
    return next;
  };

  it.each<[CardId, string]>([
    ["toll", "choosingTarget"],
    ["x-ray", "choosingPosition"],
    ["banned-letter", "choosingLetter"],
  ])("a pick: %s", (card, kind) => {
    const held = card === "toll" ? rare(card) : toHeldCard(card);
    const open = run(game({ ana: [held] }), play("ana", card));
    expect(open.phase.kind).toBe(kind);
    expect(handOf(ended(open), "ana")).toEqual([held]);
  });

  it("an attack's countdown: no effect, rounds left kept", () => {
    const open = run(
      game({ ana: [rare("toll")], bruno: hand("shield") }),
      play("ana", "toll"),
      at("bruno"),
    );
    expect(open.phase.kind).toBe("reaction");
    const next = ended(open);
    expect(handOf(next, "ana")).toEqual([rare("toll")]);
    expect(handOf(next, "bruno")).toHaveLength(1);
  });

  it("an attack sent back by Reverse: to the caster, the Reverse spent", () => {
    const open = run(
      game({ ana: hand("block", "shield"), bruno: hand("reverse") }),
      play("ana", "block"),
      at("bruno"),
      { type: "playDefense", card: "reverse" },
    );
    expect(open.phase).toMatchObject({
      kind: "reaction",
      attack: { from: "bruno" },
    });
    const next = ended(open);
    expect(handOf(next, "ana").map((h) => h.card)).toEqual(["shield", "block"]);
    expect(handOf(next, "bruno")).toEqual([]);
  });

  it("a Deflect pick: to the caster, the Deflect spent", () => {
    const open = run(
      game({ ana: hand("block"), bruno: hand("deflect") }),
      play("ana", "block"),
      at("bruno"),
      { type: "playDefense", card: "deflect" },
    );
    expect(open.phase.kind).toBe("choosingRedirectTarget");
    const next = ended(open);
    expect(handOf(next, "ana")).toEqual(hand("block"));
    expect(handOf(next, "bruno")).toEqual([]);
  });

  it("a Pressure played out of turn: to its player, not the turn player", () => {
    const open = run(
      game({ bruno: hand("pressure"), ana: hand("shield") }),
      play("bruno", "pressure"),
      at("ana"),
    );
    expect(open.phase.kind).toBe("reaction");
    const next = ended(open);
    expect(handOf(next, "bruno")).toEqual(hand("pressure"));
    expect(handOf(next, "ana")).toHaveLength(1);
  });

  it("a Card Steal pick: nothing stolen", () => {
    const open = run(
      game({ ana: hand("card-steal"), bruno: hand("double", "x-ray") }),
      play("ana", "card-steal"),
      at("bruno"),
    );
    expect(open.phase.kind).toBe("choosingSteal");
    const next = ended(open);
    expect(handOf(next, "ana")).toEqual(hand("card-steal"));
    expect(handOf(next, "bruno")).toEqual(hand("double", "x-ray"));
  });

  it("a reversed Card Steal pick: to the turn player, never a second copy", () => {
    const open = run(
      game({
        ana: hand("card-steal", "double", "x-ray"),
        bruno: hand("reverse", "card-steal"),
      }),
      play("ana", "card-steal"),
      at("bruno"),
      { type: "playDefense", card: "reverse" },
    );
    expect(open.phase).toMatchObject({
      kind: "choosingSteal",
      play: { player: "bruno" },
    });
    const next = ended(open);
    expect(handOf(next, "ana")).toEqual(hand("double", "x-ray", "card-steal"));
    expect(handOf(next, "bruno")).toEqual(hand("card-steal"));
  });

  it("a Cut In guess: rounds left kept, no miss counted", () => {
    const open = run(
      game({ bruno: [rare("cut-in")] }),
      play("bruno", "cut-in"),
    );
    expect(open.phase.kind).toBe("cutInGuess");
    const next = ended(open);
    expect(handOf(next, "bruno")).toEqual([rare("cut-in")]);
    expect(next.players[1]).toMatchObject({ wrongGuesses: 0, out: false });
  });

  it("a Cut In guess from an older save: a fresh count", () => {
    const old = game({}, { phase: { kind: "cutInGuess", player: "bruno" } });
    expect(handOf(ended(old), "bruno")[0]).toEqual({
      card: "cut-in",
      faceUp: true,
      roundsLeft: config.rareExpiryRounds,
    });
  });

  it("the pause after a miss: Second Chance stays, the miss counts", () => {
    const open = run(game({ ana: hand("second-chance") }), {
      type: "callLetter",
      letter: "Z",
    });
    expect(open.phase.kind).toBe("afterMiss");
    const next = ended(open);
    expect(handOf(next, "ana")).toEqual(hand("second-chance"));
    expect(next.players[0]!.wrongLetters).toBe(1);
  });

  it("card details close, an attack's included", () => {
    const attack: Attack = {
      card: "block",
      from: "ana",
      target: "bruno",
      chain: [],
    };
    const open = run(game({}, { phase: { kind: "reaction", attack } }), {
      type: "openCardDetails",
      details: { kind: "attack" },
    });
    expect(ended(open).cardDetails).toBeNull();
  });
});

it("the same actions replay to the same game", () => {
  const play = () =>
    run(
      game({ ana: hand("block"), bruno: hand("shield") }),
      { type: "playCard", player: "ana", card: "block" },
      { type: "chooseTarget", target: "bruno" },
      { type: "skipWord" },
      { type: "nextRound" },
    );
  expect(play()).toEqual(play());
});
