import { describe, expect, it } from "vitest";
import { makePlayer, makeState, sampleSettings } from "../fixtures";
import { toHeldCard } from "./hand";
import { closedTilePoints, letterWorth } from "./letterWorth";
import { reduce } from "./reduce";
import { createRng, pick } from "./rng";
import type { ActionInput, CardId, GameState, Letter } from "./types";
import { hostView, publicView } from "./view";
import { positionsOf } from "./word";

// "pão de queijo": E is on 2 positions, O on 2, the others on 1.

const act = (state: GameState, ...inputs: ActionInput[]) =>
  inputs.reduce(
    (s, input) => reduce(s, { ...input, now: 1000, seed: 1 }),
    state,
  );

const game = (hands: Record<string, CardId[]>) =>
  makeState({
    players: ["ana", "bruno", "carla", "davi"].map((id) =>
      makePlayer(id, { hand: (hands[id] ?? []).map(toHeldCard) }),
    ),
  });

const play = (card: CardId, player = "ana"): ActionInput => ({
  type: "playCard",
  player,
  card,
});
const call = (letter: Letter): ActionInput => ({ type: "callLetter", letter });
const shown = (state: GameState) => closedTilePoints(publicView(state));
const score = (state: GameState) => state.players[0]!.score;

describe("the points on closed tiles when an attack comes back mid-turn", () => {
  // Bruno deflects Ana's Curse to Carla, who deflects it to Ana.
  const cursed = act(
    game({
      ana: ["double", "curse"],
      bruno: ["deflect"],
      carla: ["deflect"],
    }),
    play("double"),
    play("curse"),
    { type: "chooseTarget", target: "bruno" },
    { type: "playDefense", card: "deflect" },
    { type: "chooseRedirectTarget", target: "carla" },
    { type: "playDefense", card: "deflect" },
    { type: "chooseRedirectTarget", target: "ana" },
  );

  it("a Curse deflected twice back to its player hides them for one correct letter, then they are +2 again", () => {
    expect(shown(cursed)).toBeUndefined();
    const lifted = act(cursed, call("E"));
    expect([score(lifted), shown(lifted)]).toEqual([0, 2]);
    expect(score(act(lifted, call("O")))).toBe(4);
  });

  it("they are back when the player whose Deflect cursed the turn player leaves", () => {
    const left = act(cursed, { type: "playerLeaves", player: "carla" });
    expect(shown(left)).toBe(2);
    expect(score(act(left, call("E")))).toBe(4);
  });
});

describe("whatever the sequence", () => {
  const deals: CardId[] = [
    ...Array<CardId>(5).fill("double"),
    ...Array<CardId>(4).fill("curse"),
    ...(["reverse", "deflect", "capture", "shield"] as const),
    ...(["x-ray", "second-chance", "all-or-nothing", "cut-in"] as const),
    ...(["block", "toll", "pressure", "card-steal", "banned-letter"] as const),
    ...(["extra-life", "remove-1-letter"] as const),
  ];
  const alphabet = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"] as Letter[];

  /** A move for this phase. The engine refuses the ones that don't fit. */
  function move(state: GameState, rng: () => number): ActionInput {
    const { phase } = state;
    const view = hostView(state);
    const some = pick(rng, state.players);
    const [pending] = view.pendingCards;
    if (pending)
      return { type: "resolveIncomingCard", pending: pending.id, discard: 0 };
    if (rng() < 0.02) return { type: "playerLeaves", player: some.id };
    switch (phase.kind) {
      case "choosingTarget":
        return { type: "chooseTarget", target: some.id };
      case "choosingRedirectTarget":
        return { type: "chooseRedirectTarget", target: some.id };
      case "choosingPosition":
        return {
          type: "choosePosition",
          position: Math.floor(rng() * view.tiles.length),
        };
      case "choosingLetter":
        return { type: "chooseLetter", letter: pick(rng, alphabet) };
      case "choosingSteal":
        return {
          type: "chooseSteal",
          from: some.id,
          card: some.hand[0]?.card ?? "double",
        };
      case "reaction":
        return view.playable.length > 0 && rng() < 0.8
          ? { type: "playDefense", card: pick(rng, view.playable) as "reverse" }
          : { type: "letAttackThrough" };
      case "afterMiss":
        return rng() < 0.8
          ? play("second-chance", phase.player)
          : { type: "declineAfterMiss" };
      case "cutInGuess":
        return { type: "judgeGuess", correct: rng() < 0.2 };
      case "shop":
        return { type: "shopSkip" };
      case "roundEnd":
        return view.lastPlaceCards
          ? { type: "closeLastPlaceCards" }
          : { type: "nextRound" };
    }
    const roll = rng();
    if (roll < 0.1) return play("cut-in", some.id);
    if (roll < 0.65 && view.playable.length > 0)
      return play(pick(rng, view.playable), state.turn!.player);
    if (roll < 0.7) return { type: "judgeGuess", correct: rng() < 0.3 };
    return call(pick(rng, alphabet));
  }

  it("each correct letter pays the number shown, and without one 1 or, cursed, 0", () => {
    const seen = { plain: 0, two: 0, fourUp: 0, cursed: 0, cursedTwice: 0 };
    for (let seed = 1; seed <= 150; seed++) {
      const rng = createRng(seed, "letter-worth");
      const deal = (s: GameState): GameState => ({
        ...s,
        players: s.players.map((p) => ({
          ...p,
          hand: [...new Set([0, 1, 2].map(() => pick(rng, deals)))].map(
            toHeldCard,
          ),
        })),
      });
      const start = game({});
      let state: GameState = {
        ...start,
        settings: {
          ...sampleSettings,
          gameEnd: { kind: "endless" },
          shop: seed % 3 === 0,
        },
      };
      const history = [state];
      for (let step = 0; step < 60; step++) {
        // Undo to any earlier point, then go another way.
        if (rng() < 0.05) state = pick(rng, history);
        if (state.phase.kind === "turn" && rng() < 0.3) state = deal(state);
        const now = step * 100_000;
        const { round, turn } = state;
        if (state.phase.kind === "turn" && state.pendingCards.length === 0) {
          const view = publicView(state);
          const worth = letterWorth(view);
          expect(closedTilePoints(view)).toBe(worth);
          const me = view.players.find((p) => p.id === turn!.player)!;
          const curses = state.effects.filter(
            (e) => e.card === "curse" && e.on === me.id,
          ).length;
          for (const letter of alphabet) {
            const found = positionsOf(round!.word, letter).length;
            if (found === 0 || view.letters[letter] !== "unused") continue;
            const next = reduce(state, { ...call(letter), now, seed });
            const after = next.players.find((p) => p.id === me.id)!;
            expect(after.score - me.score, `game ${seed}, step ${step}`).toBe(
              (worth ?? (curses > 0 ? 0 : 1)) * found,
            );
          }
          if (worth === undefined && curses === 0) seen.plain++;
          if (worth === 2) seen.two++;
          if (worth !== undefined && worth >= 4) seen.fourUp++;
          if (curses > 0 && me.waitingDouble) seen.cursed++;
          if (curses > 1 && me.waitingDouble) seen.cursedTwice++;
        }
        state = reduce(state, { ...move(state, rng), now, seed: step });
        history.push(state);
      }
    }
    // The walk did reach what it checks.
    for (const [name, count] of Object.entries(seen))
      expect(count, name).toBeGreaterThan(0);
  }, 30_000);
});
