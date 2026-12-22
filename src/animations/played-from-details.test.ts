import { expect, test } from "vitest";

import { toHeldCard } from "../engine/hand";
import { reduce } from "../engine/reduce";
import type { ActionInput, GameState, PublicView } from "../engine/types";
import { hostView } from "../engine/view";
import { makePlayer, makeState } from "../fixtures";
import { closedDetails, playedFromDetails } from "./played-from-details";

const after = (state: GameState, action: ActionInput) =>
  reduce(state, { ...action, now: 0, seed: 1 });
const start = makeState({
  players: [
    makePlayer("ana", { hand: [toHeldCard("double")] }),
    makePlayer("bruno", { hand: [toHeldCard("block")] }),
  ],
});
const open = (state: GameState, owner = "ana") =>
  after(state, { type: "openCardDetails", details: { owner, index: 0 } });
const close = (state: GameState) => after(state, { type: "closeCardDetails" });
const play = (state: GameState) =>
  after(state, { type: "playCard", player: "ana", card: "double" });
const pause = (state: GameState, reason: "menu" | "peek", paused = true) =>
  after(state, { type: "setPause", reason, paused });

/** What `useSounds` does along the views: the details before, or those a closing view left. */
function played(...states: GameState[]) {
  const views = states.map(hostView);
  let closed: PublicView["cardDetails"] = null;
  for (let i = 1; i < views.length - 1; i++)
    closed = closedDetails(views[i - 1]!, views[i]!);
  const before = views.at(-2)!;
  const next = views.at(-1)!;
  return playedFromDetails(before.cardDetails ?? closed, before, next);
}

test("Jogar from the open details plays from the details", () => {
  const opened = open(start);
  const closed = close(opened);
  const next = play(closed);
  expect(next.players[0]!.hand).toEqual([]);
  // The closing and the play as one view.
  expect(
    playedFromDetails(
      hostView(opened).cardDetails,
      hostView(opened),
      hostView(next),
    ),
  ).toBe(true);
  // Or the closing as its own view right before the play.
  expect(played(opened, closed, next)).toBe(true);
});

test("details opened and closed before a play from the hand, with a view between, play from the hand", () => {
  const opened = open(start);
  const closed = close(opened);
  const between = pause(pause(closed, "peek"), "peek", false);
  expect(between).not.toBe(closed);
  expect(play(between).players[0]!.hand).toEqual([]);
  expect(played(opened, closed, between, play(between))).toBe(false);
});

test("the menu or peek over the closing or the play plays no details scene", () => {
  const opened = open(start);
  const next = play(close(opened));
  for (const reason of ["menu", "peek"] as const) {
    // A closing under them leaves no details.
    const closed = close(pause(opened, reason));
    expect(closed.cardDetails).toBeNull();
    expect(closedDetails(hostView(opened), hostView(closed))).toBeNull();
    // The engine holds a play under them, but the view is all that's read.
    const covered = { ...hostView(next), pauseReasons: [reason] };
    expect(
      playedFromDetails(
        hostView(opened).cardDetails,
        hostView(opened),
        covered,
      ),
    ).toBe(false);
  }
});

test("details of a card not in a hand play from the hand", () => {
  // Another player's card.
  const theirs = open(start, "bruno");
  expect(hostView(theirs).cardDetails?.owner).toBe("bruno");
  expect(played(theirs, close(theirs), play(close(theirs)))).toBe(false);

  // A Double waiting, then a second one.
  const one = play(start);
  const again: GameState = {
    ...one,
    players: one.players.map((p) =>
      p.id === "ana" ? { ...p, hand: [toHeldCard("double")] } : p,
    ),
  };
  const waiting = after(again, {
    type: "openCardDetails",
    details: { kind: "waiting", owner: "ana" },
  });
  expect(hostView(waiting).cardDetails?.at.kind).toBe("waiting");
  const closed = close(waiting);
  expect(play(closed).players[0]!.hand).toEqual([]);
  expect(played(waiting, closed, play(closed))).toBe(false);
});
