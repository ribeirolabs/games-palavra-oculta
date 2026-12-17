import { beforeEach, describe, expect, it, vi } from "vitest";
import { makePlayer, makeState } from "../fixtures";
import { offerAfterMiss } from "./afterMiss";
import { toHeldCard } from "./hand";
import { startTimer } from "./timer";
import type { CardDefinition, CardId, GameState, Player } from "./types";

const { fakes, allowed } = vi.hoisted(() => ({
  fakes: {} as Partial<Record<string, CardDefinition>>,
  allowed: {} as Record<string, boolean>,
}));
vi.mock("./cards", () => ({
  getCard: (id: string) => fakes[id],
  allCards: () => [],
}));

const fake = (
  id: CardId,
  timing: CardDefinition["timing"],
  needs: CardDefinition["needs"],
) =>
  ({
    id,
    type: "advantage",
    timing,
    needs,
    canPlay: () => allowed[id] ?? true,
    play: (state: GameState) => state,
  }) as CardDefinition;

beforeEach(() => {
  for (const key of Object.keys(allowed)) delete allowed[key];
  fakes["second-chance"] = fake("second-chance", "afterMiss", "nothing");
  fakes["banned-letter"] = fake("banned-letter", "afterMiss", "letter");
  fakes.double = fake("double", "turn", "nothing");
});

const meta = { now: 10000, seed: 1 };

/** Ana's turn with a 60 s turn timer started at 0, ana holding `cards`. */
function missed(
  cards: CardId[],
  over: Partial<GameState> = {},
  ana: Partial<Player> = {},
): GameState {
  const state = makeState({
    players: [
      makePlayer("ana", { hand: cards.map(toHeldCard), ...ana }),
      makePlayer("bruno"),
      makePlayer("carla"),
    ],
    ...over,
  });
  return startTimer(
    state,
    "turnTimer",
    { kind: "turn", owner: "ana", durationMs: 60000 },
    0,
  );
}

describe("after-miss pause", () => {
  it("doesn't open without an after-miss card", () => {
    expect(offerAfterMiss(missed(["double"]), "ana", meta)).toBeNull();
  });

  it("doesn't open after a miss that puts the player out", () => {
    const state = missed(["second-chance"], {}, { out: true });
    expect(offerAfterMiss(state, "ana", meta)).toBeNull();
  });

  it("doesn't open for a miss outside the player's own turn", () => {
    const state = missed(["second-chance"], {
      turn: { player: "bruno", lettersCalled: 0, guesses: 0, cardsPlayed: 0 },
    });
    expect(offerAfterMiss(state, "ana", meta)).toBeNull();
  });

  it("opens with the card", () => {
    const next = offerAfterMiss(missed(["second-chance"]), "ana", meta);
    expect(next?.phase).toEqual({
      kind: "afterMiss",
      player: "ana",
      cards: ["second-chance"],
    });
    expect(next?.pauseReasons).toEqual(["afterMiss"]);
  });

  it("names the missed letter", () => {
    const state = missed(["second-chance"], {
      events: [{ id: 1, kind: "letterMissed", player: "ana", letter: "Z" }],
    });
    expect(offerAfterMiss(state, "ana", meta)?.phase).toMatchObject({
      missed: "Z",
    });
  });

  it("has no letter after a wrong guess", () => {
    const next = offerAfterMiss(missed(["second-chance"]), "ana", meta);
    expect(next?.phase).not.toHaveProperty("missed");
  });

  it("doesn't take another player's miss", () => {
    const state = missed(["second-chance"], {
      events: [{ id: 1, kind: "letterMissed", player: "bruno", letter: "Z" }],
    });
    expect(offerAfterMiss(state, "ana", meta)?.phase).not.toHaveProperty(
      "missed",
    );
  });

  it("lasts 5 seconds and waits at zero", () => {
    const next = offerAfterMiss(missed(["second-chance"]), "ana", meta);
    expect(next?.countdown).toMatchObject({
      kind: "afterMiss",
      owner: "ana",
      durationMs: 5000,
      endsAt: 15000,
    });
    expect(next?.countdown).not.toHaveProperty("onExpire");
  });

  it("stops the turn timer", () => {
    const next = offerAfterMiss(missed(["second-chance"]), "ana", meta);
    expect(next?.turnTimer).toMatchObject({ endsAt: null, remainingMs: 50000 });
  });

  it("offers Second Chance and Banned Letter in one pause", () => {
    const state = missed(["banned-letter", "double", "second-chance"]);
    expect(offerAfterMiss(state, "ana", meta)?.phase).toMatchObject({
      cards: ["banned-letter", "second-chance"],
    });
  });

  it("doesn't offer a card its own rule refuses", () => {
    allowed["banned-letter"] = false;
    const both = missed(["banned-letter", "second-chance"]);
    expect(offerAfterMiss(both, "ana", meta)?.phase).toMatchObject({
      cards: ["second-chance"],
    });
    expect(offerAfterMiss(missed(["banned-letter"]), "ana", meta)).toBeNull();
  });

  it("holds the countdown during a host pause", () => {
    const state = missed(["second-chance"], { pauseReasons: ["manual"] });
    expect(offerAfterMiss(state, "ana", meta)?.countdown).toMatchObject({
      endsAt: null,
      remainingMs: 5000,
    });
  });
});
