import { describe, expect, it } from "vitest";
import { continueHeldCards } from "../../fixtures/fix-streak-card-dismiss";
import { config } from "../config";
import { cardWait, makePlayer, makeRound, makeState } from "../../fixtures";
import { toHeldCard } from "../hand";
import { reduce } from "../reduce";
import { startTimer } from "../timer";
import type {
  Action,
  ActionInput,
  ActiveEffect,
  CardId,
  GameState,
  HeldCard,
  PlayerId,
} from "../types";

// Pressure against the real cards, through `reduce` only. Ana's 60 s turn
// timer runs from 0; she plays at 1000. Expected values come from cards.md
// (Pressure, Hand rules), screens.md (Player leaves) and owner decision 43.

const act = (state: GameState, action: ActionInput, now = 2000) =>
  reduce(state, { ...action, now, seed: 1 } as Action);

/** `passTurn` is only accepted at zero. */
const pass = (s: GameState) =>
  act(s, { type: "passTurn" }, s.turnTimer?.endsAt ?? 0);

const up = (card: CardId): HeldCard => ({ ...toHeldCard(card), faceUp: true });

function table(
  options: {
    players?: PlayerId[];
    hands?: Partial<Record<PlayerId, HeldCard[]>>;
    out?: PlayerId[];
    effects?: ActiveEffect[];
    prizePosition?: number;
  } = {},
): GameState {
  const hands = options.hands ?? {};
  const state = makeState({
    players: (options.players ?? ["ana", "bruno", "carla"]).map((id) =>
      makePlayer(id, {
        hand: hands[id] ?? (id === "ana" ? [up("pressure")] : []),
        out: options.out?.includes(id) ?? false,
      }),
    ),
    round: makeRound({ prizePosition: options.prizePosition ?? null }),
    effects: options.effects ?? [],
    nextId: 100,
  });
  return startTimer(
    state,
    "turnTimer",
    { kind: "turn", owner: "ana", durationMs: 60000 },
    0,
  );
}

const play = (s: GameState, card: CardId, player: PlayerId, now = 1000) =>
  act(s, { type: "playCard", player, card }, now);
const pressure = (
  s: GameState,
  target: PlayerId = "bruno",
  player: PlayerId = "ana",
  now = 1000,
) =>
  act(play(s, "pressure", player, now), { type: "chooseTarget", target }, now);
const defend = (s: GameState, card: CardId, now = 2000) =>
  act(s, { type: "playDefense", card } as ActionInput, now);

const pressures = (s: GameState) =>
  s.effects
    .filter((e) => e.card === "pressure")
    .map(({ from, on, spent }) => ({ from, on, spent }));

const waiting = (card: CardId, from: PlayerId, on: PlayerId, id: number) =>
  ({ id, card, from, on, sinceRound: 1, spent: false }) as ActiveEffect;

/** Who plays now and how long their turn lasts. */
const turnOf = (s: GameState) => [s.turn?.player, s.turnTimer?.durationMs];

/** The turns of the next `n` passes. */
function passes(
  s: GameState,
  n: number,
): { turns: unknown[]; last: GameState } {
  const turns: unknown[] = [];
  let last = s;
  for (let i = 0; i < n; i++) {
    last = pass(last);
    turns.push(turnOf(last));
  }
  return { turns, last };
}

describe("pressure edge cases", () => {
  it("the 5 s turn really ends at 5 s: the pass is refused 1 ms before", () => {
    const bruno = pass(pressure(table()));
    const startedAt = bruno.turnTimer!.endsAt! - 5000;
    expect(act(bruno, { type: "passTurn" }, startedAt + 4999)).toBe(bruno);
    expect(turnOf(act(bruno, { type: "passTurn" }, startedAt + 5000))).toEqual([
      "carla",
      60000,
    ]);
  });

  it("Pressure on a blocked player waits through the turn they lose", () => {
    const state = table({ effects: [waiting("block", "carla", "bruno", 90)] });
    const hit = pressure(state);
    expect(pressures(hit)).toEqual([
      { from: "ana", on: "bruno", spent: false },
    ]);
    expect(passes(hit, 3).turns).toEqual([
      ["carla", 60000],
      ["ana", 60000],
      ["bruno", 5000],
    ]);
  });

  it("a Block played after Pressure in the same turn makes the Pressure wait for the turn bruno plays", () => {
    const state = table({ hands: { ana: [up("pressure"), up("block")] } });
    const blocked = act(
      play(pressure(state), "block", "ana", 1500),
      { type: "chooseTarget", target: "bruno" },
      1500,
    );
    expect(passes(blocked, 3).turns).toEqual([
      ["carla", 60000],
      ["ana", 60000],
      ["bruno", 5000],
    ]);
  });

  it("a Pressure reversed by bruno drops ana to 5 s now, counting after the scene, and her next turn is normal", () => {
    const state = table({
      hands: { ana: [up("pressure")], bruno: [toHeldCard("reverse")] },
    });
    const reversed = defend(pressure(state), "reverse");
    expect(reversed.phase.kind).toBe("turn");
    expect(pressures(reversed)).toEqual([
      { from: "bruno", on: "ana", spent: true },
    ]);
    expect(reversed.turnTimer).toMatchObject({
      durationMs: 5000,
      endsAt: 2000 + cardWait("reversed", "hit") + 5000,
    });
    expect(passes(reversed, 3).turns).toEqual([
      ["bruno", 60000],
      ["carla", 60000],
      ["ana", 60000],
    ]);
  });

  it("with two players, a reversed Pressure gives the attacker 5 s now and a normal next turn", () => {
    const state = table({
      players: ["ana", "bruno"],
      hands: { ana: [up("pressure")], bruno: [toHeldCard("reverse")] },
    });
    const reversed = defend(pressure(state), "reverse");
    expect(turnOf(reversed)).toEqual(["ana", 5000]);
    expect(passes(reversed, 3).turns).toEqual([
      ["bruno", 60000],
      ["ana", 60000],
      ["bruno", 60000],
    ]);
  });

  it("a Pressure deflected by bruno gives carla 5 s and bruno a normal turn", () => {
    const state = table({
      hands: { ana: [up("pressure")], bruno: [toHeldCard("deflect")] },
    });
    const sent = act(
      defend(pressure(state), "deflect"),
      { type: "chooseRedirectTarget", target: "carla" },
      3000,
    );
    expect(pressures(sent)).toEqual([
      { from: "bruno", on: "carla", spent: false },
    ]);
    expect(passes(sent, 2).turns).toEqual([
      ["bruno", 60000],
      ["carla", 5000],
    ]);
  });

  it("a Pressure reversed then deflected by ana goes to carla, and ana's next turn is normal", () => {
    const state = table({
      hands: {
        ana: [up("pressure"), toHeldCard("deflect")],
        bruno: [toHeldCard("reverse")],
      },
    });
    const sent = act(
      defend(defend(pressure(state), "reverse"), "deflect", 2500),
      { type: "chooseRedirectTarget", target: "carla" },
      3000,
    );
    expect(pressures(sent)).toEqual([
      { from: "ana", on: "carla", spent: false },
    ]);
    expect(passes(sent, 3).turns).toEqual([
      ["bruno", 60000],
      ["carla", 5000],
      ["ana", 60000],
    ]);
  });

  it("a Pressure deflected onto an out player waits for their turn in the next round", () => {
    const state = table({
      players: ["ana", "bruno", "carla", "dora"],
      hands: { ana: [up("pressure")], bruno: [toHeldCard("deflect")] },
      out: ["carla"],
    });
    const sent = act(
      defend(pressure(state), "deflect"),
      { type: "chooseRedirectTarget", target: "carla" },
      3000,
    );
    expect(pressures(sent)).toEqual([
      { from: "bruno", on: "carla", spent: false },
    ]);
    const lap = passes(sent, 3);
    expect(lap.turns).toEqual([
      ["bruno", 60000],
      ["dora", 60000],
      ["ana", 60000],
    ]);
    const shown = act(
      act(lap.last, { type: "judgeGuess", correct: true }, 200000),
      { type: "nextRound" },
      201000,
    );
    const started = act(shown, { type: "closeLastPlaceCards" }, 201000);
    expect(turnOf(started)).toEqual(["bruno", 60000]);
    expect(turnOf(pass(started))).toEqual(["carla", 5000]);
  });

  it("a captured Pressure goes to bruno's hand and his turn is normal", () => {
    const state = table({
      hands: { ana: [up("pressure")], bruno: [toHeldCard("capture")] },
    });
    const captured = defend(pressure(state), "capture");
    expect(pressures(captured)).toEqual([]);
    expect(captured.players[1]!.hand.map((h) => h.card)).toEqual(["pressure"]);
    expect(turnOf(pass(captured))).toEqual(["bruno", 60000]);
  });

  it("two Pressures on one player give one 5 s turn and are both used up", () => {
    const state = table({
      hands: {},
      effects: [
        waiting("pressure", "ana", "bruno", 90),
        waiting("pressure", "carla", "bruno", 91),
      ],
    });
    const lap = passes(state, 4);
    expect(lap.turns).toEqual([
      ["bruno", 5000],
      ["carla", 60000],
      ["ana", 60000],
      ["bruno", 60000],
    ]);
    expect(pressures(lap.last)).toEqual([]);
  });

  it("a Pressure bruno plays during his own 5 s turn can't be reversed onto him", () => {
    const state = table({
      hands: {
        ana: [],
        bruno: [up("pressure")],
        carla: [toHeldCard("reverse")],
      },
      effects: [waiting("pressure", "ana", "bruno", 90)],
    });
    const bruno = pass(state);
    expect(turnOf(bruno)).toEqual(["bruno", 5000]);
    const at = bruno.turnTimer!.endsAt! - 4000;
    const attacked = pressure(bruno, "carla", "bruno", at);
    expect(attacked.phase.kind).toBe("reaction");
    expect(defend(attacked, "reverse", at + 500)).toBe(attacked);
    const hit = act(attacked, { type: "letAttackThrough" }, at + 500);
    expect(hit.turnTimer?.endsAt).toBe(
      at + 500 + 4000 + cardWait("letThrough"),
    );
    expect(passes(hit, 3).turns).toEqual([
      ["carla", 5000],
      ["ana", 60000],
      ["bruno", 60000],
    ]);
  });

  it("the target leaving ends the Pressure", () => {
    const state = table({ players: ["ana", "bruno", "carla", "dora"] });
    const left = act(pressure(state), {
      type: "playerLeaves",
      player: "bruno",
    });
    expect(pressures(left)).toEqual([]);
    expect(turnOf(pass(left))).toEqual(["carla", 60000]);
  });

  it("the attacker leaving on her turn ends the Pressure, so bruno's turn is normal", () => {
    const left = act(pressure(table()), {
      type: "playerLeaves",
      player: "ana",
    });
    expect(pressures(left)).toEqual([]);
    expect(turnOf(left)).toEqual(["bruno", 60000]);
  });

  it("a turn passed on by a leaver still gives the pressured player 5 s", () => {
    const state = table({
      players: ["ana", "bruno", "carla", "dora"],
      hands: {},
      effects: [waiting("pressure", "carla", "bruno", 90)],
    });
    const left = act(state, { type: "playerLeaves", player: "ana" });
    expect(turnOf(left)).toEqual(["bruno", 5000]);
  });

  it("a Pressure reversed onto ana is used up when she ends this round", () => {
    const state = table({
      hands: { ana: [up("pressure")], bruno: [toHeldCard("reverse")] },
    });
    const ended = act(
      defend(pressure(state), "reverse"),
      { type: "judgeGuess", correct: true },
      3000,
    );
    expect(ended.phase.kind).toBe("roundEnd");
    expect(pressures(ended)).toEqual([
      { from: "bruno", on: "ana", spent: true },
    ]);
    const started = act(
      act(ended, { type: "nextRound" }, 4000),
      { type: "closeLastPlaceCards" },
      4000,
    );
    expect(turnOf(started)).toEqual(["bruno", 60000]);
    expect(passes(started, 2).turns).toEqual([
      ["carla", 60000],
      ["ana", 60000],
    ]);
  });

  it("a 5 s turn that ends the round is used up: the next round's turn is normal", () => {
    const bruno = pass(pressure(table()));
    const at = bruno.turnTimer!.endsAt! - 3000;
    const ended = act(
      bruno,
      { type: "judgeGuess", correct: true, by: "bruno" },
      at,
    );
    expect(ended.phase.kind).toBe("roundEnd");
    const shown = act(ended, { type: "nextRound" }, at + 1000);
    const started = act(shown, { type: "closeLastPlaceCards" }, at + 1000);
    expect(turnOf(started)).toEqual(["bruno", 60000]);
  });

  it("a host pause during the 5 s turn keeps the exact time left", () => {
    const bruno = pass(pressure(table()));
    const start = bruno.turnTimer!.endsAt! - 5000;
    const paused = act(
      bruno,
      { type: "setPause", reason: "manual", paused: true },
      start + 2000,
    );
    expect(paused.turnTimer).toMatchObject({ endsAt: null, remainingMs: 3000 });
    const resumed = act(
      paused,
      { type: "setPause", reason: "manual", paused: false },
      start + 30000,
    );
    expect(resumed.turnTimer).toMatchObject({
      durationMs: 5000,
      endsAt: start + 33000,
    });
  });

  it("a full-hand choice during the 5 s turn keeps the 5 s its letter refilled", () => {
    const full = [up("toll"), up("block"), up("curse")];
    const state = table({
      hands: { ana: [up("pressure")], bruno: full },
      prizePosition: 0,
    });
    const bruno = pass(pressure(state));
    const start = bruno.turnTimer!.endsAt! - 5000;
    const prize = act(bruno, { type: "callLetter", letter: "P" }, start + 1000);
    expect(prize.pendingCards).toHaveLength(1);
    expect(prize.turnTimer).toMatchObject({ endsAt: null, remainingMs: 5000 });
    const chosen = act(
      prize,
      {
        type: "resolveIncomingCard",
        pending: prize.pendingCards[0]!.id,
        discard: "new",
      },
      start + 20000,
    );
    expect(turnOf(chosen)).toEqual(["bruno", 5000]);
    expect(chosen.turnTimer?.endsAt).toBe(
      start + 25000 + config.choiceWaitSeconds.refuse * 1000,
    );
  });

  it("Second Chance during the 5 s turn keeps the time left, not a fresh turn", () => {
    const state = table({
      hands: { ana: [up("pressure")], bruno: [up("second-chance")] },
    });
    const bruno = pass(pressure(state));
    const start = bruno.turnTimer!.endsAt! - 5000;
    const missed = act(
      bruno,
      { type: "callLetter", letter: "Z" },
      start + 1000,
    );
    expect(missed.phase.kind).toBe("afterMiss");
    const kept = play(missed, "second-chance", "bruno", start + 3000);
    expect(turnOf(kept)).toEqual(["bruno", 5000]);
    expect(kept.turnTimer?.endsAt).toBe(
      start + 7000 + cardWait("secondChance"),
    );
    expect(pressures(kept)).toEqual([
      { from: "ana", on: "bruno", spent: true },
    ]);
  });

  it("a Pressure still waiting when the game ends is gone in the next game", () => {
    const podium = act(pressure(table()), { type: "endGame" }, 3000);
    expect(podium.phase.kind).toBe("podium");
    const again = act(podium, { type: "playAgain" }, 4000);
    expect(pressures(again)).toEqual([]);
    const first = again.turn!.player;
    expect(turnOf(again)).toEqual([first, 60000]);
    expect(passes(again, 2).turns.map((t) => (t as number[])[1])).toEqual([
      60000, 60000,
    ]);
  });

  it("the same actions with the same values give the same game", () => {
    const run = () => {
      const state = table({
        hands: { ana: [up("pressure")], bruno: [toHeldCard("deflect")] },
        prizePosition: 0,
      });
      let s = defend(pressure(state), "deflect");
      s = act(s, { type: "chooseRedirectTarget", target: "carla" }, 3000);
      s = pass(s);
      s = act(
        s,
        { type: "callLetter", letter: "P" },
        s.turnTimer!.endsAt! - 1000,
      );
      s = pass(continueHeldCards(s));
      return s;
    };
    const a = run();
    expect(turnOf(a)).toEqual(["carla", 5000]);
    expect(run()).toEqual(a);
  });
});
