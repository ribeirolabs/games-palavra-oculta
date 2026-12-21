import { describe, expect, it } from "vitest";

import type { PublicGameEvent, PublicView } from "../engine/types";
import { WRONG_SHOWS_AT } from "./anim-letter.timing";
import { DROP, endedSeconds } from "./anim-played-card.timing";
import {
  landsAt,
  nextSlide,
  release,
  SLIDE,
  type TurnSlide,
} from "./turn-slide.timing";

interface Setup {
  /** Every player listed plays; `double` waits a Double, and `wrong` counts wrong word guesses. */
  players?: Record<string, { double?: boolean; wrong?: number }>;
  /** The turn player, or null at the round's end or in the shop. */
  turn?: string | null;
  /** The player who held the plate at the round's end. */
  lastPlayer?: string;
  shop?: boolean;
  podium?: boolean;
  round?: number;
  timer?: number | null;
  /** Ms left of the turn timer's 60 s. */
  left?: number;
  events?: PublicGameEvent[];
  lastPlaceCards?: boolean;
}

const CLOCK = 1_000_000;
const NOW = 10_000;
const at = (seconds: number) => NOW + Math.round(seconds * 1000);
const abc = { ana: {}, bia: {}, cris: {} };

/** Only what `nextSlide` and `release` read. */
function view({
  players = abc,
  turn = "ana",
  lastPlayer = "ana",
  shop = false,
  podium = false,
  round = 2,
  timer = 5,
  left = 60_000,
  events = [],
  lastPlaceCards = false,
}: Setup): PublicView {
  return {
    phase: podium
      ? { kind: "podium", winners: [] }
      : shop
        ? { kind: "shop" }
        : turn
          ? { kind: "turn" }
          : { kind: "roundEnd", lastPlayer },
    players: Object.entries(players).map(([id, { double, wrong = 0 }]) => ({
      id,
      wrongGuesses: wrong,
      waitingDouble: double ? { slot: 0, times: 1 } : null,
      waitingAllOrNothing: null,
    })),
    turn: turn ? { player: turn } : null,
    roundNumber: round,
    turnTimer:
      timer === null
        ? null
        : {
            id: String(timer),
            durationMs: 60_000,
            endsAt: CLOCK + left,
            remainingMs: left,
            heldUntil: null,
          },
    lastPlaceCards: lastPlaceCards ? [] : null,
    events,
  } as unknown as PublicView;
}

const slide = (
  a: Setup,
  b: Setup,
  { last = null as TurnSlide | null, now = NOW, reduced = false } = {},
) => nextSlide(last, view(a), view(b), now, CLOCK, reduced);

const missed: PublicGameEvent = {
  id: 1,
  kind: "letterMissed",
  player: "ana",
  letter: "Z",
};
const ended: PublicGameEvent = {
  id: 1,
  kind: "doubleEnded",
  player: "ana",
  scored: false,
};

const going = (over: Partial<TurnSlide>): TurnSlide => ({
  from: "ana",
  to: "bia",
  start: null,
  bar: 1,
  seconds: null,
  chained: false,
  ...over,
});

describe("when the plate goes to the new player", () => {
  it("a missed letter that passes the turn slides at its result", () => {
    expect(slide({}, { turn: "bia", timer: 6, events: [missed] })).toEqual(
      going({ start: at(WRONG_SHOWS_AT) }),
    );
  });

  it("a miss that loses the waiting Double slides after the card's drop", () => {
    expect(
      slide(
        { players: { ana: { double: true }, bia: {} } },
        {
          players: { ana: {}, bia: {} },
          turn: "bia",
          timer: 6,
          events: [missed],
        },
      ),
    ).toEqual(going({ start: at(WRONG_SHOWS_AT + DROP) }));
  });

  it("an unused Double's end slides when the card's end is over", () => {
    expect(
      slide(
        { players: { ana: { double: true }, bia: {} } },
        {
          players: { ana: {}, bia: {} },
          turn: "bia",
          timer: 6,
          events: [ended],
        },
      ),
    ).toEqual(going({ start: at(endedSeconds(ended, [ended])) }));
  });

  const wrong = { ...abc, ana: { wrong: 1 } };

  it("a wrong guess that passes the turn slides after its wait", () => {
    expect(slide({}, { players: wrong, turn: "bia", timer: 6 })).toEqual(
      going({ start: at(SLIDE.guess) }),
    );
  });

  it("a wrong guess that ends a card slides after the longer of the two", () => {
    const guess = (...events: PublicGameEvent[]) =>
      slide(
        { players: { ...abc, ana: { double: true } } },
        { players: wrong, turn: "bia", timer: 6, events },
      )?.start;
    const wiped = {
      id: 2,
      kind: "allOrNothingEnded",
      player: "ana",
      outcome: "wiped",
    } as const;
    expect(guess(ended)).toBe(at(SLIDE.guess));
    expect(guess(wiped)).toBe(at(endedSeconds(wiped, [wiped])));
    expect(guess(wiped, ended)).toBe(at(endedSeconds(wiped, [wiped, ended])));
    expect(endedSeconds(wiped, [wiped])).toBeGreaterThan(SLIDE.guess);
  });

  it("a wrong guess that gives the turn back refills the bar after its wait", () => {
    expect(slide({}, { players: wrong, timer: 6 })).toEqual(
      going({ to: "ana", start: at(SLIDE.guess) }),
    );
  });

  it("a Cut In miss, a pause after a miss and declining it add no wait", () => {
    expect(slide({}, { players: { ...abc, bia: { wrong: 1 } } })).toBeNull();
    expect(slide({}, { players: wrong })).toBeNull();
    expect(
      slide({ players: wrong }, { players: wrong, turn: "bia", timer: 6 }),
    ).toEqual(going({}));
  });

  it("a wrong guess under reduced motion has no motion", () => {
    expect(
      slide({}, { players: wrong, turn: "bia", timer: 6 }, { reduced: true }),
    ).toBeNull();
  });

  it("an undo before the plate sets off slides nothing, and after it slides back", () => {
    for (const [players, wait] of [
      [wrong, SLIDE.guess],
      [abc, WRONG_SHOWS_AT],
    ] as const) {
      const last = going({ start: at(wait) });
      const back = (now: number) =>
        slide({ players, turn: "bia", timer: 6 }, { timer: 5 }, { last, now });
      expect(back(NOW + 100)).toBeNull();
      expect(back(at(wait) + 100)).toEqual(
        going({ from: "bia", to: "ana", chained: true }),
      );
    }
    const held = { last: going({}) };
    expect(slide({ turn: "bia", timer: 6 }, { timer: 5 }, held)).toBeNull();
  });

  it("a pass, or a timeout then a pass, is held for the scenes", () => {
    expect(slide({}, { turn: "bia", timer: 6 })).toEqual(going({}));
  });

  it("a pass past a blocked player is one slide to the one who plays", () => {
    expect(slide({}, { turn: "cris", timer: 6 })).toEqual(
      going({ to: "cris" }),
    );
  });

  it("an undo slides back, held, from the bar's fill", () => {
    expect(
      slide({ turn: "bia", timer: 6, left: 42_000 }, { timer: 5 }),
    ).toEqual(going({ from: "bia", to: "ana", bar: 0.7 }));
  });

  it("an undo out of the round end back to the player who held the plate changes nothing", () => {
    const last = going({ start: NOW - 5000 });
    expect(
      slide({ turn: null, lastPlayer: "ana", timer: null }, {}, { last }),
    ).toBe(last);
  });

  it("an undo out of the round end to another player slides from the one who held it", () => {
    expect(slide({ turn: null, lastPlayer: "bia", timer: null }, {})).toEqual(
      going({ from: "bia", to: "ana", bar: null }),
    );
  });

  it("an undo out of the shop, with nobody on the plate, has no motion", () => {
    expect(slide({ turn: null, shop: true, timer: null }, {})).toBeNull();
  });

  it("an undo into the round end has no motion", () => {
    expect(slide({}, { turn: null, timer: null })).toBeNull();
  });

  it("the round ending mid-slide ends the slide", () => {
    expect(
      slide({ turn: "bia" }, { turn: null }, { last: going({ start: NOW }) }),
    ).toBeNull();
  });

  it("the turn coming back with a new timer refills the bar", () => {
    expect(slide({}, { timer: 6, events: [missed] })).toEqual(
      going({ to: "ana", start: at(WRONG_SHOWS_AT) }),
    );
  });

  it("a new timer for the turn player with no result to wait for refills at once", () => {
    // Pressure on the turn player caps their time with a new timer.
    expect(slide({}, { timer: 6 })).toEqual(going({ to: "ana", start: NOW }));
  });

  it("a new timer for the player the plate is still going to keeps the slide", () => {
    const last = going({ start: NOW - 100 });
    expect(slide({ turn: "bia" }, { turn: "bia", timer: 6 }, { last })).toBe(
      last,
    );
  });

  it("the turn kept with the same timer changes nothing", () => {
    expect(slide({}, {}, { last: null })).toBeNull();
  });

  it("a new round drops the plate onto the starter, held", () => {
    const fall = going({ from: null, to: "bia", bar: null });
    expect(
      slide({ turn: null, round: 2, timer: null }, { turn: "bia", round: 3 }),
    ).toEqual(fall);
    expect(
      slide(
        { turn: null, shop: true, round: 2, timer: null },
        { turn: "bia", round: 3 },
      ),
    ).toEqual(fall);
  });

  it("the current player leaving drops the plate onto the next one", () => {
    expect(
      slide({}, { players: { bia: {}, cris: {} }, turn: "bia", timer: 6 }),
    ).toEqual(going({ from: null, bar: null }));
  });

  it("another player leaving changes nothing", () => {
    expect(slide({}, { players: { ana: {}, cris: {} } })).toBeNull();
  });

  it("Play again from the podium has no motion", () => {
    expect(
      slide({ turn: null, podium: true, round: 5 }, { round: 1, timer: 0 }),
    ).toBeNull();
  });

  it("under reduced motion there is no motion", () => {
    expect(slide({}, { turn: "bia", timer: 6 }, { reduced: true })).toBeNull();
  });

  it("a slide before the last one lands is chained", () => {
    const last = going({ start: NOW - 100 });
    expect(
      slide({ turn: "bia" }, { turn: "cris", timer: 6 }, { last }),
    ).toEqual(going({ from: "bia", to: "cris", chained: true }));
    expect(
      slide(
        { turn: "bia" },
        { turn: "cris", timer: 6 },
        { last, now: landsAt(last)! },
      ),
    ).toEqual(going({ from: "bia", to: "cris", chained: false, start: null }));
  });

  it("the old timer's fill and, in the warning only, its seconds", () => {
    expect(slide({ left: 24_000 }, { turn: "bia", timer: 6 })?.bar).toBe(0.4);
    expect(slide({ left: 2_500 }, { turn: "bia", timer: 6 })?.seconds).toBe(3);
    expect(
      slide({ left: 30_000 }, { turn: "bia", timer: 6 })?.seconds,
    ).toBeNull();
  });
});

describe("when a held slide starts", () => {
  const held = going({});

  it("once the scenes are idle on the view's own events", () => {
    const v = view({ turn: "bia" });
    expect(release(held, v, v.events, NOW)).toEqual({ ...held, start: NOW });
  });

  it("not while the scenes are idle on another view's events", () => {
    const v = view({ turn: "bia" });
    expect(release(held, v, [], NOW)).toBe(held);
  });

  it("not while the last-place cards are up", () => {
    const v = view({ turn: "bia", lastPlaceCards: true });
    expect(release(held, v, v.events, NOW)).toBe(held);
  });

  it("lands after the slide's time, or the fall's", () => {
    expect(landsAt(going({ start: NOW }))).toBe(at(SLIDE.go));
    expect(landsAt(going({ from: null, start: NOW }))).toBe(at(SLIDE.fall));
  });
});
