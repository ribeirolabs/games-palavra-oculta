import { afterEach, describe, expect, it, vi } from "vitest";
import { makePlayer, makeRound, makeState } from "../../fixtures";
import { reduce } from "../reduce";
import { startTimer } from "../timer";
import type {
  Action,
  ActionInput,
  CardDefinition,
  GameState,
  HeldCard,
  Letter,
  Phase,
  Player,
  RoundState,
} from "../types";

// Real cards, real getting and the real after-miss window, plus fake cards a
// test can add. The real Double and Curse run first and use up their effects,
// so a fake of either changes nothing.
const { extra } = vi.hoisted(() => ({ extra: [] as CardDefinition[] }));
vi.mock("../cards", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../cards")>();
  return {
    ...actual,
    allCards: () => [...actual.allCards(), ...extra],
  };
});

afterEach(() => {
  extra.length = 0;
});

function fake(hooks: Partial<CardDefinition>): CardDefinition {
  return {
    id: "double",
    type: "advantage",
    timing: "turn",
    needs: "nothing",
    canPlay: () => false,
    play: (state) => state,
    ...hooks,
  };
}

/** Double: the next letter scores double, and any letter uses it up. */
const double = fake({
  scoreLetter(state, player, points) {
    const effect = state.effects.find(
      (e) => e.card === "double" && e.on === player,
    );
    if (!effect) return { state, points };
    return {
      state: { ...state, effects: state.effects.filter((e) => e !== effect) },
      points: points * 2,
    };
  },
});

/** Curse: the next correct letter scores nothing; wrong letters keep it. */
const curse = fake({
  id: "curse",
  type: "attack",
  scoreLetter(state, player, points) {
    const effect = state.effects.find(
      (e) => e.card === "curse" && e.on === player,
    );
    if (!effect || points === 0) return { state, points };
    return {
      state: { ...state, effects: state.effects.filter((e) => e !== effect) },
      points: 0,
    };
  },
});

const effectOn = (card: "double" | "curse", on: string) => ({
  id: 90,
  card,
  from: "carla",
  on,
  sinceRound: 1,
  spent: false,
});

const call = (letter: Letter, now = 1000, seed = 1): Action => ({
  type: "callLetter",
  letter,
  now,
  seed,
});

const act = (input: ActionInput, now = 1000, seed = 1): Action =>
  ({ ...input, now, seed }) as Action;

/** Ana's turn; "pão de queijo" is P0 Ã1 O2, D4 E5, Q7 U8 E9 I10 J11 O12. */
function turn(
  players: Partial<Record<"ana" | "bruno" | "carla", Partial<Player>>> = {},
  round: Partial<RoundState> = {},
  overrides: Partial<GameState> = {},
): GameState {
  return makeState({
    players: [
      makePlayer("ana", players.ana),
      makePlayer("bruno", players.bruno),
      makePlayer("carla", players.carla),
    ],
    round: makeRound(round),
    ...overrides,
  });
}

const who = (state: GameState, id: string) =>
  state.players.find((p) => p.id === id);

const held = (card: HeldCard["card"]): HeldCard => ({
  card,
  faceUp: true,
  roundsLeft: null,
});

const run = (state: GameState, actions: Action[]) =>
  actions.reduce((s, a) => reduce(s, a), state);

/** Every letter of "pão de queijo" but J. */
const allButJ = [0, 1, 2, 4, 5, 7, 8, 9, 10, 12];

describe("callLetter edge cases: accents and repeated letters", () => {
  it("calling A reveals plain and accented A alike and scores each", () => {
    // m0 a1 ç2 ã3
    const next = reduce(turn({}, { word: "maçã" }), call("A"));
    expect(next.round?.revealed).toEqual([1, 3]);
    expect(who(next, "ana")?.score).toBe(2);
  });

  it("calling U reveals Ü and calling C reveals Ç in the same word", () => {
    // l0 i1 n2 g3 ü4 i5 ç6 a7
    const u = reduce(turn({}, { word: "lingüiça" }), call("U"));
    expect(u.round?.revealed).toEqual([4]);
    const c = reduce(u, call("C"));
    expect(c.round?.revealed).toEqual([4, 6]);
  });

  it("a word stored decomposed reveals the same positions as its composed form", () => {
    const next = reduce(turn({}, { word: "pão de queijo" }), call("A"));
    expect(next.round?.revealed).toEqual([1]);
    expect(next.events[0]).toMatchObject({ positions: [1] });
  });

  it("an uppercase accented word still reveals by the base letter", () => {
    const next = reduce(turn({}, { word: "PÃO" }), call("A"));
    expect(next.round?.revealed).toEqual([1]);
  });

  it("a letter that appears many times scores once per position", () => {
    const next = reduce(turn({}, { word: "abacaxi" }), call("A"));
    expect(next.round?.revealed).toEqual([0, 2, 4]);
    expect(who(next, "ana")).toMatchObject({ score: 3, roundPoints: 3 });
  });

  it("two letters that fill a word in one turn end it with every point kept", () => {
    const next = run(turn({}, { word: "arara" }), [call("A"), call("R")]);
    expect(who(next, "ana")).toMatchObject({ score: 5, roundPoints: 5 });
    expect(next.phase).toEqual({
      kind: "roundEnd",
      end: { kind: "completed", by: "ana" },
    });
  });

  it("the last hidden letter of a hyphenated word completes it without the hyphen", () => {
    // g0 u1 a2 r3 d4 a5 -6 c7 h8 u9 v10 a11
    const next = reduce(
      turn(
        {},
        { word: "guarda-chuva", revealed: [0, 1, 2, 3, 4, 5, 7, 8, 9, 11] },
      ),
      call("V"),
    );
    expect(next.phase).toEqual({
      kind: "roundEnd",
      end: { kind: "completed", by: "ana" },
    });
  });
});

describe("callLetter edge cases: the completing letter", () => {
  it("the completing letter that also finishes a streak keeps the streak card", () => {
    const next = reduce(
      turn({ ana: { streak: 2 } }, { revealed: allButJ }),
      call("J"),
    );
    expect(who(next, "ana")?.hand).toHaveLength(1);
    expect(who(next, "ana")?.streak).toBe(0);
    const kinds = next.events.map((e) => e.kind);
    expect(kinds).toEqual(["letterRevealed", "cardEarned", "roundEnded"]);
    expect(next.phase.kind).toBe("roundEnd");
  });

  it("a completing letter with a doubled score doubles it and still ends the round", () => {
    extra.push(double);
    const next = reduce(
      turn(
        {},
        { revealed: [0, 1, 2, 4, 7, 8, 10, 11, 12] },
        {
          effects: [effectOn("double", "ana")],
        },
      ),
      call("E"),
    );
    expect(who(next, "ana")?.score).toBe(4);
    expect(next.phase).toMatchObject({
      kind: "roundEnd",
      end: { kind: "completed", by: "ana" },
    });
  });

  it("no letter is accepted after the word is completed", () => {
    const done = reduce(turn({}, { revealed: allButJ }), call("J"));
    expect(done.phase.kind).toBe("roundEnd");
    expect(reduce(done, call("Z"))).toBe(done);
  });

  it("a letter that reaches the points target doesn't end the round or the turn", () => {
    const next = reduce(
      turn(
        { ana: { score: 4 } },
        {},
        {
          settings: {
            ...makeState().settings,
            gameEnd: { kind: "points", target: 5 },
          },
        },
      ),
      call("E"),
    );
    expect(who(next, "ana")?.score).toBe(6);
    expect(next.phase.kind).toBe("turn");
    expect(next.turn?.player).toBe("ana");
  });
});

describe("callLetter edge cases: letters already used", () => {
  it("a letter already missed can't be called again or counted twice", () => {
    const state = turn({ ana: { wrongLetters: 1 } }, { called: ["Z"] });
    expect(reduce(state, call("Z"))).toBe(state);
  });

  it("the next player can't call the letter the previous player missed", () => {
    const missed = reduce(turn(), call("Z"));
    expect(missed.turn?.player).toBe("bruno");
    expect(reduce(missed, call("Z"))).toBe(missed);
  });

  it("a letter X-Ray revealed through the real card can't be called after", () => {
    const state = turn({ ana: { hand: [held("x-ray")] } });
    const rayed = run(state, [
      act({ type: "playCard", player: "ana", card: "x-ray" }),
      act({ type: "choosePosition", position: 5 }),
    ]);
    expect(rayed.round?.called).toContain("E");
    expect(rayed.phase.kind).toBe("turn");
    expect(reduce(rayed, call("E"))).toBe(rayed);
  });
});

describe("callLetter edge cases: banned letters", () => {
  it("the banner calling a banned letter that is not in the word is refused, not a miss", () => {
    const state = turn({}, { banned: [{ letter: "Z", by: "ana" }] });
    expect(reduce(state, call("Z"))).toBe(state);
  });

  it("another player can't call a banned letter even when it is in the word", () => {
    const state = turn({}, { banned: [{ letter: "E", by: "bruno" }] });
    expect(reduce(state, call("E"))).toBe(state);
  });

  it("a ban on one letter doesn't stop another", () => {
    const next = reduce(
      turn({}, { banned: [{ letter: "Z", by: "bruno" }] }),
      call("E"),
    );
    expect(next.round?.revealed).toEqual([5, 9]);
  });

  it("the banner still can't call her banned letter after Second Chance saves her turn", () => {
    const missed = reduce(
      turn(
        { ana: { hand: [held("second-chance")] } },
        { banned: [{ letter: "E", by: "ana" }] },
      ),
      call("Z"),
    );
    expect(missed.phase.kind).toBe("afterMiss");
    expect(reduce(missed, call("E"))).toBe(missed);
    const saved = reduce(
      missed,
      act({ type: "playCard", player: "ana", card: "second-chance" }),
    );
    expect(saved.phase.kind).toBe("turn");
    expect(saved.turn?.player).toBe("ana");
    expect(reduce(saved, call("E"))).toBe(saved);
    expect(reduce(saved, call("D")).round?.revealed).toEqual([4]);
  });

  it("with only her own banned letter hidden, the banner can't call it but can guess the word", () => {
    const state = turn(
      {},
      {
        revealed: [0, 1, 2, 4, 7, 8, 10, 11, 12],
        called: ["P", "A", "O", "D", "Q", "U", "I", "J"],
        banned: [{ letter: "E", by: "ana" }],
      },
    );
    expect(reduce(state, call("E"))).toBe(state);
    const won = reduce(
      state,
      act({ type: "guessWord", guess: "pao de queijo" }),
    );
    expect(won.phase.kind).toBe("roundEnd");
    expect(who(won, "ana")?.score).toBe(4);
  });
});

describe("callLetter edge cases: Double and Curse", () => {
  it("Double doubles a correct letter and is used up by it", () => {
    extra.push(double);
    const next = reduce(
      turn({}, {}, { effects: [effectOn("double", "ana")] }),
      call("E"),
    );
    expect(who(next, "ana")?.score).toBe(4);
    expect(next.effects).toEqual([]);
    expect(who(reduce(next, call("D")), "ana")?.score).toBe(5);
  });

  it("a wrong letter uses Double up, so the player's next correct letter scores plain", () => {
    extra.push(double);
    const next = run(turn({}, {}, { effects: [effectOn("double", "ana")] }), [
      call("Z"),
      call("Y"),
      call("W"),
      call("E"),
    ]);
    expect(next.turn?.player).toBe("ana");
    expect(who(next, "ana")?.score).toBe(2);
    expect(next.effects).toEqual([]);
  });

  it("a cursed letter on the star scores nothing but still hits the star and the streak", () => {
    extra.push(curse);
    const next = reduce(
      turn(
        { ana: { streak: 1 } },
        { prizePosition: 4 },
        {
          effects: [effectOn("curse", "ana")],
        },
      ),
      call("D"),
    );
    expect(who(next, "ana")).toMatchObject({ score: 0, streak: 2 });
    expect(next.events[0]).toMatchObject({
      kind: "letterRevealed",
      prize: true,
    });
  });

  it("a wrong letter keeps the curse for the player's next correct letter", () => {
    extra.push(curse);
    const next = run(turn({}, {}, { effects: [effectOn("curse", "ana")] }), [
      call("Z"),
      call("Y"),
      call("W"),
      call("E"),
      call("D"),
    ]);
    expect(who(next, "ana")?.score).toBe(1);
    expect(next.effects).toEqual([]);
  });
});

describe("callLetter edge cases: the star", () => {
  it("the star on a repeated letter is hit by calling that letter", () => {
    const next = reduce(turn({}, { prizePosition: 9 }), call("E"));
    expect(next.events[0]).toMatchObject({ prize: true });
  });

  it("a letter elsewhere in the word doesn't hit the star", () => {
    const next = reduce(turn({}, { prizePosition: 4 }), call("E"));
    expect(next.events[0]).toMatchObject({ prize: false });
  });

  it("the star on the completing letter is flagged before the round ends", () => {
    const next = reduce(
      turn({}, { prizePosition: 11, revealed: allButJ }),
      call("J"),
    );
    expect(next.events[0]).toMatchObject({
      kind: "letterRevealed",
      prize: true,
    });
    expect(next.events.at(-1)?.kind).toBe("roundEnded");
  });
});

describe("callLetter edge cases: the wrong-letter limit", () => {
  const limit = (n: number) => ({
    settings: { ...makeState().settings, maxWrongLetters: n },
  });

  it("the miss that reaches the limit passes the turn and keeps the player in", () => {
    const next = reduce(turn({}, {}, limit(1)), call("Z"));
    expect(who(next, "ana")).toMatchObject({ wrongLetters: 1, out: false });
    expect(next.turn?.player).toBe("bruno");
    expect(next.phase.kind).toBe("turn");
  });

  it("a player at the limit still gets their turn back but can't call a letter", () => {
    const state = turn({}, {}, limit(1));
    const back = run(state, [call("Z"), call("Y"), call("W")]);
    expect(back.turn?.player).toBe("ana");
    expect(reduce(back, call("E"))).toBe(back);
  });

  it("everyone reaching the letter limit doesn't end the round", () => {
    const next = reduce(
      turn(
        { bruno: { wrongLetters: 1 }, carla: { wrongLetters: 1 } },
        {},
        limit(1),
      ),
      call("Z"),
    );
    expect(next.phase.kind).toBe("turn");
    expect(next.turn?.player).toBe("bruno");
    expect(next.players.every((p) => !p.out)).toBe(true);
  });
});

describe("callLetter edge cases: the last player in", () => {
  it("the only player still in who misses gets a fresh turn of their own", () => {
    const state = startTimer(
      turn({ ana: { streak: 2 }, bruno: { out: true }, carla: { out: true } }),
      "turnTimer",
      { kind: "turn", owner: "ana", durationMs: 60000 },
      0,
    );
    const next = reduce(state, call("Z"));
    expect(next.phase.kind).toBe("turn");
    expect(next.turn).toMatchObject({ player: "ana", lettersCalled: 0 });
    expect(who(next, "ana")).toMatchObject({ streak: 0, out: false });
    expect(next.turnTimer?.id).not.toBe(state.turnTimer?.id);
  });

  it("the only player still in reaching the letter limit doesn't end the round", () => {
    const next = reduce(
      turn(
        { bruno: { out: true }, carla: { out: true } },
        {},
        {
          settings: { ...makeState().settings, maxWrongLetters: 1 },
        },
      ),
      call("Z"),
    );
    expect(next.phase.kind).toBe("turn");
    expect(next.round).not.toBeNull();
    expect(who(next, "ana")?.out).toBe(false);
  });

  it("a turn held by a player who left the game takes no letter", () => {
    const state = makeState({
      players: [makePlayer("bruno"), makePlayer("carla")],
    });
    expect(reduce(state, call("E"))).toBe(state);
  });
});

describe("callLetter edge cases: when letters are refused", () => {
  const attack = {
    card: "curse" as const,
    from: "bruno",
    target: "ana",
    chain: [],
  };
  const play = { player: "ana", card: "x-ray" as const };
  const phases: Phase[] = [
    { kind: "lobby" },
    { kind: "reaction", attack },
    { kind: "choosingRedirectTarget", attack },
    { kind: "afterMiss", player: "ana", cards: ["second-chance"], missed: "Z" },
    { kind: "choosingTarget", play },
    { kind: "choosingPosition", play },
    { kind: "choosingLetter", play },
    { kind: "choosingSteal", play },
    { kind: "cutInGuess", player: "bruno" },
    { kind: "roundEnd", end: { kind: "nobody" } },
    { kind: "shop", order: ["ana"], index: 0, option: null },
    { kind: "podium", winners: ["ana"] },
  ];

  it.each(phases.map((p) => [p.kind, p] as const))(
    "no letter in the %s phase",
    (_, phase) => {
      const state = turn({}, {}, { phase });
      expect(reduce(state, call("E"))).toBe(state);
      expect(reduce(state, call("Z"))).toBe(state);
    },
  );

  it.each(["manual", "menu", "peek"] as const)(
    "no letter under the host's %s pause, and the letter goes through after resuming",
    (reason) => {
      const paused = reduce(
        turn(),
        act({ type: "setPause", reason, paused: true }),
      );
      expect(paused.pauseReasons).toContain(reason);
      expect(reduce(paused, call("E"))).toBe(paused);
      const resumed = reduce(
        paused,
        act({ type: "setPause", reason, paused: false }),
      );
      expect(reduce(resumed, call("E")).round?.revealed).toEqual([5, 9]);
    },
  );

  it("no letter while card details are open, and it goes through once they close", () => {
    const opened = reduce(
      turn({ ana: { hand: [held("x-ray")] } }),
      act({
        type: "openCardDetails",
        details: { kind: "hand", owner: "ana", index: 0 },
      }),
    );
    expect(opened.cardDetails).not.toBeNull();
    expect(reduce(opened, call("E"))).toBe(opened);
    const closed = reduce(opened, act({ type: "closeCardDetails" }));
    expect(reduce(closed, call("E")).round?.revealed).toEqual([5, 9]);
  });

  it("a letter after the turn timer ran out is still taken", () => {
    const state = startTimer(
      turn(),
      "turnTimer",
      { kind: "turn", owner: "ana", durationMs: 1000 },
      0,
    );
    const next = reduce(state, call("E", 5000));
    expect(next.round?.revealed).toEqual([5, 9]);
  });

  it("a streak card waiting on a full hand holds the next letter", () => {
    const state = turn({
      ana: {
        streak: 2,
        hand: [held("shield"), held("pressure"), held("block")],
      },
    });
    const earned = reduce(state, call("E"));
    expect(earned.pendingCards).toHaveLength(1);
    expect(reduce(earned, call("D"))).toBe(earned);
  });
});

describe("callLetter edge cases: what always holds", () => {
  const sequence = [
    call("E", 1000, 11),
    call("O", 1100, 12),
    call("D", 1200, 13),
    call("Z", 1300, 14),
    call("P", 1400, 15),
    call("Y", 1500, 16),
    call("Q", 1600, 17),
    call("U", 1700, 18),
    call("I", 1800, 19),
    call("A", 1900, 20),
    call("J", 2000, 21),
  ];

  it("the same letters with the same random values give the same game", () => {
    const state = turn(
      { ana: { hand: [held("x-ray")] } },
      { prizePosition: 4 },
    );
    const a = run(state, sequence);
    const b = run(state, sequence);
    expect(a).toEqual(b);
    expect(a.phase.kind).toBe("roundEnd");
  });

  it("a letter never changes the state it was given", () => {
    const state = turn({ ana: { streak: 2 } }, { prizePosition: 4 });
    const copy = structuredClone(state);
    run(state, sequence);
    expect(state).toEqual(copy);
  });

  it("only the caller's score moves and no hand passes three cards", () => {
    let state = turn({ ana: { hand: [held("x-ray"), held("shield")] } });
    for (const action of sequence) {
      const before = state;
      state = reduce(state, action);
      const caller = before.turn?.player;
      for (const p of state.players) {
        const was = who(before, p.id);
        if (p.id !== caller) expect(p.score).toBe(was?.score);
        expect(p.hand.length).toBeLessThanOrEqual(3);
        expect(new Set(p.hand.map((h) => h.card)).size).toBe(p.hand.length);
      }
      if (state.turn) expect(who(state, state.turn.player)?.out).toBe(false);
    }
  });
});
