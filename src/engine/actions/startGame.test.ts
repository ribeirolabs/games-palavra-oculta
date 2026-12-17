import { describe, expect, it } from "vitest";
import { makePlayer } from "../../fixtures";
import { reduce } from "../reduce";
import type { GameState } from "../types";
import { newLobby } from "./lobby";

const meta = { now: 1000, seed: 1 };

function lobby(): GameState {
  return { ...newLobby(), players: [makePlayer("ana"), makePlayer("bia")] };
}

describe("a new game starts paused", () => {
  it("starts the first round with the host's pause on and the turn timer stopped", () => {
    const s = reduce(lobby(), { type: "createGame", ...meta });
    expect(s.round).not.toBeNull();
    expect(s.pauseReasons).toContain("manual");
    expect(s.turnTimer?.endsAt).toBeNull();
  });

  it("runs the turn timer once the host resumes", () => {
    const s = reduce(lobby(), { type: "createGame", ...meta });
    const resumed = reduce(s, {
      type: "setPause",
      reason: "manual",
      paused: false,
      seed: 1,
      now: 5000,
    });
    expect(resumed.turnTimer?.endsAt).toBe(
      5000 + (s.turnTimer?.remainingMs ?? 0),
    );
  });

  it("starts Play Again paused too", () => {
    const s = reduce(lobby(), { type: "createGame", ...meta });
    const done = reduce(s, { type: "endGame", ...meta });
    const again = reduce(done, { type: "playAgain", now: 9000, seed: 2 });
    expect(again).not.toBe(done);
    expect(again.pauseReasons).toContain("manual");
  });
});
