import { describe, expect, it, vi } from "vitest";
import {
  makePlayer,
  makeRound,
  makeState,
  sampleSettings,
} from "../../fixtures";
import { stealVictim } from "../cards/card-steal";
import { config } from "../config";
import { defenses, isDefense } from "../deck";
import { toHeldCard } from "../hand";
import { reduce } from "../reduce";
import { createRng, pick, randomInt, type Rng } from "../rng";
import { startTimer, timeLeft } from "../timer";
import type {
  Action,
  ActionInput,
  ActiveEffect,
  CardId,
  GameState,
  HeldCard,
  Letter,
  Player,
  PlayerId,
} from "../types";
import { hostView } from "../view";

// Fixed words, so a change to the game's list doesn't change the random games.
vi.mock("../../words", () => ({
  words: [
    "pão de queijo",
    "beija-flor",
    "geladeira",
    "bombeiro",
    "natação",
  ].map((word) => ({ word, category: "food" })),
}));

// screens.md, Corrections during a game, Player away: unusual sequences, and
// random games that check what must always hold. Nobody is due a last-place
// card (joinedRound) and the shop is off: another task owns both.

// Seeds 100 to 199: 142 is one of the few games where the victim of a steal goes away.
const GAMES = 100;
const ACTIONS = 120;

const alphabet = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"] as Letter[];
const cards = Object.values(config.rarity).flat() as CardId[];
const up = (card: CardId): HeldCard => ({ ...toHeldCard(card), faceUp: true });
const player = (state: GameState, id: PlayerId) =>
  state.players.find((p) => p.id === id)!;
const present = (state: GameState) => state.players.filter((p) => !p.away);
const away = (id: PlayerId): ActionInput => ({
  type: "playerAway",
  player: id,
});
const back = (id: PlayerId): ActionInput => ({
  type: "playerBack",
  player: id,
});

function game(players: Player[], extra: Partial<GameState> = {}): GameState {
  return startTimer(
    makeState({
      players,
      settings: { ...sampleSettings, gameEnd: { kind: "endless" } },
      turn: { player: players[0]!.id },
      nextId: 100,
      ...extra,
    }),
    "turnTimer",
    { kind: "turn", owner: players[0]!.id, durationMs: 60000 },
    0,
  );
}

/** Everyone the open step can't go on without, and the card it holds. */
function openStep(state: GameState) {
  const { phase, turn } = state;
  if ("attack" in phase) {
    const { card, caster, from, target, roundsLeft } = phase.attack;
    return {
      people: [turn!.player, caster!, from, target],
      card: { owner: caster!, card, roundsLeft: roundsLeft ?? null },
    };
  }
  if ("play" in phase) {
    const { card, player: by, roundsLeft } = phase.play;
    const victim = stealVictim(state);
    return {
      people: [turn!.player, by, ...(victim ? [victim] : [])],
      card: {
        // A redirected Card Steal still belongs to the turn player.
        owner: phase.kind === "choosingSteal" ? turn!.player : by,
        card,
        roundsLeft: roundsLeft ?? null,
      },
    };
  }
  if (phase.kind === "afterMiss" || phase.kind === "cutInGuess")
    return { people: [turn!.player, phase.player], card: null };
  return { people: turn ? [turn.player] : [], card: null };
}

/** What holds after every action, whatever came before. */
function expectSound(state: GameState) {
  const { phase, turn, pauseReasons, effects } = state;
  expect(present(state).length).toBeGreaterThanOrEqual(2);

  for (const { id, hand } of state.players) {
    expect(hand.length, `${id}'s hand`).toBeLessThanOrEqual(config.handSize);
    const single = hand.map((h) => h.card).filter((c) => !isDefense(c));
    expect(new Set(single).size, `${id}'s copies`).toBe(single.length);
  }

  // Nothing waits on somebody who is away.
  const waitedOn = [
    ...openStep(state).people,
    ...state.pendingCards.map((p) => p.player),
    ...effects
      .filter((e) => e.card === "card-steal")
      .flatMap((e) => [e.from, e.on]),
    ...[state.turnTimer, state.countdown].flatMap((t) => t?.owner ?? []),
  ];
  for (const id of waitedOn)
    expect(player(state, id)?.away, `${id} is away and waited on`).toBeFalsy();
  expect(effects.some((e) => e.card === "card-steal")).toBe(
    phase.kind === "choosingSteal",
  );

  // A pick always has somebody to pick.
  if (
    phase.kind === "choosingTarget" ||
    phase.kind === "choosingRedirectTarget"
  )
    expect(hostView(state).targets).not.toEqual([]);

  // Every pause has its reason on screen, so no clock stays stopped.
  const stopped =
    "attack" in phase ||
    phase.kind === "cutInGuess" ||
    (phase.kind === "choosingTarget" && phase.play.card === "pressure");
  expect(pauseReasons.includes("reaction"), "reaction pause").toBe(stopped);
  expect(pauseReasons.includes("afterMiss")).toBe(phase.kind === "afterMiss");
  expect(state.countdown !== null).toBe(
    phase.kind === "reaction" || phase.kind === "afterMiss",
  );
  expect(pauseReasons.includes("incomingCard")).toBe(
    state.pendingCards.length > 0,
  );
  expect(pauseReasons.includes("cardDetails")).toBe(state.cardDetails !== null);

  expect(turn === null).toBe(phase.kind === "roundEnd");
  if (turn) {
    expect(player(state, turn.player).out, "the turn player is out").toBe(
      false,
    );
    expect(state.turnTimer?.owner).toBe(turn.player);
  }
}

/** The next seat that can play once `from` is away; a waiting Block costs that player the turn. */
function nextSeat(state: GameState, from: PlayerId): PlayerId {
  const ids = state.players.map((p) => p.id);
  const blocked = new Set(
    state.effects
      .filter((e) => e.card === "block" && !e.spent)
      .map((e) => e.on),
  );
  for (let i = ids.indexOf(from) + 1; ; i++) {
    const p = player(state, ids[i % ids.length]!);
    if (p.out || p.away || p.id === from) continue;
    if (!blocked.delete(p.id)) return p.id;
  }
}

/** What away and back may change, and nothing else. */
function expectOnlyTheRule(before: GameState, after: GameState, a: Action) {
  if (a.type !== "playerAway" && a.type !== "playerBack") return;
  const id = a.player;
  const going = a.type === "playerAway";
  expect(player(after, id).away ?? false).toBe(going);
  const { people, card } = openStep(before);
  const needed = going && people.includes(id);
  const picking =
    before.phase.kind === "choosingTarget" ||
    before.phase.kind === "choosingRedirectTarget";
  const left = hostView(before).targets.filter((t) => t !== id);
  // Nobody left to pick, or only the attacker for a Deflect (decision 234).
  const deadEnd = going && !needed && picking && left.length === 0;
  const fallsBack =
    going &&
    !needed &&
    before.phase.kind === "choosingRedirectTarget" &&
    left.length === 1 &&
    left[0] === before.phase.attack.from;
  const ends = needed || deadEnd;
  const wasTurn = going && before.turn?.player === id;

  if (fallsBack) {
    expect(after.phase.kind).not.toBe("choosingRedirectTarget");
    expect(after.turn?.player).toBe(before.turn?.player);
    expect(after.players.map((p) => p.score)).toEqual(
      before.players.map((p) => p.score),
    );
    return;
  }

  for (const p of before.players) {
    const next = player(after, p.id);
    const hand =
      ends && card?.owner === p.id
        ? [
            ...p.hand,
            { card: card.card, faceUp: true, roundsLeft: card.roundsLeft },
          ]
        : p.hand;
    expect(next.hand, `${p.id}'s hand`).toEqual(hand);
    expect(
      [next.score, next.roundPoints, next.wrongGuesses, next.out],
      `${p.id}'s score`,
    ).toEqual([p.score, p.roundPoints, p.wrongGuesses, p.out]);
    if (after.phase.kind === before.phase.kind && !(wasTurn && p.id === id))
      expect(next.streak, `${p.id}'s streak`).toBe(p.streak);
  }
  expect(after.players.map((p) => p.id)).toEqual(
    before.players.map((p) => p.id),
  );
  expect(after.pendingCards).toEqual(before.pendingCards);

  if (before.phase.kind === "roundEnd") {
    expect(after.phase).toEqual(before.phase);
  } else if (present(after).every((p) => p.out)) {
    expect(after.phase).toMatchObject({
      kind: "roundEnd",
      end: { kind: "nobody" },
    });
  } else if (wasTurn) {
    expect(after.phase).toEqual({ kind: "turn" });
    expect(after.turn!.player).toBe(nextSeat(before, id));
    expect(player(after, id).streak).toBe(0);
  } else {
    expect(after.phase).toEqual(ends ? { kind: "turn" } : before.phase);
    expect(after.turn).toEqual(before.turn);
    expect(timeLeft(after.turnTimer!, a.now)).toBe(
      timeLeft(before.turnTimer!, a.now),
    );
    expect(after.effects.filter((e) => e.card !== "card-steal")).toEqual(
      before.effects.filter((e) => e.card !== "card-steal"),
    );
  }
}

/** Every move worth trying now, as lists with how often each is picked. */
function moves(state: GameState, rng: Rng): [number, ActionInput[]][] {
  const { phase, round, turn } = state;
  const all = state.players.map((p) => p.id);
  const held = (id: PlayerId) => player(state, id).hand.map((h) => h.card);
  const victim = stealVictim(state);
  const pending = state.pendingCards[0];
  const steps: ActionInput[] =
    phase.kind === "choosingTarget"
      ? all.map((target) => ({ type: "chooseTarget", target }))
      : phase.kind === "choosingRedirectTarget"
        ? all.map((target) => ({ type: "chooseRedirectTarget", target }))
        : phase.kind === "choosingPosition"
          ? [...round!.word].map((_, position) => ({
              type: "choosePosition",
              position,
            }))
          : phase.kind === "choosingLetter"
            ? alphabet.map((letter) => ({ type: "chooseLetter", letter }))
            : phase.kind === "choosingSteal"
              ? held(victim!).map((card) => ({
                  type: "chooseSteal",
                  from: victim!,
                  card,
                }))
              : phase.kind === "reaction"
                ? [
                    ...defenses.map((card): ActionInput => ({
                      type: "playDefense",
                      card,
                    })),
                    { type: "letAttackThrough" },
                  ]
                : phase.kind === "afterMiss"
                  ? [
                      {
                        type: "playCard",
                        player: phase.player,
                        card: "second-chance",
                      },
                      { type: "declineAfterMiss" },
                    ]
                  : phase.kind === "roundEnd"
                    ? [{ type: "nextRound" }]
                    : [];
  return [
    [
      6,
      pending
        ? [0, 1, 2, "new" as const].map((discard) => ({
            type: "resolveIncomingCard",
            pending: pending.id,
            discard,
          }))
        : steps,
    ],
    [
      5,
      turn
        ? all.flatMap((id) =>
            held(id).map((card) => ({ type: "playCard", player: id, card })),
          )
        : [],
    ],
    [2, alphabet.map((letter) => ({ type: "callLetter", letter }))],
    [1, [{ type: "guessWord", guess: rng() < 0.2 ? round!.word : "errado" }]],
    [1, [{ type: "passTurn" }]],
    [3, all.map(away)],
    [2, all.map(back)],
    [
      1,
      [
        { type: "setPause", reason: "menu", paused: rng() < 0.3 },
        { type: "openCardDetails", details: { kind: "attack" } },
        { type: "closeCardDetails" },
        ...(rng() < 0.2
          ? [
              { type: "playerLeaves" as const, player: pick(rng, all) },
              { type: "playerJoins" as const, name: `n${state.nextId}` },
            ]
          : []),
      ],
    ],
  ];
}

/** A random game: the first accepted move of a weighted order, each time. */
function playRandom(seed: number) {
  const rng = createRng(seed, "random-game");
  // A defense each, so attacks get answered, and two other cards.
  const deal = () => {
    const left = cards.filter((c) => !isDefense(c));
    const other = () => left.splice(randomInt(rng, left.length), 1)[0]!;
    return [pick(rng, defenses), other(), other()].map(toHeldCard);
  };
  const start = game(
    Array.from({ length: 3 + randomInt(rng, 4) }, (_, i) =>
      makePlayer(`s${i}`, { hand: deal(), joinedRound: 99, score: i }),
    ),
    { round: makeRound({ startingPlayer: "s0", prizePosition: 4 }) },
  );
  const actions: Action[] = [];
  let state = start;
  let now = 0;
  while (actions.length < ACTIONS) {
    now += 1 + randomInt(rng, 9000);
    const order = moves(state, rng)
      .filter(([, list]) => list.length > 0)
      .map(([weight, list]) => ({ list, at: rng() ** (1 / weight) }))
      .sort((a, b) => b.at - a.at);
    let next = state;
    for (const { list } of order) {
      const a = { ...pick(rng, list), now, seed: actions.length } as Action;
      next = reduce(state, a);
      if (next === state) continue;
      const trail = [...actions.slice(-6), a].map((x) => JSON.stringify(x));
      try {
        expectOnlyTheRule(state, next, a);
        expectSound(next);
      } catch (error) {
        throw new Error(`Game ${seed}, after:\n${trail.join("\n")}`, {
          cause: error,
        });
      }
      actions.push(a);
      break;
    }
    // Every random try refused: time goes on and others are tried.
    state = next;
  }
  return { start, state, actions };
}

describe("random games that mix away and back with everything else", () => {
  let games: ReturnType<typeof playRandom>[] = [];

  it("keep every rule after every action", () => {
    games = Array.from({ length: GAMES }, (_, i) => playRandom(100 + i));
  });

  it("reach every step a player can go away in", () => {
    const ended = new Set<string>();
    for (const { start, actions } of games)
      actions.reduce((s, a) => {
        if (a.type === "playerAway" && openStep(s).people.includes(a.player))
          ended.add(s.phase.kind);
        return reduce(s, a);
      }, start);
    expect([...ended].sort()).toEqual([
      "afterMiss",
      "choosingLetter",
      "choosingPosition",
      "choosingRedirectTarget",
      "choosingSteal",
      "choosingTarget",
      "reaction",
      "turn",
    ]);
  });

  it("give the same game when the same actions are played again", () => {
    for (const { start, state, actions } of games)
      expect(actions.reduce(reduce, start)).toEqual(state);
  });
});

describe("unusual sequences", () => {
  type Step = [number, ActionInput];
  const run = (state: GameState, ...steps: Step[]) =>
    steps.reduce((s, [now, a]) => {
      const next = reduce(s, { ...a, now, seed: 1 });
      expect(next, `${JSON.stringify(a)} at ${now} was refused`).not.toBe(s);
      return next;
    }, state);
  const four = (
    changes: Record<PlayerId, Partial<Player>> = {},
    extra: Partial<GameState> = {},
  ) =>
    game(
      ["ana", "bruno", "carla", "davi"].map((id) =>
        makePlayer(id, { joinedRound: 99, ...changes[id] }),
      ),
      extra,
    );
  const effect = (
    card: CardId,
    from: PlayerId,
    on: PlayerId,
  ): ActiveEffect => ({ id: 1, card, from, on, sinceRound: 1, spent: false });
  const play = (card: CardId, id: PlayerId): ActionInput => ({
    type: "playCard",
    player: id,
    card,
  });
  const target = (id: PlayerId): ActionInput => ({
    type: "chooseTarget",
    target: id,
  });
  const redirect = (id: PlayerId): ActionInput => ({
    type: "chooseRedirectTarget",
    target: id,
  });
  const leaves = (id: PlayerId): ActionInput => ({
    type: "playerLeaves",
    player: id,
  });
  const deflect: ActionInput = { type: "playDefense", card: "deflect" };
  const pass: ActionInput = { type: "passTurn" };
  const ended: Partial<GameState> = {
    phase: { kind: "roundEnd", end: { kind: "nobody" } },
    turn: null,
    turnTimer: null,
  };

  it("a reversed attack goes to the last deflector after an earlier one goes away", () => {
    const state = run(
      four({
        ana: { hand: [up("block")] },
        bruno: { hand: [up("deflect")] },
        carla: { hand: [up("deflect")] },
        davi: { hand: [up("reverse")] },
      }),
      [1000, play("block", "ana")],
      [2000, target("bruno")],
      [3000, deflect],
      [4000, redirect("carla")],
      [5000, deflect],
      [6000, redirect("davi")],
      [7000, away("bruno")],
      [8000, { type: "playDefense", card: "reverse" }],
    );
    expect(state.phase).toEqual({ kind: "turn" });
    expect(state.effects).toMatchObject([{ card: "block", on: "carla" }]);
  });

  it("a Pressure spent on a turn they left doesn't stop a new one", () => {
    const state = run(
      four({
        bruno: { hand: [up("pressure")] },
        carla: { hand: [up("pressure")] },
      }),
      [1000, play("pressure", "bruno")],
      [2000, target("ana")],
      [3000, away("ana")],
      [4000, back("ana")],
      [5000, play("pressure", "carla")],
      [6000, target("ana")],
      [70000, pass],
      [140000, pass],
      [210000, pass],
    );
    expect(state.turn?.player).toBe("ana");
    expect(state.turnTimer?.durationMs).toBe(5000);
    expect(state.effects).toHaveLength(1);
  });

  it("the letter an away player banned opens past their seat when the turn player leaves and the next one is blocked", () => {
    const state = run(
      four(
        { ana: { away: true } },
        {
          turn: { player: "davi" },
          round: makeRound({ banned: [{ letter: "A", by: "ana" }] }),
          effects: [effect("block", "carla", "bruno")],
        },
      ),
      [1000, leaves("davi")],
    );
    expect(state.turn?.player).toBe("carla");
    expect(state.round?.banned).toEqual([]);
  });

  it("removing the away player who started the round keeps the rotation", () => {
    const state = run(
      four(
        { bruno: { away: true } },
        {
          ...ended,
          round: makeRound({ startingPlayer: "bruno" }),
        },
      ),
      [1000, leaves("bruno")],
      [2000, { type: "nextRound" }],
    );
    expect(state.round?.startingPlayer).toBe("carla");
  });

  it("the starter going away while another player's choice holds the round is passed over", () => {
    const state = run(
      four(
        { davi: { hand: [up("block"), up("curse"), up("double")] } },
        {
          ...ended,
          pendingCards: [
            { id: 1, player: "davi", card: "shield", source: "lastPlace" },
          ],
          pauseReasons: ["incomingCard"],
          heldBack: [{ kind: "shopOrRoundStart" }],
        },
      ),
      [1000, away("bruno")],
      [2000, { type: "resolveIncomingCard", pending: 1, discard: "new" }],
    );
    expect(state.phase).toEqual({ kind: "turn" });
    expect(state.round?.startingPlayer).toBe("carla");
    expect(state.turn?.player).toBe("carla");
  });

  it("a carried streak survives a whole round away", () => {
    const state = run(
      four({ bruno: { streak: 2, streakFrozen: true } }, { effects: [] }),
      [1000, away("bruno")],
      [2000, { type: "guessWord", guess: "pão de queijo" }],
      [3000, { type: "nextRound" }],
      [4000, back("bruno")],
    );
    expect(player(state, "bruno")).toMatchObject({
      streak: 2,
      streakFrozen: true,
    });
  });
});
