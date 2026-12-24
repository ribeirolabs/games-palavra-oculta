import { describe, expect, it } from "vitest";
import { config } from "../config";
import {
  cardWait,
  makePlayer,
  makeRound,
  makeState,
  sampleSettings,
} from "../../fixtures";
import { restore } from "../../storage/history";
import { toHeldCard } from "../hand";
import { reduce } from "../reduce";
import { createRng, pick } from "../rng";
import { startTimer, timeLeft } from "../timer";
import type {
  ActionInput,
  CardId,
  GameState,
  Letter,
  PauseReason,
  Player,
  PlayerId,
} from "../types";
import { hostView } from "../view";
import { hiddenCount, hiddenPositions, letterCount } from "../word";

// Odd sequences around the bet's events and the wait after a wipe. The numbers
// come from the plan, not from the engine's constants.
const NOW = 1000;
const TURN = sampleSettings.turnSeconds * 1000;
const WAIT = 1800;
const WAIT_WITH_DOUBLE = 2150;
const PRESSED = 5000;
const PAUSE = 5000;
const { wrongLetterSceneMs: SCENE } = config;

const at = (state: GameState, now: number, ...inputs: ActionInput[]) =>
  inputs.reduce((s, input) => reduce(s, { ...input, now, seed: 1 }), state);
const act = (state: GameState, ...inputs: ActionInput[]) =>
  at(state, NOW, ...inputs);
const play = (card: CardId, player = "ana"): ActionInput => ({
  type: "playCard",
  player,
  card,
});
const bet = play("all-or-nothing");
const double = play("double");
const saved = play("second-chance");
const right: ActionInput = { type: "judgeGuess", correct: true };
const miss: ActionInput = { type: "judgeGuess", correct: false };
const pass: ActionInput = { type: "passTurn" };
const decline: ActionInput = { type: "declineAfterMiss" };
const call = (letter: Letter): ActionInput => ({ type: "callLetter", letter });
const target = (id: PlayerId): ActionInput => ({
  type: "chooseTarget",
  target: id,
});
const leaves = (player: PlayerId): ActionInput => ({
  type: "playerLeaves",
  player,
});
const pause = (reason: PauseReason, paused: boolean): ActionInput => ({
  type: "setPause",
  reason,
  paused,
});
const waiting = (card: CardId, on: PlayerId, id = 90, from = "carla") => ({
  id,
  card,
  from,
  on,
  sinceRound: 1,
  spent: false,
});

/**
 * Ana's turn on "jabuticaba", 6 of 10 hidden, 4 points this round and 40
 * seconds left at `NOW`.
 */
function turn(
  hand: CardId[] = [],
  {
    ana,
    bruno,
    carla,
    ...overrides
  }: Partial<
    GameState & Record<"ana" | "bruno" | "carla", Partial<Player>>
  > = {},
): GameState {
  return startTimer(
    makeState({
      players: [
        makePlayer("ana", {
          hand: (["all-or-nothing", ...hand] as CardId[]).map(toHeldCard),
          score: 30,
          roundPoints: 4,
          ...ana,
        }),
        makePlayer("bruno", bruno),
        makePlayer("carla", carla),
      ],
      round: makeRound({ word: "jabuticaba", revealed: [0, 2, 6, 8] }),
      nextId: 100,
      ...overrides,
    }),
    "turnTimer",
    { kind: "turn", owner: "ana", durationMs: TURN },
    NOW - 20000,
  );
}

const give = (state: GameState, ...cards: CardId[]): GameState => ({
  ...state,
  players: state.players.map((p) =>
    p.id === "ana" ? { ...p, hand: [...p.hand, ...cards.map(toHeldCard)] } : p,
  ),
});
const player = (state: GameState, id = "ana") =>
  state.players.find((p) => p.id === id)!;
/** Only the two cards' own events, in order. */
const said = (state: GameState) =>
  state.events.flatMap((e) =>
    e.kind === "allOrNothingPlayed"
      ? ["played"]
      : e.kind === "allOrNothingEnded"
        ? [e.outcome]
        : e.kind === "doubleEnded"
          ? [e.scored ? "double scored" : "double lost"]
          : [],
  );

describe("Second Chance around the wait", () => {
  it.each([
    ["during the wait", NOW + 500],
    ["at zero, long after it", NOW + 60000],
  ])(
    "refused %s, it loses only the Doubles and the next turn starts at once",
    (_, when) => {
      const two = give(act(turn(["double"]), double), "double");
      const missed = act(give(act(two, double), "second-chance"), bet, miss);
      expect(said(missed)).toEqual(["wiped"]);
      const next = at(missed, when, decline);
      expect(said(next)).toEqual(["double lost"]);
      expect(next.turnTimer).toMatchObject({
        owner: "bruno",
        endsAt: when + TURN,
      });
      expect(next.countdown).toBeNull();
    },
  );

  it("played at zero, long after the wait, it gives back only the time the turn had", () => {
    const missed = act(turn(["second-chance"]), bet, miss);
    const next = at(missed, NOW + 60000, saved);
    expect(said(next)).toEqual([]);
    expect(next.turnTimer?.endsAt).toBe(
      NOW + 60000 + 40000 + cardWait("secondChance"),
    );
  });

  it("a second miss in the saved turn wipes nothing and waits for nothing, even with a Double lost", () => {
    const kept = act(
      turn(["double", "second-chance"], {
        settings: { ...sampleSettings, maxWrongGuesses: 5 },
      }),
      double,
      bet,
      miss,
      saved,
    );
    const next = act(kept, miss);
    expect(said(next)).toEqual(["double lost"]);
    expect(next.turnTimer?.endsAt).toBe(NOW + TURN);
  });

  it("a second bet in the saved turn is played and wiped on its own, with its own wait", () => {
    const kept = act(
      turn(["second-chance"], {
        settings: { ...sampleSettings, maxWrongGuesses: 5 },
      }),
      bet,
      miss,
      saved,
    );
    // Both Bs hidden again, so calling B still leaves 6 of 10.
    const earned = {
      ...give(kept, "all-or-nothing"),
      round: makeRound({ word: "jabuticaba", revealed: [0, 6] }),
    };
    // The wipe left no point to bet, until B earns two.
    expect(act(earned, bet)).toBe(earned);
    const again = act(earned, call("B"), bet);
    expect(said(again)).toEqual(["played"]);
    const next = act(again, miss);
    expect(said(next)).toEqual(["wiped"]);
    expect(next.turnTimer?.endsAt).toBe(NOW + WAIT + TURN);
    expect(player(next).score).toBe(30 - 4);
  });

  it("a wrong letter saved first, then a miss: one end, and the wait comes only with the miss", () => {
    const letter = act(turn(["second-chance"]), bet, call("Z"));
    expect(letter.countdown?.endsAt).toBe(NOW + SCENE + PAUSE);
    const next = act(letter, saved, miss);
    expect(said(next)).toEqual(["wiped"]);
    expect(next.turnTimer?.endsAt).toBe(NOW + WAIT + TURN);
  });

  it("the host's pause during the wait stops its full 5 seconds, and it resumes with no wait", () => {
    const missed = act(turn(["double", "second-chance"]), double, bet, miss);
    const held = at(missed, NOW + 500, pause("menu", true));
    expect(held.countdown).toMatchObject({ endsAt: null, remainingMs: PAUSE });
    // Neither card choice works while held.
    expect(at(held, NOW + 600, saved)).toBe(held);
    expect(at(held, NOW + 600, decline)).toBe(held);
    const on = at(held, 20000, pause("menu", false));
    expect(on.countdown?.endsAt).toBe(20000 + PAUSE);
    expect(on.turnTimer).toMatchObject({ endsAt: null, remainingMs: 40000 });
  });

  it("the bettor leaving during the wait ends no card aloud and starts a full turn", () => {
    const missed = act(turn(["double", "second-chance"]), double, bet, miss);
    const next = at(missed, NOW + 500, leaves("ana"));
    expect(said(next)).toEqual([]);
    expect(next.effects).toEqual([]);
    expect(next.countdown).toBeNull();
    expect(next.turnTimer).toMatchObject({
      owner: "bruno",
      endsAt: NOW + 500 + TURN,
    });
  });
});

describe("the next player during the wait", () => {
  const wiped = (cards: Partial<Record<"bruno" | "carla", CardId[]>> = {}) =>
    act(
      turn([], {
        bruno: { hand: (cards.bruno ?? []).map(toHeldCard) },
        carla: { hand: (cards.carla ?? []).map(toHeldCard) },
      }),
      bet,
      miss,
    );

  it("can't be passed over: the clock is full, not at zero", () => {
    const next = wiped();
    expect(at(next, NOW + 500, pass)).toBe(next);
    const last = NOW + WAIT + TURN;
    expect(at(next, last - 1, pass)).toBe(next);
    expect(at(next, last, pass).turn?.player).toBe("carla");
  });

  it("a right letter keeps the time at its full length", () => {
    const next = at(wiped(), NOW + 500, call("T"));
    expect(next.turnTimer?.endsAt).toBe(NOW + 500 + TURN);
  });

  it("a Pressure landing on them leaves 5 seconds, never the wipe's wait on top", () => {
    const next = at(
      wiped({ carla: ["pressure"] }),
      NOW + 500,
      play("pressure", "carla"),
      target("bruno"),
    );
    expect(next.turnTimer).toMatchObject({
      durationMs: PRESSED,
      endsAt: NOW + 500 + PRESSED + cardWait("hit"),
    });
  });

  it("a missed Cut In gives them their full time back", () => {
    const cutIn = at(
      wiped({ carla: ["cut-in"] }),
      NOW + 500,
      play("cut-in", "carla"),
    );
    expect(cutIn.turnTimer).toMatchObject({ endsAt: null, remainingMs: TURN });
    const next = at(cutIn, 9000, miss);
    expect(next.turnTimer?.endsAt).toBe(9000 + TURN);
  });

  it("a card they play has a cancel window of 5 seconds, and Cancelar gives card and full time back", () => {
    const before = wiped({ bruno: ["block"] });
    const picking = at(before, NOW + 500, play("block", "bruno"));
    const window = hostView(picking).cancelWindow!;
    expect(timeLeft(window, NOW + 500)).toBe(5000);
    expect(timeLeft(window, NOW + WAIT + 5000)).toBe(0);
    const undone = restore({ state: before, at: NOW + 500 }, picking, 4000);
    expect(undone.events).toEqual([]);
    expect(player(undone, "bruno").hand).toHaveLength(1);
    expect(undone.turnTimer?.endsAt).toBe(4000 + TURN);
  });

  it("their leaving hands the turn on with a full clock, and another's leaving keeps the wait", () => {
    const next = wiped();
    expect(at(next, NOW + 500, leaves("bruno")).turnTimer).toMatchObject({
      owner: "carla",
      endsAt: NOW + 500 + TURN,
    });
    const other = at(next, NOW + 500, leaves("carla"));
    expect(other.turnTimer).toEqual(next.turnTimer);
    expect(said(other)).toEqual([]);
  });

  it("the host ending the game leaves no clock and no second end", () => {
    const next = at(wiped(), NOW + 500, { type: "endGame" });
    expect(next.turnTimer).toBeNull();
    expect(said(next)).toEqual([]);
  });
});

describe("undo", () => {
  it("of the miss brings the bet back with the time it had, and the next miss ends it once", () => {
    const before = act(turn(["double"]), double, bet);
    const missed = act(before, miss);
    const undone = restore({ state: before, at: NOW }, missed, NOW + 700);
    expect(said(undone)).toEqual([]);
    expect(undone.turnTimer?.endsAt).toBe(NOW + 700 + 40000);
    const again = at(undone, 3000, miss);
    expect(said(again)).toEqual(["wiped", "double lost"]);
    expect(again.turnTimer?.endsAt).toBe(3000 + WAIT_WITH_DOUBLE + TURN);
  });
});

describe("who plays after the wipe", () => {
  it("the last player in, with a guess left, gets her own new turn after the wait", () => {
    const state = turn(["double"], {
      bruno: { out: true },
      carla: { out: true },
    });
    const next = act(state, double, bet, miss);
    expect(said(next)).toEqual(["wiped", "double lost"]);
    expect(next.turnTimer).toMatchObject({
      owner: "ana",
      endsAt: NOW + WAIT_WITH_DOUBLE + TURN,
    });
  });

  it("two blocked players in a row add one wait, and the turn comes back to ana", () => {
    const state = turn([], {
      effects: [waiting("block", "bruno", 90), waiting("block", "carla", 91)],
    });
    const next = act(state, bet, miss);
    expect(said(next)).toEqual(["wiped"]);
    expect(next.turnTimer).toMatchObject({
      owner: "ana",
      endsAt: NOW + WAIT + TURN,
    });
  });

  it("a blocked and pressed player loses the turn, and the one after waits with a normal clock", () => {
    const state = turn([], {
      effects: [
        waiting("block", "bruno", 90),
        waiting("pressure", "bruno", 91),
      ],
    });
    const next = act(state, bet, miss);
    expect(next.turnTimer).toMatchObject({
      owner: "carla",
      durationMs: TURN,
      endsAt: NOW + WAIT + TURN,
    });
  });
});

describe("the bettor's own trouble", () => {
  it("a guess at zero still wipes, and Second Chance gives the turn back at zero for one pass", () => {
    const late = NOW + 50000;
    const missed = at(
      act(turn(["double", "second-chance"]), double, bet),
      late,
      miss,
    );
    expect(missed.turnTimer?.remainingMs).toBe(0);
    expect(missed.countdown?.endsAt).toBe(late + WAIT + PAUSE);
    const kept = at(missed, late + 100, saved);
    const next = at(kept, late + 200, pass);
    expect(said(next)).toEqual(["double lost"]);
    expect(next.turnTimer?.endsAt).toBe(late + 200 + TURN);
  });

  it("with the bet's details open the guess is refused, and a pass at zero loses it once and closes them", () => {
    const open = act(turn(), bet, {
      type: "openCardDetails",
      details: { kind: "waiting", owner: "ana", card: "all-or-nothing" },
    });
    expect(act(open, miss)).toBe(open);
    // Open details stop the time, so it must already be at zero.
    const zero: GameState = {
      ...open,
      turnTimer: { ...open.turnTimer!, remainingMs: 0 },
    };
    const next = act(zero, pass);
    expect(said(next)).toEqual(["lost"]);
    expect(next.cardDetails).toBeNull();
    expect(next.turnTimer?.endsAt).toBe(NOW + TURN);
  });

  it("a pass at zero under the host's pause loses it once, and the next clock stays stopped and full", () => {
    const held = at(act(turn(), bet), 99000, pause("manual", true));
    const next = at(held, 99500, pass);
    expect(said(next)).toEqual(["lost"]);
    expect(next.turnTimer).toMatchObject({ endsAt: null, remainingMs: TURN });
  });

  it("cursed and tolled, a paid bet says paid once, and Toll takes half of the triple", () => {
    const state = turn([], {
      effects: [waiting("curse", "ana", 90), waiting("toll", "ana", 91)],
    });
    const next = act(state, bet, right);
    expect(said(next)).toEqual(["paid"]);
    // 6 hidden, doubled and tripled, is 36.
    expect(player(next).score).toBe(30 + 18);
    expect(player(next, "carla").score).toBe(18);
  });

  it("a cursed letter that reaches half closes the bet: the miss is lost, keeps the points and doesn't wait", () => {
    const state = turn([], { effects: [waiting("curse", "ana")] });
    const next = act(state, bet, call("T"), miss);
    expect(said(next)).toEqual(["lost"]);
    expect(player(next).score).toBe(30);
    expect(next.turnTimer?.endsAt).toBe(NOW + TURN);
  });

  it("without a turn timer the pause still waits, and Second Chance brings no clock", () => {
    const state = { ...turn(["second-chance"]), turnTimer: null };
    const missed = act(state, bet, miss);
    expect(missed.countdown?.endsAt).toBe(NOW + WAIT + PAUSE);
    expect(at(missed, NOW + 500, saved).turnTimer).toBeNull();
  });
});

it("two rounds in a row: a paid bet leaves nothing for the next round, which has its own events", () => {
  const won = act(turn(["double"]), double, bet, right);
  expect(said(won)).toEqual(["paid", "double scored"]);
  let next = at(won, 5000, { type: "nextRound" });
  if (next.phase.kind === "roundEnd")
    next = at(next, 5000, { type: "closeLastPlaceCards" });
  expect(next.phase.kind).toBe("turn");
  expect(said(next)).toEqual([]);
  expect(next.effects).toEqual([]);
  expect(next.turnTimer?.endsAt).toBe(5000 + TURN);

  const second: GameState = {
    ...next,
    turn: { player: "ana" },
    players: next.players.map((p) =>
      p.id === "ana"
        ? { ...p, hand: [toHeldCard("all-or-nothing")], roundPoints: 1 }
        : p,
    ),
  };
  const missed = at(second, 6000, bet, miss);
  expect(said(missed)).toEqual(["wiped"]);
  expect(missed.turnTimer?.endsAt).toBe(6000 + WAIT + TURN);
});

// --- Any sequence ---

const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("") as Letter[];
const extras: CardId[] = [
  "second-chance",
  "double",
  "pressure",
  "block",
  "curse",
  "toll",
  "x-ray",
  "cut-in",
  "extra-life",
  "banned-letter",
  "shield",
  "reverse",
];
const heldByHost: PauseReason[] = ["manual", "menu", "peek"];

function move(state: GameState, rng: () => number): ActionInput {
  const { phase } = state;
  const someone = pick(rng, state.players).id;
  const held = state.pauseReasons.find((r) => heldByHost.includes(r));
  if (held && rng() < 0.7) return pause(held, false);
  if (state.pendingCards[0])
    return {
      type: "resolveIncomingCard",
      pending: state.pendingCards[0].id,
      discard: "new",
    };
  if (state.cardDetails && rng() < 0.7) return { type: "closeCardDetails" };
  const host = rng();
  if (host < 0.05) return pause(pick(rng, heldByHost), true);
  if (host < 0.06) return leaves(someone);
  if (host < 0.09 && state.turn)
    return {
      type: "openCardDetails",
      details: {
        kind: "waiting",
        owner: state.turn.player,
        card: "all-or-nothing",
      },
    };
  switch (phase.kind) {
    case "choosingTarget":
      return target(someone);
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
    case "reaction":
      return rng() < 0.5
        ? { type: "letAttackThrough" }
        : {
            type: "playDefense",
            card: pick(rng, ["shield", "reverse"] as const),
          };
    case "afterMiss":
      return rng() < 0.6 ? play("second-chance", phase.player) : decline;
    case "cutInGuess":
      return rng() < 0.2 ? right : miss;
    case "roundEnd":
      return (state.heldBack ?? []).some((h) => h.kind === "lastPlaceCards")
        ? { type: "closeLastPlaceCards" }
        : { type: "nextRound" };
    default: {
      const roll = rng();
      const who = rng() < 0.85 ? state.turn!.player : someone;
      const hand = state.players.find((p) => p.id === who)!.hand;
      if (roll < 0.25) return play("all-or-nothing", state.turn!.player);
      if (roll < 0.55 && hand.length > 0)
        return play(pick(rng, hand).card, who);
      if (roll < 0.75) return call(pick(rng, alphabet));
      if (roll < 0.92) return rng() < 0.15 ? right : miss;
      return pass;
    }
  }
}

/** What the plan says the action's bet events must be. */
function expected(before: GameState, after: GameState, input: ActionInput) {
  if (after === before) return null;
  const on = before.effects.some((e) => e.card === "all-or-nothing");
  const still = after.effects.some((e) => e.card === "all-or-nothing");
  if (!on) return still ? ["played"] : [];
  const open =
    hiddenCount(before.round!.word, before.round!.revealed) * 2 >
    letterCount(before.round!.word);
  if (input.type === "judgeGuess" && before.phase.kind === "turn") {
    if (!open) return ["lost"];
    return [input.correct ? "paid" : "wiped"];
  }
  if (input.type === "passTurn" || input.type === "declineAfterMiss")
    return ["lost"];
  return [];
}

function walk(seed: number, seen: Record<string, number>): GameState {
  const rng = createRng(seed, "bet-events");
  let state = makeState({
    players: ["ana", "bruno", "carla", "davi"].map((id) =>
      makePlayer(id, { score: 10 }),
    ),
    settings: {
      ...sampleSettings,
      gameEnd: { kind: "endless" },
      maxWrongGuesses: 3,
    },
    nextId: 100,
  });
  state = startTimer(
    state,
    "turnTimer",
    { kind: "turn", owner: "ana", durationMs: TURN },
    0,
  );
  let now = 0;
  for (let step = 0; step < 120; step++) {
    // Keeps bets coming: every turn player has one, a point and two more cards.
    if (state.phase.kind === "turn" && state.pendingCards.length === 0) {
      const lucky = state.turn!.player;
      const hand = ["all-or-nothing", pick(rng, extras), pick(rng, extras)];
      state = {
        ...state,
        players: state.players.map((p) =>
          p.id === lucky && !p.hand.some((h) => h.card === "all-or-nothing")
            ? {
                ...p,
                hand: ([...new Set(hand)] as CardId[]).map(toHeldCard),
                score: p.score + (p.roundPoints > 0 ? 0 : 1),
                roundPoints: Math.max(1, p.roundPoints),
              }
            : p,
        ),
      };
    }
    now += pick(rng, [0, 300, 1000, 1800, 2500, 7000, 61000]);
    const before = state;
    const input = move(before, rng);
    state = reduce(before, { ...input, now, seed: seed + step });

    const want = expected(before, state, input);
    if (want) {
      const bets = said(state).filter((s) => !s.startsWith("double"));
      expect(bets, `seed ${seed} step ${step} ${input.type}`).toEqual(want);
      for (const s of bets) seen[s] = (seen[s] ?? 0) + 1;
      expect(
        state.events.filter((e) => e.kind === "doubleEnded").length,
      ).toBeLessThanOrEqual(1);
      const ids = state.events.map((e) => e.id);
      expect(ids).toEqual([...new Set(ids)].sort((a, b) => a - b));
      expect(ids.every((id) => id < state.nextId)).toBe(true);
    }

    // No clock shows, or has stopped with, more than its full time.
    for (const timer of [state.turnTimer, state.countdown])
      if (timer) {
        expect(timeLeft(timer, now)).toBeLessThanOrEqual(timer.durationMs);
        expect(timer.remainingMs).toBeLessThanOrEqual(timer.durationMs);
      }

    const guessed = input.type === "judgeGuess" || input.type === "passTurn";
    const passes =
      state !== before &&
      (input.type === "declineAfterMiss" ||
        input.type === "callLetter" ||
        (guessed && before.phase.kind === "turn"));
    const wiped = want?.includes("wiped") ?? false;
    const fresh =
      state.turnTimer && state.turnTimer.id !== before.turnTimer?.id;
    if (passes && fresh && state.turnTimer!.endsAt !== null) {
      const doubled = before.effects.some((e) => e.card === "double");
      const wait = !wiped ? 0 : doubled ? WAIT_WITH_DOUBLE : WAIT;
      expect(state.turnTimer!.endsAt).toBe(
        now + wait + state.turnTimer!.durationMs,
      );
      if (wiped) seen.waited = (seen.waited ?? 0) + 1;
    }
    if (state.phase.kind === "afterMiss" && before.phase.kind === "turn") {
      const scene = input.type === "callLetter" ? SCENE : 0;
      expect(state.countdown?.endsAt).toBe(
        now + Math.max(wiped ? WAIT : 0, scene) + PAUSE,
      );
      expect(state.turnTimer).toMatchObject({
        endsAt: null,
        remainingMs: timeLeft(before.turnTimer!, now),
      });
      if (wiped) seen.offered = (seen.offered ?? 0) + 1;
    }

    // One bet at most, and only on the turn player, who can play.
    const bets = state.effects.filter((e) => e.card === "all-or-nothing");
    expect(bets.length).toBeLessThanOrEqual(1);
    if (bets[0]) expect(bets[0].on).toBe(state.turn?.player);
    if (state.turn)
      expect(player(state, state.turn.player)?.out ?? true).toBe(false);
  }
  return state;
}

it("in any sequence each bet ends as the plan says, clocks never go over, and a replay is the same", () => {
  const seen: Record<string, number> = {};
  for (let seed = 1; seed <= 150; seed++)
    expect(walk(seed, {})).toEqual(walk(seed, seen));
  // The walk really got there.
  for (const kind of ["played", "paid", "wiped", "lost", "waited", "offered"])
    expect(seen[kind] ?? 0, kind).toBeGreaterThan(20);
});
