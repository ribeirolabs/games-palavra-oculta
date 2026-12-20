import { describe, expect, it } from "vitest";
import type { GameState, Player, Timer } from "../types";
import { hostView } from "../view";
import handlers from "./endGame";

const endGame = handlers.endGame;
function player(id: string, score: number): Player {
  return {
    id,
    name: id,
    score,
    hand: [],
    joinedRound: 1,
    streak: 0,
    streakFrozen: false,
    roundPoints: 0,
    wrongGuesses: 0,
    wrongLetters: 0,
    out: false,
  };
}

function game(overrides: Partial<GameState> = {}): GameState {
  return {
    phase: { kind: "turn" },
    settings: {
      gameEnd: { kind: "rounds", rounds: 5 },
      turnSeconds: 60,
      screenMode: "single",
      maxWrongGuesses: 1,
      maxWrongLetters: null,
      hints: true,
      shop: false,
      streakLength: 3,
      shopPrices: { defense: 2, common: 2, uncommon: 4, rare: 7 },
    },
    players: [player("A", 9), player("B", 14)],
    round: null,
    roundNumber: 2,
    turn: { player: "A", lettersCalled: 1, guesses: 0, cardsPlayed: 0 },
    effects: [],
    pendingCards: [],
    cardDetails: null,
    turnTimer: null,
    countdown: null,
    pauseReasons: [],
    events: [],
    lastAction: null,
    nextId: 10,
    usedWords: [],
    ...overrides,
  };
}

function timer(kind: Timer["kind"], extra: Partial<Timer> = {}): Timer {
  return {
    id: `t-${kind}`,
    kind,
    owner: "A",
    durationMs: 5000,
    endsAt: 5000,
    remainingMs: 5000,
    ...extra,
  };
}

describe("endGame", () => {
  it("ending early goes to the podium", () => {
    const state = game();
    const next = endGame(state);
    expect(next.phase).toEqual({ kind: "podium", winners: ["B"] });
    expect(next.players).toEqual(state.players);
  });

  it("ending mid-turn leaves nobody playing now or next", () => {
    const state = game();
    expect(hostView(state).nextPlayer).toBe("B");
    const view = hostView(endGame(state));
    expect(view.turn).toBeNull();
    expect(view.nextPlayer).toBeNull();
  });

  it("ending early with a tie for first shares the win", () => {
    const next = endGame(game({ players: [player("A", 14), player("B", 14)] }));
    expect(next.phase).toEqual({ kind: "podium", winners: ["A", "B"] });
  });

  it("an endless game ends only this way", () => {
    const state = game({
      phase: { kind: "roundEnd", end: { kind: "nobody" } },
    });
    state.settings.gameEnd = { kind: "endless" };
    expect(endGame(state).phase.kind).toBe("podium");
  });

  it("ending during a defense countdown stops it", () => {
    const next = endGame(
      game({
        phase: {
          kind: "reaction",
          attack: { card: "block", from: "A", target: "B", chain: [] },
        },
        countdown: timer("reaction", {
          onExpire: { type: "letAttackThrough" },
        }),
        pauseReasons: ["reaction"],
      }),
    );
    expect(next.phase.kind).toBe("podium");
    expect(next.countdown).toBeNull();
    expect(next.pauseReasons).toEqual([]);
  });

  it("ending during the shop stops the shop timer", () => {
    const next = endGame(
      game({
        phase: { kind: "shop", order: ["A", "B"], index: 0, option: null },
        countdown: timer("shop", { onExpire: { type: "shopSkip" } }),
      }),
    );
    expect(next.phase.kind).toBe("podium");
    expect(next.countdown).toBeNull();
  });

  it("ending while a card waits for the full-hand choice drops it", () => {
    const next = endGame(
      game({
        pendingCards: [{ id: 3, player: "A", card: "double", source: "prize" }],
      }),
    );
    expect(next.phase.kind).toBe("podium");
    expect(next.pendingCards).toEqual([]);
  });

  it("ending a cursed player's game doesn't touch effects", () => {
    const state = game({
      effects: [
        {
          id: 4,
          card: "curse",
          from: "B",
          on: "A",
          sinceRound: 2,
          spent: false,
        },
      ],
    });
    expect(endGame(state).effects).toEqual(state.effects);
  });

  it("there is nothing to end in the lobby", () => {
    const state = game({ phase: { kind: "lobby" } });
    expect(endGame(state)).toBe(state);
  });

  it("ending twice changes nothing", () => {
    const state = game({ phase: { kind: "podium", winners: ["B"] } });
    expect(endGame(state)).toBe(state);
  });
});

describe("endGame in every moment of a game", () => {
  const attack = { card: "block" as const, from: "A", target: "B", chain: [] };
  const play = { player: "A", card: "block" as const };
  const phases: GameState["phase"][] = [
    { kind: "turn" },
    { kind: "choosingTarget", play },
    { kind: "choosingPosition", play: { player: "A", card: "x-ray" } },
    { kind: "choosingLetter", play: { player: "A", card: "banned-letter" } },
    { kind: "choosingSteal", play: { player: "A", card: "card-steal" } },
    { kind: "reaction", attack },
    {
      kind: "choosingRedirectTarget",
      attack: {
        ...attack,
        chain: [{ by: "B", defense: "deflect", to: "A" }],
      },
    },
    { kind: "afterMiss", player: "A", cards: ["second-chance"] },
    { kind: "cutInGuess", player: "B" },
    { kind: "roundEnd", end: { kind: "guessed", by: "B" } },
    { kind: "shop", order: ["A", "B"], index: 1, option: "rare" },
  ];

  it.each(phases.map((phase) => [phase.kind, phase] as const))(
    "ending during %s shows the podium and stops every timer",
    (_, phase) => {
      const state = game({
        phase,
        turnTimer: timer("turn", { endsAt: null }),
        countdown: timer("afterMiss", {
          onExpire: { type: "declineAfterMiss" },
        }),
        pauseReasons: ["afterMiss", "reaction"],
      });
      const next = endGame(state);
      expect(next.phase).toEqual({ kind: "podium", winners: ["B"] });
      expect(next.turnTimer).toBeNull();
      expect(next.countdown).toBeNull();
      expect(next.pauseReasons).toEqual([]);
      expect(next.players).toEqual(state.players);
    },
  );

  it("ending from the open menu leaves no pause behind", () => {
    const next = endGame(game({ pauseReasons: ["menu", "manual", "peek"] }));
    expect(next.pauseReasons).toEqual([]);
  });

  it("ending a points game before anyone reaches the target still shows the podium", () => {
    const state = game();
    state.settings.gameEnd = { kind: "points", target: 100 };
    expect(endGame(state).phase).toEqual({ kind: "podium", winners: ["B"] });
  });

  it("ending with everyone at zero shares the win among all", () => {
    const next = endGame(
      game({ players: [player("A", 0), player("B", 0), player("C", 0)] }),
    );
    expect(next.phase).toEqual({ kind: "podium", winners: ["A", "B", "C"] });
  });

  it("ending doesn't change the state it was given", () => {
    const state = game({
      phase: {
        kind: "reaction",
        attack: { card: "curse", from: "A", target: "B", chain: [] },
      },
      countdown: timer("reaction", { onExpire: { type: "letAttackThrough" } }),
      pauseReasons: ["reaction"],
    });
    const before = structuredClone(state);
    endGame(state);
    expect(state).toEqual(before);
  });
});
