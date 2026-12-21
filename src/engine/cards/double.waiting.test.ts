import { describe, expect, it } from "vitest";
import { continueHeldCards } from "../../fixtures/fix-streak-card-dismiss";
import { makePlayer, makeRound, makeState } from "../../fixtures";
import { toHeldCard } from "../hand";
import { reduce } from "../reduce";
import type {
  ActionInput,
  ActiveEffect,
  CardId,
  GameState,
  HeldCard,
  Letter,
  Player,
} from "../types";
import { publicView } from "../view";

// Where an active Double came from, and the events when it is played or ends.
// "pão de queijo": p0 ã1 o2 _3 d4 e5 _6 q7 u8 e9 i10 j11 o12

const act = (state: GameState, ...inputs: ActionInput[]) =>
  inputs.reduce(
    (s, input) => reduce(s, { ...input, now: 1000, seed: 1 }),
    state,
  );

const call = (state: GameState, letter: Letter) =>
  act(state, { type: "callLetter", letter });

const judge = (state: GameState, correct: boolean) =>
  act(state, { type: "judgeGuess", correct });

const play = (state: GameState, card: CardId) =>
  act(state, { type: "playCard", player: "ana", card });

const xRay = (state: GameState, position: number) =>
  act(play(state, "x-ray"), { type: "choosePosition", position });

const up = (card: CardId): HeldCard => ({ ...toHeldCard(card), faceUp: true });

/** A Double waiting on ana, played from `slot`. */
const double = (slot = 0, id = 50): ActiveEffect => ({
  id,
  card: "double",
  from: "ana",
  on: "ana",
  sinceRound: 1,
  spent: false,
  slot,
});

/** Ana to play with a Double waiting in slot 1, holding `hand`. */
const waiting = (
  hand: CardId[] = [],
  overrides: Partial<GameState> = {},
  ana: Partial<Player> = {},
): GameState =>
  makeState({
    players: [
      makePlayer("ana", { hand: hand.map(toHeldCard), ...ana }),
      makePlayer("bruno"),
      makePlayer("carla"),
    ],
    effects: [double(1)],
    ...overrides,
  });

const doubles = (state: GameState) =>
  state.effects.filter((e) => e.card === "double");

const ofAna = (state: GameState) =>
  publicView(state).players.find((p) => p.id === "ana")?.waitingDouble;

const handOfAna = (state: GameState) =>
  state.players.find((p) => p.id === "ana")!.hand.map((h) => h.card);

const kinds = (state: GameState) => state.events.map((e) => e.kind);

const ended = (state: GameState) =>
  state.events.filter((e) => e.kind === "doubleEnded");

const lost = [
  expect.objectContaining({
    kind: "doubleEnded",
    player: "ana",
    scored: false,
  }) as unknown,
];

describe("playing Double", () => {
  it("stores the slot it was played from and says so once", () => {
    const state = waiting(["block", "double", "x-ray"], { effects: [] });
    const next = play(state, "double");
    expect(doubles(next)).toEqual([expect.objectContaining({ slot: 1 })]);
    expect(next.events).toEqual([
      expect.objectContaining({ kind: "doublePlayed", player: "ana" }),
    ]);
    expect(next.nextId).toBeGreaterThan(next.events[0]!.id);
    expect(ofAna(next)).toEqual({ slot: 1, times: 2 });
  });

  it("a second Double makes ×4 and keeps the first one's slot", () => {
    const next = play(waiting(["double"]), "double");
    expect(kinds(next)).toEqual(["doublePlayed"]);
    expect(ofAna(next)).toEqual({ slot: 1, times: 4 });
  });

  it("a Double stolen while one waits leaves at most three cards in all", () => {
    const state = waiting(["block", "double", "card-steal"], {
      effects: [],
    });
    state.players[1]!.hand = [up("double")];
    const next = act(
      play(play(state, "double"), "card-steal"),
      { type: "chooseTarget", target: "bruno" },
      { type: "chooseSteal", from: "bruno", card: "double" },
    );
    expect(handOfAna(next)).toEqual(["block", "double"]);
    expect(doubles(next)).toHaveLength(1);
    expect(next.pendingCards).toEqual([]);
    expect(ofAna(next)).toEqual({ slot: 1, times: 2 });
  });

  it("reading the word's value adds no event", () => {
    const state = waiting();
    const view = publicView(state);
    expect(view.wordValue).toBe(44);
    expect(view.events).toEqual([]);
    expect(state.events).toEqual([]);
    expect(doubles(state)).toHaveLength(1);
  });

  it("the last card is Double after playing it, and none after a letter", () => {
    const played = play(waiting(["double"]), "double");
    expect(publicView(played).lastCard).toBe("double");
    expect(publicView(call(played, "E")).lastCard).toBeNull();
  });
});

describe("a word guess or the turn's end ends it", () => {
  it("a right guess ends it scored, before the round ends", () => {
    const next = judge(waiting(), true);
    expect(kinds(next).slice(0, 2)).toEqual(["doubleEnded", "roundEnded"]);
    expect(next.events[0]).toMatchObject({ player: "ana", scored: true });
    expect(ended(next)).toHaveLength(1);
  });

  it("a wrong guess ends it once, not scored", () => {
    const next = judge(waiting(), false);
    expect(next.turn?.player).toBe("bruno");
    expect(ended(next)).toEqual(lost);
  });

  it("a wrong guess that ends the round ends it first, not scored", () => {
    const state = waiting([], {}, { wrongGuesses: 1 });
    for (const p of state.players.slice(1)) p.out = true;
    const next = judge(state, false);
    expect(kinds(next)).toEqual(["doubleEnded", "roundEnded"]);
    expect(ended(next)).toEqual(lost);
  });

  it.each([
    ["one", [double()]],
    ["two", [double(), double(1, 51)]],
  ])("a passed turn ends %s waiting once, not scored", (_, effects) => {
    const next = act(waiting([], { effects }), { type: "passTurn" });
    expect(next.turn?.player).toBe("bruno");
    expect(ended(next)).toEqual(lost);
    expect(doubles(next)).toEqual([]);
  });

  it("a wrong guess loses Double once, even when Block skips the next player", () => {
    const block: ActiveEffect = { ...double(), id: 60, card: "block" };
    const next = judge(
      waiting([], { effects: [double(1), { ...block, on: "bruno" }] }),
      false,
    );
    expect(next.turn?.player).toBe("carla");
    expect(ended(next)).toEqual(lost);
  });

  it.each<[string, (state: GameState) => GameState]>([
    ["letter", (state) => call(state, "Z")],
    ["guess", (state) => judge(state, false)],
  ])("declining Second Chance after a wrong %s loses Double", (_, miss) => {
    const missed = miss(waiting(["second-chance"]));
    expect(missed.phase.kind).toBe("afterMiss");
    expect(ended(missed)).toEqual([]);
    expect(ofAna(missed)).toEqual({ slot: 1, times: 2 });
    const declined = act(missed, { type: "declineAfterMiss" });
    expect(declined.turn?.player).toBe("bruno");
    expect(ended(declined)).toEqual(lost);
    expect(doubles(declined)).toEqual([]);
  });

  it("a passed turn or a guess with none waiting says nothing", () => {
    const none = waiting([], { effects: [] });
    expect(act(none, { type: "passTurn" }).events).toEqual([]);
    expect(ended(judge(none, false))).toEqual([]);
    expect(ended(judge(none, true))).toEqual([]);
  });

  it("the turn player leaving takes it without an event", () => {
    const next = act(waiting(), { type: "playerLeaves", player: "ana" });
    expect(next.turn?.player).toBe("bruno");
    expect(ended(next)).toEqual([]);
    expect(doubles(next)).toEqual([]);
  });

  it("an X-Ray that scores nothing and ends the round drops it without an event", () => {
    const state = waiting(["x-ray"], {
      round: makeRound({ revealed: [1, 2, 4, 5, 7, 8, 9, 10, 11, 12] }),
    });
    const next = xRay(state, 0);
    expect(next.phase.kind).toBe("roundEnd");
    expect(ended(next)).toEqual([]);
    expect(doubles(next)).toEqual([]);
  });
});

describe("letters and X-Ray send no event", () => {
  const curse: ActiveEffect = { ...double(), id: 60, card: "curse" };

  it.each<[string, GameState]>([
    ["a right letter", call(waiting(), "E")],
    [
      "a cursed letter",
      call(waiting([], { effects: [double(1), curse] }), "E"),
    ],
    ["an X-Ray that scores", xRay(waiting(["x-ray"]), 5)],
  ])("%s keeps it", (_, next) => {
    expect(next.events).not.toEqual([]);
    expect(ended(next)).toEqual([]);
    expect(ofAna(next)).toEqual({ slot: 1, times: 2 });
  });

  it("a wrong letter that ends the turn loses it", () => {
    const next = call(waiting(), "Z");
    expect(kinds(next)).toEqual(["letterMissed"]);
    expect(ofAna(next)).toBeNull();
  });

  it("a letter that completes the word is doubled", () => {
    const state = waiting([], {
      round: makeRound({ revealed: [0, 1, 2, 4, 7, 8, 10, 11, 12] }),
    });
    const next = call(state, "E");
    expect(next.players[0]!.score).toBe(4);
    expect(kinds(next)).toEqual(["letterRevealed", "roundEnded"]);
    expect(ofAna(next)).toBeNull();
  });

  it("an X-Ray that scores nothing leaves it as it was", () => {
    const next = xRay(waiting(["x-ray"]), 0);
    expect(ended(next)).toEqual([]);
    expect(ofAna(next)).toEqual({ slot: 1, times: 2 });
  });

  it("a cursed letter on the star keeps it, scores 0 and still gives the card", () => {
    const state = waiting([], {
      round: makeRound({ prizePosition: 0 }),
      effects: [double(), curse],
    });
    const next = call(state, "P");
    expect(ofAna(next)).toEqual({ slot: 0, times: 2 });
    expect(next.players[0]!.score).toBe(0);
    expect(next.events).toContainEqual(
      expect.objectContaining({ kind: "cardEarned", source: "prize" }),
    );
    expect(handOfAna(continueHeldCards(next))).toHaveLength(1);
  });

  it("Second Chance after a wrong letter keeps its slot", () => {
    const saved = play(call(waiting(["second-chance"]), "Z"), "second-chance");
    expect(ended(saved)).toEqual([]);
    expect(ofAna(saved)).toEqual({ slot: 1, times: 2 });
  });
});

describe("Banned Letter leaves it waiting", () => {
  it("the play names its place among the held cards, and the ban has one event", () => {
    const open = play(waiting(["x-ray", "banned-letter"]), "banned-letter");
    expect(open.events).toMatchObject([
      { kind: "cardPlayed", card: "banned-letter", index: 1 },
    ]);
    const next = act(open, { type: "chooseLetter", letter: "B" });
    expect(kinds(next)).toEqual(["letterBanned"]);
    expect(ofAna(next)).toEqual({ slot: 1, times: 2 });
  });
});

describe("an attack sent back by Reverse leaves it waiting", () => {
  /** Ana attacks bruno, who reverses. */
  const reversed = (card: CardId, hand: CardId[] = []) => {
    const state = waiting([card, ...hand]);
    state.players[1]!.hand = [toHeldCard("reverse"), up("curse")];
    return act(
      play(state, card),
      { type: "chooseTarget", target: "bruno" },
      { type: "playDefense", card: "reverse" },
    );
  };

  it("Block", () => {
    const next = reversed("block");
    expect(publicView(next).players[0]!.blocked).toBe(true);
    expect(ended(next)).toEqual([]);
    expect(ofAna(next)).toEqual({ slot: 1, times: 2 });
  });

  it("Card Steal, which can't take it", () => {
    const open = reversed("card-steal", ["x-ray"]);
    expect(open.phase.kind).toBe("choosingSteal");
    const take = (card: CardId) =>
      act(open, { type: "chooseSteal", from: "ana", card });
    expect(take("double")).toBe(open);
    const next = take("x-ray");
    expect(handOfAna(next)).toEqual([]);
    expect(ofAna(next)).toEqual({ slot: 1, times: 2 });
  });
});
