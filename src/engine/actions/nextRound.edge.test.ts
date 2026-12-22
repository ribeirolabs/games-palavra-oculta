import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  makePlayer,
  makeRound,
  makeState,
  sampleSettings,
} from "../../fixtures";
// Loaded before the mocked modules, as in nextRound.test.ts.
import "../turn"; // first: a card imports it, and inside the cards mock it would get the real allCards
import { reduce } from "../reduce";
import { allCards } from "../cards";
import { config } from "../config";
import { lastPlaceCard } from "../getting/last-place";
import { giveCard } from "../hand";
import type {
  ActiveEffect,
  CardId,
  GameEndMode,
  GameState,
  HeldCard,
  PlayerId,
} from "../types";
import { publicView } from "../view";
import { buildGame } from "./createGame";

vi.mock("../getting/last-place", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../getting/last-place")>();
  return { ...actual, lastPlaceCard: vi.fn(actual.lastPlaceCard) };
});
vi.mock("../cards", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../cards")>();
  return { ...actual, allCards: vi.fn(actual.allCards) };
});

beforeEach(() => {
  vi.mocked(lastPlaceCard).mockClear();
  vi.mocked(allCards).mockClear();
});

const meta = { now: 1000, seed: 1 };
const withShop = { ...sampleSettings, shop: true };
const rareIds = config.rarity.rare as readonly CardId[];
const defenseIds: CardId[] = ["shield", "deflect", "reverse", "capture"];

const card = (id: CardId, roundsLeft: number | null = null): HeldCard => ({
  card: id,
  faceUp: !defenseIds.includes(id),
  roundsLeft,
});

function atRoundEnd(
  overrides: Partial<GameState> = {},
  gameEnd: GameEndMode = sampleSettings.gameEnd,
): GameState {
  return makeState({
    phase: { kind: "roundEnd", end: { kind: "completed" } },
    turn: null,
    settings: { ...sampleSettings, gameEnd },
    ...overrides,
  });
}

const next = (state: GameState, seed = meta.seed, now = meta.now) =>
  reduce(state, { type: "nextRound", now, seed });
/** Continuar on the last-place cards. */
const goOn = (state: GameState, seed = meta.seed, now = meta.now) =>
  reduce(state, { type: "closeLastPlaceCards", now, seed });

const choose = (state: GameState, pending: number, discard: number | "new") =>
  reduce(state, { type: "resolveIncomingCard", pending, discard, ...meta });

const skipShop = (state: GameState) => {
  let s = state;
  while (s.phase.kind === "shop") s = reduce(s, { type: "shopSkip", ...meta });
  return s;
};

const handOf = (state: GameState, id: PlayerId) =>
  state.players.find((p) => p.id === id)?.hand ?? [];

const pendingOf = (state: GameState, id: PlayerId) =>
  state.pendingCards.filter((p) => p.player === id);

const seeds = Array.from({ length: 200 }, (_, i) => i + 1);

describe("the last round in each mode", () => {
  it("the last set round goes to the podium with no last-place card and no countdown", () => {
    const after = next(
      atRoundEnd(
        {
          roundNumber: 5,
          players: [
            makePlayer("ana", { score: 0, hand: [card("toll", 1)] }),
            makePlayer("bruno", { score: 9 }),
          ],
        },
        { kind: "rounds", rounds: 5 },
      ),
    );
    expect(after.phase).toEqual({ kind: "podium", winners: ["bruno"] });
    expect(lastPlaceCard).not.toHaveBeenCalled();
    expect(after.events.map((e) => e.kind)).toEqual(["podium"]);
    expect(after.roundNumber).toBe(5);
  });

  it("in points mode the podium waits for the round end even past the target", () => {
    const state = atRoundEnd(
      { players: [makePlayer("ana", { score: 50 }), makePlayer("bruno")] },
      { kind: "points", target: 30 },
    );
    expect(next(state).phase).toEqual({ kind: "podium", winners: ["ana"] });
  });

  it("in points mode, below the target, the game goes on with the last-place card", () => {
    const shown = next(
      atRoundEnd(
        {
          players: [
            makePlayer("ana", { score: 29 }),
            makePlayer("bruno", { score: 3 }),
          ],
        },
        { kind: "points", target: 30 },
      ),
    );
    const after = goOn(shown);
    expect(after.phase.kind).toBe("turn");
    expect(after.roundNumber).toBe(2);
    expect(handOf(after, "bruno")).toHaveLength(1);
  });

  it("an endless game keeps giving the last-place card", () => {
    const shown = next(
      atRoundEnd(
        {
          roundNumber: 40,
          players: [
            makePlayer("ana", { score: 200 }),
            makePlayer("bruno", { score: 3 }),
          ],
        },
        { kind: "endless" },
      ),
    );
    const after = goOn(shown);
    expect(after.phase.kind).toBe("turn");
    expect(after.roundNumber).toBe(41);
    expect(handOf(after, "bruno")).toHaveLength(1);
  });

  it("everyone tied at the last round all win", () => {
    const after = next(
      atRoundEnd(
        {
          roundNumber: 3,
          players: ["ana", "bruno", "carla"].map((id) =>
            makePlayer(id, { score: 7 }),
          ),
        },
        { kind: "rounds", rounds: 3 },
      ),
    );
    expect(after.phase).toEqual({
      kind: "podium",
      winners: ["ana", "bruno", "carla"],
    });
  });

  it("the round end view says podium and names nobody for the card", () => {
    const view = publicView(
      atRoundEnd(
        {
          roundNumber: 5,
          players: [
            makePlayer("ana", { score: 0 }),
            makePlayer("bruno", { score: 9 }),
          ],
        },
        { kind: "rounds", rounds: 5 },
      ),
    );
    expect(view.afterRound).toEqual({ podium: true, lastPlace: [] });
  });
});

describe("a tie for last place", () => {
  const tied = () =>
    atRoundEnd({
      players: [
        makePlayer("ana", { score: 2 }),
        makePlayer("bruno", { score: 2 }),
        makePlayer("carla", { score: 9 }),
      ],
    });

  it("each tied player gets a card and the leader gets none", () => {
    const after = next(tied());
    expect(handOf(after, "ana")).toHaveLength(1);
    expect(handOf(after, "bruno")).toHaveLength(1);
    expect(handOf(after, "carla")).toHaveLength(0);
    expect(publicView(tied()).afterRound).toEqual({
      podium: false,
      lastPlace: ["ana", "bruno"],
    });
  });

  it("tied players never get a rare card, whatever the seed", () => {
    for (const seed of seeds) {
      const after = next(tied(), seed);
      const given = [...handOf(after, "ana"), ...handOf(after, "bruno")];
      expect(given.filter((h) => rareIds.includes(h.card))).toEqual([]);
    }
  });

  it("a single last player can get a rare card for some seed", () => {
    const rares = seeds.filter((seed) =>
      handOf(
        next(
          atRoundEnd({
            players: [
              makePlayer("ana", { score: 2 }),
              makePlayer("bruno", { score: 9 }),
            ],
          }),
          seed,
        ),
        "ana",
      ).some((h) => rareIds.includes(h.card)),
    );
    expect(rares.length).toBeGreaterThan(0);
  });

  it("a newcomer tied with last place doesn't turn it into a tie", () => {
    const joined = reduce(
      atRoundEnd({
        players: [
          makePlayer("ana", { score: 2 }),
          makePlayer("bruno", { score: 9 }),
        ],
      }),
      { type: "playerJoins", name: "dani", ...meta },
    );
    const newcomer = joined.players[2]?.id ?? "";
    expect(publicView(joined).afterRound?.lastPlace).toEqual(["ana"]);
    const after = next(joined);
    expect(handOf(after, newcomer)).toEqual([]);
    expect(handOf(after, "ana")).toHaveLength(1);
  });

  it("everyone tied means nobody gets a card", () => {
    const after = next(
      atRoundEnd({
        players: ["ana", "bruno", "carla"].map((id) =>
          makePlayer(id, { score: 4 }),
        ),
      }),
    );
    expect(after.players.every((p) => p.hand.length === 0)).toBe(true);
    expect(after.events.filter((e) => e.kind === "cardEarned")).toEqual([]);
  });

  it("two tied players with full hands both choose before the round starts", () => {
    const full = [card("block"), card("curse"), card("pressure")];
    const shown = next(
      atRoundEnd({
        players: [
          makePlayer("ana", { score: 2, hand: full }),
          makePlayer("bruno", { score: 2, hand: full }),
          makePlayer("carla", { score: 9 }),
        ],
      }),
    );
    const held = goOn(shown);
    expect(held.phase.kind).toBe("roundEnd");
    expect(held.pendingCards).toHaveLength(2);
    const [first, second] = held.pendingCards;
    const one = choose(held, first?.id ?? -1, "new");
    expect(one.pendingCards).toHaveLength(1);
    expect(next(one)).toBe(one);
    expect(one.phase.kind).toBe("roundEnd");
    const both = choose(one, second?.id ?? -1, 0);
    expect(both.phase.kind).toBe("turn");
    expect(both.roundNumber).toBe(2);
    expect(both.heldBack ?? []).toEqual([]);
  });

  it("only the tied player with a full hand waits; the other card goes straight in", () => {
    const held = next(
      atRoundEnd({
        players: [
          makePlayer("ana", {
            score: 2,
            hand: [card("block"), card("curse"), card("pressure")],
          }),
          makePlayer("bruno", { score: 2 }),
          makePlayer("carla", { score: 9 }),
        ],
      }),
    );
    expect(held.phase.kind).toBe("roundEnd");
    expect(pendingOf(held, "ana")).toHaveLength(1);
    expect(handOf(held, "bruno")).toHaveLength(1);
  });
});

describe("last place with a full hand", () => {
  const anaFull = (overrides: Partial<GameState> = {}) =>
    atRoundEnd({
      players: [
        makePlayer("ana", {
          score: 0,
          hand: [card("block"), card("curse"), card("toll", 2)],
        }),
        makePlayer("bruno", { score: 10 }),
        makePlayer("carla", { score: 10 }),
      ],
      ...overrides,
    });

  it("swapping a card in, then the shop opens with the hand as chosen", () => {
    const held = next(anaFull({ settings: withShop }));
    const waiting = pendingOf(held, "ana")[0];
    expect(waiting).toBeDefined();
    const chosen = choose(held, waiting?.id ?? -1, 0);
    expect(chosen.phase.kind).toBe("shop");
    expect(handOf(chosen, "ana")[0]?.card).toBe(waiting?.card);
    // counted down once, at the first press
    expect(handOf(chosen, "ana")[2]).toEqual(card("toll", 1));
    expect(lastPlaceCard).toHaveBeenCalledTimes(1);
  });

  it("giving the new card up, then the round starts with the hand unchanged", () => {
    const held = next(anaFull());
    const chosen = choose(held, held.pendingCards[0]?.id ?? -1, "new");
    expect(chosen.phase.kind).toBe("turn");
    expect(handOf(chosen, "ana")).toEqual([
      card("block"),
      card("curse"),
      card("toll", 1),
    ]);
  });

  it("a rare last-place card chosen after the hold keeps all 3 rounds", () => {
    vi.mocked(lastPlaceCard).mockImplementationOnce((s) =>
      giveCard(s, "ana", "cut-in", "lastPlace"),
    );
    const held = next(anaFull());
    const chosen = choose(held, held.pendingCards[0]?.id ?? -1, 0);
    expect(chosen.phase.kind).toBe("turn");
    expect(handOf(chosen, "ana")[0]).toEqual(card("cut-in", 3));
  });

  it("a rare card expiring at the round end makes room, so nothing is held", () => {
    const shown = next(
      anaFull({
        players: [
          makePlayer("ana", {
            score: 0,
            hand: [card("block"), card("curse"), card("toll", 1)],
          }),
          makePlayer("bruno", { score: 10 }),
        ],
      }),
    );
    const after = goOn(shown);
    expect(after.phase.kind).toBe("turn");
    expect(after.pendingCards).toEqual([]);
    expect(handOf(after, "ana")).toHaveLength(3);
    expect(handOf(after, "ana").map((h) => h.card)).not.toContain("toll");
  });

  it("the TV view of a held round end hides a face-down defense", () => {
    // ana holds no defense, so the non-rare card is a defense
    for (const seed of seeds.slice(0, 30)) {
      const held = next(
        anaFull({
          players: [
            makePlayer("ana", {
              score: 0,
              hand: [card("block"), card("curse"), card("pressure")],
            }),
            makePlayer("bruno", { score: 10 }),
          ],
        }),
        seed,
      );
      const view = JSON.stringify(publicView(held));
      for (const id of defenseIds) expect(view).not.toContain(`"${id}"`);
    }
  });

  it("an early end while held back doesn't carry the hold into the next game", () => {
    const held = next(anaFull());
    expect(held.heldBack).toEqual([{ kind: "shopOrRoundStart" }]);
    const ended = reduce(held, { type: "endGame", ...meta });
    expect(ended.phase.kind).toBe("podium");
    const game = buildGame(ended, meta);
    expect(game.heldBack ?? []).toEqual([]);
  });
});

describe("the shop between rounds", () => {
  it("nobody able to afford anything: the notice waits, then Continuar starts the next round", () => {
    const state = atRoundEnd({
      settings: withShop,
      players: ["ana", "bruno", "carla"].map((id) =>
        makePlayer(id, { score: 0 }),
      ),
    });
    const notice = next(state);
    expect(notice.phase).toMatchObject({ kind: "shop", nobodyCanBuy: true });
    const after = reduce(notice, { type: "closeNobodyCanBuy", ...meta });
    expect(after.phase.kind).toBe("turn");
    expect(after.roundNumber).toBe(2);
    expect(after.players.map((p) => p.score)).toEqual([0, 0, 0]);
  });

  it("shop order is the next round's turn order, newcomer in their seat", () => {
    const players = ["ana", "bruno", "carla"].map((id) =>
      makePlayer(id, { score: 10 }),
    );
    const joined = reduce(atRoundEnd({ settings: withShop, players }), {
      type: "playerJoins",
      name: "dani",
      ...meta,
    });
    const shop = next(joined);
    // ana started round 1, so round 2 and its shop start with bruno.
    expect(shop.phase.kind === "shop" && shop.phase.order).toEqual([
      "bruno",
      "carla",
      joined.players[3]?.id,
      "ana",
    ]);
  });

  it("the shop order is the next round's turn order", () => {
    const players = ["ana", "bruno", "carla"].map((id) =>
      makePlayer(id, { score: 10 }),
    );
    const round = makeRound({ startingPlayer: "bruno" });
    const shop = next(atRoundEnd({ settings: withShop, players, round }));
    expect(shop.phase).toMatchObject({ order: ["carla", "ana", "bruno"] });
    expect(skipShop(shop).turn?.player).toBe("carla");
  });

  it("after the starter left mid-round the shop starts with the player after their seat", () => {
    const players = ["ana", "bruno", "carla", "dani"].map((id) =>
      makePlayer(id, { score: 10 }),
    );
    const round = makeRound({ startingPlayer: "bruno" });
    const playing = makeState({ settings: withShop, players, round });
    const left = reduce(playing, {
      type: "playerLeaves",
      player: "bruno",
      ...meta,
    });
    const shop = next(atRoundEnd({ ...left, phase: atRoundEnd().phase }));
    expect(shop.phase).toMatchObject({ order: ["carla", "dani", "ana"] });
  });

  it("no round-end info is shown during the shop", () => {
    const shop = next(atRoundEnd({ settings: withShop }));
    expect(publicView(shop).afterRound).toBeNull();
  });
});

describe("what carries into the next round", () => {
  const effect = (
    id: number,
    c: CardId,
    on: PlayerId,
    from = "carla",
  ): ActiveEffect => ({ id, card: c, from, on, sinceRound: 1, spent: false });

  it("unused Block, Pressure and Curse carry over unchanged", () => {
    const effects = [
      // Not on bruno: he starts the round, so his Block would be used at once.
      effect(90, "block", "ana"),
      effect(91, "pressure", "ana"),
      effect(93, "curse", "ana"),
    ];
    const after = next(atRoundEnd({ effects }));
    expect(after.phase.kind).toBe("turn");
    expect(after.effects).toEqual(effects);
  });

  it("scores carry and round counters reset", () => {
    const after = next(
      atRoundEnd({
        players: [
          makePlayer("ana", {
            score: 12,
            roundPoints: 5,
            wrongGuesses: 2,
            out: true,
          }),
          makePlayer("bruno", { score: 12, wrongLetters: 3 }),
        ],
      }),
    );
    expect(after.players.map((p) => p.score)).toEqual([12, 12]);
    expect(after.players.every((p) => !p.out && p.wrongGuesses === 0)).toBe(
      true,
    );
    expect(after.players.every((p) => p.roundPoints === 0)).toBe(true);
  });

  it("the next starter plays even if they were out at the end of the last round", () => {
    const after = next(
      atRoundEnd({
        players: [
          makePlayer("ana"),
          makePlayer("bruno", { out: true }),
          makePlayer("carla"),
        ],
      }),
    );
    expect(after.turn?.player).toBe("bruno");
    expect(after.round?.startingPlayer).toBe("bruno");
  });
});

describe("refusals", () => {
  it("nobody can play: nothing changes, and the next press still counts down once", () => {
    const original = vi.mocked(allCards).getMockImplementation();
    const real = allCards();
    vi.mocked(allCards).mockReturnValue([
      ...real,
      {
        id: "block",
        type: "attack",
        timing: "turn",
        needs: "nothing",
        canPlay: () => false,
        play: (s) => s,
        turnStart: (s) => ({ state: s, skip: true }),
      },
    ]);
    const state = atRoundEnd({
      players: [
        // tied, so no last-place card fills the hand
        makePlayer("ana", { score: 5, hand: [card("toll", 2)] }),
        makePlayer("bruno", { score: 5 }),
      ],
    });
    try {
      expect(next(state)).toBe(state);
    } finally {
      if (original) vi.mocked(allCards).mockImplementation(original);
    }
    const after = next(state);
    expect(after.phase.kind).toBe("turn");
    expect(handOf(after, "ana")).toEqual([card("toll", 1)]);
  });

  it("the second press after the round started is refused", () => {
    const after = next(atRoundEnd());
    expect(next(after)).toBe(after);
  });
});

describe("the host's pause between rounds", () => {
  it("next during a pause starts the round with the turn timer stopped at full time", () => {
    const after = next(atRoundEnd({ pauseReasons: ["manual"] }));
    expect(after.phase.kind).toBe("turn");
    expect(after.turnTimer?.endsAt).toBeNull();
    expect(after.turnTimer?.remainingMs).toBe(60_000);
    const resumed = reduce(after, {
      type: "setPause",
      reason: "manual",
      paused: false,
      now: 9000,
      seed: 1,
    });
    expect(resumed.turnTimer?.endsAt).toBe(69_000);
  });

  it("next during the menu opens the shop with its timer stopped", () => {
    const players = ["ana", "bruno", "carla"].map((id) =>
      makePlayer(id, { score: 10 }),
    );
    const shop = next(
      atRoundEnd({ settings: withShop, pauseReasons: ["menu"], players }),
    );
    expect(shop.phase.kind).toBe("shop");
    expect(shop.countdown?.endsAt).toBeNull();
    expect(shop.countdown?.remainingMs).toBe(config.shopSeconds * 1000);
  });
});

describe("the TV view between rounds", () => {
  it("the new word and the last-place defense never reach the TV", () => {
    for (const seed of seeds.slice(0, 30)) {
      const shown = next(
        atRoundEnd({
          players: [
            makePlayer("ana", { score: 0 }),
            makePlayer("bruno", { score: 9 }),
          ],
        }),
        seed,
      );
      const after = goOn(shown, seed);
      const json = JSON.stringify(publicView(after));
      expect(json).not.toContain(`"${after.round?.word}"`);
      for (const id of defenseIds) expect(json).not.toContain(`"${id}"`);
      expect(json).not.toContain("heldBack");
      expect(json).not.toContain("usedWords");
    }
  });
});

describe("replay", () => {
  const busy = () =>
    atRoundEnd({
      roundNumber: 3,
      settings: withShop,
      players: [
        makePlayer("ana", { score: 1, hand: [card("toll", 2)] }),
        makePlayer("bruno", { score: 1 }),
        makePlayer("carla", { score: 12, hand: [card("double")] }),
      ],
      usedWords: ["jacaré"],
    });

  it("the same round end, seed and time give the same next round", () => {
    for (const seed of [1, 7, 99]) {
      const a = skipShop(goOn(next(busy(), seed, 500), seed, 500));
      const b = skipShop(goOn(next(busy(), seed, 500), seed, 500));
      expect(a).toEqual(b);
    }
  });

  it("a held-back sequence replays the same way", () => {
    const run = () => {
      const held = next(
        atRoundEnd({
          players: [
            makePlayer("ana", {
              hand: [card("block"), card("curse"), card("pressure")],
            }),
            makePlayer("bruno", { score: 4 }),
          ],
        }),
        42,
      );
      return choose(held, held.pendingCards[0]?.id ?? -1, 1);
    };
    expect(run()).toEqual(run());
  });
});

describe("invariants", () => {
  it("no hand ever ends with more than 3 cards or two equal ones", () => {
    const hands: CardId[][] = [
      [],
      ["shield"],
      ["block", "curse"],
      ["shield", "deflect", "capture"],
      ["remove-1-letter", "second-chance", "pressure"],
    ];
    for (const seed of seeds.slice(0, 60)) {
      for (const hand of hands) {
        const held = next(
          atRoundEnd({
            players: [
              makePlayer("ana", { score: 0, hand: hand.map((c) => card(c)) }),
              makePlayer("bruno", { score: 0, hand: hand.map((c) => card(c)) }),
              makePlayer("carla", { score: 5 }),
            ],
          }),
          seed,
        );
        for (const p of held.players) {
          const all = [
            ...p.hand.map((h) => h.card),
            ...pendingOf(held, p.id).map((x) => x.card),
          ];
          expect(p.hand.length).toBeLessThanOrEqual(3);
          expect(new Set(all).size).toBe(all.length);
        }
      }
    }
  });

  it("scores never change between rounds without the shop", () => {
    const state = atRoundEnd({
      players: [
        makePlayer("ana", { score: 3 }),
        makePlayer("bruno", { score: 8 }),
        makePlayer("carla", { score: 1 }),
      ],
    });
    expect(goOn(next(state)).players.map((p) => p.score)).toEqual([3, 8, 1]);
  });
});
