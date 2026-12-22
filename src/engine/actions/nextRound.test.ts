import { beforeEach, describe, expect, it, vi } from "vitest";
import { makePlayer, makeState, sampleSettings } from "../../fixtures";
// Loaded before the mocked modules: shop.ts imports reduce, which loads this
// action, and an action loaded inside a mock's own loading gets the original.
import { reduce } from "../reduce";
import { continueNextRound } from "./nextRound";
import { lastPlaceCard } from "../getting/last-place";
import { openShop } from "../getting/shop";
import { giveCard } from "../hand";
import { startTurnFrom } from "../turn";
import type { CardId, GameEndMode, GameState, Phase, PlayerId } from "../types";

vi.mock("../getting/last-place", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../getting/last-place")>();
  return { ...actual, lastPlaceCard: vi.fn(actual.lastPlaceCard) };
});
vi.mock("../turn", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../turn")>();
  return { ...actual, startTurnFrom: vi.fn(actual.startTurnFrom) };
});
vi.mock("../getting/shop", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../getting/shop")>();
  return { ...actual, openShop: vi.fn(actual.openShop) };
});

beforeEach(() => {
  vi.mocked(lastPlaceCard).mockClear();
  vi.mocked(openShop).mockClear();
  vi.mocked(startTurnFrom).mockClear();
});

/** Nobody can play the next round: its first turn never starts. */
const nobodyCanPlay = () =>
  vi.mocked(startTurnFrom).mockImplementationOnce((state) => state);

const meta = { now: 1000, seed: 1 };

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

function scored(scores: Record<PlayerId, number>) {
  return Object.entries(scores).map(([id, score]) => makePlayer(id, { score }));
}

const next = (state: GameState) =>
  reduce(state, { type: "nextRound", ...meta });
/** Continuar on the last-place cards. */
const goOn = (state: GameState) =>
  reduce(state, { type: "closeLastPlaceCards", ...meta });

describe("ending the game by its mode", () => {
  it("the game ends after the set number of rounds", () => {
    const after = next(
      atRoundEnd({ roundNumber: 5 }, { kind: "rounds", rounds: 5 }),
    );
    expect(after.phase.kind).toBe("podium");
    expect(after.events.filter((e) => e.kind === "podium")).toHaveLength(1);
  });

  it("before the last round the game goes on", () => {
    const after = next(
      atRoundEnd({ roundNumber: 4 }, { kind: "rounds", rounds: 5 }),
    );
    expect(after.phase.kind).not.toBe("podium");
  });

  it("the game ends once a player reaches the target", () => {
    const after = next(
      atRoundEnd(
        { players: scored({ ana: 10, bruno: 31, carla: 5 }) },
        { kind: "points", target: 30 },
      ),
    );
    expect(after.phase).toEqual({ kind: "podium", winners: ["bruno"] });
  });

  it("reaching the target exactly is enough", () => {
    const after = next(
      atRoundEnd(
        { players: scored({ ana: 10, bruno: 30, carla: 5 }) },
        { kind: "points", target: 30 },
      ),
    );
    expect(after.phase).toEqual({ kind: "podium", winners: ["bruno"] });
  });

  it("the current round is finished first", () => {
    const state = atRoundEnd(
      {
        phase: { kind: "turn" },
        turn: { player: "ana" },
        players: scored({ ana: 10, bruno: 31, carla: 5 }),
      },
      { kind: "points", target: 30 },
    );
    const after = next(state);
    expect(after).toBe(state);
    expect(after.phase.kind).toBe("turn");
  });

  it("an endless game never ends by itself", () => {
    const after = next(atRoundEnd({ roundNumber: 99 }, { kind: "endless" }));
    expect(after.phase.kind).not.toBe("podium");
  });

  it("players who tie for first share the win", () => {
    const after = next(
      atRoundEnd(
        { players: scored({ ana: 32, bruno: 10, carla: 32 }) },
        { kind: "points", target: 30 },
      ),
    );
    expect(after.phase).toEqual({ kind: "podium", winners: ["ana", "carla"] });
  });

  it("the game end drops a waiting card", () => {
    const after = next(
      atRoundEnd(
        {
          roundNumber: 5,
          pendingCards: [
            { id: 50, player: "ana", card: "block", source: "streak" },
          ],
        },
        { kind: "rounds", rounds: 5 },
      ),
    );
    expect(after.phase.kind).toBe("podium");
    expect(after.pendingCards).toEqual([]);
  });

  it.each<Phase>([
    { kind: "turn" },
    { kind: "shop", order: ["ana"], index: 0, option: null },
  ])("no next round outside a round end ($kind)", (phase) => {
    const state = atRoundEnd({ phase, roundNumber: 5 });
    expect(next(state)).toBe(state);
  });

  it("no next round while card details are open", () => {
    const state = atRoundEnd({
      roundNumber: 5,
      players: [
        makePlayer("ana", {
          hand: [{ card: "block", faceUp: true, roundsLeft: null }],
        }),
        makePlayer("bruno"),
      ],
      cardDetails: { owner: "ana", index: 0 },
    });
    expect(next(state)).toBe(state);
  });
});

const rare = (card: CardId, roundsLeft: number) => ({
  card,
  faceUp: true,
  roundsLeft,
});

const handOf = (state: GameState, id: PlayerId) =>
  state.players.find((p) => p.id === id)?.hand ?? [];

const withShop = { ...sampleSettings, shop: true };

describe("between rounds", () => {
  it("the next round starts with the shop off", () => {
    const state = atRoundEnd();
    const after = next(state);
    expect(after.phase.kind).toBe("turn");
    expect(after.roundNumber).toBe(2);
    expect(after.usedWords).toHaveLength(1);
    expect(after.round?.word).toBe(after.usedWords[0]);
  });

  it("rare cards count down once at the round end", () => {
    const after = next(
      atRoundEnd({
        players: [
          makePlayer("ana", {
            hand: [rare("toll", 2), rare("cut-in", 1)],
          }),
          makePlayer("bruno"),
        ],
      }),
    );
    expect(after.phase.kind).toBe("turn");
    expect(handOf(after, "ana")).toEqual([rare("toll", 1)]);
  });

  it("the rare cards count down before last place gets a card", () => {
    next(
      atRoundEnd({
        players: [
          makePlayer("ana", { hand: [rare("toll", 2)] }),
          makePlayer("bruno"),
        ],
      }),
    );
    const given = vi.mocked(lastPlaceCard).mock.calls[0]?.[0];
    expect(given && handOf(given, "ana")).toEqual([rare("toll", 1)]);
  });

  it("a rare card from last place keeps all 3 rounds", () => {
    vi.mocked(lastPlaceCard).mockImplementationOnce((s) =>
      giveCard(s, "ana", "toll", "lastPlace"),
    );
    const after = goOn(next(atRoundEnd()));
    expect(after.phase.kind).toBe("turn");
    expect(handOf(after, "ana")).toEqual([rare("toll", 3)]);
  });

  it("the last-place card shows", () => {
    const shown = next(
      atRoundEnd({ players: scored({ ana: 10, bruno: 2, carla: 10 }) }),
    );
    expect(goOn(shown).phase.kind).toBe("turn");
    expect(shown.events).toContainEqual(
      expect.objectContaining({
        kind: "cardEarned",
        player: "bruno",
        source: "lastPlace",
      }),
    );
  });

  it("with the shop on, the shop comes after the last-place card", () => {
    const shown = next(
      atRoundEnd({
        settings: withShop,
        players: scored({ ana: 10, bruno: 2, carla: 10 }),
      }),
    );
    const after = goOn(shown);
    const last = vi.mocked(lastPlaceCard).mock;
    const shop = vi.mocked(openShop).mock;
    expect(last.invocationCallOrder[0]).toBeLessThan(
      shop.invocationCallOrder[0] ?? 0,
    );
    // All of it, but the closing event of Continuar.
    const given = last.results[0]!.value as GameState;
    const opened = shop.calls[0]![0];
    expect(opened.players).toBe(given.players);
    expect(opened).toEqual({
      ...given,
      heldBack: [],
      events: [expect.objectContaining({ kind: "lastPlaceClosed" })],
      // The shown and the closed events.
      nextId: given.nextId + 2,
      lastAction: shown.lastAction,
    });
    expect(after.phase.kind).toBe("shop");
    expect(after.roundNumber).toBe(1);
  });

  it("a card bought in the shop keeps all 3 rounds", () => {
    const players = scored({ ana: 10, bruno: 10, carla: 10 });
    const shop = next(atRoundEnd({ settings: withShop, players }));
    expect(shop.phase.kind).toBe("shop");
    let after = giveCard(shop, "ana", "toll", "shop");
    for (let i = 0; i < 3; i++) {
      after = reduce(after, { type: "shopSkip", ...meta });
    }
    expect(after.phase.kind).toBe("turn");
    expect(handOf(after, "ana")).toEqual([rare("toll", 3)]);
  });

  it("no next round when nobody can play, so nothing counts down twice", () => {
    nobodyCanPlay();
    const state = atRoundEnd({
      players: [
        makePlayer("ana", { hand: [rare("toll", 2)] }),
        makePlayer("bruno"),
      ],
    });
    expect(next(state)).toBe(state);
  });

  it("when nobody can buy and nobody can play, Continuar on the notice is refused", () => {
    // All tied, so no last-place card comes first.
    const state = atRoundEnd({
      settings: withShop,
      players: scored({ ana: 1, bruno: 1, carla: 1 }),
    });
    const notice = next(state);
    expect(notice.phase).toMatchObject({ kind: "shop", nobodyCanBuy: true });
    nobodyCanPlay();
    const after = reduce(notice, { type: "closeNobodyCanBuy", ...meta });
    expect(after).toBe(notice);
  });

  it("a card already waiting holds the next round", () => {
    const state = atRoundEnd({
      pendingCards: [
        { id: 50, player: "ana", card: "block", source: "streak" },
      ],
    });
    expect(next(state)).toBe(state);
    expect(lastPlaceCard).not.toHaveBeenCalled();
  });
});

const common = (card: CardId) => ({ card, faceUp: true, roundsLeft: null });

/** Ana is last with a full hand; the others are ahead. */
function anaLastWithFullHand(overrides: Partial<GameState> = {}) {
  return atRoundEnd({
    players: [
      makePlayer("ana", {
        score: 0,
        hand: [common("block"), common("curse"), common("pressure")],
      }),
      makePlayer("bruno", { score: 10 }),
      makePlayer("carla", { score: 10 }),
    ],
    ...overrides,
  });
}

const heldRound = { kind: "shopOrRoundStart" } as const;
const prizeDraw = { kind: "prizeDraw", player: "ana" } as const;

/** Ana already chose: nothing waits, the round start is held back. */
function afterTheChoice(settings = sampleSettings) {
  return atRoundEnd({
    settings,
    heldBack: [heldRound],
    // Both can pay, so a shop that opens isn't skipped as "nobody can buy".
    players: [
      makePlayer("ana", { score: 10, hand: [rare("toll", 2)] }),
      makePlayer("bruno", { score: 10 }),
    ],
  });
}

describe("holding back for a full-hand choice", () => {
  it("a last-place card to a full hand stops before the shop", () => {
    const after = next(anaLastWithFullHand({ settings: withShop }));
    expect(after.phase.kind).toBe("roundEnd");
    expect(after.pendingCards).toEqual([
      expect.objectContaining({ player: "ana", source: "lastPlace" }),
    ]);
    expect(after.heldBack).toEqual([heldRound]);
    expect(openShop).not.toHaveBeenCalled();
  });

  it("a last-place card to a full hand holds back the round start", () => {
    const after = next(anaLastWithFullHand());
    expect(after.phase.kind).toBe("roundEnd");
    expect(after.roundNumber).toBe(1);
    expect(after.heldBack).toEqual([heldRound]);
  });

  it("pressing next while the card waits is refused", () => {
    const held = next(anaLastWithFullHand());
    expect(next(held)).toBe(held);
  });

  it("after the choice, next carries on without counting down again", () => {
    const after = next(afterTheChoice());
    expect(after.phase.kind).toBe("turn");
    expect(handOf(after, "ana")).toEqual([rare("toll", 2)]);
    expect(lastPlaceCard).not.toHaveBeenCalled();
    expect(after.heldBack).toEqual([]);
  });

  it.each([
    { shop: false, phase: "turn" },
    { shop: true, phase: "shop" },
  ])(
    "continueNextRound carries on the same way (shop $shop)",
    ({ shop, phase }) => {
      const after = continueNextRound(
        afterTheChoice({ ...sampleSettings, shop }),
        meta,
      );
      expect(after.phase.kind).toBe(phase);
      expect(after.heldBack).toEqual([]);
    },
  );

  it("a held-back round stays held when nobody can play", () => {
    nobodyCanPlay();
    const state = afterTheChoice();
    expect(continueNextRound(state, meta)).toBe(state);
    nobodyCanPlay();
    expect(next(state)).toBe(state);
    expect(lastPlaceCard).not.toHaveBeenCalled();
  });

  it("a stray prize entry is not a held-back round", () => {
    const after = next(
      atRoundEnd({
        heldBack: [prizeDraw],
        players: [
          makePlayer("ana", { hand: [rare("toll", 2)] }),
          makePlayer("bruno"),
        ],
      }),
    );
    expect(handOf(after, "ana")).toEqual([rare("toll", 1)]);
    expect(lastPlaceCard).toHaveBeenCalled();
    expect(after.heldBack).toEqual([prizeDraw]);
  });

  it("carrying on removes only its own entry", () => {
    const after = continueNextRound(
      atRoundEnd({ heldBack: [prizeDraw, heldRound] }),
      meta,
    );
    expect(after.heldBack).toEqual([prizeDraw]);
  });
});
