import { beforeEach, describe, expect, it, vi } from "vitest";
import { makePlayer, makeRound, makeState } from "../../fixtures";
import { offerAfterMiss } from "../afterMiss";
import { allCards } from "../cards";
import { afterReveal } from "../getting";
import { reduce } from "../reduce";
import type {
  Action,
  ActionInput,
  CardDefinition,
  GameState,
  PauseReason,
  Phase,
  Player,
} from "../types";

vi.mock("../cards", () => ({
  allCards: vi.fn(() => []),
  getCard: () => undefined,
}));
vi.mock("../getting", () => ({
  afterReveal: vi.fn((state: GameState) => state),
}));
vi.mock("../afterMiss", () => ({ offerAfterMiss: vi.fn(() => null) }));

const meta = { now: 1000, seed: 1 };
const act = (input: ActionInput): Action => ({ ...input, ...meta });
const judge = (correct: boolean, by?: string) =>
  act({ type: "judgeGuess", correct, ...(by ? { by } : {}) });
const typed = (guess: string, by?: string) =>
  act({ type: "guessWord", guess, ...(by ? { by } : {}) });

// J0 A1 B2 U3 T4 I5 C6 A7 B8 A9
const jbc = [0, 2, 6, 8];

type People = Partial<Record<"ana" | "bruno" | "carla", Partial<Player>>>;

/** Ana's turn, before her first letter, on `word` with `revealed` shown. */
function game(
  people: People = {},
  overrides: Partial<GameState> = {},
  word = "jabuticaba",
  revealed: number[] = word === "jabuticaba" ? jbc : [],
): GameState {
  return makeState({
    players: (["ana", "bruno", "carla"] as const).map((id) =>
      makePlayer(id, people[id]),
    ),
    round: makeRound({ word, revealed }),
    ...overrides,
  });
}

const cutIn = (people: People = {}, overrides: Partial<GameState> = {}) =>
  game(people, {
    phase: { kind: "cutInGuess", player: "bruno" },
    ...overrides,
  });

const player = (state: GameState, id: string) =>
  state.players.find((p) => p.id === id);

function useCards(...hooks: Partial<CardDefinition>[]) {
  vi.mocked(allCards).mockReturnValue(hooks as CardDefinition[]);
}

beforeEach(() => {
  vi.mocked(allCards).mockReset().mockReturnValue([]);
  vi.mocked(afterReveal)
    .mockReset()
    .mockImplementation((state) => state);
  vi.mocked(offerAfterMiss)
    .mockReset()
    .mockImplementation(() => null);
});

describe("typed guesses against the word", () => {
  it("a guess without ç and tildes matches a word that has them", () => {
    const next = reduce(game({}, {}, "maçã"), typed("MACA"));
    expect(next.phase).toEqual({
      kind: "roundEnd",
      end: { kind: "guessed", by: "ana", points: 8 },
      revealed: expect.any(Array),
      lastPlayer: "ana",
    });
    expect(player(next, "ana")?.score).toBe(8);
  });

  it("a guess with accents matches a word without them", () => {
    const next = reduce(game(), typed("jabúticabá"));
    expect(player(next, "ana")?.score).toBe(12);
  });

  it("a guess typed with decomposed accents matches the word", () => {
    const next = reduce(game({}, {}, "maçã"), typed("maçã"));
    expect(next.phase.kind).toBe("roundEnd");
  });

  it("extra spaces around and inside a phrase don't make the guess wrong", () => {
    const next = reduce(
      game({}, {}, "pão de queijo"),
      typed("  pão   de  queijo "),
    );
    expect(next.phase.kind).toBe("roundEnd");
  });

  it("hyphens are not letters: a hyphenated word scores only its letters", () => {
    // bem-te-vi: 7 letters, none revealed
    const next = reduce(game({}, {}, "bem-te-vi"), typed("bem te vi"));
    expect(next.phase.kind).toBe("roundEnd");
    expect(player(next, "ana")?.score).toBe(14);
  });

  it("a phrase pays double its hidden letters, spaces not counted", () => {
    // p0 ã1 o2 _3 d4 e5 _6 q7 u8 e9 i10 j11 o12, with E (5, 9) shown
    const next = reduce(
      game({}, {}, "pão de queijo", [5, 9]),
      typed("pão de queijo"),
    );
    expect(player(next, "ana")?.score).toBe(18);
  });

  it("a guess with one letter too many is a miss", () => {
    const next = reduce(game(), typed("jabuticabas"));
    expect(player(next, "ana")?.wrongGuesses).toBe(1);
    expect(next.turn?.player).toBe("bruno");
  });

  it("a guess with one letter too few is a miss", () => {
    const next = reduce(game(), typed("jabuticab"));
    expect(player(next, "ana")?.wrongGuesses).toBe(1);
  });

  it("a guess with the right letters in the wrong order is a miss", () => {
    const next = reduce(game(), typed("jabuticbaa"));
    expect(player(next, "ana")?.wrongGuesses).toBe(1);
    expect(player(next, "ana")?.score).toBe(0);
  });

  it("a guess of only accents is refused like a blank one", () => {
    const state = game();
    expect(reduce(state, typed("́ ~"))).toBe(state);
  });
});

describe("a guess with one tile hidden", () => {
  it("a guess with one tile hidden scores 2, more than the letter would", () => {
    const next = reduce(
      game(
        { ana: { score: 5, roundPoints: 5 } },
        {},
        "jabuticaba",
        [0, 1, 2, 4, 5, 6, 7, 8, 9],
      ),
      judge(true),
    );
    expect(player(next, "ana")).toMatchObject({ score: 7, roundPoints: 7 });
    expect([...(next.round?.revealed ?? [])].sort((a, b) => a - b)).toEqual([
      0, 1, 2, 3, 4, 5, 6, 7, 8, 9,
    ]);
    expect(next.phase).toEqual({
      kind: "roundEnd",
      end: { kind: "guessed", by: "ana", points: 2 },
      revealed: expect.any(Array),
      lastPlayer: "ana",
    });
  });

  it("getting gets only the one hidden position", () => {
    reduce(
      game({}, {}, "jabuticaba", [0, 1, 2, 4, 5, 6, 7, 8, 9]),
      judge(true),
    );
    expect(vi.mocked(afterReveal).mock.calls[0]?.[1]).toEqual({
      player: "ana",
      positions: [3],
      source: "guess",
    });
  });
});

describe("a guess that uncovers the prize star", () => {
  it("a correct guess passes the hidden star position to getting", () => {
    const state = game();
    const withStar = { ...state, round: { ...state.round!, prizePosition: 4 } };
    reduce(withStar, judge(true));
    const reveal = vi.mocked(afterReveal).mock.calls[0]?.[1];
    expect(reveal?.player).toBe("ana");
    expect(reveal?.source).toBe("guess");
    expect(reveal?.positions).toContain(4);
  });

  it("a star already shown is not passed to getting again", () => {
    const state = game();
    const withStar = { ...state, round: { ...state.round!, prizePosition: 2 } };
    reduce(withStar, judge(true));
    expect(vi.mocked(afterReveal).mock.calls[0]?.[1].positions).not.toContain(
      2,
    );
  });

  it("a Cut In guess that uncovers the star passes the Cut In player to getting", () => {
    const state = cutIn();
    const withStar = { ...state, round: { ...state.round!, prizePosition: 4 } };
    reduce(withStar, judge(true));
    expect(vi.mocked(afterReveal).mock.calls[0]?.[1]).toMatchObject({
      player: "bruno",
      source: "guess",
    });
  });

  it("a card earned by the guess is kept when the round closes", () => {
    vi.mocked(afterReveal).mockImplementation((state) => ({
      ...state,
      players: state.players.map((p) =>
        p.id === "ana"
          ? {
              ...p,
              hand: [{ card: "double", faceUp: true, roundsLeft: null }],
            }
          : p,
      ),
    }));
    const next = reduce(game(), judge(true));
    expect(player(next, "ana")?.hand).toHaveLength(1);
    expect(next.phase.kind).toBe("roundEnd");
  });
});

describe("a guess with Double", () => {
  const doubleFor = (owner: string): Partial<CardDefinition> => ({
    scoreGuess: (state, guesser, points) => ({
      state,
      points: guesser === owner ? points * 2 : points,
    }),
  });

  it("Double doubles the word points, not just the letters left", () => {
    useCards(doubleFor("ana"));
    const next = reduce(
      game({ ana: { score: 3, roundPoints: 3 } }),
      judge(true),
    );
    expect(player(next, "ana")).toMatchObject({ score: 27, roundPoints: 27 });
  });

  it("the turn player's Double doesn't double a Cut In guess", () => {
    useCards(doubleFor("ana"));
    const next = reduce(cutIn(), judge(true));
    expect(player(next, "bruno")?.score).toBe(12);
    expect(player(next, "ana")?.score).toBe(0);
  });

  it("the Cut In player's own Double doubles their guess", () => {
    useCards(doubleFor("bruno"));
    const next = reduce(cutIn(), judge(true));
    expect(player(next, "bruno")?.score).toBe(24);
  });

  it("a missed Cut In guess uses up the Cut In player's Double, not the turn player's", () => {
    const missed = vi.fn<NonNullable<CardDefinition["guessMissed"]>>(
      (state) => state,
    );
    useCards({ guessMissed: missed });
    reduce(cutIn(), judge(false));
    expect(missed).toHaveBeenCalledOnce();
    expect(missed.mock.calls[0]?.[1]).toBe("bruno");
  });

  it("a wrong guess with Double scores nothing", () => {
    useCards(doubleFor("ana"));
    const next = reduce(game(), judge(false));
    expect(next.players.map((p) => p.score)).toEqual([0, 0, 0]);
  });
});

describe("a wrong guess by the last player in", () => {
  it("the last player in missing their last guess ends the round with nobody, points kept", () => {
    const next = reduce(
      game({
        ana: { wrongGuesses: 1, score: 9, roundPoints: 4, streak: 2 },
        bruno: { out: true, score: 7, roundPoints: 3 },
        carla: { out: true, score: 2 },
      }),
      judge(false),
    );
    expect(next.phase).toEqual({
      kind: "roundEnd",
      end: { kind: "nobody" },
      revealed: expect.any(Array),
      lastPlayer: "ana",
    });
    expect(next.players.map((p) => p.score)).toEqual([9, 7, 2]);
    expect(next.players.map((p) => p.streak)).toEqual([0, 0, 0]);
    expect(next.turn).toBeNull();
    expect(next.turnTimer).toBeNull();
    expect(offerAfterMiss).not.toHaveBeenCalled();
  });

  it("the last player in with guesses left keeps playing, with the streak reset", () => {
    const next = reduce(
      game({
        ana: { streak: 2 },
        bruno: { out: true },
        carla: { out: true },
      }),
      judge(false),
    );
    expect(next.phase).toEqual({ kind: "turn" });
    expect(next.turn).toMatchObject({ player: "ana" });
    expect(player(next, "ana")).toMatchObject({
      wrongGuesses: 1,
      out: false,
      streak: 0,
    });
  });

  it("the second-to-last player going out leaves the round to the last one", () => {
    const next = reduce(
      game({ ana: { wrongGuesses: 1 }, carla: { out: true } }),
      judge(false),
    );
    expect(player(next, "ana")?.out).toBe(true);
    expect(next.phase).toEqual({ kind: "turn" });
    expect(next.turn?.player).toBe("bruno");
  });

  it("a Cut In miss that puts the guesser out leaves the turn player playing", () => {
    const state = cutIn({ bruno: { wrongGuesses: 1 }, carla: { out: true } });
    const next = reduce(state, judge(false));
    expect(player(next, "bruno")?.out).toBe(true);
    expect(next.phase).toEqual({ kind: "turn" });
    expect(next.turn).toBe(state.turn);
  });
});

describe("no guess outside a turn", () => {
  it.each<Phase>([
    { kind: "lobby" },
    { kind: "choosingTarget", play: { player: "ana", card: "curse" } },
    { kind: "choosingPosition", play: { player: "ana", card: "x-ray" } },
    { kind: "choosingLetter", play: { player: "ana", card: "banned-letter" } },
    { kind: "choosingSteal", play: { player: "ana", card: "card-steal" } },
    {
      kind: "reaction",
      attack: { card: "curse", from: "ana", target: "bruno", chain: [] },
    },
    {
      kind: "choosingRedirectTarget",
      attack: { card: "curse", from: "ana", target: "bruno", chain: [] },
    },
    { kind: "afterMiss", player: "ana", cards: ["second-chance"] },
    { kind: "shop", order: ["ana"], index: 0, option: null },
    { kind: "podium", winners: ["ana"] },
  ])("both guesses are refused in phase $kind", (phase) => {
    const state = game({}, { phase });
    expect(reduce(state, judge(true))).toBe(state);
    expect(reduce(state, judge(false))).toBe(state);
    expect(reduce(state, typed("jabuticaba"))).toBe(state);
  });

  it("the player in the after-miss pause can't guess from it", () => {
    const state = game(
      { ana: { wrongGuesses: 1 } },
      {
        phase: { kind: "afterMiss", player: "ana", cards: ["second-chance"] },
        pauseReasons: ["afterMiss"],
      },
    );
    expect(reduce(state, judge(true, "ana"))).toBe(state);
  });
});

describe("the host pause", () => {
  it.each<PauseReason>(["manual", "menu", "peek"])(
    "no guess while the host holds the game: %s",
    (reason) => {
      const turn = game({}, { pauseReasons: [reason] });
      expect(reduce(turn, judge(true))).toBe(turn);
      expect(reduce(turn, typed("jabuticaba"))).toBe(turn);
      const cut = cutIn({}, { pauseReasons: [reason] });
      expect(reduce(cut, judge(false))).toBe(cut);
      expect(reduce(cut, typed("jabuticaba"))).toBe(cut);
    },
  );

  it("a guess is taken once the host resumes", () => {
    const paused = reduce(
      game(),
      act({ type: "setPause", reason: "manual", paused: true }),
    );
    expect(reduce(paused, judge(true))).toBe(paused);
    const resumed = reduce(
      paused,
      act({ type: "setPause", reason: "manual", paused: false }),
    );
    expect(player(reduce(resumed, judge(true)), "ana")?.score).toBe(12);
  });
});

describe("card details and full-hand choices", () => {
  it("no Cut In guess while a full-hand choice waits", () => {
    const state = cutIn(
      {},
      {
        pendingCards: [
          { id: 1, player: "carla", card: "shield", source: "prize" },
        ],
      },
    );
    expect(reduce(state, judge(true))).toBe(state);
    expect(reduce(state, typed("jabuticaba"))).toBe(state);
  });

  it("no typed guess while card details are open", () => {
    const state = game({}, { cardDetails: { owner: "bruno", index: 0 } });
    expect(reduce(state, typed("jabuticaba"))).toBe(state);
    expect(reduce(state, typed("errado"))).toBe(state);
  });
});

describe("a guess after the round ended", () => {
  it("a second correct guess after a win changes nothing", () => {
    const ended = reduce(game(), judge(true));
    expect(reduce(ended, judge(true))).toBe(ended);
    expect(reduce(ended, typed("jabuticaba"))).toBe(ended);
  });

  it("a wrong guess after the round ended counts nothing", () => {
    const ended = reduce(game(), judge(true));
    expect(reduce(ended, judge(false))).toBe(ended);
  });

  it("after a Cut In win the turn player can't guess too", () => {
    const ended = reduce(cutIn(), judge(true));
    expect(reduce(ended, judge(true, "ana"))).toBe(ended);
    expect(player(ended, "ana")?.score).toBe(0);
  });

  it("no guess after the round ended with nobody", () => {
    const ended = reduce(
      game({
        ana: { wrongGuesses: 1 },
        bruno: { out: true },
        carla: { out: true },
      }),
      judge(false),
    );
    expect(reduce(ended, judge(true))).toBe(ended);
  });
});

describe("the Cut In guess", () => {
  it("a correct Cut In guess pays the Cut In player and resets the turn player's streak", () => {
    const next = reduce(
      cutIn({ ana: { streak: 2 }, bruno: { streak: 1 } }),
      typed("Jabuticabá"),
    );
    expect(next.phase).toEqual({
      kind: "roundEnd",
      end: { kind: "guessed", by: "bruno", points: 12 },
      revealed: expect.any(Array),
      lastPlayer: "ana",
    });
    expect(player(next, "bruno")).toMatchObject({
      score: 12,
      roundPoints: 12,
      streak: 2,
    });
    expect(player(next, "ana")).toMatchObject({ score: 0, streak: 0 });
  });

  it("a Cut In miss keeps every streak and the turn player's guess count", () => {
    const state = cutIn({ ana: { streak: 2 }, bruno: { streak: 1 } });
    const next = reduce(state, judge(false));
    expect(next.players.map((p) => p.streak)).toEqual([2, 1, 0]);
    expect(player(next, "ana")?.wrongGuesses).toBe(0);
    expect(player(next, "bruno")?.wrongGuesses).toBe(1);
    expect(next.turn).toEqual(state.turn);
  });

  it("a wrong typed Cut In guess is a miss for the Cut In player", () => {
    const next = reduce(cutIn(), typed("jaboticaba", "bruno"));
    expect(player(next, "bruno")?.wrongGuesses).toBe(1);
    expect(next.phase).toEqual({ kind: "turn" });
  });

  it("the turn player can't answer the Cut In guess", () => {
    const state = cutIn();
    expect(reduce(state, judge(true, "ana"))).toBe(state);
    expect(reduce(state, typed("jabuticaba", "ana"))).toBe(state);
  });

  it("after a Cut In miss the turn player can still win with a guess", () => {
    const missed = reduce(cutIn(), judge(false));
    const next = reduce(missed, judge(true));
    expect(next.phase).toEqual({
      kind: "roundEnd",
      end: { kind: "guessed", by: "ana", points: 12 },
      revealed: expect.any(Array),
      lastPlayer: "ana",
    });
    expect(player(next, "ana")?.score).toBe(12);
    expect(player(next, "bruno")?.score).toBe(0);
  });

  it("after a Cut In miss the Cut In player can't guess again on that turn", () => {
    const missed = reduce(cutIn(), judge(false));
    expect(reduce(missed, judge(true, "bruno"))).toBe(missed);
  });
});

describe("scores and streaks after a guess", () => {
  it("a wrong guess changes no score", () => {
    const state = game({
      ana: { score: 5, roundPoints: 2 },
      bruno: { score: 3 },
      carla: { score: 1 },
    });
    const next = reduce(state, judge(false));
    expect(next.players.map((p) => [p.score, p.roundPoints])).toEqual([
      [5, 2],
      [3, 0],
      [1, 0],
    ]);
  });

  it("a correct guess changes only the guesser's score", () => {
    const next = reduce(
      game({ ana: { score: 5 }, bruno: { score: 3 }, carla: { score: 1 } }),
      judge(true),
    );
    expect(next.players.map((p) => p.score)).toEqual([17, 3, 1]);
  });

  it("a miss resets the guesser's streak and the next player's correct guess starts theirs", () => {
    const missed = reduce(game({ ana: { streak: 2 } }), judge(false));
    const next = reduce(missed, judge(true));
    expect(next.phase).toEqual({
      kind: "roundEnd",
      end: { kind: "guessed", by: "bruno", points: 12 },
      revealed: expect.any(Array),
      lastPlayer: "bruno",
    });
    expect(next.players.map((p) => [p.score, p.streak])).toEqual([
      [0, 0],
      [12, 1],
      [0, 0],
    ]);
  });

  it("a letter-limited player at the guess limit is out, not kept in by letters", () => {
    const next = reduce(
      game(
        { ana: { wrongLetters: 1, wrongGuesses: 1 } },
        { settings: { ...makeState().settings, maxWrongLetters: 1 } },
      ),
      judge(false),
    );
    expect(player(next, "ana")?.out).toBe(true);
    expect(next.turn?.player).toBe("bruno");
  });

  it("the same guesses give the same game", () => {
    const run = () =>
      [judge(false), typed("jabuticabas"), judge(true)].reduce(
        (s, a) => reduce(s, a),
        game(),
      );
    expect(run()).toEqual(run());
  });
});

describe("the end screen's turned positions on phrases", () => {
  // p0 é1 -2 d3 e4 -5 m6 o7 l8 e9 q10 u11 e12
  it("a guess on a hyphenated word turns over its hidden letters, never the hyphens", () => {
    const next = reduce(
      game({}, {}, "pé-de-moleque", [1, 4, 9, 12]),
      typed("pe-de-moleque"),
    );
    const revealed = [0, 3, 6, 7, 8, 10, 11];
    expect(next.phase).toEqual({
      kind: "roundEnd",
      end: { kind: "guessed", by: "ana", points: 14 },
      revealed,
      lastPlayer: "ana",
    });
    expect(next.events.at(-1)).toMatchObject({ kind: "roundEnded", revealed });
    expect(player(next, "ana")?.score).toBe(14);
  });

  // p0 ã1 o2 _3 d4 e5 _6 q7 u8 e9 i10 j11 o12
  it("a Cut In guess on a phrase with spaces turns over every letter but never the spaces", () => {
    const next = reduce(
      game(
        {},
        { phase: { kind: "cutInGuess", player: "bruno" } },
        "pão de queijo",
      ),
      typed("pao de queijo"),
    );
    expect(next.phase).toEqual({
      kind: "roundEnd",
      end: { kind: "guessed", by: "bruno", points: 22 },
      revealed: [0, 1, 2, 4, 5, 7, 8, 9, 10, 11, 12],
      lastPlayer: "ana",
    });
  });

  it("a word stored with decomposed accents keeps the positions the tiles use", () => {
    // "pé" typed as p, e, combining acute: still two tiles, p0 é1.
    const next = reduce(game({}, {}, "pe\u0301-de", [3]), typed("pe-de"));
    expect(next.phase).toMatchObject({ revealed: [0, 1, 4] });
  });

  it("when the last player in misses a guess, nobody wins and every hidden letter of the phrase turns over", () => {
    const next = reduce(
      game(
        {
          ana: { wrongGuesses: 1 },
          bruno: { out: true },
          carla: { out: true },
        },
        {},
        "pé-de-moleque",
        [1, 4, 9, 12],
      ),
      typed("pe-de-muleque"),
    );
    expect(next.phase).toEqual({
      kind: "roundEnd",
      end: { kind: "nobody" },
      revealed: [0, 3, 6, 7, 8, 10, 11],
      lastPlayer: "ana",
    });
  });
});
