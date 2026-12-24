import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { makePlayer, makeRound, makeState, sampleSettings } from "../fixtures";
import { toHeldCard } from "./hand";
import { canPlayCard } from "./actions/playCard";
import allOrNothing from "./cards/all-or-nothing";
import block from "./cards/block";
import cardSteal from "./cards/card-steal";
import double from "./cards/double";
import pressure from "./cards/pressure";
import secondChance from "./cards/second-chance";
import toll from "./cards/toll";
import { reduce } from "./reduce";
import { closeRound } from "./round";
import type {
  ActionInput,
  ActiveEffect,
  CardDefinition,
  CardId,
  GameState,
  HeldCard,
  Letter,
} from "./types";
import { hostView, publicView, singleView } from "./view";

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

function freeze(value: unknown): void {
  if (value && typeof value === "object") {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
}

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

describe("the word's value", () => {
  // The real cards: the value must follow their own scoring.
  beforeEach(() => {
    for (const card of [double, allOrNothing, toll, secondChance])
      cards[card.id] = card;
  });

  const on = (player: string, ...ids: CardId[]): ActiveEffect[] =>
    ids.map((card, i) => ({
      id: 100 + i,
      card,
      from: player,
      on: player,
      sinceRound: 1,
      spent: false,
    }));
  const value = (state: GameState) => publicView(state).wordValue;
  const act = (state: GameState, input: ActionInput) =>
    reduce(state, { ...input, now: 1000, seed: 1 });
  const cutIn: GameState["phase"] = { kind: "cutInGuess", player: "bruno" };
  // J0 A1 B2 U3 T4 I5 C6 A7 B8 A9
  const aboveHalf = makeRound({ word: "jabuticaba", revealed: [0, 2, 6, 8] });
  const atHalf = makeRound({ word: "jabuticaba", revealed: [1, 2, 7, 8, 9] });

  const scored: [string, number, Partial<GameState>][] = [
    ["no card", 22, {}],
    ["one Double", 44, { effects: on("ana", "double") }],
    ["two Doubles", 88, { effects: on("ana", "double", "double") }],
    ["All or Nothing", 66, { effects: on("ana", "all-or-nothing") }],
    [
      "a Double and All or Nothing",
      132,
      { effects: on("ana", "double", "all-or-nothing") },
    ],
    [
      "All or Nothing above half hidden",
      36,
      { round: aboveHalf, effects: on("ana", "all-or-nothing") },
    ],
    [
      "All or Nothing at half hidden",
      10,
      { round: atHalf, effects: on("ana", "all-or-nothing") },
    ],
    [
      "a Double and All or Nothing at half hidden",
      20,
      { round: atHalf, effects: on("ana", "double", "all-or-nothing") },
    ],
    ["another player's Double", 22, { effects: on("bruno", "double") }],
    [
      "a Cut In over the turn player's cards",
      22,
      { phase: cutIn, effects: on("ana", "double", "all-or-nothing") },
    ],
    [
      "a Cut In by a player with a Double",
      44,
      { phase: cutIn, effects: on("bruno", "double") },
    ],
  ];

  it.each(scored)("%s: %i, and the guess scores it", (_, points, over) => {
    const state = makeState(over);
    expect(value(state)).toBe(points);
    const guesser = state.phase.kind === "cutInGuess" ? "bruno" : "ana";
    const next = act(state, { type: "judgeGuess", correct: true });
    expect(next.players.find((p) => p.id === guesser)?.score).toBe(points);
  });

  it("a wrong guess leaves the Double in the value, and so does Second Chance", () => {
    const state = makeState({
      players: [
        makePlayer("ana", { hand: [toHeldCard("second-chance")] }),
        makePlayer("bruno"),
      ],
      effects: on("ana", "double"),
    });
    const missed = act(state, { type: "judgeGuess", correct: false });
    expect(missed.phase.kind).toBe("afterMiss");
    expect(value(missed)).toBe(44);
    const saved = act(missed, {
      type: "playCard",
      player: "ana",
      card: "second-chance",
    });
    expect(saved.phase.kind).toBe("turn");
    expect(saved.turn?.player).toBe("ana");
    expect(value(saved)).toBe(44);
  });

  it("Toll doesn't lower the value", () => {
    const tolled = on("ana", "toll").map((e) => ({ ...e, from: "bruno" }));
    expect(value(makeState({ effects: tolled }))).toBe(22);
    const both = [...tolled, ...on("ana", "double")];
    expect(value(makeState({ effects: both }))).toBe(44);
  });

  it("no round is worth nothing, even with a Double", () => {
    const effects = on("ana", "double");
    expect(value(makeState({ round: null, effects }))).toBe(0);
  });

  it("with no turn, a leftover Double doesn't count", () => {
    const effects = on("ana", "double");
    expect(value(makeState({ turn: null, effects }))).toBe(22);
  });

  it("a round nobody won shows the plain value, a guessed one 0", () => {
    const state = makeState({ effects: on("ana", "double") });
    expect(value(closeRound(state, { kind: "nobody" }))).toBe(22);
    expect(value(act(state, { type: "judgeGuess", correct: true }))).toBe(0);
  });

  it("showing the value uses no card up", () => {
    const state = makeState({ effects: on("ana", "double", "all-or-nothing") });
    freeze(state);
    const view = hostView(state);
    expect(view.wordValue).toBe(132);
    expect(view.effects.map((e) => e.card)).toEqual([
      "double",
      "all-or-nothing",
    ]);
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

  it("a stolen card's event shows it face up, with the rounds it has left", () => {
    const stolen = (card: CardId, roundsLeft: number | null) => {
      const held = { card, faceUp: true, roundsLeft };
      const { events } = publicView(
        makeState({
          players: [makePlayer("ana", { hand: [held] })],
          events: [
            {
              id: 1,
              kind: "cardEarned",
              player: "ana",
              card,
              source: "steal",
              waits: false,
              from: "bruno",
            },
          ],
        }),
      );
      return events[0];
    };
    expect(stolen("shield", null)).toMatchObject({
      card: { faceDown: false, card: "shield" },
    });
    expect(stolen("toll", 1)).toMatchObject({
      card: { card: "toll", roundsLeft: 1 },
    });
  });

  it("an earned defense's event shows only its back", () => {
    const earned = (id: number, card: CardId) => ({
      id,
      kind: "cardEarned" as const,
      player: "ana",
      card,
      source: "streak" as const,
      waits: false,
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

  it("a discarded defense in a purchase event shows only its back", () => {
    const bought = (id: number, discarded: CardId | null) => ({
      id,
      kind: "shopBought" as const,
      player: "ana",
      option: "common" as const,
      discarded,
      discardedIndex: null,
    });
    const view = publicView(
      makeState({
        events: [bought(1, "deflect"), bought(2, "double"), bought(3, null)],
      }),
    );
    expect(view.events).toEqual([
      { ...bought(1, "deflect"), discarded: { faceDown: true } },
      {
        ...bought(2, "double"),
        discarded: { faceDown: false, card: "double", roundsLeft: null },
      },
      bought(3, null),
    ]);
    expect(serialized(view)).not.toContain("deflect");
  });

  it("other events are passed as they are", () => {
    const events: GameState["events"] = [
      { id: 1, kind: "letterMissed", player: "ana", letter: "Z" },
      { id: 2, kind: "cardPlayed", player: "ana", card: "x-ray", index: 0 },
      { id: 3, kind: "letterBanned", player: "ana", letter: "B" },
      {
        id: 4,
        kind: "lettersRemoved",
        player: "ana",
        card: "remove-3-letters",
        index: 0,
        letters: ["Z", "B", "F"],
      },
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
      players: [makePlayer("ana", { hand: [toHeldCard("block")] })],
      cardDetails: { owner: "ana", index: 0 },
      pauseReasons: ["cardDetails"],
    });
    const view = publicView(state);
    expect(view.phase).toBe(state.phase);
    expect(view.settings).toBe(state.settings);
    expect(view.roundNumber).toBe(1);
    expect(view.turn).toBe(state.turn);
    expect(view.effects).toBe(state.effects);
    expect(view.cardDetails).toEqual({
      at: state.cardDetails,
      owner: "ana",
      card: { faceDown: false, card: "block", roundsLeft: null },
    });
    expect(view.pauseReasons).toBe(state.pauseReasons);
  });
});

describe("host views", () => {
  it("the admin view has the word", () => {
    expect(hostView(makeState()).word).toBe("pão de queijo");
    expect(hostView(makeState({ round: null })).word).toBe("");
  });

  it("the single screen's view has no word unless the host is peeking", () => {
    const view = singleView(makeState());
    expect(view.word).toBe("");
    expect(serialized(view)).not.toContain("queijo");
    const peek = singleView(makeState({ pauseReasons: ["peek"] }));
    expect(peek.word).toBe("pão de queijo");
  });

  it("no host view shows a typed guess", () => {
    const state = makeState({
      lastAction: { type: "guessWord", guess: "pao de queixo" },
    });
    expect(serialized(hostView(state))).not.toContain("queixo");
    expect(serialized(singleView(state))).not.toContain("queixo");
  });

  it("no host view names a face-down defense", () => {
    const state = makeState({
      players: [
        makePlayer("ana", { hand: [toHeldCard("shield")] }),
        makePlayer("bruno"),
      ],
    });
    expect(serialized(hostView(state))).not.toContain("shield");
  });

  it("no host view shows a streak with the shop on", () => {
    const state = makeState({ players: [makePlayer("ana", { streak: 2 })] });
    const shop = { ...state, settings: { ...state.settings, shop: true } };
    expect(hostView(shop).players[0]?.streak).toBeNull();
    expect(singleView(shop).players[0]?.streak).toBeNull();
  });
});

describe("playable cards", () => {
  function withCards() {
    fake("double", { timing: "turn", canPlay: () => true });
    fake("x-ray", { timing: "turn", canPlay: () => false });
    fake("second-chance", { timing: "afterMiss", canPlay: () => true });
    fake("shield", { type: "reaction", timing: "defense" });
  }

  const holding = (overrides: Partial<GameState>, ...hand: HeldCard[]) =>
    makeState({
      players: [
        makePlayer("ana", { hand }),
        makePlayer("bruno", {
          hand: [toHeldCard("second-chance"), toHeldCard("double")],
        }),
        makePlayer("carla", {
          hand: [
            { card: "shield", faceUp: true, roundsLeft: null },
            toHeldCard("double"),
          ],
        }),
      ],
      ...overrides,
    });

  const anaHand = [toHeldCard("double"), toHeldCard("x-ray")];
  const afterMiss: GameState["phase"] = {
    kind: "afterMiss",
    player: "bruno",
    cards: ["second-chance"],
  };

  it("only cards the acting player can play now", () => {
    withCards();
    expect(hostView(holding({}, ...anaHand)).playable).toEqual(["double"]);
  });

  it("the view agrees with the action", () => {
    withCards();
    const states = [
      holding({}, ...anaHand),
      holding({ phase: afterMiss }),
      holding({ cardDetails: { owner: "ana", index: 0 } }, ...anaHand),
    ];
    for (const state of states) {
      const acting =
        state.phase.kind === "afterMiss" ? state.phase.player : "ana";
      const hand = state.players.find((p) => p.id === acting)?.hand ?? [];
      expect(hostView(state).playable).toEqual(
        hand
          .map((h) => h.card)
          .filter((card) => canPlayCard(state, acting, card)),
      );
    }
  });

  it("nothing is playable while card details are open or a full-hand card waits", () => {
    withCards();
    const details = holding(
      { cardDetails: { owner: "ana", index: 0 } },
      ...anaHand,
    );
    expect(hostView(details).playable).toEqual([]);
    const waiting = holding(
      {
        pendingCards: [
          { id: 1, player: "bruno", card: "toll", source: "streak" },
        ],
      },
      ...anaHand,
    );
    expect(hostView(waiting).playable).toEqual([]);
  });

  it("a face-down card is never playable", () => {
    withCards();
    fake("shield", { type: "reaction", timing: "turn", canPlay: () => true });
    const state = holding({}, toHeldCard("shield"), toHeldCard("double"));
    expect(hostView(state).playable).toEqual(["double"]);
  });

  it("a card with no definition isn't playable", () => {
    withCards();
    const state = holding({}, toHeldCard("curse"), toHeldCard("double"));
    expect(hostView(state).playable).toEqual(["double"]);
  });

  it("after a miss, the player who missed acts", () => {
    withCards();
    expect(hostView(holding({ phase: afterMiss })).playable).toEqual([
      "second-chance",
    ]);
  });

  const reaction: GameState["phase"] = {
    kind: "reaction",
    attack: { card: "block", from: "ana", target: "carla", chain: [] },
  };

  it("during the defense countdown, the target's defenses are playable", () => {
    withCards();
    expect(hostView(holding({ phase: reaction })).playable).toEqual(["shield"]);
  });

  it("a face-down defense isn't playable in the countdown", () => {
    withCards();
    const state = holding({ phase: reaction });
    const hidden = {
      ...state,
      players: state.players.map((p) =>
        p.id === "carla" ? { ...p, hand: [toHeldCard("shield")] } : p,
      ),
    };
    expect(hostView(hidden).playable).toEqual([]);
  });

  it("nothing is playable in the countdown while card details are open", () => {
    withCards();
    const state = holding({
      phase: reaction,
      cardDetails: { owner: "carla", index: 0 },
    });
    expect(hostView(state).playable).toEqual([]);
  });

  it("a defense whose rules say no isn't playable", () => {
    withCards();
    fake("shield", {
      type: "reaction",
      timing: "defense",
      canPlay: () => false,
    });
    expect(hostView(holding({ phase: reaction })).playable).toEqual([]);
  });

  it("nothing is playable between rounds", () => {
    withCards();
    expect(hostView(holding({ phase: roundEnd }, ...anaHand)).playable).toEqual(
      [],
    );
  });
});

describe("targets", () => {
  const choosing: GameState["phase"] = {
    kind: "choosingTarget",
    play: { player: "ana", card: "block" },
  };

  it("an attack can't target its own player", () => {
    expect(hostView(makeState({ phase: choosing })).targets).toEqual([
      "bruno",
      "carla",
    ]);
  });

  it("a card's own target rule is followed", () => {
    fake("block", {
      type: "attack",
      needs: "target",
      canTarget: (_state, _from, target) => target !== "carla",
    });
    expect(hostView(makeState({ phase: choosing })).targets).toEqual(["bruno"]);
  });

  it("a redirected attack can go to anyone but the player redirecting, the attacker included", () => {
    const state = makeState({
      phase: {
        kind: "choosingRedirectTarget",
        attack: { card: "block", from: "ana", target: "bruno", chain: [] },
      },
      players: ["ana", "bruno", "carla", "dani"].map((id) => makePlayer(id)),
    });
    expect(hostView(state).targets).toEqual(["ana", "carla", "dani"]);
  });

  it("an away player is never a target, and is one again once back", () => {
    const attack = {
      card: "block" as const,
      from: "ana",
      target: "bruno",
      chain: [],
    };
    const game = (carlaAway: boolean, phase: GameState["phase"]) =>
      hostView(
        makeState({
          phase,
          players: ["ana", "bruno", "carla", "dani"].map((id) =>
            makePlayer(id, { away: id === "carla" && carlaAway }),
          ),
        }),
      ).targets;
    const redirecting = {
      kind: "choosingRedirectTarget" as const,
      attack,
    };
    expect(game(true, choosing)).toEqual(["bruno", "dani"]);
    expect(game(true, redirecting)).toEqual(["ana", "dani"]);
    expect(game(false, choosing)).toEqual(["bruno", "carla", "dani"]);
    expect(game(false, redirecting)).toEqual(["ana", "carla", "dani"]);
  });

  it("no targets outside a choosing step", () => {
    expect(hostView(makeState()).targets).toEqual([]);
  });
});

describe("next player", () => {
  it("the next player follows the turn order", () => {
    expect(publicView(makeState()).nextPlayer).toBe("bruno");
  });

  it("an out player isn't next", () => {
    const state = makeState({
      players: [
        makePlayer("ana"),
        makePlayer("bruno", { out: true }),
        makePlayer("carla"),
      ],
    });
    expect(publicView(state).nextPlayer).toBe("carla");
  });

  it("a card that skips a turn is respected", () => {
    fake("block", {
      turnStart: (state, player) => ({ state, skip: player === "bruno" }),
    });
    expect(publicView(makeState()).nextPlayer).toBe("carla");
  });

  it("no next player between rounds", () => {
    const state = makeState({ phase: roundEnd, turn: null });
    expect(publicView(state).nextPlayer).toBeNull();
  });

  it("building a view never changes the game", () => {
    const seen: string[] = [];
    fake("block", {
      turnStart: (state, player) => {
        seen.push(player);
        return { state: { ...state, roundNumber: 99 }, skip: false };
      },
    });
    const state = structuredClone(makeState());
    freeze(state);
    const view = hostView(state);
    expect(seen).toEqual(["bruno"]);
    expect(view.nextPlayer).toBe("bruno");
    expect(view.roundNumber).toBe(1);
  });
});

describe("card details", () => {
  const details = (over: Partial<GameState>) =>
    makeState({
      players: [
        makePlayer("ana", { hand: [toHeldCard("block")] }),
        makePlayer("bruno", { hand: [toHeldCard("shield")] }),
        makePlayer("carla"),
      ],
      pauseReasons: ["cardDetails"],
      ...over,
    });
  const views = (state: GameState) =>
    [publicView(state), hostView(state), singleView(state)].map(serialized);
  const attack = {
    card: "block" as const,
    from: "ana",
    target: "bruno",
    chain: [],
  };

  it("a hand card's details show the card", () => {
    const at = { kind: "hand" as const, owner: "ana", index: 0 };
    expect(publicView(details({ cardDetails: at })).cardDetails).toEqual({
      at,
      owner: "ana",
      card: { faceDown: false, card: "block", roundsLeft: null },
    });
  });

  it('a face-down defense in a hand opens as "a defense"', () => {
    const state = details({ cardDetails: { owner: "bruno", index: 0 } });
    expect(publicView(state).cardDetails?.card).toEqual({ faceDown: true });
    for (const view of views(state)) expect(view).not.toContain("shield");
  });

  it('a face-down waiting defense opens as "a defense" in every view', () => {
    const state = details({
      pendingCards: [{ id: 1, player: "ana", card: "shield", source: "prize" }],
      cardDetails: { kind: "pending", id: 1 },
    });
    expect(publicView(state).cardDetails).toMatchObject({
      owner: "ana",
      card: { faceDown: true },
    });
    for (const view of views(state)) expect(view).not.toContain("shield");
  });

  it("a rare waiting card shows its full count", () => {
    const state = details({
      pendingCards: [{ id: 1, player: "ana", card: "toll", source: "streak" }],
      cardDetails: { kind: "pending", id: 1 },
    });
    expect(publicView(state).cardDetails?.card).toEqual({
      faceDown: false,
      card: "toll",
      roundsLeft: 3,
    });
  });

  it("the attack card's details name its owner", () => {
    const state = details({
      phase: { kind: "reaction", attack },
      cardDetails: { kind: "attack" },
    });
    expect(publicView(state).cardDetails).toEqual({
      at: { kind: "attack" },
      owner: "ana",
      card: { faceDown: false, card: "block", roundsLeft: null },
    });
  });

  it("a Toll's count shows in its attack-card details", () => {
    const count = (phase: GameState["phase"]) => {
      const card = publicView(
        details({ phase, cardDetails: { kind: "attack" } }),
      ).cardDetails?.card;
      return card && !card.faceDown ? card.roundsLeft : undefined;
    };
    expect(
      count({
        kind: "reaction",
        attack: { ...attack, card: "toll", roundsLeft: 2 },
      }),
    ).toBe(2);
    expect(
      count({
        kind: "choosingTarget",
        play: { player: "ana", card: "toll", roundsLeft: 1 },
      }),
    ).toBe(1);
    expect(count({ kind: "choosingRedirectTarget", attack })).toBeNull();
  });

  it("details pointing at a card that is gone show nothing", () => {
    expect(
      publicView(details({ cardDetails: { kind: "pending", id: 9 } }))
        .cardDetails,
    ).toBeNull();
    expect(
      publicView(details({ cardDetails: { owner: "ana", index: 1 } }))
        .cardDetails,
    ).toBeNull();
  });

  it("no details open shows nothing", () => {
    expect(publicView(details({ cardDetails: null })).cardDetails).toBeNull();
  });
});

describe("cursed and blocked marks", () => {
  const marks = (state: GameState) =>
    publicView(state).players.map(({ id, cursed, blocked }) => ({
      id,
      cursed,
      blocked,
    }));

  it("a player is marked cursed or blocked by a card's hook", () => {
    fake("curse", {
      mark: (_, player) =>
        player === "bruno" ? "cursed" : player === "carla" ? "blocked" : null,
    });
    expect(marks(makeState())).toEqual([
      { id: "ana", cursed: false, blocked: false },
      { id: "bruno", cursed: true, blocked: false },
      { id: "carla", cursed: false, blocked: true },
    ]);
  });

  it("no hook marks nobody", () => {
    fake("double", {});
    for (const mark of marks(makeState()))
      expect(mark).toMatchObject({ cursed: false, blocked: false });
  });

  it("two hooks can mark one player twice over", () => {
    fake("curse", { mark: (_, p) => (p === "bruno" ? "cursed" : null) });
    fake("block", { mark: (_, p) => (p === "bruno" ? "blocked" : null) });
    expect(marks(makeState())[1]).toEqual({
      id: "bruno",
      cursed: true,
      blocked: true,
    });
  });
});

describe("the waiting Double", () => {
  const double = (id: number, slot?: number): ActiveEffect => ({
    id,
    card: "double",
    from: "ana",
    on: "ana",
    sinceRound: 1,
    spent: false,
    ...(slot !== undefined && { slot }),
  });
  const waiting = (...effects: ActiveEffect[]) =>
    publicView(makeState({ effects })).players.map((p) => p.waitingDouble);

  it("only its owner has a waiting Double, with its slot and ×2", () => {
    expect(waiting(double(50, 1))).toEqual([{ slot: 1, times: 2 }, null, null]);
  });

  it("two waiting Doubles are ×4 and three ×8, in the first one's slot", () => {
    expect(waiting(double(50, 2), double(51, 0))[0]).toEqual({
      slot: 2,
      times: 4,
    });
    expect(waiting(double(50, 2), double(51, 0), double(52, 1))[0]).toEqual({
      slot: 2,
      times: 8,
    });
  });

  it("nobody has a waiting Double when none was played", () => {
    expect(waiting()).toEqual([null, null, null]);
  });

  it("a Double saved without its slot counts as slot 0", () => {
    expect(waiting(double(50))[0]).toEqual({ slot: 0, times: 2 });
  });
});

describe("after the round", () => {
  it("the round end names who gets the last-place card", () => {
    const state = makeState({
      phase: roundEnd,
      roundNumber: 1,
      players: [
        makePlayer("ana", { score: 10 }),
        makePlayer("bruno", { score: 2 }),
        makePlayer("carla", { score: 8 }),
      ],
    });
    expect(publicView(state).afterRound).toEqual({
      podium: false,
      lastPlace: ["bruno"],
    });
  });

  it("the round end says the podium comes next", () => {
    const state = makeState({
      phase: roundEnd,
      roundNumber: 5,
      settings: { ...sampleSettings, gameEnd: { kind: "rounds", rounds: 5 } },
      players: [makePlayer("ana", { score: 10 }), makePlayer("bruno")],
    });
    expect(publicView(state).afterRound).toEqual({
      podium: true,
      lastPlace: [],
    });
  });

  it("no round-end info outside a round end", () => {
    expect(publicView(makeState()).afterRound).toBeNull();
  });
});

describe("the open card can be played", () => {
  const up = (card: CardId): HeldCard => ({
    card,
    faceUp: true,
    roundsLeft: null,
  });

  /** Ana's turn, with real rules for All or Nothing and Double. */
  function open(
    cardDetails: GameState["cardDetails"],
    overrides: Partial<GameState> = {},
  ) {
    cards["all-or-nothing"] = allOrNothing;
    cards.double = double;
    fake("cut-in", { timing: "outOfTurn" });
    fake("pressure", { timing: "anyTurn" });
    fake("second-chance", { timing: "afterMiss" });
    fake("shield", { type: "reaction" });
    return makeState({
      players: [
        makePlayer("ana", {
          roundPoints: 2,
          hand: [up("all-or-nothing"), up("double"), toHeldCard("shield")],
        }),
        makePlayer("bruno", {
          hand: [up("cut-in"), up("pressure"), up("double")],
        }),
      ],
      round: makeRound({ revealed: [] }),
      turn: { player: "ana" },
      cardDetails,
      ...overrides,
    });
  }
  const can = (state: GameState) => hostView(state).openCardPlayable;
  const mine = (index: number) => ({ owner: "ana", index });

  it("when it could be with its details closed", () => {
    for (const index of [0, 1]) {
      const state = open(mine(index));
      expect(hostView(state).playable).toEqual([]);
      expect(can(state)).toBe(true);
      expect(can(open({ kind: "hand", ...mine(index) }))).toBe(true);
    }
  });

  it("the same after a reload", () => {
    const state = open(mine(0));
    expect(can(JSON.parse(serialized(state)) as GameState)).toBe(true);
  });

  it("not with nothing open", () => {
    expect(can(open(null))).toBe(false);
  });

  it("not a played Double, even with another in the hand", () => {
    const played = reduce(open(null), {
      type: "playCard",
      player: "ana",
      card: "double",
      now: 0,
      seed: 0,
    });
    const state: GameState = {
      ...played,
      players: played.players.map((p) =>
        p.id === "ana" ? { ...p, hand: [up("double")] } : p,
      ),
      cardDetails: { kind: "waiting", owner: "ana" },
    };
    expect(hostView(state).cardDetails).not.toBeNull();
    expect(can(state)).toBe(false);
    expect(can({ ...state, cardDetails: mine(0) })).toBe(true);
  });

  it("not a closed All or Nothing", () => {
    const { round } = open(null);
    const revealed = Array.from(round!.word, (_, i) => i).slice(1);
    const state = open(mine(0), { round: makeRound({ revealed }) });
    expect(hostView(state).allOrNothingClosed).toBe("half");
    expect(can(state)).toBe(false);
  });

  it("not another player's card, even one they could play now", () => {
    const state = open(null);
    for (const card of ["cut-in", "pressure"] as const)
      expect(canPlayCard(state, "bruno", card)).toBe(true);
    for (const index of [0, 1, 2])
      expect(can(open({ owner: "bruno", index }))).toBe(false);
  });

  it("not a face-down card", () => {
    expect(canPlayCard(open(null), "ana", "shield")).toBe(true);
    expect(can(open(mine(2)))).toBe(false);
  });

  it("not while another card waits for a full-hand choice", () => {
    const state = open(mine(1), {
      pendingCards: [{ id: 1, player: "ana", card: "toll", source: "streak" }],
    });
    expect(can(state)).toBe(false);
  });

  it("not outside the turn", () => {
    const state = open(mine(0), {
      phase: { kind: "afterMiss", player: "ana", cards: ["second-chance"] },
      players: [makePlayer("ana", { hand: [up("second-chance")] })],
    });
    expect(
      canPlayCard({ ...state, cardDetails: null }, "ana", "second-chance"),
    ).toBe(true);
    expect(can(state)).toBe(false);
  });
});

it("every view carries who is away", () => {
  const state = makeState({
    players: [makePlayer("ana", { away: true }), makePlayer("bruno")],
  });
  for (const view of [publicView(state), hostView(state), singleView(state)])
    expect(view.players.map((p) => p.away ?? false)).toEqual([true, false]);
});

describe("why the open card can't be played", () => {
  const up = (card: CardId): HeldCard => ({
    card,
    faceUp: true,
    roundsLeft: null,
  });
  const four = ["block", "toll", "pressure", "card-steal"] as const;
  type Card = (typeof four)[number];
  type Other = { away?: boolean; out?: boolean; hand?: HeldCard[] };

  beforeEach(() => {
    Object.assign(cards, { block, toll, pressure, "card-steal": cardSteal });
    fake("x-ray", {});
  });

  /** Ana's turn, with this card and an X-Ray in hand and the card open. */
  const open = (
    card: CardId,
    bruno: Other = {},
    carla: Other = {},
    overrides: Partial<GameState> = {},
  ) =>
    makeState({
      players: [
        makePlayer("ana", { hand: [up(card), up("x-ray")] }),
        makePlayer("bruno", bruno),
        makePlayer("carla", carla),
      ],
      round: makeRound({ revealed: [] }),
      turn: { player: "ana" },
      cardDetails: { owner: "ana", index: 0 },
      ...overrides,
    });
  const on = (card: CardId, ids: string[], spent = false) => ({
    effects: ids.map((id, i): ActiveEffect => ({
      id: i + 1,
      card,
      from: "ana",
      on: id,
      sinceRound: 1,
      spent,
    })),
  });
  const why = (state: GameState) => hostView(state).openCardRefusal;
  const refused = (state: GameState, reason: ReturnType<typeof why>) => {
    expect(why(state)).toBe(reason);
    expect(hostView(state).openCardPlayable).toBe(false);
  };

  it("Block: everyone else is blocked or just lost a turn", () => {
    for (const spent of [false, true])
      refused(
        open("block", {}, {}, on("block", ["bruno", "carla"], spent)),
        "noTarget",
      );
  });

  it("Toll: everyone else is out of the round", () => {
    refused(open("toll", { out: true }, { out: true }), "noTarget");
  });

  it("Pressure: everyone else is under Pressure", () => {
    refused(
      open("pressure", {}, {}, on("pressure", ["bruno", "carla"])),
      "noTarget",
    );
  });

  it("Card Steal: nobody has a card the player can take", () => {
    refused(open("card-steal"), "noTarget");
    refused(open("card-steal", { hand: [up("x-ray")] }), "noTarget");
  });

  /** Bruno can't be picked; Carla could be, if she were here. */
  const carlaLeft: Record<Card, (carla: Other) => GameState> = {
    block: (carla) => open("block", {}, carla, on("block", ["bruno"])),
    toll: (carla) => open("toll", { out: true }, carla),
    pressure: (carla) => open("pressure", {}, carla, on("pressure", ["bruno"])),
    "card-steal": (carla) =>
      open("card-steal", {}, { hand: [up("double")], ...carla }),
  };

  it.each(four)("%s: only away players are left to pick", (card) => {
    refused(carlaLeft[card]({ away: true }), "onlyAway");
  });

  it.each(four)("%s: no reason when it can be played", (card) => {
    const state = carlaLeft[card]({});
    expect(why(state)).toBeNull();
    expect(hostView(state).openCardPlayable).toBe(true);
  });

  it("an away player who couldn't be picked anyway doesn't count", () => {
    const away = { away: true };
    refused(
      open("block", {}, away, on("block", ["bruno", "carla"])),
      "noTarget",
    );
    refused(open("toll", { out: true }, { out: true, ...away }), "noTarget");
    refused(
      open("pressure", {}, away, on("pressure", ["bruno", "carla"])),
      "noTarget",
    );
    refused(open("card-steal", {}, away), "noTarget");
  });

  it("none for another player's card, another card, nothing open or outside the turn", () => {
    const out = { out: true };
    const state = open("toll", out, out);
    refused(state, "noTarget");
    for (const other of [
      { ...state, cardDetails: { owner: "ana", index: 1 } },
      { ...state, cardDetails: null },
      { ...state, phase: roundEnd },
    ])
      expect(why(other)).toBeNull();
    // Bruno's own rule refuses this Block too.
    const theirs = open(
      "block",
      { hand: [up("block")] },
      {},
      {
        ...on("block", ["ana", "carla"]),
        cardDetails: { owner: "bruno", index: 0 },
      },
    );
    expect(block.canPlay(theirs, "bruno")).toBe(false);
    expect(why(theirs)).toBeNull();
    fake("x-ray", { canPlay: () => false });
    expect(
      why({ ...state, cardDetails: { owner: "ana", index: 1 } }),
    ).toBeNull();
  });

  it("none when only a full-hand choice blocks it", () => {
    const state = open(
      "block",
      {},
      {},
      {
        pendingCards: [
          { id: 9, player: "bruno", card: "double", source: "streak" },
        ],
      },
    );
    refused(state, null);
  });
});
