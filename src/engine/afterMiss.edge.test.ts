import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { makePlayer, makeState } from "../fixtures";
import { offerAfterMiss } from "./afterMiss";
import { toHeldCard } from "./hand";
import { reduce } from "./reduce";
import { startTimer } from "./timer";
import type {
  ActionInput,
  CardDefinition,
  CardId,
  GameState,
  Player,
  PlayerId,
} from "./types";

// Fake after-miss cards for getCard; turn hooks (Block, Pressure) for allCards.
const { fakes, hooks } = vi.hoisted(() => ({
  fakes: {} as Partial<Record<string, CardDefinition>>,
  hooks: [] as CardDefinition[],
}));
vi.mock("./cards", () => ({
  getCard: (id: string) => fakes[id],
  allCards: () => hooks,
}));

const fake = (
  id: CardId,
  timing: CardDefinition["timing"],
  needs: CardDefinition["needs"],
  extra: Partial<CardDefinition> = {},
) =>
  ({
    id,
    type: "advantage",
    timing,
    needs,
    canPlay: () => true,
    play: (state: GameState) => state,
    ...extra,
  }) as CardDefinition;

beforeEach(() => {
  fakes["second-chance"] = fake("second-chance", "afterMiss", "nothing");
  fakes["banned-letter"] = fake("banned-letter", "afterMiss", "letter");
  fakes.double = fake("double", "turn", "nothing");
  fakes["cut-in"] = fake("cut-in", "outOfTurn", "nothing");
});

afterEach(() => {
  hooks.length = 0;
});

/** Block-like: these players lose their next turn. */
const blocking = (...players: PlayerId[]) =>
  hooks.push(
    fake("block", "turn", "target", {
      canPlay: () => false,
      turnStart: (state, player) => ({ state, skip: players.includes(player) }),
    }),
  );

const meta = { now: 10000, seed: 1 };
const act = (state: GameState, input: ActionInput, now: number, seed = 1) =>
  reduce(state, { ...input, now, seed });
const decline = (state: GameState, now: number) =>
  act(state, { type: "declineAfterMiss" }, now);
const play = (state: GameState, player: PlayerId, card: CardId, now: number) =>
  act(state, { type: "playCard", player, card }, now);

/** `turn`'s turn, timer started at 0 for 60 s; ana holds `cards`. */
function game(
  cards: CardId[],
  players: Partial<Record<PlayerId, Partial<Player>>> = {},
  over: Partial<GameState> = {},
  turn: PlayerId = "ana",
): GameState {
  return startTimer(
    makeState({
      players: ["ana", "bruno", "carla"].map((id) =>
        makePlayer(id, {
          ...(id === "ana" && { hand: cards.map(toHeldCard), streak: 2 }),
          ...players[id],
        }),
      ),
      turn: { player: turn, lettersCalled: 0, guesses: 0, cardsPlayed: 0 },
      ...over,
    }),
    "turnTimer",
    { kind: "turn", owner: turn, durationMs: 60000 },
    0,
  );
}

function offered(state: GameState, player: PlayerId = "ana"): GameState {
  const next = offerAfterMiss(state, player, meta);
  if (!next) throw new Error("no pause");
  return next;
}

const hand = (state: GameState, id: PlayerId) =>
  state.players.find((p) => p.id === id)?.hand.map((h) => h.card);

describe("after-miss window edge cases", () => {
  it("a miss that puts a player holding both cards out opens nothing", () => {
    const state = game(["second-chance", "banned-letter"], {
      ana: { out: true },
    });
    expect(offerAfterMiss(state, "ana", meta)).toBeNull();
  });

  it("a player with an empty hand gets no pause, and the turn timer keeps running", () => {
    const state = game([]);
    expect(offerAfterMiss(state, "ana", meta)).toBeNull();
    expect(state.turnTimer?.endsAt).toBe(60000);
  });

  it("an unknown player gets no pause", () => {
    expect(offerAfterMiss(game(["second-chance"]), "zed", meta)).toBeNull();
  });

  it("holding both, playing Second Chance leaves Banned Letter unplayable", () => {
    const next = play(
      offered(game(["banned-letter", "second-chance"])),
      "ana",
      "second-chance",
      12000,
    );
    expect(hand(next, "ana")).toEqual(["banned-letter"]);
    expect(play(next, "ana", "banned-letter", 12500)).toBe(next);
  });

  it("holding both, playing Banned Letter leaves Second Chance unplayable", () => {
    const next = play(
      offered(game(["banned-letter", "second-chance"])),
      "ana",
      "banned-letter",
      12000,
    );
    expect(next.phase.kind).toBe("choosingLetter");
    expect(next.countdown).toBeNull();
    expect(play(next, "ana", "second-chance", 12500)).toBe(next);
  });

  it("holding both and declining keeps both cards and passes the turn", () => {
    const next = decline(
      offered(game(["banned-letter", "second-chance"])),
      11000,
    );
    expect(hand(next, "ana")).toEqual(["banned-letter", "second-chance"]);
    expect(next.turn?.player).toBe("bruno");
  });

  it("playing Second Chance resumes the turn timer with the time it had", () => {
    const next = play(
      offered(game(["second-chance"])),
      "ana",
      "second-chance",
      14000,
    );
    expect(next.turn?.player).toBe("ana");
    expect(next.turnTimer).toMatchObject({ owner: "ana", endsAt: 64000 });
    expect(next.pauseReasons).toEqual([]);
  });

  it("at zero neither the tick nor passTurn moves on; only the host's decline does", () => {
    const state = offered(game(["second-chance"]));
    const late = state.countdown!.endsAt! + 5000;
    const tick = act(
      state,
      { type: "timerExpired", timerId: state.countdown!.id },
      late,
    );
    expect(tick).toBe(state);
    expect(act(state, { type: "passTurn" }, late)).toBe(state);
    const next = decline(state, late);
    expect(next.turn?.player).toBe("bruno");
    expect(next.turnTimer).toMatchObject({
      owner: "bruno",
      endsAt: late + 60000,
    });
  });

  it("the stale turn timer tick does nothing during the window", () => {
    const state = offered(game(["second-chance"]));
    const tick = act(
      state,
      { type: "timerExpired", timerId: state.turnTimer!.id },
      70000,
    );
    expect(tick).toBe(state);
  });

  it("declining twice: the second decline is refused on the next player's turn", () => {
    const first = decline(offered(game(["second-chance"])), 11000);
    expect(decline(first, 11500)).toBe(first);
    expect(first.turn?.player).toBe("bruno");
  });

  it("after declining, the kept card can't be played on someone else's turn", () => {
    const next = decline(offered(game(["second-chance"])), 11000);
    expect(play(next, "ana", "second-chance", 11500)).toBe(next);
  });

  for (const reason of ["manual", "menu", "peek"] as const) {
    it(`declining and playing are refused under the ${reason} hold, then accepted after it`, () => {
      const state = offered(game(["second-chance"]));
      const held = act(
        state,
        { type: "setPause", reason, paused: true },
        11000,
      );
      expect(held.countdown).toMatchObject({ endsAt: null, remainingMs: 4000 });
      expect(decline(held, 12000)).toBe(held);
      expect(play(held, "ana", "second-chance", 12000)).toBe(held);
      const resumed = act(
        held,
        { type: "setPause", reason, paused: false },
        20000,
      );
      expect(resumed.countdown?.endsAt).toBe(24000);
      expect(resumed.turnTimer?.endsAt).toBeNull();
      expect(decline(resumed, 21000).turn?.player).toBe("bruno");
    });
  }

  it("the host can't clear the after-miss pause through setPause", () => {
    const state = offered(game(["second-chance"]));
    const next = act(
      state,
      { type: "setPause", reason: "afterMiss", paused: false },
      11000,
    );
    expect(next).toBe(state);
  });

  it("a miss during the host's pause opens a held window that starts on resume", () => {
    const state = offered(
      game(["second-chance"], {}, { pauseReasons: ["manual"] }),
    );
    const resumed = act(
      state,
      { type: "setPause", reason: "manual", paused: false },
      30000,
    );
    expect(resumed.countdown?.endsAt).toBe(35000);
    expect(resumed.turnTimer).toMatchObject({ endsAt: null });
    const next = play(resumed, "ana", "second-chance", 31000);
    // The turn timer was held by the pause from the start, so 60 s are left.
    expect(next.turnTimer?.endsAt).toBe(91000);
  });

  it("card details mid-window hold the countdown and keep its time left", () => {
    const state = offered(game(["second-chance"]));
    const open = act(
      state,
      { type: "openCardDetails", details: { owner: "ana", index: 0 } },
      12000,
    );
    expect(open.countdown).toMatchObject({ endsAt: null, remainingMs: 3000 });
    expect(decline(open, 13000)).toBe(open);
    expect(play(open, "ana", "second-chance", 13000)).toBe(open);
    const closed = act(open, { type: "closeCardDetails" }, 40000);
    expect(closed.countdown?.endsAt).toBe(43000);
    expect(closed.turnTimer).toMatchObject({
      endsAt: null,
      remainingMs: 50000,
    });
    expect(closed.phase.kind).toBe("afterMiss");
    expect(decline(closed, 41000).turn?.player).toBe("bruno");
  });

  it("a window opened while card details are open waits for them to close", () => {
    const opened = act(
      game(["second-chance"]),
      { type: "openCardDetails", details: { owner: "ana", index: 0 } },
      9000,
    );
    const state = offered(opened);
    expect(state.countdown).toMatchObject({ endsAt: null, remainingMs: 5000 });
    const closed = act(state, { type: "closeCardDetails" }, 20000);
    expect(closed.countdown?.endsAt).toBe(25000);
  });

  it("details opened at zero keep the countdown at zero and the host can still move on", () => {
    const state = offered(game(["second-chance"]));
    const open = act(
      state,
      { type: "openCardDetails", details: { owner: "ana", index: 0 } },
      30000,
    );
    expect(open.countdown).toMatchObject({ remainingMs: 0 });
    const closed = act(open, { type: "closeCardDetails" }, 31000);
    expect(closed.countdown?.endsAt).toBe(31000);
    expect(decline(closed, 32000).turn?.player).toBe("bruno");
  });

  it("other players can't play a turn card or Cut In during the window", () => {
    const state = offered(
      game(["second-chance"], {
        bruno: { hand: [toHeldCard("double"), toHeldCard("cut-in")] },
      }),
    );
    expect(play(state, "bruno", "double", 11000)).toBe(state);
    expect(play(state, "bruno", "cut-in", 11000)).toBe(state);
    expect(play(state, "ana", "double", 11000)).toBe(state);
  });

  it("declining skips an out player", () => {
    const next = decline(
      offered(game(["second-chance"], { bruno: { out: true } })),
      11000,
    );
    expect(next.turn?.player).toBe("carla");
    expect(next.turnTimer).toMatchObject({ owner: "carla", endsAt: 71000 });
  });

  it("declining skips a blocked player", () => {
    blocking("bruno");
    const next = decline(offered(game(["second-chance"])), 11000);
    expect(next.turn?.player).toBe("carla");
  });

  it("declining with the next out and the one after blocked gives the turn back to the decliner, streak reset", () => {
    blocking("carla");
    const next = decline(
      offered(game(["second-chance"], { bruno: { out: true } })),
      11000,
    );
    expect(next.turn?.player).toBe("ana");
    expect(next.players[0]!.streak).toBe(0);
    expect(next.phase).toEqual({ kind: "turn" });
    expect(next.countdown).toBeNull();
    expect(next.turnTimer).toMatchObject({ owner: "ana", endsAt: 71000 });
  });

  it("declining never changes scores or hands", () => {
    const state = offered(
      game(["second-chance"], { ana: { score: 7 }, bruno: { score: 3 } }),
    );
    const next = decline(state, 11000);
    expect(next.players.map((p) => [p.score, p.hand])).toEqual(
      state.players.map((p) => [p.score, p.hand]),
    );
  });

  it("a miss on a Cut In guess doesn't pass the interrupted player's turn", () => {
    // cards.md, Cut In: "A miss counts as your own wrong guess, and their turn continues."
    const state = game([], { bruno: { hand: [toHeldCard("second-chance")] } });
    const opened = offerAfterMiss(state, "bruno", meta);
    const after = opened ? decline(opened, 11000) : state;
    expect(after.turn?.player).toBe("ana");
    expect(after.turnTimer?.owner).toBe("ana");
  });

  it("the same actions with the same values give the same game", () => {
    const run = () => {
      let s = offered(game(["banned-letter", "second-chance"]));
      s = act(
        s,
        { type: "openCardDetails", details: { owner: "ana", index: 1 } },
        11000,
        4,
      );
      s = act(s, { type: "closeCardDetails" }, 12000, 5);
      s = act(
        s,
        { type: "setPause", reason: "manual", paused: true },
        13000,
        6,
      );
      s = act(
        s,
        { type: "setPause", reason: "manual", paused: false },
        14000,
        7,
      );
      return decline(s, 20000);
    };
    expect(run()).toEqual(run());
  });
});
