import { describe, expect, it } from "vitest";

import type { PublicGameEvent, PublicView } from "../engine/types";
import { DROP, endedSeconds } from "./anim-played-card.timing";
import { shopSteps } from "./anim-shop.timing";
import {
  CURSE_LEAVES_AT,
  MARK_EXIT,
  nextLeaving,
  type Leaving,
} from "./mark-exit.timing";
import { SLIDE, type TurnSlide } from "./turn-slide.timing";

type Marks = Partial<
  Record<"cursed" | "blocked" | "tolled" | "pressured", boolean>
>;

interface Setup {
  /** Marks per player; every player listed plays. */
  players: Record<string, Marks & { double?: boolean; wrongGuesses?: number }>;
  turn?: string | null;
  timer?: number | null;
  events?: PublicGameEvent[];
  podium?: boolean;
  /** From `useTurnSlide`. */
  slide?: TurnSlide;
}

/** Only what `nextLeaving` reads. */
function view({
  players,
  turn = "ana",
  timer = 5,
  events = [],
  podium = false,
  slide,
}: Setup): PublicView {
  return {
    phase: podium
      ? { kind: "podium", winners: [] }
      : turn
        ? { kind: "turn" }
        : { kind: "roundEnd" },
    players: Object.entries(players).map(([id, { double, ...marks }]) => ({
      id,
      wrongGuesses: 0,
      cursed: false,
      blocked: false,
      tolled: false,
      pressured: false,
      waitingDouble: double ? { slot: 0, times: 1 } : null,
      waitingAllOrNothing: null,
      ...marks,
    })),
    turn: turn ? { player: turn } : null,
    turnTimer: timer === null ? null : { id: String(timer) },
    settings: { shopPrices: { defense: 5, common: 4, uncommon: 6, rare: 8 } },
    events,
    slide,
  } as unknown as PublicView;
}

const NOW = 10_000;
const at = (seconds: number) => NOW + Math.round(seconds * 1000);

/** The entries after going from `a` to `b` at NOW, on the TV unless `admin`. */
const leave = (
  a: Setup,
  b: Setup,
  { admin = false, reduced = false, leaving = {} as Leaving, now = NOW } = {},
) => nextLeaving(leaving, view(a), view(b), now, !admin, reduced);

const revealed = (player: string): PublicGameEvent => ({
  id: 1,
  kind: "letterRevealed",
  player,
  letter: "A",
  positions: [0],
  prize: false,
  points: 0,
});
const missed = (player: string): PublicGameEvent => ({
  id: 1,
  kind: "letterMissed",
  player,
  letter: "Z",
});
const roundEnded = { id: 2, kind: "roundEnded" } as PublicGameEvent;

describe("when a mark leaves a player", () => {
  it("in the admin's list a mark leaves at once, even at the round's end", () => {
    expect(
      leave(
        { players: { ana: { tolled: true } } },
        { players: { ana: {} }, turn: null, events: [roundEnded] },
        { admin: true },
      ),
    ).toEqual({ ana: [{ card: "toll", start: NOW }] });
  });

  it("a right letter lifts a Curse where its first point would have shown", () => {
    expect(
      leave(
        { players: { ana: { cursed: true } } },
        { players: { ana: {} }, events: [revealed("ana")] },
      ),
    ).toEqual({ ana: [{ card: "curse", start: at(1.45) }] });
  });

  it("a round-ending right letter lifts the Curse and holds the Toll", () => {
    expect(
      leave(
        { players: { ana: { cursed: true, tolled: true } } },
        {
          players: { ana: {} },
          turn: null,
          events: [revealed("ana"), roundEnded],
        },
      ),
    ).toEqual({
      ana: [
        { card: "curse", start: at(CURSE_LEAVES_AT) },
        { card: "toll", start: null },
      ],
    });
  });

  it("a spent Pressure at the round's end is held", () => {
    expect(
      leave(
        { players: { ana: { pressured: true } } },
        { players: { ana: {} }, turn: null, events: [roundEnded] },
      ),
    ).toEqual({ ana: [{ card: "pressure", start: null }] });
  });

  it("a wrong letter that moves the turn on: Pressure waits for the result", () => {
    expect(
      leave(
        { players: { ana: { pressured: true }, bia: {} } },
        {
          players: { ana: {}, bia: {} },
          turn: "bia",
          timer: 6,
          events: [missed("ana")],
        },
      ),
    ).toEqual({ ana: [{ card: "pressure", start: at(1.75) }] });
  });

  it("a miss that loses the turn player's Double waits for the card's drop", () => {
    expect(
      leave(
        { players: { ana: { pressured: true, double: true }, bia: {} } },
        {
          players: { ana: {}, bia: {} },
          turn: "bia",
          timer: 6,
          events: [missed("ana")],
        },
      ),
    ).toEqual({
      ana: [{ card: "pressure", start: at(1.2 + DROP + MARK_EXIT.wait) }],
    });
  });

  it("a pass, with no events, at a new turn", () => {
    expect(
      leave(
        { players: { ana: { blocked: true }, bia: {} }, turn: "bia" },
        { players: { ana: {}, bia: {} }, turn: "ana", timer: 6 },
      ),
    ).toEqual({ ana: [{ card: "block", start: at(0.55) }] });
  });

  it("the turn comes back to the same player: still a new turn", () => {
    // Ana blocks Bia and misses: Bia is skipped, so Ana plays again.
    expect(
      leave(
        { players: { ana: {}, bia: { blocked: true } } },
        {
          players: { ana: {}, bia: {} },
          turn: "ana",
          timer: 6,
          events: [missed("ana")],
        },
      ),
    ).toEqual({ bia: [{ card: "block", start: at(1.75) }] });
  });

  it("a pass that gives the turn back to the passer", () => {
    expect(
      leave(
        { players: { ana: { pressured: true } } },
        { players: { ana: {} }, timer: 6 },
      ),
    ).toEqual({ ana: [{ card: "pressure", start: at(0.55) }] });
  });

  it("a wrong guess that gives the turn back: Pressure waits for the sound too", () => {
    expect(
      leave(
        { players: { ana: { pressured: true } } },
        { players: { ana: { wrongGuesses: 1 } }, timer: 6 },
      ),
    ).toEqual({
      ana: [{ card: "pressure", start: at(SLIDE.guess + MARK_EXIT.wait) }],
    });
  });

  it("a turn that ends a Double: Pressure waits for its end", () => {
    const ended: PublicGameEvent = {
      id: 1,
      kind: "doubleEnded",
      player: "ana",
      scored: false,
    };
    expect(
      leave(
        { players: { ana: { pressured: true, double: true }, bia: {} } },
        {
          players: { ana: {}, bia: {} },
          turn: "bia",
          timer: 6,
          events: [ended],
        },
      ),
    ).toEqual({
      ana: [
        {
          card: "pressure",
          start: at(endedSeconds(ended, [ended]) + MARK_EXIT.wait),
        },
      ],
    });
  });

  it("a new round's first turn", () => {
    expect(
      leave(
        { players: { ana: { blocked: true } }, turn: null, timer: null },
        { players: { ana: {} }, timer: 6 },
      ),
    ).toEqual({ ana: [{ card: "block", start: at(0.55) }] });
  });

  it("the last shop buy starts the round: the Block waits for the scene", () => {
    const events = [
      {
        id: 1,
        kind: "shopBought",
        player: "bia",
        option: "common",
        discarded: null,
        discardedIndex: null,
      },
      {
        id: 2,
        kind: "cardEarned",
        player: "bia",
        source: "shop",
        card: { faceDown: false, card: "x-ray", roundsLeft: null },
      },
    ] as PublicGameEvent[];
    expect(
      leave(
        {
          players: { ana: { blocked: true }, bia: {} },
          turn: null,
          timer: null,
        },
        { players: { ana: {}, bia: {} }, turn: "bia", timer: 6, events },
      ),
    ).toEqual({
      ana: [
        {
          card: "block",
          start: at(shopSteps(false, 4, false, false).end + MARK_EXIT.wait),
        },
      ],
    });
  });

  it("an exit still to come survives a later view in the turn", () => {
    const turn = { players: { ana: {} } };
    const leaving: Leaving = { ana: [{ card: "block", start: NOW + 250 }] };
    expect(leave(turn, turn, { leaving })).toEqual(leaving);
  });

  it("a finished exit goes during a turn", () => {
    const turn = { players: { ana: {} } };
    const leaving: Leaving = { ana: [{ card: "block", start: NOW - 1000 }] };
    expect(leave(turn, turn, { leaving })).toEqual({});
  });

  it("an undo takes a mark off at once", () => {
    expect(
      leave(
        { players: { ana: {}, bia: { blocked: true } }, timer: 6 },
        { players: { ana: {}, bia: {} }, timer: 5 },
      ),
    ).toEqual({ bia: [{ card: "block", start: NOW }] });
  });

  it("a player who leaves outside their turn ends their Toll at once", () => {
    expect(
      leave(
        { players: { ana: { tolled: true }, bia: {}, rui: {} }, turn: "rui" },
        { players: { ana: {}, rui: {} }, turn: "rui" },
      ),
    ).toEqual({ ana: [{ card: "toll", start: NOW }] });
  });

  it("a player who leaves on their turn: the Toll waits for the new turn", () => {
    expect(
      leave(
        { players: { ana: { tolled: true }, bia: {} }, turn: "bia" },
        { players: { ana: {} }, timer: 6 },
      ),
    ).toEqual({ ana: [{ card: "toll", start: at(0.55) }] });
  });

  it("Play again from the podium replays no marks", () => {
    expect(
      leave(
        { players: { ana: { tolled: true } }, turn: null, podium: true },
        { players: { ana: {} }, timer: 6 },
      ),
    ).toEqual({});
  });

  it("with two Curses, a right letter lifts one and the mark stays", () => {
    expect(
      leave(
        { players: { ana: { cursed: true } } },
        { players: { ana: { cursed: true } }, events: [revealed("ana")] },
      ),
    ).toEqual({});
  });

  it("a mark that lands again mid-exit ends its exit", () => {
    expect(
      leave(
        { players: { ana: {}, bia: {} } },
        { players: { ana: {}, bia: { blocked: true } } },
        { leaving: { bia: [{ card: "block", start: NOW - 100 }] } },
      ),
    ).toEqual({});
  });

  it("marks that leave together start together", () => {
    expect(
      leave(
        { players: { ana: { pressured: true, blocked: true }, bia: {} } },
        { players: { ana: {}, bia: {} }, turn: "bia", timer: 6 },
      ),
    ).toEqual({
      ana: [
        { card: "block", start: at(0.55) },
        { card: "pressure", start: at(0.55) },
      ],
    });
  });

  it("a finished exit stays while the round is over, and goes with the held ones at the next round", () => {
    const over = { players: { ana: {} }, turn: null, timer: null };
    const leaving: Leaving = {
      ana: [
        { card: "curse", start: NOW - 5000 },
        { card: "toll", start: null },
      ],
    };
    expect(leave(over, { ...over, events: [] }, { leaving })).toEqual(leaving);
    expect(
      leave(over, { players: { ana: {} }, timer: 6 }, { leaving }),
    ).toEqual({});
  });

  it("under reduced motion nothing leaves", () => {
    expect(
      leave(
        { players: { ana: { blocked: true }, bia: {} }, turn: "bia" },
        { players: { ana: {}, bia: {} }, timer: 6 },
        { reduced: true },
      ),
    ).toEqual({});
  });

  it("a pass with a skipped Block: it leaves as the plate lands", () => {
    const slide: TurnSlide = {
      from: "ana",
      to: "cris",
      start: NOW,
      bar: 1,
      seconds: null,
      chained: false,
    };
    expect(
      leave(
        { players: { ana: {}, bia: { blocked: true }, cris: {} } },
        {
          players: { ana: {}, bia: {}, cris: {} },
          turn: "cris",
          timer: 6,
          slide,
        },
      ),
    ).toEqual({ bia: [{ card: "block", start: at(0.55), withSlide: true }] });
  });

  it("a new round held by the last-place cards: the Block waits with the plate", () => {
    const fall: TurnSlide = {
      from: null,
      to: "ana",
      start: null,
      bar: null,
      seconds: null,
      chained: false,
    };
    const round = { players: { ana: {} }, timer: 6, slide: fall };
    const leaving = leave(
      { players: { ana: { blocked: true } }, turn: null, timer: null },
      round,
    );
    expect(leaving).toEqual({
      ana: [{ card: "block", start: null, withSlide: true }],
    });
    // Later views in the turn keep it.
    expect(leave(round, round, { leaving, now: NOW + 5000 })).toEqual(leaving);
    const t = NOW + 6000;
    expect(
      leave(
        round,
        { ...round, slide: { ...fall, start: t } },
        { leaving, now: t },
      ),
    ).toEqual({ ana: [{ card: "block", start: t + 400, withSlide: true }] });
  });

  it("the turn coming back to the same player: Pressure at its result, plus the slide's time", () => {
    const refill: TurnSlide = {
      from: "ana",
      to: "ana",
      start: at(1.2),
      bar: 1,
      seconds: null,
      chained: false,
    };
    expect(
      leave(
        { players: { ana: { pressured: true } } },
        {
          players: { ana: {} },
          timer: 6,
          events: [missed("ana")],
          slide: refill,
        },
      ),
    ).toEqual({ ana: [{ card: "pressure", start: at(1.75) }] });
  });
});
