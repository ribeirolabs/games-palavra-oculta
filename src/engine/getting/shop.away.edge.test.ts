import { describe, expect, it } from "vitest";
import {
  makePlayer,
  makeRound,
  makeState,
  sampleSettings,
} from "../../fixtures";
import { restore } from "../../storage/history";
import { config } from "../config";
import { isDefense } from "../deck";
import { toHeldCard } from "../hand";
import { reduce } from "../reduce";
import { createRng, pick, randomInt } from "../rng";
import type {
  Action,
  ActionInput,
  CardId,
  GameState,
  PlayerId,
  ShopOption,
} from "../types";

// screens.md, Player away, against the card shop: rules that collide, then
// random games checked against a small model written from the scope.

const shopMs = config.shopSeconds * 1000;
const prices = sampleSettings.shopPrices;
const cheapest = Math.min(...Object.values(prices));
const options = Object.keys(prices) as ShopOption[];
const fullHand: CardId[] = ["block", "x-ray", "double"];

const find = (state: GameState, id: PlayerId) =>
  state.players.find((p) => p.id === id)!;
const present = (state: GameState) => state.players.filter((p) => !p.away);
const canPay = (state: GameState, id: PlayerId) =>
  find(state, id).score >= cheapest;
const notice = ({ phase }: GameState) =>
  phase.kind === "shop" && phase.nobodyCanBuy === true;
const shopper = ({ phase }: GameState) =>
  phase.kind === "shop" ? (phase.order[phase.index] ?? null) : null;

/** The end of round 1, started by the last seat, so round 2 is the first one's. */
function roundEnd(
  scores: Record<PlayerId, number>,
  gone: PlayerId[] = [],
  full: PlayerId[] = [],
): GameState {
  return makeState({
    phase: { kind: "roundEnd", end: { kind: "completed" } },
    turn: null,
    round: makeRound({ startingPlayer: Object.keys(scores).at(-1) }),
    settings: { ...sampleSettings, shop: true },
    players: Object.entries(scores).map(([id, score]) =>
      makePlayer(id, {
        score,
        hand: full.includes(id) ? fullHand.map(toHeldCard) : [],
        ...(gone.includes(id) && { away: true }),
      }),
    ),
    nextId: 100,
  });
}

const act = (state: GameState, ...inputs: ActionInput[]) =>
  inputs.reduce(
    (s, input, i) => reduce(s, { ...input, now: 2000 + i, seed: 3 } as Action),
    state,
  );
const open = (...args: Parameters<typeof roundEnd>) =>
  act(
    roundEnd(...args),
    { type: "nextRound" },
    { type: "closeLastPlaceCards" },
  );
const away = (player: PlayerId): ActionInput => ({
  type: "playerAway",
  player,
});
const back = (player: PlayerId): ActionInput => ({
  type: "playerBack",
  player,
});
const skip: ActionInput = { type: "shopSkip" };

describe("the shop's notice and players going away", () => {
  it("a player away and back during the notice still gets their shop turn when it reopens", () => {
    // The notice came before anyone's turn, so carla's seat hasn't passed.
    const scores = { ana: 0, bruno: 10, carla: 0, davi: 0 };
    const reopened = act(
      open(scores, ["bruno"]),
      away("carla"),
      back("carla"),
      back("bruno"),
    );
    expect(shopper(reopened)).toBe("bruno");
    expect(shopper(act(reopened, skip))).toBe("carla");
  });

  it("a payer who already skipped, away and back during the notice, doesn't shop again", () => {
    const state = act(
      open({ ana: 10, bruno: 10, carla: 0, davi: 0 }),
      skip,
      away("bruno"),
      away("ana"),
      back("ana"),
    );
    expect(find(state, "ana").away).toBeUndefined();
    expect(notice(state)).toBe(true);
  });
});

describe("a purchase and players going away", () => {
  const scores = { ana: 10, bruno: 10, carla: 10, davi: 10 };
  const choose: ActionInput = { type: "shopChoose", option: "rare" };

  it("a full-hand discard still goes through after another player goes away", () => {
    const next = act(
      open(scores, [], ["ana"]),
      choose,
      away("bruno"),
      {
        type: "shopBuy",
        discard: 0,
      },
      { type: "shopContinue" },
    );
    expect(find(next, "ana")).toMatchObject({ score: 10 - prices.rare });
    expect(find(next, "ana").hand).toHaveLength(config.handSize);
    expect(shopper(next)).toBe("carla");
  });

  it("a discard after the shopper goes away changes nobody's hand or score", () => {
    const gone = act(open(scores, [], ["ana", "bruno"]), choose, away("ana"));
    expect(act(gone, { type: "shopBuy", discard: 0 })).toBe(gone);
  });

  it("the old clock running out after its shopper goes away skips nobody", () => {
    const state = open(scores);
    const gone = act(state, away("ana"));
    const late = {
      type: "timerExpired",
      timerId: state.countdown!.id,
      now: 90_000,
      seed: 3,
    } as const;
    expect(reduce(gone, late)).toBe(gone);
  });
});

// --- Random games ---

/** What the scope says the shop is like. A seat is `done` once it has passed. */
interface Model {
  seats: { id: PlayerId; done: boolean }[];
  current: PlayerId | null;
  notice: boolean;
  option: ShopOption | null;
  /** The current buyer has bought: only Continuar moves on. */
  bought: ShopOption | null;
}

const seatOf = (m: Model, id: PlayerId) => m.seats.find((s) => s.id === id);

/** The next present player whose seat hasn't passed; away ones are passed. */
function advance(m: Model, state: GameState) {
  m.current = null;
  m.option = null;
  m.bought = null;
  for (const seat of m.seats) {
    if (seat.done) continue;
    if (!find(state, seat.id).away) {
      m.current = seat.id;
      return;
    }
    seat.done = true;
  }
}

const toShop = (m: Model, state: GameState) =>
  m.seats.filter((s) => !s.done && !find(state, s.id).away);

/** `id` went away or left, and was still to shop if `payer`. */
function gone(m: Model, state: GameState, id: PlayerId, payer: boolean) {
  const left = toShop(m, state);
  if (payer && left.length > 0 && left.every((s) => !canPay(state, s.id))) {
    m.notice = true;
    m.current = null;
    m.option = null;
    m.bought = null;
  } else if (m.current === id) advance(m, state);
}

function openModel(state: GameState, lastStarter: PlayerId): Model {
  const ids = state.players.map((p) => p.id);
  const from = ids.indexOf(lastStarter) + 1;
  const seats = [...ids.slice(from), ...ids.slice(0, from)];
  // An away starter's round goes to the next present player (decision 233).
  while (find(state, seats[0]!).away) seats.push(seats.shift()!);
  const m: Model = {
    seats: seats.map((id) => ({ id, done: false })),
    current: null,
    notice: !present(state).some((p) => p.score >= cheapest),
    option: null,
    bought: null,
  };
  if (!m.notice) advance(m, state);
  return m;
}

function checkShop(state: GameState, m: Model) {
  if (state.phase.kind !== "shop") throw new Error("the shop closed early");
  const { order, option, bought = null } = state.phase;
  expect(shopper(state)).toBe(m.current);
  expect(notice(state)).toBe(m.notice);
  expect(option).toBe(m.option);
  expect(bought).toBe(m.bought);
  for (const { id, done } of m.seats) {
    if (!done) expect(order).toContain(id);
    // The notice may keep a broke player's passed seat: it can't reopen the
    // shop, and whoever does drops it.
    else if (find(state, id).away && !(m.notice && !canPay(state, id)))
      expect(order).not.toContain(id);
  }
  expect(new Set(order).size).toBe(order.length);
  if (m.notice)
    expect(toShop(m, state).some((s) => canPay(state, s.id))).toBe(false);

  if (m.current === null || m.bought || !canPay(state, m.current)) {
    expect(state.countdown).toBeNull();
  } else {
    expect(state.countdown).toMatchObject({ kind: "shop", owner: m.current });
    expect(state.countdown!.endsAt === null).toBe(
      state.pauseReasons.length > 0,
    );
  }
}

function checkAlways(state: GameState) {
  expect(present(state).length).toBeGreaterThanOrEqual(config.minPlayers);
  for (const { hand } of state.players) {
    expect(hand.length).toBeLessThanOrEqual(config.handSize);
    const unique = hand.map((h) => h.card).filter((c) => !isDefense(c));
    expect(new Set(unique).size).toBe(unique.length);
  }
}

/** Plays one random shop to the round start, checking every step. */
function play(seed: number): { state: GameState; log: string[] } {
  const rng = createRng(seed, "shop-away");
  const chance = (p: number) => rng() < p;
  const ids = ["ana", "bruno", "carla", "davi", "eva"].slice(
    0,
    3 + randomInt(rng, 3),
  );
  const scores = Object.fromEntries(
    ids.map((id) => [id, chance(0.5) ? randomInt(rng, 2) : randomInt(rng, 12)]),
  );
  const start = roundEnd(
    scores,
    ids.filter((_, i) => i > 1 && chance(0.4)),
    ids.filter(() => chance(0.4)),
  );
  const lastStarter = pick(rng, ids);
  start.round!.startingPlayer = lastStarter;

  let now = 1000;
  const log: string[] = [];
  const run = (state: GameState, input: ActionInput) => {
    log.push(JSON.stringify(input));
    return reduce(state, { ...input, now, seed: rng() } as Action);
  };

  // The last-place cards go only to present players in last place.
  let state = run(start, { type: "nextRound" });
  const lowest = Math.min(...present(start).map((p) => p.score));
  const last = present(start).filter((p) => p.score === lowest);
  const earned = state.events.flatMap((e) =>
    e.kind === "cardEarned" ? [e.player] : [],
  );
  expect(earned).toEqual(
    last.length === present(start).length ? [] : last.map((p) => p.id),
  );
  while (state.phase.kind === "roundEnd") {
    if (chance(0.5)) {
      const player = pick(rng, state.players);
      const type = player.away ? "playerBack" : "playerAway";
      state = run(state, { type, player: player.id });
    }
    const [card] = state.pendingCards;
    if (state.heldBack?.some((h) => h.kind === "lastPlaceCards"))
      state = run(state, { type: "closeLastPlaceCards" });
    else if (card)
      state = run(state, {
        type: "resolveIncomingCard",
        pending: card.id,
        discard: "new",
      });
  }

  let m = openModel(state, lastStarter);
  checkShop(state, m);
  const history: { state: GameState; at: number; model: Model }[] = [];

  for (let step = 0; step < 200; step++) {
    now += 500;
    const before = state;
    const current = m.current;
    const held = before.pauseReasons.length > 0;
    const player = pick(rng, before.players);
    const enough =
      present(before).filter((p) => p.id !== player.id).length >=
      config.minPlayers;
    const saved = { state: before, at: now, model: structuredClone(m) };
    let paid = 0;
    let accepted: boolean;
    const roll = rng();

    if (roll < 0.4) {
      accepted = player.away === true || enough;
      const type = player.away ? "playerBack" : "playerAway";
      state = run(before, { type, player: player.id });
      const seat = seatOf(m, player.id)!;
      if (accepted && type === "playerAway") {
        const payer = !m.notice && !seat.done && canPay(before, player.id);
        if (current === player.id) seat.done = true;
        gone(m, state, player.id, payer);
      } else if (accepted && m.notice && !seat.done && canPay(state, seat.id)) {
        for (const s of m.seats.slice(0, m.seats.indexOf(seat))) s.done = true;
        m.notice = false;
        advance(m, state);
      }
    } else if (roll < 0.47) {
      accepted = enough;
      state = run(before, { type: "playerLeaves", player: player.id });
      if (accepted) {
        const seat = seatOf(m, player.id)!;
        const payer =
          !m.notice && !seat.done && !player.away && canPay(before, player.id);
        m.seats = m.seats.filter((s) => s !== seat);
        gone(m, state, player.id, payer);
      }
    } else if (roll < 0.57) {
      const option = pick(rng, options);
      accepted =
        current !== null &&
        !m.bought &&
        !held &&
        find(before, current).score >= prices[option];
      state = run(before, { type: "shopChoose", option });
      if (accepted) m.option = option;
    } else if (roll < 0.67) {
      accepted = m.option !== null && !held;
      const full =
        current !== null &&
        find(before, current).hand.length === config.handSize;
      state = run(before, {
        type: "shopBuy",
        ...(full && { discard: randomInt(rng, config.handSize) }),
      });
      if (accepted) {
        paid = prices[m.option!];
        // The seat is used, but the shop stays on it until Continuar.
        seatOf(m, current!)!.done = true;
        m.bought = m.option;
        m.option = null;
      }
    } else if (roll < 0.77) {
      accepted = current !== null && !m.bought && !held;
      const clock = before.countdown;
      if (clock && chance(0.5)) {
        now = Math.max(now, clock.endsAt ?? now + shopMs);
        // At zero the shop waits for the host.
        expect(run(before, { type: "timerExpired", timerId: clock.id })).toBe(
          before,
        );
      }
      state = run(before, { type: "shopSkip" });
      if (accepted) {
        seatOf(m, current!)!.done = true;
        advance(m, state);
      }
    } else if (roll < 0.87) {
      state = run(before, { type: "setPause", reason: "menu", paused: !held });
      checkShop(state, m);
      continue;
    } else if (roll < 0.95) {
      const entry = history.pop();
      if (!entry) continue;
      log.push("undo");
      state = restore(entry, before, now);
      m = entry.model;
      checkShop(state, m);
      continue;
    } else if (m.bought) {
      accepted = true;
      state = run(before, { type: "shopContinue" });
      advance(m, state);
    } else {
      accepted = m.notice;
      state = run(before, { type: "closeNobodyCanBuy" });
      if (accepted) m.notice = false;
    }

    expect(state !== before).toBe(accepted);
    checkAlways(state);
    // Scores never change by themselves: only the buyer pays.
    for (const p of state.players)
      expect(p.score).toBe(
        find(before, p.id).score - (p.id === current ? paid : 0),
      );
    if (accepted) history.push(saved);

    if (m.current === null && !m.notice) {
      expect(state.phase.kind).toBe("turn");
      expect(state.roundNumber).toBe(2);
      expect(find(state, state.turn!.player).away).toBeUndefined();
      return { state, log };
    }
    checkShop(state, m);
    if (m.current === current && !paid)
      expect(state.countdown).toEqual(before.countdown);
  }
  return { state, log };
}

describe("random shops with players going away, back and leaving", () => {
  it("every step matches the scope, and the same values replay to the same game", () => {
    for (let seed = 0; seed < 300; seed++) {
      try {
        const game = play(seed);
        if (seed % 10 === 0) expect(play(seed)).toEqual(game);
      } catch (error) {
        throw new Error(`random shop ${seed}`, { cause: error });
      }
    }
  });
});
