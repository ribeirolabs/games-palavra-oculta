import { describe, expect, it } from "vitest";
import { makePlayer, makeRound, makeState } from "../../fixtures";
import { canPlayCard } from "../actions/playCard";
import { config } from "../config";
import { isDefense } from "../deck";
import { toHeldCard } from "../hand";
import { reduce } from "../reduce";
import { createRng, pick } from "../rng";
import type {
  ActionInput,
  ActiveEffect,
  CardDetails,
  CardId,
  GameState,
  Letter,
  Player,
} from "../types";
import { hostView, isHeldCard, publicView } from "../view";
import { hiddenCount, hiddenPositions, letterCount } from "../word";

// Unusual sequences around the played All or Nothing in the views. Real cards.
// "chocolate": c0 h1 o2 c3 o4 l5 a6 t7 e8 (9 letters: 5 hidden is over half)

const act = (state: GameState, ...inputs: ActionInput[]) =>
  inputs.reduce(
    (s, input) => reduce(s, { ...input, now: 1000, seed: 1 }),
    state,
  );
const play = (state: GameState, card: CardId, player = "ana") =>
  act(state, { type: "playCard", player, card });
const call = (state: GameState, letter: Letter) =>
  act(state, { type: "callLetter", letter });
const judge = (state: GameState, correct: boolean) =>
  act(state, { type: "judgeGuess", correct });
const xRay = (state: GameState, position: number) =>
  act(play(state, "x-ray"), { type: "choosePosition", position });

const CH = [0, 1, 3];

/** Ana's turn on "chocolate", 6 hidden, 2 points this round. */
function turn(
  hand: CardId[],
  overrides: Partial<GameState> = {},
  ana: Partial<Player> = {},
  bruno: CardId[] = [],
): GameState {
  return makeState({
    players: [
      makePlayer("ana", {
        hand: hand.map(toHeldCard),
        roundPoints: 2,
        score: 10,
        ...ana,
      }),
      makePlayer("bruno", { hand: bruno.map(toHeldCard) }),
      makePlayer("carla"),
    ],
    round: makeRound({ word: "chocolate", revealed: CH, called: ["C", "H"] }),
    nextId: 100,
    ...overrides,
  });
}

const effect = (card: CardId, id: number, slot?: number): ActiveEffect => ({
  id,
  card,
  from: "ana",
  on: "ana",
  sinceRound: 1,
  spent: false,
  ...(slot !== undefined && { slot }),
});

/** Puts a card earned or stolen during the turn at the end of the hand. */
const earn = (state: GameState, card: CardId): GameState => ({
  ...state,
  players: state.players.map((p) =>
    p.id === "ana" ? { ...p, hand: [...p.hand, toHeldCard(card)] } : p,
  ),
});

const of = (state: GameState, id = "ana") =>
  publicView(state).players.find((p) => p.id === id)!;
const betOf = (state: GameState) => of(state).waitingAllOrNothing;
const doubleOf = (state: GameState) => of(state).waitingDouble;
const closed = (state: GameState) => hostView(state).allOrNothingClosed;
const value = (state: GameState) => publicView(state).wordValue;

const betDetails: CardDetails = {
  kind: "waiting",
  owner: "ana",
  card: "all-or-nothing",
};
const openBet: ActionInput = { type: "openCardDetails", details: betDetails };

/** The well of each held card: the wells no waiting card takes, in order. */
function heldWells(state: GameState): Record<string, number> {
  const taken = [betOf(state)?.slot, doubleOf(state)?.slot];
  const free = Array.from({ length: 8 }, (_, i) => i).filter(
    (i) => !taken.includes(i),
  );
  const hand = state.players.find((p) => p.id === "ana")!.hand;
  return Object.fromEntries(hand.map((h, i) => [h.card, free[i]!]));
}

describe("the bet when the game or the round ends", () => {
  // cards.md: it lasts until the word guess or the end of the turn, and the
  // host ending the game ends the turn, as it does for Double.
  it("ending the game during a waiting bet leaves no bet on the podium", () => {
    const state = play(turn(["all-or-nothing", "double"]), "all-or-nothing");
    const podium = act(play(state, "double"), { type: "endGame" });
    expect(podium.phase.kind).toBe("podium");
    expect(doubleOf(podium)).toBeNull();
    expect(betOf(podium)).toBeNull();
  });

  it("on the podium, the details of a bet that was on don't open", () => {
    const state = play(turn(["all-or-nothing"]), "all-or-nothing");
    const podium = act(state, { type: "endGame" });
    expect(act(podium, openBet).cardDetails).toBeNull();
  });

  it("an X-Ray that completes the word ends the bet with the round", () => {
    const state = turn(["all-or-nothing", "x-ray"], {
      round: makeRound({ word: "aabb", revealed: [] }),
    });
    const almost = call(play(state, "all-or-nothing"), "A");
    expect(betOf(almost)?.closed).toBe(true);
    const over = xRay(almost, 2);
    expect(over.phase.kind).toBe("roundEnd");
    expect(betOf(over)).toBeNull();
    expect(closed(over)).toBeNull();
  });

  it("the last player's miss with a bet on ends the round with no bet or reason", () => {
    const state = turn(["all-or-nothing"], {}, { wrongGuesses: 1 });
    const alone = {
      ...state,
      players: state.players.map((p) =>
        p.id === "ana" ? p : { ...p, out: true },
      ),
    };
    const over = judge(play(alone, "all-or-nothing"), false);
    expect(over.phase.kind).toBe("roundEnd");
    expect(over.players[0]).toMatchObject({ score: 8, roundPoints: 0 });
    expect(betOf(over)).toBeNull();
    expect(closed(over)).toBeNull();
  });
});

describe("a Double and a bet together", () => {
  it.each<[CardId, CardId]>([
    ["double", "all-or-nothing"],
    ["all-or-nothing", "double"],
  ])("%s then %s: both stay where they were in the hand", (first, second) => {
    const start = turn(["double", "x-ray", "all-or-nothing"]);
    const one = play(start, first);
    expect(heldWells(one)).toEqual(
      first === "double"
        ? { "x-ray": 1, "all-or-nothing": 2 }
        : { double: 0, "x-ray": 1 },
    );
    const both = play(one, second);
    expect(doubleOf(both)).toEqual({ slot: 0, times: 2 });
    expect(betOf(both)).toEqual({ slot: 2, closed: false });
    expect(heldWells(both)).toEqual({ "x-ray": 1 });
    expect(value(both)).toBe(2 * 6 * 6);
  });

  it("a second Double earned while a bet waits joins the first, and the word is worth ×12", () => {
    const both = play(
      play(turn(["double", "all-or-nothing", "x-ray"]), "double"),
      "all-or-nothing",
    );
    const next = play(earn(both, "double"), "double");
    expect(doubleOf(next)).toEqual({ slot: 0, times: 4 });
    expect(betOf(next)).toEqual({ slot: 1, closed: false });
    expect(value(next)).toBe(2 * 6 * 12);
    const over = judge(next, true);
    expect(over.players[0]!.score).toBe(10 + 144);
  });

  it("a Double earned after a bet played from the last well waits in a fourth one, and stays there", () => {
    const bet = play(
      turn(["remove-1-letter", "extra-life", "all-or-nothing"]),
      "all-or-nothing",
    );
    const both = play(earn(bet, "double"), "double");
    expect(betOf(both)?.slot).toBe(2);
    expect(doubleOf(both)?.slot).toBe(3);
    const emptied = play(play(both, "remove-1-letter"), "extra-life");
    expect(emptied.players[0]!.hand).toEqual([]);
    expect(betOf(emptied)?.slot).toBe(2);
    expect(doubleOf(emptied)?.slot).toBe(3);
  });

  it("a missed bet leaves the Double lifted in its well after Second Chance", () => {
    const both = play(
      play(turn(["all-or-nothing", "double", "second-chance"]), "double"),
      "all-or-nothing",
    );
    const saved = play(judge(both, false), "second-chance");
    expect(saved.turn?.player).toBe("ana");
    expect(betOf(saved)).toBeNull();
    expect(doubleOf(saved)).toEqual({ slot: 1, times: 2 });
    expect(value(saved)).toBe(2 * 6 * 2);
    expect(closed(saved)).toBe("noPoints");
  });

  it("with a full hand and both waiting, a third earned card keeps every well apart", () => {
    const both = play(
      play(turn(["x-ray", "double", "all-or-nothing"]), "double"),
      "all-or-nothing",
    );
    const full = earn(earn(both, "extra-life"), "remove-1-letter");
    expect(full.players[0]!.hand).toHaveLength(3);
    expect(heldWells(full)).toEqual({
      "x-ray": 0,
      "extra-life": 3,
      "remove-1-letter": 4,
    });
  });
});

describe("the limit closing in the middle of a turn", () => {
  it("an X-Ray closes a waiting bet and drops the value, and the Double keeps counting", () => {
    const both = play(
      play(turn(["double", "all-or-nothing", "x-ray"]), "double"),
      "all-or-nothing",
    );
    const next = xRay(both, 2);
    expect(betOf(next)).toEqual({ slot: 1, closed: true });
    expect(doubleOf(next)?.slot).toBe(0);
    expect(value(next)).toBe(2 * 4 * 2);
    expect(closed(next)).toBe("half");
  });

  it("an X-Ray of a letter that appears once leaves 5 of 9 hidden and the bet on", () => {
    const next = xRay(
      play(turn(["all-or-nothing", "x-ray"]), "all-or-nothing"),
      5,
    );
    expect(betOf(next)).toEqual({ slot: 0, closed: false });
    expect(closed(next)).toBe("active");
    expect(value(next)).toBe(2 * 5 * 3);
  });

  it("an X-Ray closes it in the hand too, even with the points it scored", () => {
    const next = xRay(
      turn(["all-or-nothing", "x-ray"], {}, { roundPoints: 0 }),
      2,
    );
    expect(next.players[0]!.roundPoints).toBe(2);
    expect(closed(next)).toBe("half");
    expect(hostView(next).playable).not.toContain("all-or-nothing");
  });

  it.each<CardId>(["remove-1-letter", "remove-3-letters"])(
    "%s reveals nothing, so the bet stays on",
    (card) => {
      const next = play(
        play(turn(["all-or-nothing", card]), "all-or-nothing"),
        card,
      );
      expect(betOf(next)).toEqual({ slot: 0, closed: false });
      expect(value(next)).toBe(2 * 6 * 3);
    },
  );

  it("an accented letter closes it", () => {
    // "pão de queijo": P, D, Q, U, I shown leave 6 of 11; A shows the Ã.
    const state = turn(["all-or-nothing"], {
      round: makeRound({ word: "pão de queijo", revealed: [0, 4, 7, 8, 10] }),
    });
    const bet = play(state, "all-or-nothing");
    expect(betOf(bet)?.closed).toBe(false);
    expect(betOf(call(bet, "A"))?.closed).toBe(true);
  });

  it("a cursed letter with no points still closes it", () => {
    const state = turn(["all-or-nothing"], { effects: [effect("curse", 50)] });
    const next = call(play(state, "all-or-nothing"), "O");
    expect(next.players[0]!.score).toBe(10);
    expect(betOf(next)?.closed).toBe(true);
  });

  it("a miss with a closed bet and Second Chance wipes nothing, and half still closes the next one", () => {
    const shut = call(
      play(turn(["all-or-nothing", "second-chance"]), "all-or-nothing"),
      "O",
    );
    const missed = judge(shut, false);
    expect(missed.phase.kind).toBe("afterMiss");
    expect(betOf(missed)).toBeNull();
    const saved = play(missed, "second-chance");
    expect(saved.players[0]).toMatchObject({ roundPoints: 4, score: 12 });
    expect(closed(saved)).toBe("half");
  });

  it("a wrong letter saved by Second Chance keeps the bet in its well through the pause", () => {
    const state = turn(["second-chance", "all-or-nothing"]);
    const missed = call(play(state, "all-or-nothing"), "Z");
    expect(missed.phase.kind).toBe("afterMiss");
    expect(betOf(missed)).toEqual({ slot: 1, closed: false });
    const saved = play(missed, "second-chance");
    expect(betOf(saved)).toEqual({ slot: 1, closed: false });
    expect(closed(saved)).toBe("active");
  });
});

describe("a Cut In during a waiting bet", () => {
  const cut = () =>
    play(
      play(turn(["all-or-nothing"], {}, {}, ["cut-in"]), "all-or-nothing"),
      "cut-in",
      "bruno",
    );

  it("a miss wipes nobody's points and gives the turn player their triple back", () => {
    expect(value(cut())).toBe(2 * 6);
    const next = judge(cut(), false);
    expect(next.turn?.player).toBe("ana");
    expect(next.players[0]).toMatchObject({ score: 10, roundPoints: 2 });
    expect(betOf(next)).toEqual({ slot: 0, closed: false });
    expect(value(next)).toBe(2 * 6 * 3);
  });

  it("a hit scores normally for the cutter and ends the bet", () => {
    const next = judge(cut(), true);
    expect(next.phase.kind).toBe("roundEnd");
    expect(next.players[1]!.score).toBe(12);
    expect(next.players[0]!.score).toBe(10);
    expect(betOf(next)).toBeNull();
  });

  it("the cutter leaving in the middle keeps the bet on", () => {
    const next = act(cut(), { type: "playerLeaves", player: "bruno" });
    expect(next.phase.kind).toBe("turn");
    expect(betOf(next)).toEqual({ slot: 0, closed: false });
    expect(value(next)).toBe(2 * 6 * 3);
  });

  it("the bet's owner leaving in the middle ends the bet, the guess and the reason follows the new turn player", () => {
    const next = act(cut(), { type: "playerLeaves", player: "ana" });
    expect(next.phase.kind).toBe("turn");
    expect(next.turn?.player).toBe("bruno");
    expect(next.effects).toEqual([]);
    expect(closed(next)).toBe("noPoints");
  });
});

describe("the bet's open details", () => {
  it("another player leaving closes them, keeps the bet and lets the time run", () => {
    const state = play(turn(["all-or-nothing"]), "all-or-nothing");
    const next = act(act(state, openBet), {
      type: "playerLeaves",
      player: "carla",
    });
    expect(next.cardDetails).toBeNull();
    expect(next.pauseReasons).not.toContain("cardDetails");
    expect(betOf(next)).toEqual({ slot: 0, closed: false });
  });

  it("they hold the pause after a miss until they close, then declining ends the bet", () => {
    const state = turn(["all-or-nothing", "second-chance"]);
    const missed = call(play(state, "all-or-nothing"), "Z");
    const open = act(missed, openBet);
    expect(open.cardDetails).toEqual(betDetails);
    expect(act(open, { type: "declineAfterMiss" })).toBe(open);
    const next = act(
      open,
      { type: "closeCardDetails" },
      { type: "declineAfterMiss" },
    );
    expect(next.turn?.player).toBe("bruno");
    expect(betOf(next)).toBeNull();
    expect(next.pauseReasons).toEqual([]);
  });

  it("nobody opens another player's bet as theirs", () => {
    const state = play(turn(["all-or-nothing"]), "all-or-nothing");
    const wrong: CardDetails = { ...betDetails, owner: "bruno" };
    expect(act(state, { type: "openCardDetails", details: wrong })).toBe(state);
  });

  describe("rounds left", () => {
    /** Ana's hand with one held All or Nothing that has 1 round left. */
    const oneLeft = (state: GameState): GameState => ({
      ...state,
      players: state.players.map((p) => ({
        ...p,
        hand: p.hand.map((h) =>
          h.card === "all-or-nothing" ? { ...h, roundsLeft: 1 } : h,
        ),
      })),
    });
    const shown = (state: GameState, details: CardDetails) =>
      publicView(act(state, { type: "openCardDetails", details })).cardDetails
        ?.card;
    const bet = (roundsLeft: number | null) => ({
      faceDown: false,
      card: "all-or-nothing",
      roundsLeft,
    });
    const held = (index: number): CardDetails => ({
      kind: "hand",
      owner: "ana",
      index,
    });

    it("a held All or Nothing shows its own, and none once played", () => {
      const state = oneLeft(turn(["x-ray", "all-or-nothing"]));
      expect(shown(state, held(1))).toEqual(bet(1));
      expect(shown(play(state, "all-or-nothing"), betDetails)).toEqual(
        bet(null),
      );
    });

    it("a second copy held while a bet is on shows its own, and switching between them keeps both right", () => {
      const played = play(turn(["all-or-nothing", "x-ray"]), "all-or-nothing");
      const state = oneLeft(earn(played, "all-or-nothing"));
      expect(shown(state, held(1))).toEqual(bet(1));
      const onBet = act(state, openBet);
      expect(publicView(onBet).cardDetails?.card).toEqual(bet(null));
      expect(shown(onBet, held(1))).toEqual(bet(1));
      expect(shown(act(onBet, { type: "closeCardDetails" }), held(1))).toEqual(
        bet(1),
      );
      // Looking never touches the held copy or the bet.
      expect(onBet.players).toEqual(state.players);
      expect(onBet.effects).toEqual(state.effects);
    });

    it("a copy waiting for a full-hand choice still shows all its rounds", () => {
      const state: GameState = {
        ...play(turn(["all-or-nothing"]), "all-or-nothing"),
        pendingCards: [
          { id: 90, player: "ana", card: "all-or-nothing", source: "streak" },
        ],
      };
      expect(shown(state, { kind: "pending", id: 90 })).toEqual(
        bet(config.rareExpiryRounds),
      );
      expect(shown(state, betDetails)).toEqual(bet(null));
    });

    it("a Double shows none, held or played, also beside a bet", () => {
      const double = { faceDown: false, card: "double", roundsLeft: null };
      const state = play(turn(["all-or-nothing", "double"]), "all-or-nothing");
      expect(shown(state, held(0))).toEqual(double);
      expect(
        shown(play(state, "double"), { kind: "waiting", owner: "ana" }),
      ).toEqual(double);
    });

    it("an old save with details already open shows the right card", () => {
      const state = oneLeft(
        turn(["all-or-nothing"], {
          effects: [effect("all-or-nothing", 50), effect("double", 51)],
        }),
      );
      const saved = (cardDetails: CardDetails) =>
        publicView({ ...state, cardDetails }).cardDetails?.card;
      // Before kinds, a hand card; before the bet, "waiting" was the Double.
      expect(saved({ owner: "ana", index: 0 })).toEqual(bet(1));
      expect(saved({ kind: "waiting", owner: "ana" })).toEqual({
        faceDown: false,
        card: "double",
        roundsLeft: null,
      });
      expect(saved(betDetails)).toEqual(bet(null));
    });
  });
});

describe("a game saved before slots", () => {
  it("a Double played beside an old bet goes around it", () => {
    const state = turn(["double", "x-ray"], {
      effects: [effect("all-or-nothing", 50)],
    });
    const next = play(state, "double");
    expect(betOf(next)?.slot).toBe(0);
    expect(doubleOf(next)?.slot).toBe(1);
    expect(heldWells(next)).toEqual({ "x-ray": 2 });
  });

  it("an old bet and Double keep apart when a second Double lands", () => {
    const state = turn(["double"], {
      effects: [effect("all-or-nothing", 50), effect("double", 51)],
    });
    const next = play(state, "double");
    expect(doubleOf(next)).toEqual({ slot: 0, times: 4 });
    expect(betOf(next)?.slot).toBe(1);
  });
});

describe("undo", () => {
  it("going back to before the closing letter opens the bet again, and the same letter closes it again", () => {
    const bet = play(turn(["all-or-nothing"]), "all-or-nothing");
    const before = structuredClone(bet);
    const shut = call(bet, "O");
    expect(betOf(shut)?.closed).toBe(true);
    // Nothing was written into the saved state.
    expect(bet).toEqual(before);
    expect(betOf(before)?.closed).toBe(false);
    expect(call(before, "O")).toEqual(shut);
  });
});

// --- Any sequence ---

const deckCards: CardId[] = [
  "all-or-nothing",
  "double",
  "x-ray",
  "second-chance",
  "extra-life",
  "remove-1-letter",
  "remove-3-letters",
  "card-steal",
  "curse",
  "block",
  "pressure",
  "banned-letter",
  "cut-in",
  "shield",
];
const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("") as Letter[];

/** A move that fits the phase; the engine may still refuse it. */
function move(state: GameState, rng: () => number): ActionInput {
  const { phase } = state;
  const ids = state.players.map((p) => p.id);
  const someone = pick(rng, ids);
  const waiting = state.pendingCards[0];
  // A streak card shown with room in the hand only has Continuar.
  if (waiting && isHeldCard(waiting, state.players))
    return {
      type: "resolveIncomingCard",
      pending: waiting.id,
      discard: state.players.find((p) => p.id === waiting.player)!.hand.length,
    };
  if (waiting)
    return {
      type: "resolveIncomingCard",
      pending: waiting.id,
      discard: pick(rng, ["new", 0, 1, 2] as const),
    };
  if (state.cardDetails) return { type: "closeCardDetails" };
  switch (phase.kind) {
    case "choosingTarget":
      return { type: "chooseTarget", target: someone };
    case "choosingPosition":
      return {
        type: "choosePosition",
        position: pick(
          rng,
          hiddenPositions(state.round!.word, state.round!.revealed),
        ),
      };
    case "choosingLetter":
      return { type: "chooseLetter", letter: pick(rng, alphabet) };
    case "choosingSteal":
      return {
        type: "chooseSteal",
        from: someone,
        card: pick(rng, deckCards),
      };
    case "reaction":
      return { type: "letAttackThrough" };
    case "afterMiss":
      return rng() < 0.7
        ? { type: "playCard", player: phase.player, card: "second-chance" }
        : { type: "declineAfterMiss" };
    case "cutInGuess":
      return { type: "judgeGuess", correct: rng() < 0.1 };
    case "roundEnd":
      return { type: "nextRound" };
    default: {
      const roll = rng();
      if (roll < 0.5) {
        const player = rng() < 0.8 ? state.turn!.player : someone;
        const hand = state.players.find((p) => p.id === player)!.hand;
        if (hand.length > 0)
          return { type: "playCard", player, card: pick(rng, hand).card };
      }
      if (roll < 0.85)
        return { type: "callLetter", letter: pick(rng, alphabet) };
      if (roll < 0.93) return { type: "judgeGuess", correct: rng() < 0.2 };
      if (roll < 0.96) return openBet;
      return { type: "passTurn" };
    }
  }
}

/** What must hold in every state, whatever led there. */
function check(state: GameState) {
  const view = hostView(state);
  const { round, turn: now } = state;
  const half =
    !round ||
    hiddenCount(round.word, round.revealed) * 2 <= letterCount(round.word);
  for (const p of view.players) {
    const { waitingAllOrNothing: bet, waitingDouble: double } = p;
    if (bet) {
      expect(p.id).toBe(now?.player);
      expect(bet.closed).toBe(half);
      expect(bet.slot).not.toBe(double?.slot);
    }
    const hand = state.players.find((q) => q.id === p.id)!.hand;
    expect(hand.length).toBeLessThanOrEqual(config.handSize);
    const plain = hand.map((h) => h.card).filter((c) => !isDefense(c));
    expect(new Set(plain).size).toBe(plain.length);
  }
  if (!now) expect(view.allOrNothingClosed).toBeNull();
  if (now && state.phase.kind === "turn") {
    const player = view.players.find((p) => p.id === now.player)!;
    expect(player.out).toBe(false);
    const bet = player.waitingAllOrNothing;
    expect(view.wordValue).toBe(
      2 *
        hiddenCount(round!.word, round!.revealed) *
        (player.waitingDouble?.times ?? 1) *
        (bet && !bet.closed ? 3 : 1),
    );
    // The reason and Jogar never disagree.
    const free = { ...state, pendingCards: [], cardDetails: null };
    const holds = state.players
      .find((p) => p.id === now.player)!
      .hand.some((h) => h.card === "all-or-nothing");
    if (holds)
      expect(canPlayCard(free, now.player, "all-or-nothing")).toBe(
        view.allOrNothingClosed === null,
      );
  }
}

describe("any sequence of moves", () => {
  it("the bet, its reason, its well and the word value always agree, and a replay gives the same game", () => {
    let bets = 0;
    let shut = 0;
    let withDouble = 0;
    // More games since a streak card waits for Continuar, which takes a step,
    // and since a steal with one card to take, with no pick, changed the walks.
    for (let seed = 1; seed <= 300; seed++) {
      const rng = createRng(seed, "all-or-nothing-views");
      const deal = () => {
        const left = [...deckCards];
        return Array.from({ length: 3 }, () => {
          const card = pick(rng, left);
          left.splice(left.indexOf(card), 1);
          return toHeldCard(card);
        });
      };
      const start = makeState({
        players: ["ana", "bruno", "carla"].map((id) =>
          makePlayer(id, { hand: deal(), roundPoints: 1, score: 10 }),
        ),
        round: makeRound({ word: "pão de queijo", prizePosition: 4 }),
        settings: {
          ...makeState().settings,
          gameEnd: { kind: "endless" },
          maxWrongGuesses: 4,
        },
        nextId: 100,
      });
      let state = start;
      const log: { input: ActionInput; now: number }[] = [];
      for (let step = 0; step < 60; step++) {
        const input = move(state, rng);
        const now = 1000 + step * 7000;
        const before = state;
        state = reduce(state, { ...input, now, seed: seed + step });
        log.push({ input, now });
        check(state);
        const was = before.turn && of(before, before.turn.player);
        const is = was && of(state, was.id);
        // A lifted card never moves sideways.
        if (was?.waitingDouble && is?.waitingDouble)
          expect(is.waitingDouble.slot).toBe(was.waitingDouble.slot);
        if (was?.waitingAllOrNothing && is?.waitingAllOrNothing) {
          expect(is.waitingAllOrNothing.slot).toBe(
            was.waitingAllOrNothing.slot,
          );
          if (is.waitingAllOrNothing.closed) shut++;
          if (is.waitingDouble) withDouble++;
          bets++;
        }
      }
      const replay = log.reduce(
        (s, { input, now }, step) =>
          reduce(s, { ...input, now, seed: seed + step }),
        start,
      );
      expect(replay).toEqual(state);
    }
    // The walk really got there.
    expect(bets).toBeGreaterThan(50);
    expect(shut).toBeGreaterThan(5);
    expect(withDouble).toBeGreaterThan(5);
  }, 30_000);
});
