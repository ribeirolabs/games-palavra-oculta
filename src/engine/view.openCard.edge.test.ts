import { expect, it } from "vitest";
import { makePlayer, makeRound, makeState, sampleSettings } from "../fixtures";
import { allCards } from "./cards";
import { defenses, isDefense } from "./deck";
import { toHeldCard } from "./hand";
import { createRng, pick, type Rng } from "./rng";
import { heldByHost, reduce } from "./reduce";
import type {
  ActionInput,
  CardDetails,
  CardId,
  GameState,
  Letter,
  PauseReason,
} from "./types";
import { hostView } from "./view";

// Random games with the real cards and `reduce`. In every state reached, every
// card on screen is opened, from closed or from another open card.

const ids: CardId[] = allCards().map((c) => c.id);
const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("") as Letter[];
const chance = (rng: Rng, p: number) => rng() < p;

function start(rng: Rng): GameState {
  const word = "jabuticaba";
  // Three cards each, where only defenses may repeat.
  const hand = () => {
    const cards: CardId[] = [];
    while (cards.length < 3) {
      const card = pick(rng, ids);
      if (isDefense(card) || !cards.includes(card)) cards.push(card);
    }
    return cards.map((card) => toHeldCard(card));
  };
  const player = (id: string) =>
    makePlayer(id, {
      hand: hand(),
      score: 40,
      roundPoints: pick(rng, [0, 3]),
      streak: pick(rng, [0, 2]),
    });
  const state = makeState({
    settings: {
      ...sampleSettings,
      shop: chance(rng, 0.3),
      maxWrongGuesses: 1,
      maxWrongLetters: pick(rng, [null, 1]),
    },
    players: ["ana", "bruno", "carla", "davi"].map(player),
    round: makeRound({ word, prizePosition: 0 }),
    nextId: 100,
  });
  // A real turn with its timer: davi's time is up, so ana's starts.
  return reduce(
    { ...state, turn: { player: "davi" } },
    { type: "passTurn", now: 0, seed: 1 },
  );
}

/** Any move, valid or not: `reduce` refuses the others. */
function move(state: GameState, rng: Rng): ActionInput {
  const { phase } = state;
  const player = pick(rng, state.players);
  const target = player.id;
  const card = pick(
    rng,
    player.hand.length ? player.hand : [toHeldCard("double")],
  ).card;
  const pending = state.pendingCards[0];
  if (chance(rng, 0.15))
    return pick<ActionInput>(rng, [
      { type: "playerLeaves", player: target },
      { type: "openCardDetails", details: pick(rng, spots(state)) },
      { type: "passTurn" },
      {
        type: "setPause",
        reason: pick<PauseReason>(rng, [...heldByHost]),
        paused: chance(rng, 0.5),
      },
    ]);
  if (state.cardDetails) return { type: "closeCardDetails" };
  if (pending)
    return {
      type: "resolveIncomingCard",
      pending: pending.id,
      discard: pick(rng, [0, 1, 2, "new"] as const),
    };
  switch (phase.kind) {
    case "choosingTarget":
      return { type: "chooseTarget", target };
    case "choosingRedirectTarget":
      return { type: "chooseRedirectTarget", target };
    case "choosingPosition":
      return { type: "choosePosition", position: Math.floor(rng() * 10) };
    case "choosingLetter":
      return { type: "chooseLetter", letter: pick(rng, letters) };
    case "choosingSteal":
      return { type: "chooseSteal", from: target, card };
    case "reaction":
      return chance(rng, 0.5)
        ? { type: "letAttackThrough" }
        : { type: "playDefense", card: pick(rng, defenses) };
    case "afterMiss":
      return chance(rng, 0.5)
        ? { type: "declineAfterMiss" }
        : { type: "playCard", player: phase.player, card: "second-chance" };
    case "cutInGuess":
      return {
        type: "judgeGuess",
        correct: chance(rng, 0.2),
        by: phase.player,
      };
    case "roundEnd":
      return state.heldBack?.length
        ? { type: "closeLastPlaceCards" }
        : { type: "nextRound" };
    case "shop":
      return phase.nobodyCanBuy
        ? { type: "closeNobodyCanBuy" }
        : { type: "shopSkip" };
    default:
      return pick<ActionInput>(rng, [
        { type: "playCard", player: target, card },
        { type: "playCard", player: target, card },
        { type: "callLetter", letter: pick(rng, letters) },
        { type: "callLetter", letter: pick(rng, letters) },
        { type: "judgeGuess", correct: false },
        { type: "passTurn" },
      ]);
  }
}

const spots = (state: GameState): CardDetails[] => [
  ...state.players.flatMap((p) => [
    ...p.hand.map((_, index) => ({
      kind: "hand" as const,
      owner: p.id,
      index,
    })),
    { kind: "waiting" as const, owner: p.id },
    { kind: "waiting" as const, owner: p.id, card: "all-or-nothing" as const },
  ]),
  ...state.pendingCards.map(({ id }) => ({ kind: "pending" as const, id })),
  { kind: "attack" },
];

/** What closing the details and playing the card really does, host pauses aside. */
function reallyPlays(state: GameState, now: number): boolean {
  const at = state.cardDetails;
  if (!at || (at.kind ?? "hand") !== "hand" || !("index" in at)) return false;
  const held = state.players.find((p) => p.id === at.owner)?.hand[at.index];
  if (!held?.faceUp) return false;
  if (state.phase.kind !== "turn" || state.turn?.player !== at.owner)
    return false;
  const free = heldByHost.reduce(
    (s, reason) =>
      reduce(s, { type: "setPause", reason, paused: false, now, seed: 1 }),
    state,
  );
  const closed = reduce(free, { type: "closeCardDetails", now, seed: 1 });
  const { card } = held;
  const next = reduce(closed, {
    type: "playCard",
    player: at.owner,
    card,
    now,
    seed: 1,
  });
  return next !== closed;
}

it("the open card is playable exactly when closing its details and playing it works", () => {
  const played = new Set<CardId>();
  const check = (state: GameState, now: number, path: ActionInput[]) => {
    const can = hostView(state).openCardPlayable;
    if (can !== reallyPlays(state, now))
      expect.fail(`said ${can}: ${JSON.stringify({ path, state })}`);
    const at = state.cardDetails;
    if (!can || !at || !("index" in at)) return;
    const owner = state.players.find((p) => p.id === at.owner);
    played.add(owner!.hand[at.index]!.card);
  };

  for (let seed = 0; seed < 40; seed++) {
    const rng = createRng(seed, "openCard");
    let state = start(rng);
    let now = 0;
    const path: ActionInput[] = [];
    for (let step = 0; step < 80 && state.phase.kind !== "podium"; step++) {
      check(state, now, path);
      let open = state;
      for (const details of spots(state)) {
        const from = chance(rng, 0.5) ? open : state;
        open = reduce(from, { type: "openCardDetails", details, now, seed: 1 });
        check(open, now, path);
      }
      const input = move(state, rng);
      // Up to a whole turn at once, so timers reach zero.
      now += pick(rng, [0, 500, 10_000, 60_000]);
      const next = reduce(state, { ...input, now, seed: seed * 100 + step });
      if (next !== state) path.push(input);
      state = next;
    }
  }
  // The games reached a yes for every card with a turn to be played in.
  const onTurn = allCards().filter((c) =>
    ["turn", "anyTurn"].includes(c.timing),
  );
  expect([...played].sort()).toEqual(onTurn.map((c) => c.id).sort());
});
