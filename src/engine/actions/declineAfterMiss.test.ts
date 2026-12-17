import { beforeEach, describe, expect, it, vi } from "vitest";
import { makePlayer, makeState } from "../../fixtures";
import { offerAfterMiss } from "../afterMiss";
import { toHeldCard } from "../hand";
import { reduce } from "../reduce";
import { startTimer } from "../timer";
import type { Action, CardDefinition, CardId, GameState } from "../types";

const { fakes } = vi.hoisted(() => ({
  fakes: {} as Partial<Record<string, CardDefinition>>,
}));
vi.mock("../cards", () => ({
  getCard: (id: string) => fakes[id],
  allCards: () => [],
}));

const fake = (id: CardId, needs: CardDefinition["needs"]) =>
  ({
    id,
    type: "advantage",
    timing: "afterMiss",
    needs,
    canPlay: () => true,
    play: (state: GameState) => state,
  }) as CardDefinition;

beforeEach(() => {
  fakes["second-chance"] = fake("second-chance", "nothing");
  fakes["banned-letter"] = fake("banned-letter", "letter");
});

/** Ana missed at 10 s with a streak of 2, holding `cards`; the pause is open. */
function paused(
  cards: CardId[] = ["second-chance"],
  over: Partial<GameState> = {},
): GameState {
  const state = startTimer(
    makeState({
      players: [
        makePlayer("ana", { hand: cards.map(toHeldCard), streak: 2 }),
        makePlayer("bruno"),
        makePlayer("carla"),
      ],
      ...over,
    }),
    "turnTimer",
    { kind: "turn", owner: "ana", durationMs: 60000 },
    0,
  );
  const next = offerAfterMiss(state, "ana", { now: 10000, seed: 1 });
  if (!next) throw new Error("no pause");
  return next;
}

const decline = (now: number): Action => ({
  type: "declineAfterMiss",
  now,
  seed: 2,
});

const handOf = (state: GameState, id: string) =>
  state.players.find((p) => p.id === id)?.hand.map((h) => h.card);

describe("declineAfterMiss", () => {
  it("passes the turn", () => {
    const next = reduce(paused(), decline(12000));
    expect(next.turn?.player).toBe("bruno");
    expect(next.phase).toEqual({ kind: "turn" });
    expect(next.players[0]!.streak).toBe(0);
  });

  it("closes the pause", () => {
    const next = reduce(paused(), decline(12000));
    expect(next.countdown).toBeNull();
    expect(next.pauseReasons).not.toContain("afterMiss");
    expect(next.turnTimer).toMatchObject({ owner: "bruno", endsAt: 72000 });
  });

  it("keeps the card", () => {
    const next = reduce(paused(), decline(12000));
    expect(handOf(next, "ana")).toEqual(["second-chance"]);
  });

  it("lets the host move on after zero", () => {
    const state = paused();
    const next = reduce(state, decline(state.countdown!.endsAt! + 3000));
    expect(next.turn?.player).toBe("bruno");
  });

  it("waits for the host's pause to end", () => {
    const state = paused(["second-chance"], { pauseReasons: ["manual"] });
    expect(reduce(state, decline(12000))).toBe(state);
    const resumed = reduce(state, {
      type: "setPause",
      reason: "manual",
      paused: false,
      now: 12000,
      seed: 3,
    });
    const next = reduce(resumed, decline(13000));
    expect(next.turn?.player).toBe("bruno");
    expect(next.turnTimer).toMatchObject({ owner: "bruno", endsAt: 73000 });
  });

  it("does nothing on its own at zero", () => {
    const state = paused();
    const next = reduce(state, {
      type: "timerExpired",
      timerId: state.countdown!.id,
      now: state.countdown!.endsAt! + 1000,
      seed: 3,
    });
    expect(next).toBe(state);
  });

  it("closes the pause for both cards when one is played", () => {
    const next = reduce(paused(["second-chance", "banned-letter"]), {
      type: "playCard",
      player: "ana",
      card: "second-chance",
      now: 12000,
      seed: 3,
    });
    expect(next.phase).toEqual({ kind: "turn" });
    expect(next.countdown).toBeNull();
    expect(next.pauseReasons).not.toContain("afterMiss");
    expect(handOf(next, "ana")).toEqual(["banned-letter"]);
    expect(next.turn?.player).toBe("ana");
  });

  it("is refused outside the pause", () => {
    const state = makeState();
    expect(reduce(state, decline(0))).toBe(state);
  });

  it("is refused while card details are open", () => {
    const state = { ...paused(), cardDetails: { owner: "ana", index: 0 } };
    expect(reduce(state, decline(12000))).toBe(state);
  });

  it("waits for a full-hand choice", () => {
    const state = {
      ...paused(),
      pendingCards: [
        {
          id: 1,
          player: "bruno",
          card: "shield" as const,
          source: "streak" as const,
        },
      ],
    };
    expect(reduce(state, decline(12000))).toBe(state);
  });
});
