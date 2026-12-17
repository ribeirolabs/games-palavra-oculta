import { afterEach, describe, expect, it, vi } from "vitest";
import { makePlayer, makeRound, makeState } from "../fixtures";
import { toHeldCard } from "./hand";
import type { CardDefinition, CardId, GameState, Letter } from "./types";
import { publicView } from "./view";

// The registered cards, replaced per test with fakes.
const { cards } = vi.hoisted(() => ({
  cards: {} as Partial<Record<string, CardDefinition>>,
}));
vi.mock("./cards", () => ({
  getCard: (id: string) => cards[id],
  allCards: () => Object.values(cards),
}));

afterEach(() => {
  for (const id of Object.keys(cards)) delete cards[id];
});

function fake(id: CardId, hooks: Partial<CardDefinition>): CardDefinition {
  const definition: CardDefinition = {
    id,
    type: "advantage",
    timing: "turn",
    needs: "nothing",
    canPlay: () => true,
    play: (state) => state,
    ...hooks,
  };
  cards[id] = definition;
  return definition;
}

const serialized = (value: unknown) => JSON.stringify(value);

const roundEnd: GameState["phase"] = {
  kind: "roundEnd",
  end: { kind: "nobody" },
};

describe("the word", () => {
  it("the TV view has no hidden letter", () => {
    const view = publicView(
      makeState({ round: makeRound({ revealed: [0, 5, 9] }) }),
    );
    expect(view.tiles).toEqual([
      "p",
      null,
      null,
      " ",
      null,
      "e",
      " ",
      null,
      null,
      "e",
      null,
      null,
      null,
    ]);
    expect(serialized(view)).not.toContain("queijo");
    expect(serialized(view)).not.toContain("pão");
  });

  it("revealed letters keep their accent", () => {
    const view = publicView(makeState({ round: makeRound({ revealed: [1] }) }));
    expect(view.tiles[1]).toBe("ã");
  });

  it("a phrase shows its spaces from the start", () => {
    const { tiles } = publicView(makeState());
    tiles.forEach((tile, i) =>
      expect(tile).toBe(i === 3 || i === 6 ? " " : null),
    );
  });

  it("the word shows whole at the round end", () => {
    const view = publicView(makeState({ phase: roundEnd }));
    expect(view.tiles.join("")).toBe("pão de queijo");
  });

  it("the word stays hidden on the podium", () => {
    const view = publicView(
      makeState({ phase: { kind: "podium", winners: ["ana"] } }),
    );
    expect(view.tiles[0]).toBeNull();
    expect(serialized(view)).not.toContain("queijo");
  });

  it("no round, no tiles", () => {
    const view = publicView(makeState({ round: null }));
    expect(view.tiles).toEqual([]);
    expect(view.category).toBeNull();
    expect(view.prizePosition).toBeNull();
  });

  it("the prize position is passed on", () => {
    const view = publicView(
      makeState({ round: makeRound({ prizePosition: 7 }) }),
    );
    expect(view.prizePosition).toBe(7);
  });

  it("the category follows the hints option", () => {
    const state = makeState();
    expect(publicView(state).category).toBe("food");
    const off = { ...state, settings: { ...state.settings, hints: false } };
    expect(publicView(off).category).toBeNull();
  });

  it("the word is worth double its hidden letters", () => {
    expect(publicView(makeState()).wordValue).toBe(22);
    const revealed = makeState({ round: makeRound({ revealed: [0, 5, 9] }) });
    expect(publicView(revealed).wordValue).toBe(16);
    expect(publicView(makeState({ round: null })).wordValue).toBe(0);
  });

  it("lastAction shows only its type", () => {
    const view = publicView(
      makeState({ lastAction: { type: "guessWord", guess: "pao de queixo" } }),
    );
    expect(view.lastActionType).toBe("guessWord");
    expect(serialized(view)).not.toContain("queixo");
  });
});

describe("letters", () => {
  it("called letters in the word are correct, others wrong", () => {
    const { letters } = publicView(
      makeState({ round: makeRound({ called: ["A", "Z"] }) }),
    );
    expect(letters.A).toBe("correct");
    expect(letters.Z).toBe("wrong");
  });

  it("C reveals Ç", () => {
    const { letters } = publicView(
      makeState({ round: makeRound({ word: "açaí", called: ["C"] }) }),
    );
    expect(letters.C).toBe("correct");
  });

  it("removed letters are marked", () => {
    const { letters } = publicView(
      makeState({ round: makeRound({ removed: ["K", "W", "Y"] }) }),
    );
    expect([letters.K, letters.W, letters.Y]).toEqual([
      "removed",
      "removed",
      "removed",
    ]);
  });

  it("banned letters are marked", () => {
    const { letters } = publicView(
      makeState({
        round: makeRound({ banned: [{ letter: "R", by: "ana" }] }),
      }),
    );
    expect(letters.R).toBe("banned");
  });

  it("every other letter is unused", () => {
    expect(publicView(makeState()).letters.B).toBe("unused");
    const { letters } = publicView(makeState({ round: null }));
    const keys = Object.keys(letters) as Letter[];
    expect(keys).toEqual("ABCDEFGHIJKLMNOPQRSTUVWXYZ".split(""));
    expect(keys.every((k) => letters[k] === "unused")).toBe(true);
  });
});

describe("hidden defenses", () => {
  const withHand = (...hand: ReturnType<typeof toHeldCard>[]) =>
    makeState({
      players: [
        makePlayer("ana", { hand }),
        makePlayer("bruno"),
        makePlayer("carla"),
      ],
    });

  it("no view names a face-down defense", () => {
    const view = publicView(
      withHand(toHeldCard("shield"), toHeldCard("double")),
    );
    expect(view.players[0]?.hand).toEqual([
      { faceDown: true },
      { faceDown: false, card: "double", roundsLeft: null },
    ]);
    expect(serialized(view)).not.toContain("shield");
  });

  it("a revealed defense that wasn't used shows face up", () => {
    const view = publicView(
      withHand({ card: "deflect", faceUp: true, roundsLeft: null }),
    );
    expect(view.players[0]?.hand[0]).toEqual({
      faceDown: false,
      card: "deflect",
      roundsLeft: null,
    });
  });

  it("a waiting defense shows only its back", () => {
    const view = publicView(
      makeState({
        pendingCards: [
          { id: 1, player: "ana", card: "reverse", source: "streak" },
        ],
      }),
    );
    expect(view.pendingCards[0]?.card).toEqual({ faceDown: true });
    expect(serialized(view)).not.toContain("reverse");
  });

  it("an earned defense's event shows only its back", () => {
    const earned = (id: number, card: CardId) => ({
      id,
      kind: "cardEarned" as const,
      player: "ana",
      card,
      source: "streak" as const,
      fullHand: false,
    });
    const view = publicView(
      makeState({ events: [earned(1, "capture"), earned(2, "toll")] }),
    );
    expect(view.events).toEqual([
      { ...earned(1, "capture"), card: { faceDown: true } },
      {
        ...earned(2, "toll"),
        card: { faceDown: false, card: "toll", roundsLeft: 3 },
      },
    ]);
    expect(serialized(view)).not.toContain("capture");
  });

  it("other events are passed as they are", () => {
    const events: GameState["events"] = [
      { id: 1, kind: "letterMissed", player: "ana", letter: "Z" },
    ];
    expect(publicView(makeState({ events })).events).toEqual(events);
  });

  it("a rare card shows its rounds left", () => {
    const view = publicView(
      withHand({ card: "toll", faceUp: true, roundsLeft: 2 }),
    );
    expect(view.players[0]?.hand[0]).toEqual({
      faceDown: false,
      card: "toll",
      roundsLeft: 2,
    });
  });

  it("the defense countdown names revealed cards only", () => {
    const phase: GameState["phase"] = {
      kind: "reaction",
      attack: {
        card: "block",
        from: "ana",
        target: "carla",
        chain: [{ by: "bruno", defense: "deflect", to: "carla" }],
      },
    };
    expect(publicView(makeState({ phase })).phase).toEqual(phase);
  });
});

describe("players and timers", () => {
  it("the streak is hidden with the shop on", () => {
    const state = makeState({
      players: [makePlayer("ana", { streak: 2 })],
    });
    expect(publicView(state).players[0]?.streak).toBe(2);
    const shop = { ...state, settings: { ...state.settings, shop: true } };
    expect(publicView(shop).players[0]?.streak).toBeNull();
  });

  it("the wrong-guess limit comes from the setting", () => {
    const view = publicView(makeState());
    expect(view.players.map((p) => p.maxWrongGuesses)).toEqual([2, 2, 2]);
  });

  it("a card can raise one player's limit", () => {
    fake("extra-life", {
      maxWrongGuesses: (_state, player, base) =>
        player === "ana" ? base + 1 : base,
    });
    const view = publicView(makeState());
    expect(view.players.map((p) => p.maxWrongGuesses)).toEqual([3, 2, 2]);
  });

  it("a timer's follow-up stays out of the view", () => {
    const timer = {
      id: "t1",
      kind: "shop" as const,
      owner: "ana",
      durationMs: 10_000,
      endsAt: 20_000,
      remainingMs: 10_000,
    };
    const view = publicView(
      makeState({
        countdown: { ...timer, onExpire: { type: "shopSkip" } },
        turnTimer: { ...timer, id: "t2", kind: "turn" },
      }),
    );
    expect(view.countdown).toEqual(timer);
    expect(view.countdown).not.toHaveProperty("onExpire");
    expect(view.turnTimer).toEqual({ ...timer, id: "t2", kind: "turn" });
  });

  it("the rest of the game is passed as it is", () => {
    const state = makeState({
      cardDetails: { owner: "ana", index: 0 },
      pauseReasons: ["cardDetails"],
    });
    const view = publicView(state);
    expect(view.phase).toBe(state.phase);
    expect(view.settings).toBe(state.settings);
    expect(view.roundNumber).toBe(1);
    expect(view.turn).toBe(state.turn);
    expect(view.effects).toBe(state.effects);
    expect(view.cardDetails).toBe(state.cardDetails);
    expect(view.pauseReasons).toBe(state.pauseReasons);
  });
});
