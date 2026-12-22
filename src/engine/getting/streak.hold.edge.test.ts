import { describe, expect, it } from "vitest";
import { makePlayer, makeRound, makeState } from "../../fixtures";
import { config } from "../config";
import { reduce } from "../reduce";
import { isPaused, startTimer, timeLeft } from "../timer";
import type {
  ActionInput,
  CardId,
  GameState,
  Player,
  RoundState,
} from "../types";
import { isHeldCard, publicView } from "../view";

// getting-cards.md, Streak and Prize position, with rules.md, Turns: a streak
// or prize card is shown until the host presses Continuar, nothing else can
// happen meanwhile and every countdown pauses. With a full hand it is the
// discard choice instead.

// "pão de queijo": p0 ã1 o2 _3 d4 e5 _6 q7 u8 e9 i10 j11 o12.
/** The letter is called at `T`, with 30 seconds left: it gives 10 back. */
const T = 30000;
const LEFT = 40000;
const { keep } = config.choiceWaitSeconds;
/** Every position but the two E's: calling E completes the word. */
const allButE = [0, 1, 2, 4, 7, 8, 10, 11, 12];

const act = (s: GameState, action: ActionInput, now = T, seed = 1) =>
  reduce(s, { ...action, now, seed });
const left = (s: GameState, now: number) => timeLeft(s.turnTimer!, now);
const player = (s: GameState, id: string) =>
  s.players.find((p) => p.id === id)!;
const handOf = (s: GameState, id = "ana") =>
  player(s, id).hand.map((h) => h.card);
const scores = (s: GameState) =>
  s.players.map(({ id, score, roundPoints }) => ({ id, score, roundPoints }));

const held = (card: CardId) => ({ card, faceUp: true, roundsLeft: null });

/** Ana's turn with bruno and carla, ana one letter from a streak card. */
function table(
  hand: CardId[] = [],
  round: Partial<RoundState> = {},
  others: Partial<Player> = {},
): GameState {
  return startTimer(
    makeState({
      players: [
        makePlayer("ana", { streak: 2, hand: hand.map(held) }),
        makePlayer("bruno", others),
        makePlayer("carla"),
      ],
      round: makeRound({ prizePosition: null, ...round }),
    }),
    "turnTimer",
    { kind: "turn", owner: "ana", durationMs: 60000 },
    0,
  );
}

const callE = (s: GameState, seed = 1) =>
  act(s, { type: "callLetter", letter: "E" }, T, seed);
/** Continuar: the waiting card goes into the hand's empty slot. */
const proceed = (s: GameState, now = T, seed = 1) => {
  const card = s.pendingCards[0]!;
  return act(
    s,
    {
      type: "resolveIncomingCard",
      pending: card.id,
      discard: handOf(s, card.player).length,
    },
    now,
    seed,
  );
};

describe("a held streak card is only Continuar", () => {
  it("a held card with room in the hand can't push out a card already held", () => {
    const s = callE(table(["pressure"]));
    expect(isHeldCard(s.pendingCards[0]!, s.players)).toBe(true);
    const swapped = act(
      s,
      {
        type: "resolveIncomingCard",
        pending: s.pendingCards[0]!.id,
        discard: 0,
      },
      T + 1000,
    );
    expect(swapped).toBe(s);
  });

  it("a held card with room in the hand can't be given up instead of Continuar", () => {
    const s = callE(table(["pressure"]));
    const refused = act(
      s,
      {
        type: "resolveIncomingCard",
        pending: s.pendingCards[0]!.id,
        discard: "new",
      },
      T + 1000,
    );
    expect(refused).toBe(s);
  });
});

describe("nothing else happens while a streak card is shown", () => {
  it("another player's Pressure, a judged guess and the timer's end are refused", () => {
    const s = callE(table([], {}, { hand: [held("pressure")] }));
    expect(s.pendingCards).toHaveLength(1);
    const refused: ActionInput[] = [
      { type: "playCard", player: "bruno", card: "pressure" },
      { type: "judgeGuess", correct: true },
      { type: "timerExpired", timerId: s.turnTimer!.id },
    ];
    for (const action of refused) expect(act(s, action, T + 120000)).toBe(s);
  });

  it("the menu opening and closing leaves the timer stopped until Continuar", () => {
    const menu = (s: GameState, paused: boolean, now: number) =>
      act(s, { type: "setPause", reason: "menu", paused }, now);
    const s = menu(menu(callE(table()), true, T + 1000), false, T + 2000);
    expect(s.pauseReasons).toEqual(["incomingCard"]);
    expect(left(s, T + 90000)).toBe(LEFT);
  });

  it("a pressured turn keeps at most its 5 seconds through the held card", () => {
    // Pressure cut the turn to 5 seconds; 3 are left when E is called.
    const pressured = startTimer(
      table(),
      "turnTimer",
      { kind: "turn", owner: "ana", durationMs: 5000 },
      T - 2000,
    );
    const s = callE(pressured);
    expect(left(s, T + 90000)).toBe(5000);
    const after = proceed(s, T + 90000);
    const end = T + 90000 + Math.round(keep * 1000);
    expect(left(after, end)).toBe(5000);
    expect(left(after, end + 1000)).toBe(4000);
  });

  it("an active Double still doubles the next letter after Continuar", () => {
    const double = {
      id: 900,
      card: "double" as const,
      from: "ana",
      on: "ana",
      sinceRound: 1,
      spent: false,
    };
    const s = callE({ ...table(), effects: [double] });
    const doubled = player(s, "ana").score;
    // Two E's, doubled.
    expect(doubled).toBe(4);
    const after = act(proceed(s, T + 1000), {
      type: "callLetter",
      letter: "O",
    });
    // Two O's, doubled.
    expect(player(after, "ana").score).toBe(doubled + 4);
  });
});

describe("two cards from one letter", () => {
  it("the last letter on the star with a streak gives two Continuars at the round end, streak first, and no points", () => {
    const s = callE(table([], { revealed: allButE, prizePosition: 5 }));
    expect(s.phase.kind).toBe("roundEnd");
    expect(s.pendingCards).toEqual([
      expect.objectContaining({ source: "streak" }),
    ]);
    expect(act(s, { type: "nextRound" }, T + 1000)).toBe(s);

    const prize = proceed(s, T + 1000);
    expect(prize.pendingCards).toEqual([
      expect.objectContaining({ source: "prize" }),
    ]);
    expect(act(prize, { type: "nextRound" }, T + 2000)).toBe(prize);

    const after = proceed(prize, T + 2000);
    expect(after.pendingCards).toEqual([]);
    expect(handOf(after)).toEqual([
      s.pendingCards[0]!.card,
      prize.pendingCards[0]!.card,
    ]);
    expect(scores(after)).toEqual(scores(s));
    expect(act(after, { type: "nextRound" }, T + 3000)).not.toBe(after);
  });

  it("with two cards in hand the prize after the streak's Continuar is the discard choice, which Continuar can't skip", () => {
    const s = proceed(
      callE(table(["pressure", "double"], { prizePosition: 5 })),
      T + 1000,
    );
    expect(handOf(s)).toHaveLength(3);
    const prize = s.pendingCards[0]!;
    expect(prize.source).toBe("prize");
    expect(isHeldCard(prize, s.players)).toBe(false);
    expect(s.pauseReasons).toEqual(["incomingCard"]);
    expect(
      act(
        s,
        { type: "resolveIncomingCard", pending: prize.id, discard: 3 },
        T + 2000,
      ),
    ).toBe(s);

    const kept = act(
      s,
      { type: "resolveIncomingCard", pending: prize.id, discard: "new" },
      T + 2000,
    );
    expect(kept.pendingCards).toEqual([]);
    expect(kept.pauseReasons).toEqual([]);
    expect(handOf(kept)).toEqual(handOf(s));
  });

  it("the TV shows both cards face up, one at a time", () => {
    const s = callE(table([], { prizePosition: 5 }));
    expect(publicView(s).pendingCards).toEqual([
      expect.objectContaining({
        source: "streak",
        card: expect.objectContaining({ faceDown: false }),
      }),
    ]);
    const prize = proceed(s, T + 1000);
    expect(publicView(prize).pendingCards).toEqual([
      expect.objectContaining({
        source: "prize",
        card: expect.objectContaining({ faceDown: false }),
      }),
    ]);
  });

  it("the same letter and Continuars with the same seeds give the same game", () => {
    const play = () => {
      const s = callE(table([], { prizePosition: 5 }), 7);
      return proceed(proceed(s, T + 1000, 8), T + 2000, 9);
    };
    expect(play()).toEqual(play());
  });
});

describe("a player leaves while a streak card is shown", () => {
  it("the holder leaving takes the card and its held-back prize, and the next turn's timer runs", () => {
    const s = callE(table([], { prizePosition: 5 }));
    expect(s.heldBack).toEqual([{ kind: "prizeDraw", player: "ana" }]);
    const after = act(s, { type: "playerLeaves", player: "ana" }, T + 1000);
    expect(after.pendingCards).toEqual([]);
    expect(after.heldBack ?? []).toEqual([]);
    expect(after.pauseReasons).toEqual([]);
    expect(after.turn?.player).toBe("bruno");
    expect(isPaused(after.turnTimer!, T + 2000)).toBe(false);
  });

  it("another player leaving keeps the card shown and the timer stopped", () => {
    const s = callE(table());
    const after = act(s, { type: "playerLeaves", player: "carla" }, T + 1000);
    expect(after.pendingCards).toEqual(s.pendingCards);
    expect(after.pauseReasons).toEqual(["incomingCard"]);
    expect(left(after, T + 90000)).toBe(LEFT);
  });

  it("the holder leaving at the round end lets the next round go on", () => {
    const s = callE(table([], { revealed: allButE }));
    expect(s.phase.kind).toBe("roundEnd");
    const after = act(s, { type: "playerLeaves", player: "ana" }, T + 1000);
    expect(after.pendingCards).toEqual([]);
    expect(act(after, { type: "nextRound" }, T + 2000)).not.toBe(after);
  });
});

describe("a Cut In that ends a streak", () => {
  it("a right Cut In guess that completes the guesser's streak holds their card at the round end", () => {
    const s = act(
      {
        ...table([], {}, { streak: 2 }),
        phase: { kind: "cutInGuess", player: "bruno" },
      },
      { type: "guessWord", guess: "pao de queijo", by: "bruno" },
    );
    expect(s.phase.kind).toBe("roundEnd");
    expect(s.pendingCards).toEqual([
      expect.objectContaining({ player: "bruno", source: "streak" }),
    ]);
    expect(act(s, { type: "nextRound" }, T + 1000)).toBe(s);
    const after = proceed(s, T + 1000);
    expect(handOf(after, "bruno")).toHaveLength(1);
  });
});

describe("a held card only takes Continuar, whatever its source and room", () => {
  const choose = (s: GameState, discard: number | "new") =>
    act(
      s,
      {
        type: "resolveIncomingCard",
        pending: s.pendingCards[0]!.id,
        discard,
      },
      T + 1000,
    );

  it("a prize card alone with one slot left refuses giving up and both swaps, then Continuar fills the hand", () => {
    // O at 2 and 12 is on the star; ana has no streak running.
    const s = act(
      {
        ...table(["pressure", "double"], { prizePosition: 2 }),
        players: [
          makePlayer("ana", { hand: [held("pressure"), held("double")] }),
          makePlayer("bruno"),
          makePlayer("carla"),
        ],
      },
      { type: "callLetter", letter: "O" },
    );
    expect(s.pendingCards).toEqual([
      expect.objectContaining({ source: "prize" }),
    ]);
    for (const discard of ["new", 0, 1] as const)
      expect(choose(s, discard)).toBe(s);
    const after = choose(s, 2);
    expect(after.pendingCards).toEqual([]);
    expect(handOf(after)).toEqual([
      "pressure",
      "double",
      s.pendingCards[0]!.card,
    ]);
  });

  it("the prize that turned into a full-hand choice after the streak's Continuar can swap out a card", () => {
    const s = proceed(
      callE(table(["pressure", "double"], { prizePosition: 5 })),
      T + 1000,
    );
    const prize = s.pendingCards[0]!;
    const swapped = choose(s, 0);
    expect(swapped.pendingCards).toEqual([]);
    expect(handOf(swapped)).toEqual([prize.card, "double", handOf(s)[2]]);
  });
});

describe("the last round waits for a waiting card", () => {
  /** The game's last round, the word one letter (E) from done. */
  const lastRound = (hand: CardId[] = [], round: Partial<RoundState> = {}) => {
    const s = table(hand, { revealed: allButE, ...round });
    return {
      ...s,
      settings: {
        ...s.settings,
        gameEnd: { kind: "rounds" as const, rounds: s.roundNumber },
      },
    };
  };
  const next = (s: GameState, now = T + 5000) =>
    act(s, { type: "nextRound" }, now);
  const noStreak = (s: GameState): GameState => ({
    ...s,
    players: s.players.map((p) => (p.id === "ana" ? { ...p, streak: 0 } : p)),
  });

  it("on the last round the podium waits for Continuar on a held card", () => {
    const s = callE(lastRound());
    expect(s.phase.kind).toBe("roundEnd");
    expect(next(s)).toBe(s);
    const after = proceed(s, T + 1000);
    expect(handOf(after)).toEqual([s.pendingCards[0]!.card]);
    expect(next(after).phase.kind).toBe("podium");
  });

  it("on the last round the podium waits for Continuar on a held prize card", () => {
    const s = callE(noStreak(lastRound([], { prizePosition: 5 })));
    expect(s.pendingCards).toEqual([
      expect.objectContaining({ source: "prize" }),
    ]);
    expect(next(s)).toBe(s);
    expect(next(proceed(s, T + 1000)).phase.kind).toBe("podium");
  });

  it("on the last round a letter that earns a streak and a prize card gives two Continuars before the podium", () => {
    const s = callE(lastRound([], { prizePosition: 5 }));
    expect(next(s)).toBe(s);
    const prize = proceed(s, T + 1000);
    expect(prize.pendingCards).toEqual([
      expect.objectContaining({ source: "prize" }),
    ]);
    expect(next(prize)).toBe(prize);
    const after = proceed(prize, T + 2000);
    expect(handOf(after)).toHaveLength(2);
    expect(next(after).phase.kind).toBe("podium");
  });

  it("on the last round the podium waits for a full-hand choice", () => {
    const s = callE(lastRound(["pressure", "double", "x-ray"]));
    expect(isHeldCard(s.pendingCards[0]!, s.players)).toBe(false);
    expect(next(s)).toBe(s);
    const kept = act(
      s,
      {
        type: "resolveIncomingCard",
        pending: s.pendingCards[0]!.id,
        discard: "new",
      },
      T + 1000,
    );
    expect(next(kept).phase.kind).toBe("podium");
  });
});

describe("a player joining at the round end waits", () => {
  const join = (s: GameState) =>
    act(s, { type: "playerJoins", name: "Davi" }, T + 1000);
  const joined = (s: GameState) => s.players.some((p) => p.name === "Davi");

  it("a player joining at the round end waits for Continuar on a held card", () => {
    const s = callE(table([], { revealed: allButE }));
    expect(s.phase.kind).toBe("roundEnd");
    expect(join(s)).toBe(s);
    expect(joined(join(proceed(s, T + 1000)))).toBe(true);
  });

  it("a player joining at the round end waits for a full-hand choice", () => {
    const s = callE(
      table(["pressure", "double", "x-ray"], { revealed: allButE }),
    );
    expect(s.pendingCards).toHaveLength(1);
    expect(join(s)).toBe(s);
  });

  it("a player joining waits for Continuar on the last-place cards", () => {
    const s = callE(table([], { revealed: allButE }));
    const shown = {
      ...proceed(s, T + 1000),
      heldBack: [{ kind: "lastPlaceCards" as const, players: ["bruno"] }],
    };
    expect(join(shown)).toBe(shown);
  });
});
