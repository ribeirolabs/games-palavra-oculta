import { describe, expect, it } from "vitest";
import { makePlayer, makeRound, makeState, revealWait } from "../../fixtures";
import { config } from "../config";
import { openShop } from "../getting/shop";
import { toHeldCard } from "../hand";
import { startAttack } from "../reaction";
import { reduce } from "../reduce";
import { setPauseReason, startTimer } from "../timer";
import type { Action, Attack, GameState, Phase, Player } from "../types";
import { hostView } from "../view";

// Real reduce and real cards: these must hold whatever else has merged.

const meta = { now: 1000, seed: 0 };
const leave = (player: string): Action => ({
  type: "playerLeaves",
  player,
  ...meta,
});

const four = (): Player[] => [
  makePlayer("ana", { score: 4 }),
  makePlayer("bruno", { score: 6, hand: [toHeldCard("shield")] }),
  makePlayer("carla", { score: 2 }),
  makePlayer("dani", { score: 9 }),
];

/** Ana's turn timer running since 0, 60 seconds. */
function timed(overrides: Partial<GameState> = {}): GameState {
  return startTimer(
    makeState(overrides),
    "turnTimer",
    { kind: "turn", owner: "ana", durationMs: 60000 },
    0,
  );
}

/** At 500, an attack opens a countdown on a target holding a defense. */
const attacked = (players: Player[], attack: Attack): GameState =>
  startAttack(timed({ players }), attack, { now: 500, seed: 0 });

const blockOnBruno: Attack = {
  card: "block",
  from: "ana",
  target: "bruno",
  chain: [],
};

/** Ana's block deflected by bruno, waiting for the host to pick who gets it. */
function deflecting(players: Player[]): GameState {
  const state = attacked(players, blockOnBruno);
  return {
    ...state,
    phase: { kind: "choosingRedirectTarget", attack: blockOnBruno },
    countdown: null,
  };
}

const held = (state: GameState) =>
  state.players.flatMap((p) => p.hand.map((h) => h.card));

/** Every step that can be open on ana's turn, four players. */
function phases(): [string, GameState][] {
  const players = four();
  const choosing = (kind: Phase["kind"], card: string) =>
    timed({ players, phase: { kind, play: { player: "ana", card } } as Phase });
  const afterMiss = startTimer(
    setPauseReason(
      timed({
        players,
        phase: { kind: "afterMiss", player: "ana", cards: ["second-chance"] },
      }),
      "afterMiss",
      true,
      500,
    ),
    "countdown",
    { kind: "afterMiss", owner: "ana", durationMs: 5000 },
    500,
  );
  return [
    ["turn", timed({ players })],
    ["choosingTarget", choosing("choosingTarget", "block")],
    ["choosingPosition", choosing("choosingPosition", "x-ray")],
    ["choosingLetter", choosing("choosingLetter", "remove-1-letter")],
    ["choosingSteal", choosing("choosingSteal", "card-steal")],
    ["reaction", attacked(players, blockOnBruno)],
    ["choosingRedirectTarget", deflecting(players)],
    ["afterMiss", afterMiss],
    [
      "cutInGuess",
      timed({ players, phase: { kind: "cutInGuess", player: "bruno" } }),
    ],
  ];
}

describe("playerLeaves: what always holds", () => {
  const cases = phases().flatMap(([name, state]) =>
    ["ana", "bruno", "carla", "dani"].map(
      (leaver) => [name, leaver, state] as const,
    ),
  );

  it.each(cases)(
    "in %s, when %s leaves, the turn belongs to a player still in and nothing waits on nobody",
    (_, leaver, state) => {
      const next = reduce(state, leave(leaver));
      expect(next.players.map((p) => p.id)).not.toContain(leaver);
      const turnPlayer = next.players.find((p) => p.id === next.turn?.player);
      expect(turnPlayer?.out).toBe(false);
      // Scores never change by themselves.
      for (const p of next.players) {
        expect(p.score).toBe(state.players.find((q) => q.id === p.id)?.score);
      }
      // A hand never has more than three cards or two equal ones.
      for (const p of next.players) {
        const cards = p.hand.map((h) => h.card);
        expect(cards.length).toBeLessThanOrEqual(config.handSize);
        expect(new Set(cards).size).toBe(cards.length);
      }
      expect(next.events.some((e) => e.kind === "attackHit")).toBe(false);
      // Back on a turn: no window left open and the turn timer runs.
      if (next.phase.kind === "turn") {
        expect(next.countdown).toBeNull();
        expect(next.pauseReasons).toEqual([]);
        expect(next.turnTimer?.owner).toBe(next.turn?.player);
        expect(next.turnTimer?.endsAt).not.toBeNull();
      }
      // A choosing step still open has someone to choose.
      if (
        next.phase.kind === "choosingTarget" ||
        next.phase.kind === "choosingRedirectTarget"
      ) {
        expect(hostView(next).targets.length).toBeGreaterThan(0);
      }
    },
  );

  it("the same actions with the same values give the same game", () => {
    const start = attacked(four(), blockOnBruno);
    const actions: Action[] = [
      leave("carla"),
      leave("bruno"),
      { type: "setPause", reason: "manual", paused: true, now: 1500, seed: 3 },
      { type: "playerLeaves", player: "ana", now: 2000, seed: 4 },
    ];
    const play = () => actions.reduce(reduce, start);
    expect(play()).toEqual(play());
    // The third leave is refused: only two are left.
    expect(play().players.map((p) => p.id)).toEqual(["ana", "dani"]);
  });
});

describe("playerLeaves mid-attack", () => {
  it("a player with no part in the attack leaves and the countdown goes on", () => {
    const state = attacked(four(), blockOnBruno);
    const next = reduce(state, leave("carla"));
    expect(next.phase).toEqual(state.phase);
    expect(next.countdown).toEqual(state.countdown);
    expect(next.pauseReasons).toContain("reaction");
  });

  it("a reversed attack whose reverser leaves ends and its card is discarded", () => {
    const state = attacked(
      [
        makePlayer("ana", { hand: [toHeldCard("shield")] }),
        makePlayer("bruno"),
        makePlayer("carla"),
      ],
      {
        ...blockOnBruno,
        from: "bruno",
        target: "ana",
        chain: [{ by: "bruno", defense: "reverse", to: "ana" }],
      },
    );
    const next = reduce(state, leave("bruno"));
    expect(next.phase).toEqual({ kind: "turn" });
    expect(next.turn?.player).toBe("ana");
    expect(held(next)).toEqual(["shield"]);
    expect(next.players[0]?.hand[0]?.faceUp).toBe(true);
  });

  it("a reverse after a deflect whose target leaves sends the card back to the turn player, not the deflector", () => {
    // ana → bruno, bruno deflects to carla, carla reverses back to bruno.
    const state = attacked(
      [
        makePlayer("ana"),
        makePlayer("bruno", { hand: [toHeldCard("shield")] }),
        makePlayer("carla"),
        makePlayer("dani"),
      ],
      {
        ...blockOnBruno,
        from: "carla",
        target: "bruno",
        chain: [
          { by: "bruno", defense: "deflect", to: "carla" },
          { by: "carla", defense: "reverse", to: "bruno" },
        ],
      },
    );
    const next = reduce(state, leave("bruno"));
    expect(next.phase).toEqual({ kind: "turn" });
    expect(next.players.find((p) => p.id === "ana")?.hand).toEqual([
      { card: "block", faceUp: true, roundsLeft: null },
    ]);
    expect(held(next)).toEqual(["block"]);
  });

  it("the turn player leaving mid-countdown under the host's pause keeps the next turn paused", () => {
    const state = setPauseReason(
      attacked(four(), blockOnBruno),
      "manual",
      true,
      700,
    );
    const next = reduce(state, leave("ana"));
    expect(next.turn?.player).toBe("bruno");
    expect(next.turnTimer).toMatchObject({ owner: "bruno", endsAt: null });
    expect(next.pauseReasons).toEqual(["manual"]);
  });

  it("the target leaving under the host's pause keeps the turn timer stopped with the time it had", () => {
    const state = setPauseReason(
      attacked(four(), blockOnBruno),
      "manual",
      true,
      700,
    );
    const next = reduce(state, leave("bruno"));
    expect(next.phase).toEqual({ kind: "turn" });
    expect(next.turnTimer).toMatchObject({ endsAt: null, remainingMs: 59500 });
  });

  it("while a deflect is being aimed, another possible target who leaves drops off the list", () => {
    const state = deflecting(four());
    const next = reduce(state, leave("dani"));
    expect(next.phase).toEqual(state.phase);
    expect(hostView(next).targets).toEqual(["ana", "carla"]);
  });

  it("when the only player a deflect could go to leaves, the deflect step doesn't wait forever", () => {
    const state = deflecting([
      makePlayer("ana"),
      makePlayer("bruno", { hand: [toHeldCard("shield")] }),
      makePlayer("carla"),
    ]);
    expect(hostView(state).targets).toEqual(["ana", "carla"]);
    const next = reduce(state, leave("carla"));
    const stuck =
      next.phase.kind === "choosingRedirectTarget" &&
      hostView(next).targets.length === 0;
    expect(stuck).toBe(false);
    // The attack falls back on ana (owner decision 99).
    expect(
      next.effects.map(({ card, from, on }) => ({ card, from, on })),
    ).toEqual([{ card: "block", from: "bruno", on: "ana" }]);
  });
});

describe("playerLeaves while a Deflect could fall back on the attacker", () => {
  const effectsOf = (state: GameState) =>
    state.effects.map(({ card, from, on }) => ({ card, from, on }));
  const hitChain = (state: GameState) => {
    const hit = state.events.findLast((e) => e.kind === "attackHit");
    return hit?.kind === "attackHit" ? hit.attack.chain : null;
  };
  /** `attack` waiting for the host to pick where its target deflects it. */
  const picking = (
    players: Player[],
    attack: Attack,
    extra: Partial<GameState> = {},
  ) => ({
    ...attacked(players, attack),
    ...extra,
    phase: { kind: "choosingRedirectTarget" as const, attack },
    countdown: null,
  });
  const block = (from: string, on: string) => ({
    id: 90,
    card: "block" as const,
    from,
    on,
    sinceRound: 1,
    spent: false,
  });

  it.each(
    ["ana", "bruno", "carla"].flatMap((leaver) =>
      [true, false].map((shield) => [leaver, shield] as const),
    ),
  )(
    "with three players picking where bruno deflects, when %s leaves (ana shielded: %s), the game is never left waiting on nobody",
    (leaver, shield) => {
      const state = picking(
        [
          makePlayer("ana", {
            score: 4,
            hand: shield ? [toHeldCard("shield")] : [],
          }),
          makePlayer("bruno", { score: 6, hand: [toHeldCard("shield")] }),
          makePlayer("carla", { score: 2 }),
        ],
        blockOnBruno,
      );
      const next = reduce(state, leave(leaver));
      const turnPlayer = next.players.find((p) => p.id === next.turn?.player);
      expect(turnPlayer?.out).toBe(false);
      for (const p of next.players) {
        expect(p.score).toBe(state.players.find((q) => q.id === p.id)?.score);
        expect(p.hand.length).toBeLessThanOrEqual(config.handSize);
      }
      if (next.phase.kind === "reaction") {
        expect(next.countdown?.owner).toBe(next.phase.attack.target);
        expect(next.countdown?.endsAt).toBe(1000 + revealWait() + 5000);
        expect(next.pauseReasons).toContain("reaction");
      } else {
        expect(next.phase).toEqual({ kind: "turn" });
        expect(next.countdown).toBeNull();
        expect(next.pauseReasons).toEqual([]);
        expect(next.turnTimer?.owner).toBe(next.turn?.player);
        expect(next.turnTimer?.endsAt).not.toBeNull();
      }
    },
  );

  it("a leave mid-countdown that leaves nobody else makes the target's Deflect fall back on the attacker", () => {
    const state = attacked(
      [
        makePlayer("ana"),
        makePlayer("bruno", { hand: [toHeldCard("deflect")] }),
        makePlayer("carla"),
      ],
      blockOnBruno,
    );
    const left = reduce(state, leave("carla"));
    expect(left.countdown?.owner).toBe("bruno");
    expect(hostView(left).playable).toEqual(["deflect"]);
    const next = reduce(left, {
      type: "playDefense",
      card: "deflect",
      now: 1500,
      seed: 0,
    });
    expect(effectsOf(next)).toEqual([
      { card: "block", from: "bruno", on: "ana" },
    ]);
    expect(next.phase).toEqual({ kind: "turn" });
  });

  it("when the leaver's own Block on the attacker goes with them, the attack falls back on the attacker", () => {
    const state = picking(
      [
        makePlayer("ana"),
        makePlayer("bruno", { hand: [toHeldCard("shield")] }),
        makePlayer("carla"),
      ],
      blockOnBruno,
      { effects: [block("carla", "ana")] },
    );
    expect(hostView(state).targets).toEqual(["carla"]);
    const next = reduce(state, leave("carla"));
    expect(effectsOf(next)).toEqual([
      { card: "block", from: "bruno", on: "ana" },
    ]);
    expect(next.phase).toEqual({ kind: "turn" });
  });

  it("when the leaver's Block on another player goes with them, that player becomes the pick instead of a fall-back", () => {
    const state = picking(four(), blockOnBruno, {
      effects: [block("dani", "carla")],
    });
    expect(hostView(state).targets).toEqual(["ana", "dani"]);
    const next = reduce(state, leave("dani"));
    expect(next.phase).toEqual(state.phase);
    expect(hostView(next).targets).toEqual(["ana", "carla"]);
    expect(next.effects).toEqual([]);
  });

  it("a leave under the game menu that falls back on a defended attacker starts her countdown stopped", () => {
    const state = setPauseReason(
      picking(
        [
          makePlayer("ana", { hand: [toHeldCard("shield")] }),
          makePlayer("bruno"),
          makePlayer("carla"),
        ],
        blockOnBruno,
      ),
      "menu",
      true,
      700,
    );
    const next = reduce(state, leave("carla"));
    expect(next.phase).toMatchObject({
      kind: "reaction",
      attack: { target: "ana" },
    });
    expect(next.countdown).toMatchObject({
      owner: "ana",
      endsAt: null,
      remainingMs: 5000,
    });
    expect(next.players[0]?.hand).toEqual([
      { ...toHeldCard("shield"), faceUp: true },
    ]);
    const resumed = reduce(next, {
      type: "setPause",
      reason: "menu",
      paused: false,
      now: 2000,
      seed: 0,
    });
    expect(resumed.countdown?.endsAt).toBe(7000);
    expect(resumed.turnTimer?.endsAt).toBeNull();
  });

  it("a leave under the game menu that lands the fall-back keeps ana's turn timer stopped with the time it had", () => {
    const state = setPauseReason(
      picking(
        [
          makePlayer("ana"),
          makePlayer("bruno", { hand: [toHeldCard("shield")] }),
          makePlayer("carla"),
        ],
        blockOnBruno,
      ),
      "menu",
      true,
      700,
    );
    const next = reduce(state, leave("carla"));
    expect(effectsOf(next)).toEqual([
      { card: "block", from: "bruno", on: "ana" },
    ]);
    expect(next.pauseReasons).toEqual(["menu"]);
    expect(next.turnTimer).toMatchObject({ endsAt: null, remainingMs: 59500 });
  });

  it("a deflected Toll that falls back after a leave pays the deflector when the attacker guesses the word", () => {
    const state = picking(
      [
        makePlayer("ana"),
        makePlayer("bruno", { hand: [toHeldCard("shield")] }),
        makePlayer("carla"),
      ],
      { ...blockOnBruno, card: "toll" },
    );
    const left = reduce(state, leave("carla"));
    expect(effectsOf(left)).toEqual([
      { card: "toll", from: "bruno", on: "ana" },
    ]);
    const next = reduce(left, {
      type: "guessWord",
      guess: "pão de queijo",
      now: 2000,
      seed: 0,
    });
    expect(next.players.map((p) => p.score)).toEqual([11, 11]);
  });

  it("a Reverse then a Deflect whose pick empties falls back on the reverser", () => {
    const state = picking(
      [
        makePlayer("ana", { hand: [toHeldCard("shield")] }),
        makePlayer("bruno"),
        makePlayer("carla"),
      ],
      {
        ...blockOnBruno,
        from: "bruno",
        target: "ana",
        chain: [{ by: "bruno", defense: "reverse", to: "ana" }],
      },
    );
    expect(hostView(state).targets).toEqual(["bruno", "carla"]);
    const next = reduce(state, leave("carla"));
    expect(effectsOf(next)).toEqual([
      { card: "block", from: "ana", on: "bruno" },
    ]);
    expect(hitChain(next)).toEqual([
      { by: "bruno", defense: "reverse", to: "ana" },
      { by: "ana", defense: "deflect", to: "bruno" },
    ]);
  });

  it("a second Deflect whose pick empties falls back on the first deflector, not the turn player", () => {
    const state = picking(
      [
        makePlayer("ana"),
        makePlayer("bruno"),
        makePlayer("carla", { hand: [toHeldCard("shield")] }),
        makePlayer("dani"),
      ],
      {
        ...blockOnBruno,
        from: "bruno",
        target: "carla",
        chain: [{ by: "bruno", defense: "deflect", to: "carla" }],
      },
      { effects: [block("bruno", "ana")] },
    );
    expect(hostView(state).targets).toEqual(["bruno", "dani"]);
    const next = reduce(state, leave("dani"));
    expect(effectsOf(next)).toEqual([
      { card: "block", from: "bruno", on: "ana" },
      { card: "block", from: "carla", on: "bruno" },
    ]);
    expect(next.turn?.player).toBe("ana");
  });

  it("a leave that empties the pick of a deflected Card Steal lets the deflector rob the attacker", () => {
    const state = picking(
      [
        makePlayer("ana", { hand: [toHeldCard("x-ray"), toHeldCard("curse")] }),
        makePlayer("bruno", { hand: [toHeldCard("shield")] }),
        makePlayer("carla", {
          hand: [{ ...toHeldCard("double"), faceUp: true }],
        }),
      ],
      { ...blockOnBruno, card: "card-steal" },
    );
    expect(hostView(state).targets).toEqual(["ana", "carla"]);
    const next = reduce(state, leave("carla"));
    expect(next.phase).toEqual({
      kind: "choosingSteal",
      play: { player: "bruno", card: "card-steal" },
    });
    const taken = reduce(next, {
      type: "chooseSteal",
      from: "ana",
      card: "x-ray",
      now: 2000,
      seed: 0,
    });
    expect(held(taken)).toEqual(["curse", "shield", "x-ray"]);
  });

  it("a leave that empties the pick of a deflected Card Steal on an attacker with nothing to take discards it", () => {
    const state = picking(
      [
        makePlayer("ana"),
        makePlayer("bruno", { hand: [toHeldCard("shield")] }),
        makePlayer("carla", {
          hand: [{ ...toHeldCard("double"), faceUp: true }],
        }),
      ],
      { ...blockOnBruno, card: "card-steal" },
    );
    const next = reduce(state, leave("carla"));
    expect(next.phase).toEqual({ kind: "turn" });
    expect(held(next)).toEqual(["shield"]);
    expect(next.effects).toEqual([]);
    expect(next.pauseReasons).toEqual([]);
    expect(next.turnTimer?.endsAt).toBe(1000 + 59500);
  });
});

describe("playerLeaves around the turn and the round", () => {
  it("the last other player still in leaves and the round goes on with the one left", () => {
    const state = timed({
      players: [
        makePlayer("ana"),
        makePlayer("bruno"),
        makePlayer("carla", { out: true }),
      ],
    });
    const next = reduce(state, leave("bruno"));
    expect(next.phase).toEqual({ kind: "turn" });
    expect(next.turn?.player).toBe("ana");
    expect(next.events).toEqual([]);
  });

  it("the turn player leaving passes the turn to the only other player still in", () => {
    const state = timed({
      players: [
        makePlayer("ana"),
        makePlayer("bruno", { out: true }),
        makePlayer("carla"),
        makePlayer("dani", { out: true }),
      ],
    });
    const next = reduce(state, leave("ana"));
    expect(next.turn?.player).toBe("carla");
  });

  it("closing card details on leave gives the turn timer back the time it had", () => {
    const state = setPauseReason(
      timed({
        players: four(),
        cardDetails: { kind: "hand", owner: "bruno", index: 0 },
      }),
      "cardDetails",
      true,
      500,
    );
    const next = reduce(state, leave("carla"));
    expect(next.cardDetails).toBeNull();
    expect(next.turnTimer).toMatchObject({ owner: "ana", endsAt: 60500 });
  });

  it("a waiting card of the leaver no longer holds the turn back", () => {
    const state = timed({
      players: four(),
      pendingCards: [
        { id: 50, player: "bruno", card: "block", source: "streak" },
      ],
    });
    const atZero = { now: 61000, seed: 0 };
    expect(reduce(state, { type: "passTurn", ...atZero })).toBe(state);
    const left = reduce(state, leave("bruno"));
    const next = reduce(left, { type: "passTurn", ...atZero });
    expect(next.turn?.player).toBe("carla");
  });

  it("two players left can't lose one in any phase", () => {
    const players = [
      makePlayer("ana", { score: 10 }),
      makePlayer("bruno", { score: 10, hand: [toHeldCard("shield")] }),
    ];
    const reaction = attacked(players, blockOnBruno);
    const shop = openShop(makeState({ players, turn: null }), meta);
    expect(shop.phase.kind).toBe("shop");
    expect(reduce(reaction, leave("bruno"))).toBe(reaction);
    expect(reduce(shop, leave("ana"))).toBe(shop);
  });

  it("a newcomer with the leaver's name is a new player at last place among those still playing", () => {
    const state = makeState({
      phase: { kind: "roundEnd", end: { kind: "guessed", by: "bruno" } },
      turn: null,
      nextId: 40,
      players: [
        makePlayer("ana", { score: 5 }),
        makePlayer("bruno", { score: 0, hand: [toHeldCard("double")] }),
        makePlayer("carla", { score: 7 }),
      ],
      effects: [
        {
          id: 1,
          card: "curse",
          from: "ana",
          on: "bruno",
          sinceRound: 1,
          spent: false,
        },
      ],
    });
    const left = reduce(state, leave("bruno"));
    const next = reduce(left, { type: "playerJoins", name: "bruno", ...meta });
    const newcomer = next.players[2];
    expect(next.players).toHaveLength(3);
    expect(newcomer?.name).toBe("bruno");
    expect(newcomer?.id).not.toBe("bruno");
    expect(newcomer).toMatchObject({ score: 5, hand: [], joinedRound: 1 });
    expect(next.effects).toEqual([]);
  });
});

describe("playerLeaves in the shop", () => {
  // Everyone can afford the cheapest option, so nobody is skipped as broke.
  const players = ["ana", "bruno", "carla"].map((id) =>
    makePlayer(id, { score: 10 }),
  );

  /** The shop after round 1, opened at 0, at `index`. */
  function shopAt(index: number, overrides: Partial<GameState> = {}) {
    const opened = openShop(
      makeState({
        roundNumber: 1,
        round: makeRound({ startingPlayer: "carla" }),
        turn: null,
        players,
        ...overrides,
      }),
      { now: 0, seed: 0 },
    );
    if (opened.phase.kind !== "shop") throw new Error("no shop");
    return { ...opened, phase: { ...opened.phase, index } };
  }

  it("the shopper leaving under the menu starts the next shopper's time paused", () => {
    const state = setPauseReason(shopAt(1), "menu", true, 500);
    const next = reduce(state, leave("bruno"));
    expect(next.countdown).toMatchObject({ owner: "carla", endsAt: null });
    expect(next.countdown?.remainingMs).toBe(config.shopSeconds * 1000);
  });

  it("the first shopper leaving hands the shop to the next one", () => {
    const next = reduce(shopAt(0), leave("ana"));
    expect(next.phase).toMatchObject({ order: ["bruno", "carla"], index: 0 });
    expect(next.countdown).toMatchObject({ owner: "bruno", endsAt: 16000 });
  });

  it("the last shopper who started the last round leaves and the next round starts with the player after them", () => {
    const state = shopAt(2, { round: makeRound({ startingPlayer: "carla" }) });
    const next = reduce(state, leave("carla"));
    expect(next.phase).toEqual({ kind: "turn" });
    expect(next.roundNumber).toBe(2);
    expect(next.turn?.player).toBe("ana");
  });

  it("a player who leaves at the round end is not in the shop that follows", () => {
    const state = makeState({
      phase: { kind: "roundEnd", end: { kind: "nobody" } },
      turn: null,
      players,
    });
    const left = reduce(state, leave("bruno"));
    const shop = openShop(left, meta);
    expect(shop.phase).toMatchObject({ order: ["carla", "ana"], index: 0 });
  });
});
