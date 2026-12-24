import { expect, it } from "vitest";
import {
  cardWait,
  makePlayer,
  makeRound,
  makeState,
  sampleSettings,
} from "../fixtures";
import { restore } from "../storage/history";
import { isDefense } from "./deck";
import { toHeldCard } from "./hand";
import { reduce } from "./reduce";
import { createRng, pick, randomInt } from "./rng";
import { isPaused, startTimer, timeLeft } from "./timer";
import type { ActionInput, CardId, GameState, Letter, Player } from "./types";
import { hostView } from "./view";

// rules.md, Turns: the turn timer waits for a card's scene, then goes on with
// the exact time it had, whatever happens meanwhile.

/** Ana to play, 60 seconds on her turn. */
const table = (players: Player[], overrides: Partial<GameState> = {}) =>
  startTimer(
    makeState({
      players,
      settings: { ...sampleSettings, maxWrongGuesses: 9 },
      nextId: 100,
      ...overrides,
    }),
    "turnTimer",
    { kind: "turn", owner: "ana", durationMs: 60000 },
    0,
  );

const deck: CardId[] = [
  ...(["block", "toll", "banned-letter", "pressure", "card-steal"] as const),
  ...(["curse", "cut-in", "shield", "reverse", "deflect"] as const),
  ...(["capture", "double", "x-ray", "second-chance"] as const),
  ...(["extra-life", "all-or-nothing", "remove-1-letter"] as const),
  "remove-3-letters",
];

/** Fills the hands again, so the game never runs out of cards. */
const deal = (state: GameState, rng: () => number): GameState => ({
  ...state,
  players: state.players.map((p) => {
    const hand = [...p.hand];
    for (let i = 0; i < 4 && hand.length < 3; i++) {
      const card = pick(rng, deck);
      if (isDefense(card) || !hand.some((h) => h.card === card))
        hand.push(toHeldCard(card));
    }
    return { ...p, hand };
  }),
});

function nextInput(state: GameState, rng: () => number): ActionInput {
  const { phase } = state;
  const view = hostView(state);
  const anyone = () => pick(rng, state.players).id;
  if (rng() < 0.25)
    return pick<ActionInput>(rng, [
      { type: "setPause", reason: "manual", paused: rng() < 0.3 },
      { type: "setPause", reason: "menu", paused: rng() < 0.3 },
      { type: "setPause", reason: "peek", paused: rng() < 0.3 },
      { type: "setScreenMode", mode: pick(rng, ["single", "split"]) },
      { type: "setTickSeconds", seconds: pick(rng, [0, 5, 10, 15]) },
      { type: "openCardDetails", details: { owner: anyone(), index: 0 } },
      { type: "closeCardDetails" },
      { type: "playerAway", player: anyone() },
      { type: "playerBack", player: anyone() },
      { type: "playerLeaves", player: anyone() },
      { type: "playerJoins", name: `p${state.nextId}` },
    ]);
  if (state.cardDetails) return { type: "closeCardDetails" };
  const held = state.pauseReasons.find((r) =>
    ["manual", "menu", "peek"].includes(r),
  );
  if (held) return { type: "setPause", reason: held, paused: false };
  const pending = state.pendingCards[0];
  if (pending) {
    const { length } = state.players.find((p) => p.id === pending.player)!.hand;
    return {
      type: "resolveIncomingCard",
      pending: pending.id,
      discard: length < 3 ? length : pick(rng, ["new", 0, 1, 2] as const),
    };
  }
  switch (phase.kind) {
    case "choosingTarget":
      return { type: "chooseTarget", target: pick(rng, view.targets) };
    case "choosingRedirectTarget":
      return { type: "chooseRedirectTarget", target: pick(rng, view.targets) };
    case "choosingPosition":
      return { type: "choosePosition", position: randomInt(rng, 13) };
    case "choosingLetter":
      return { type: "chooseLetter", letter: letter(rng) };
    case "choosingSteal": {
      const from = state.effects.find((e) => e.card === "card-steal")!.on;
      const hand = state.players.find((p) => p.id === from)!.hand;
      return { type: "chooseSteal", from, card: pick(rng, hand).card };
    }
    case "reaction":
      return view.playable.length > 0 && rng() < 0.7
        ? ({
            type: "playDefense",
            card: pick(rng, view.playable),
          } as ActionInput)
        : { type: "letAttackThrough" };
    case "afterMiss":
      return rng() < 0.7
        ? { type: "playCard", player: phase.player, card: "second-chance" }
        : { type: "declineAfterMiss" };
    case "cutInGuess":
      return { type: "judgeGuess", correct: false };
  }
  const roll = rng();
  if (roll < 0.1 && view.cutIn[0])
    return { type: "playCard", player: view.cutIn[0], card: "cut-in" };
  if (roll < 0.25 && view.pressure[0])
    return { type: "playCard", player: view.pressure[0], card: "pressure" };
  if (roll < 0.75 && view.playable.length > 0)
    return {
      type: "playCard",
      player: state.turn!.player,
      card: pick(rng, view.playable),
    };
  if (roll < 0.9) return { type: "callLetter", letter: letter(rng) };
  return roll < 0.96
    ? { type: "judgeGuess", correct: false }
    : { type: "passTurn" };
}
const letter = (rng: () => number) =>
  pick(rng, [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"]) as Letter;

/** Plays one random game, checking the turn timer after every action. */
function check(seed: number): { held: number; cut: number } {
  const rng = createRng(seed, "card-scenes");
  const ids = ["ana", "bruno", "carla", "dora"].slice(0, 2 + (seed % 3));
  const seen = { held: 0, cut: 0 };
  let state = table(
    ids.map((id) => makePlayer(id, { roundPoints: 1, score: 1 })),
    { round: makeRound({ prizePosition: seed % 13 }) },
  );
  let now = 0;
  for (let i = 0; i < 40; i++) {
    if (state.phase.kind === "turn") state = deal(state, rng);
    now += randomInt(rng, rng() < 0.1 ? 30000 : 3000);
    const before = state;
    const old = before.turnTimer!;
    const input = nextInput(before, rng);
    state = reduce(before, { ...input, now, seed: rng() });
    if (state === before) continue;
    const timer = state.turnTimer;
    if (!timer) break;

    const story = `game ${seed}, step ${i}: ${JSON.stringify(input)}`;
    const { events } = state;
    const had = timeLeft(old, now);
    const wasHeld = old.endsAt !== null && isPaused(old, now);
    if (wasHeld) seen.cut++;
    const pressed = events.some(
      (e) =>
        e.kind === "attackHit" &&
        e.attack.card === "pressure" &&
        e.attack.target === before.turn!.player,
    );
    const lettered =
      input.type === "callLetter" &&
      events.some((e) => e.kind === "letterRevealed");
    let left = had;
    if (pressed) left = Math.min(5000, had);
    else if (timer.id !== old.id) left = timer.durationMs;
    else if (lettered) left = Math.min(timer.durationMs, had + 10000);
    expect(timeLeft(timer, now), story).toBe(left);
    // Undo under the scene gives back the time at the action.
    const back = restore({ state: before, at: now }, state, now + 300);
    expect(timeLeft(back.turnTimer!, now + 300), story).toBe(had);
    if (timer.endsAt === null) continue;

    const end = Math.max(now, timer.heldUntil ?? now);
    if (input.type === "setScreenMode" || input.type === "setTickSeconds")
      expect(timer, story).toEqual(old);
    if (end > now) {
      seen.held++;
      expect(left, story).toBeGreaterThan(0);
      expect(timeLeft(timer, end), story).toBe(left);
      const window = hostView(state).cancelWindow;
      if (window)
        expect(timeLeft(window, end), story).toBe(timeLeft(window, now));
    }
    // A wiped bet's own wait (owner decision 207) has no `heldUntil`.
    const wiping =
      events.some(
        (e) => e.kind === "allOrNothingEnded" && e.outcome === "wiped",
      ) ||
      (!wasHeld && old.endsAt !== null && old.endsAt - now > old.durationMs);
    if (end > now || !wiping)
      expect(timeLeft(timer, end + 100), story).toBe(Math.max(0, left - 100));
  }
  return seen;
}

it("in random games the time left changes only by a letter, a Pressure or a new turn, and counts on right after each scene", () => {
  const seen = { held: 0, cut: 0 };
  for (let seed = 1; seed <= 500; seed++) {
    const { held, cut } = check(seed);
    seen.held += held;
    seen.cut += cut;
  }
  // The games reach what they are here for.
  expect(seen.held).toBeGreaterThan(1000);
  expect(seen.cut).toBeGreaterThan(1000);
}, 30_000);

const run = (state: GameState, ...steps: [number, ActionInput][]) =>
  steps.reduce((s, [now, input]) => {
    const next = reduce(s, { ...input, now, seed: 1 });
    expect(next, `${input.type} was refused`).not.toBe(s);
    return next;
  }, state);

it("a card played while a wiped bet's scene still plays waits only for its own scene", () => {
  const s = run(
    table([
      makePlayer("ana", {
        roundPoints: 1,
        score: 1,
        hand: [toHeldCard("all-or-nothing")],
      }),
      makePlayer("bruno", { hand: [toHeldCard("double")] }),
    ]),
    [1000, { type: "playCard", player: "ana", card: "all-or-nothing" }],
    [5000, { type: "judgeGuess", correct: false }],
    [5500, { type: "playCard", player: "bruno", card: "double" }],
  );
  const end = 5500 + cardWait("waiting");
  expect(timeLeft(s.turnTimer!, end)).toBe(60000);
  expect(timeLeft(s.turnTimer!, end + 1000)).toBe(59000);
});

it.each(["playerLeaves", "playerAway"] as const)(
  "a deflected attack that falls back on %s holds the timer for its hit",
  (type) => {
    const s = run(
      table([
        makePlayer("ana", { hand: [toHeldCard("curse")] }),
        makePlayer("bruno", { hand: [toHeldCard("deflect")] }),
        makePlayer("carla"),
      ]),
      [1000, { type: "playCard", player: "ana", card: "curse" }],
      [2000, { type: "chooseTarget", target: "bruno" }],
      [3000, { type: "playDefense", card: "deflect" }],
      [9000, { type, player: "carla" }],
    );
    expect(s.events).toMatchObject([
      { kind: "attackHit", attack: { from: "bruno", target: "ana" } },
    ]);
    expect(s.turnTimer).toMatchObject({
      heldUntil: 9000 + cardWait("hit"),
      endsAt: 9000 + cardWait("hit") + 58000,
    });
  },
);
