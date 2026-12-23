import { expect, it } from "vitest";
import { makePlayer, makeRound, makeState, sampleSettings } from "../fixtures";
import { defenses, isDefense } from "./deck";
import { toHeldCard } from "./hand";
import { reduce } from "./reduce";
import { createRng, pick, type Rng } from "./rng";
import type { ActionInput, CardId, GameState, Letter, Player } from "./types";
import { hostView, isRefusable, publicView } from "./view";

// Random games with the real cards and `reduce`, with players marked away and
// back. Every Block, Toll, Pressure and Card Steal of the turn player is opened
// in every turn reached, and its reason compared with the scope's.

const four: CardId[] = ["block", "toll", "pressure", "card-steal"];
const pool: CardId[] = [...four, ...four, "double", "shield", "capture"];
const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("") as Letter[];

function start(rng: Rng): GameState {
  const hand = () => {
    const cards: CardId[] = [];
    while (cards.length < 3) {
      const card = pick(rng, pool);
      if (isDefense(card) || !cards.includes(card)) cards.push(card);
    }
    return cards.slice(pick(rng, [0, 0, 1, 2])).map((c) => toHeldCard(c));
  };
  const ids = ["ana", "bruno", "carla", "davi"].slice(pick(rng, [0, 1]));
  const state = makeState({
    settings: { ...sampleSettings, maxWrongGuesses: 1 },
    players: ids.map((id) => makePlayer(id, { hand: hand() })),
    // Some Blocks and Pressures already landed.
    effects: ids.flatMap((on, i) =>
      (["block", "pressure"] as const)
        .filter(() => rng() < 0.4)
        .map((card, j) => ({
          id: i * 2 + j + 1,
          card,
          from: ids[(i + 1) % ids.length]!,
          on,
          sinceRound: 1,
          spent: false,
        })),
    ),
    round: makeRound({ word: "jabuticaba" }),
    turn: { player: "davi" },
    nextId: 100,
  });
  return reduce(state, { type: "passTurn", now: 0, seed: 1 });
}

/** Any move, valid or not: `reduce` refuses the others. */
function move(state: GameState, rng: Rng): ActionInput {
  const { phase } = state;
  const { id: player, hand, away } = pick(rng, state.players);
  const pending = state.pendingCards[0];
  if (rng() < 0.2) return { type: away ? "playerBack" : "playerAway", player };
  if (pending)
    return {
      type: "resolveIncomingCard",
      pending: pending.id,
      discard: pick(rng, [0, "new"] as const),
    };
  switch (phase.kind) {
    case "choosingTarget":
      return { type: "chooseTarget", target: player };
    case "choosingSteal":
      return {
        type: "chooseSteal",
        from: player,
        card: hand.length ? pick(rng, hand).card : "double",
      };
    case "reaction":
      return rng() < 0.6
        ? { type: "letAttackThrough" }
        : { type: "playDefense", card: pick(rng, defenses) };
    case "roundEnd":
      return state.heldBack?.length
        ? { type: "closeLastPlaceCards" }
        : { type: "nextRound" };
    default: {
      const turn = state.players.find((p) => p.id === state.turn?.player);
      return pick<ActionInput>(rng, [
        ...(turn?.hand ?? []).map(({ card }) => ({
          type: "playCard" as const,
          player: turn!.id,
          card,
        })),
        { type: "callLetter", letter: pick(rng, letters) },
        { type: "judgeGuess", correct: false },
        { type: "passTurn" },
      ]);
    }
  }
}

/** cards.md: whether `me` could pick `other` with this card, away or not. */
function pickable(state: GameState, me: Player, card: CardId, other: Player) {
  const on = state.effects.filter((e) => e.card === card && e.on === other.id);
  if (card === "toll") return !other.out;
  if (card === "block") return on.length === 0;
  if (card === "pressure") return !on.some((e) => !e.spent);
  const kept: CardId[] = me.hand
    .map((h) => h.card)
    .filter((c) => c !== "card-steal");
  return other.hand.some(
    (h) => !h.faceUp || isDefense(h.card) || !kept.includes(h.card),
  );
}

function expected(state: GameState, me: Player, card: CardId) {
  const left = state.players.filter(
    (p) => p.id !== me.id && pickable(state, me, card, p),
  );
  if (left.some((p) => !p.away)) return null;
  return left.length > 0 ? "onlyAway" : "noTarget";
}

/** The same game with every face-down card swapped for another defense. */
const swapped = (state: GameState): GameState => ({
  ...state,
  players: state.players.map((p) => ({
    ...p,
    hand: p.hand.map((h) =>
      h.faceUp ? h : { ...h, card: h.card === "shield" ? "capture" : "shield" },
    ),
  })),
});

it("the reason follows the scope, and only bringing players back fixes onlyAway", () => {
  const seen = new Set<string>();
  const meta = { now: 0, seed: 1 };

  const check = (state: GameState) => {
    const me = state.players.find((p) => p.id === state.turn?.player);
    if (state.phase.kind !== "turn" || !me) return;
    me.hand.forEach(({ card }, index) => {
      if (!isRefusable(card)) return;
      const details = { kind: "hand" as const, owner: me.id, index };
      const open = reduce(state, { type: "openCardDetails", details, ...meta });
      const view = hostView(open);
      const reason = view.openCardRefusal;
      const about = JSON.stringify({ card, state });
      expect(reason, about).toBe(expected(state, me, card));
      seen.add(`${card} ${reason}`);

      // Without a waiting card, no reason means it really plays, and only then.
      const free = state.pendingCards.length === 0;
      const closed = reduce(open, { type: "closeCardDetails", ...meta });
      const play = { type: "playCard" as const, player: me.id, card, ...meta };
      const plays = reduce(closed, play) !== closed;
      expect(plays, about).toBe(free && reason === null);
      expect(view.openCardPlayable, about).toBe(plays);

      // Everyone comes back with the details still open.
      const back = state.players.reduce(
        (s, { id }) => reduce(s, { type: "playerBack", player: id, ...meta }),
        open,
      );
      expect(back.cardDetails, about).toEqual(details);
      const after = hostView(back);
      expect(after.openCardRefusal, about).toBe(
        reason === "noTarget" ? "noTarget" : null,
      );
      expect(after.openCardPlayable, about).toBe(free && reason !== "noTarget");

      // Nothing tells which defense a face-down card is.
      expect(hostView(swapped(open)).openCardRefusal, about).toBe(reason);
      expect(publicView(open)).not.toHaveProperty("openCardRefusal");
    });
  };

  for (let seed = 0; seed < 150; seed++) {
    const rng = createRng(seed, "refusal");
    let state = start(rng);
    for (let step = 0; step < 60 && state.phase.kind !== "podium"; step++) {
      check(state);
      state = reduce(state, {
        ...move(state, rng),
        now: 0,
        seed: seed * 100 + step,
      });
    }
  }
  // The games reached every answer of every card.
  const all = four.flatMap((c) =>
    ["null", "onlyAway", "noTarget"].map((r) => `${c} ${r}`),
  );
  expect([...seen].sort()).toEqual(all.sort());
});
