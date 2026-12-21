import { describe, expect, it } from "vitest";

import type { PublicGameEvent } from "../engine/types";
import {
  BUMP,
  DROP,
  endedSeconds,
  WIPE,
  WIPED,
} from "./anim-played-card.timing";

type Outcome = "paid" | "wiped" | "lost";

/** The scenes of a bet's end, a Double's or both, in seconds. */
function seconds(outcome: Outcome | null, scored?: boolean) {
  const events: PublicGameEvent[] = [];
  if (outcome)
    events.push({ id: 1, kind: "allOrNothingEnded", player: "nina", outcome });
  if (scored !== undefined)
    events.push({ id: 2, kind: "doubleEnded", player: "nina", scored });
  return events.map((event) =>
    event.kind === "allOrNothingEnded" || event.kind === "doubleEnded"
      ? Number(endedSeconds(event, events).toFixed(3))
      : 0,
  );
}

describe("how long a played card's end lasts", () => {
  it("a bet that pays, and a Double after it", () => {
    expect(seconds("paid")).toEqual([0.79]);
    expect(seconds("paid", true)).toEqual([1.14, 0]);
  });

  it("a Double alone", () => {
    expect(seconds(null, true)).toEqual([0.79]);
    expect(seconds(null, false)).toEqual([DROP]);
  });

  it("a closed bet's right guess: a Double beside it still pays", () => {
    expect(seconds("lost")).toEqual([DROP]);
    expect(seconds("lost", true)).toEqual([0.79, 0]);
  });

  it("a wiped bet, and the drop of a Double that ends too", () => {
    expect(seconds("wiped")).toEqual([WIPED]);
    expect(seconds("wiped", false)).toEqual([2.15, 0]);
  });

  it("the wipe's beats end within its scene", () => {
    for (const end of [
      WIPE.hits + WIPE.pointsFall,
      WIPE.scoreRests + BUMP,
      WIPE.chipFalls + WIPE.chipFall,
    ])
      expect(end).toBeLessThanOrEqual(WIPED);
  });

  it("an unused bet, or a closed one's miss, with a Double too", () => {
    expect(seconds("lost", false)).toEqual([DROP, 0]);
  });
});
