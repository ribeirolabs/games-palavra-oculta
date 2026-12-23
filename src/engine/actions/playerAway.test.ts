import { describe, expect, it } from "vitest";
import {
  makePlayer,
  makeRound,
  makeState,
  sampleSettings,
} from "../../fixtures";
import { pickCancel } from "../../screens/pickCancel";
import { toHeldCard } from "../hand";
import { reduce } from "../reduce";
import { startTimer, timeLeft } from "../timer";
import type {
  ActionInput,
  ActiveEffect,
  CardId,
  DefenseCardId,
  GameState,
  HeldCard,
  Player,
  PlayerId,
} from "../types";
import { hostView } from "../view";

// screens.md, Corrections during a game, Player away (owner decision 229).
// Real reduce and real cards, through actions only.

const ids = ["ana", "bruno", "carla", "davi"];
const up = (card: CardId): HeldCard => ({ ...toHeldCard(card), faceUp: true });

/** Four players on ana's turn, 60 seconds long, started at 0. */
function game(
  players: Record<PlayerId, Partial<Player>> = {},
  extra: Partial<GameState> = {},
): GameState {
  return startTimer(
    makeState({
      players: ids.map((id) => makePlayer(id, players[id])),
      nextId: 100,
      ...extra,
    }),
    "turnTimer",
    { kind: "turn", owner: extra.turn?.player ?? "ana", durationMs: 60000 },
    0,
  );
}

type Step = [number, ActionInput];
/** Runs each action at its own time, and fails when the game refuses one. */
const run = (state: GameState, ...steps: Step[]) =>
  steps.reduce((s, [now, a]) => {
    const next = reduce(s, { ...a, now, seed: 1 });
    expect(next, `${JSON.stringify(a)} at ${now} was refused`).not.toBe(s);
    return next;
  }, state);
const refused = (state: GameState, a: ActionInput) =>
  expect(reduce(state, { ...a, now: 9000, seed: 1 })).toBe(state);

const away = (player: PlayerId): ActionInput => ({
  type: "playerAway",
  player,
});
const back = (player: PlayerId): ActionInput => ({
  type: "playerBack",
  player,
});
const play = (card: CardId, player: PlayerId = "ana"): ActionInput => ({
  type: "playCard",
  player,
  card,
});
const target = (id: PlayerId): ActionInput => ({
  type: "chooseTarget",
  target: id,
});
const defend = (card: DefenseCardId): ActionInput => ({
  type: "playDefense",
  card,
});
const redirect = (id: PlayerId): ActionInput => ({
  type: "chooseRedirectTarget",
  target: id,
});
const pass: ActionInput = { type: "passTurn" };
const nextRound: ActionInput = { type: "nextRound" };
const menu: ActionInput = { type: "setPause", reason: "menu", paused: true };
const miss: ActionInput = { type: "guessWord", guess: "errado" };

const player = (state: GameState, id: PlayerId) =>
  state.players.find((p) => p.id === id)!;
const hand = (state: GameState, id: PlayerId) =>
  player(state, id).hand.map((h) => h.card);
const effect = (
  card: CardId,
  from: PlayerId,
  on: PlayerId,
  spent = false,
): ActiveEffect => ({ id: 1, card, from, on, sinceRound: 1, spent });

/** Nothing waits any more: a plain turn of `id`, with its clock running. */
function expectTurnOf(state: GameState, id: PlayerId) {
  expect(state.phase).toEqual({ kind: "turn" });
  expect(state.turn?.player).toBe(id);
  expect(state.countdown).toBeNull();
  expect(state.pauseReasons).toEqual([]);
  expect(state.turnTimer?.owner).toBe(id);
  expect(state.turnTimer?.endsAt).not.toBeNull();
}

describe("the turn", () => {
  it("away on their turn passes it and resets the streak", () => {
    const next = run(game({ ana: { streak: 2 } }), [1000, away("ana")]);
    expectTurnOf(next, "bruno");
    expect(next.turnTimer?.endsAt).toBe(61000);
    expect(player(next, "ana")).toMatchObject({ away: true, streak: 0 });
  });

  it("away on their turn under the menu starts the next clock stopped", () => {
    const next = run(game(), [500, menu], [1000, away("ana")]);
    expect(next.turnTimer).toMatchObject({ owner: "bruno", endsAt: null });
  });

  it("away off their turn changes nothing in the turn", () => {
    const state = game({ carla: { streak: 2 } });
    const next = run(state, [1000, away("carla")]);
    expect(next.turn).toEqual(state.turn);
    expect(next.turnTimer).toEqual(state.turnTimer);
    expect(player(next, "carla").streak).toBe(2);
  });

  it("a waiting Double is lost with the turn", () => {
    const next = run(
      game({ ana: { hand: [up("double")] } }),
      [500, play("double")],
      [1000, away("ana")],
    );
    expect(next.effects).toEqual([]);
    expect(hand(next, "ana")).toEqual([]);
    expect(next.events).toMatchObject([{ kind: "doubleEnded", scored: false }]);
  });

  it("turns and the next player skip them", () => {
    const state = run(game(), [1000, away("bruno")]);
    expect(hostView(state).nextPlayer).toBe("carla");
    expectTurnOf(run(state, [61000, pass]), "carla");
  });

  it("a carried streak stays frozen until their first turn back", () => {
    const state = run(
      game({ carla: { streak: 3, streakFrozen: true } }),
      [1000, away("carla")],
      [61000, pass],
      [122000, pass],
    );
    expect(state.turn?.player).toBe("davi");
    expect(player(state, "carla")).toMatchObject({
      streak: 3,
      streakFrozen: true,
    });
  });
});

describe("what they keep and what they can't do", () => {
  it("they keep their score, hand, hidden defenses and seat", () => {
    const state = game({
      bruno: { score: 7, hand: [up("curse"), toHeldCard("shield")] },
    });
    const next = run(state, [1000, away("bruno")]);
    expect(next.players.map((p) => p.id)).toEqual(ids);
    expect(player(next, "bruno")).toEqual({
      ...player(state, "bruno"),
      away: true,
    });
  });

  it("their rare cards keep counting down", () => {
    const next = run(
      game(
        { bruno: { hand: [up("toll")] } },
        {
          phase: { kind: "roundEnd", end: { kind: "nobody" } },
          turn: null,
        },
      ),
      [1000, away("bruno")],
      [2000, nextRound],
    );
    expect(player(next, "bruno").hand[0]?.roundsLeft).toBe(
      toHeldCard("toll").roundsLeft! - 1,
    );
    expect(player(next, "bruno").away).toBe(true);
  });

  it("they can still win", () => {
    const next = run(
      game({ bruno: { score: 9 } }),
      [1000, away("bruno")],
      [2000, { type: "endGame" }],
    );
    expect(next.phase).toEqual({ kind: "podium", winners: ["bruno"] });
  });

  it("while away they can't play Cut In or Pressure", () => {
    const state = game({ bruno: { hand: [up("cut-in"), up("pressure")] } });
    expect(hostView(state)).toMatchObject({
      cutIn: ["bruno"],
      pressure: ["bruno"],
    });
    const next = run(state, [1000, away("bruno")]);
    expect(hostView(next)).toMatchObject({ cutIn: [], pressure: [] });
    refused(next, play("cut-in", "bruno"));
    refused(next, play("pressure", "bruno"));
  });
});

describe("effects", () => {
  it.each(["block", "pressure", "curse"] as const)(
    "a %s on them waits until they come back",
    (card) => {
      const on = effect(card, "ana", "bruno");
      const state = run(
        game({}, { effects: [on] }),
        [1000, away("bruno")],
        [61000, pass],
        [70000, back("bruno")],
      );
      expect(state.turn?.player).toBe("carla");
      expect(state.effects).toEqual([on]);
    },
  );

  it("a Block that waited costs them their turn once they are back", () => {
    const state = run(
      game({}, { effects: [effect("block", "davi", "bruno")] }),
      [1000, away("bruno")],
      [2000, back("bruno")],
      [61000, pass],
    );
    expectTurnOf(state, "carla");
    expect(state.effects[0]?.spent).toBe(true);
  });

  it("a Pressure on the running turn is spent", () => {
    const state = run(
      game({ bruno: { hand: [up("pressure")] } }),
      [1000, play("pressure", "bruno")],
      [2000, target("ana")],
      [3000, away("ana")],
      [4000, back("ana")],
      [70000, pass],
      [140000, pass],
      [210000, pass],
    );
    expectTurnOf(state, "ana");
    expect(state.turnTimer?.durationMs).toBe(60000);
    expect(state.effects).toEqual([]);
  });

  it("their banned letter opens when their seat comes round", () => {
    const state = run(
      game({ ana: { hand: [up("banned-letter")] } }),
      [1000, play("banned-letter")],
      [2000, { type: "chooseLetter", letter: "A" }],
      [3000, away("ana")],
      [70000, pass],
      [140000, pass],
    );
    expect(state.turn?.player).toBe("davi");
    expect(state.round?.banned).toHaveLength(1);
    const round = run(state, [210000, pass]);
    expectTurnOf(round, "bruno");
    expect(round.round?.banned).toEqual([]);
  });

  it("a Toll they cast still pays them", () => {
    const state = run(
      game({}, { effects: [effect("toll", "carla", "ana")] }),
      [1000, away("carla")],
      [2000, { type: "guessWord", guess: "pão de queijo" }],
    );
    expect(state.phase.kind).toBe("roundEnd");
    expect(player(state, "carla").score).toBeGreaterThan(0);
    expect(player(state, "carla").score).toBe(player(state, "ana").score);
  });
});

describe("the round", () => {
  const nobody = { kind: "roundEnd", end: { kind: "nobody" } };

  it("ends with no winner when the last present player goes out", () => {
    const state = run(
      game({
        ana: { wrongGuesses: 1 },
        bruno: { out: true },
        carla: { out: true },
      }),
      [1000, away("davi")],
      [2000, miss],
    );
    expect(state.phase).toMatchObject(nobody);
  });

  it("ends with no winner when the last player in goes away", () => {
    const state = run(
      game({ bruno: { out: true }, carla: { out: true }, davi: { out: true } }),
      [1000, away("ana")],
    );
    expect(state.phase).toMatchObject(nobody);
    expect(state.turnTimer).toBeNull();
  });

  it("starts with the next present player, and the one after starts the next (owner decision 233)", () => {
    const ended = {
      phase: { kind: "roundEnd", end: { kind: "nobody" } },
      turn: null,
    } as const;
    // Ana started the last round, so it is Bruno's turn to start.
    const first = run(
      game({}, ended),
      [1000, away("bruno")],
      [2000, nextRound],
    );
    expect(first.round?.startingPlayer).toBe("carla");
    expectTurnOf(first, "carla");
    expect(player(first, "bruno").away).toBe(true);
    const second = run({ ...first, ...ended }, [3000, nextRound]);
    expectTurnOf(second, "davi");
  });
});

describe("open picks and countdowns end, with the card back to who played it", () => {
  // Every other case has the turn player in it, so their turn passes.
  const shield = { bruno: { hand: [up("shield")] } };
  const block = { ana: { hand: [up("block")] } };

  it("away while choosing a target, a position or a letter", () => {
    for (const card of ["block", "x-ray", "banned-letter"] as const) {
      const state = run(
        game({ ana: { hand: [up(card)] } }),
        [1000, play(card)],
        [2000, away("ana")],
      );
      expect(hand(state, "ana"), card).toEqual([card]);
      expectTurnOf(state, "bruno");
    }
  });

  it("the attacker away during the countdown", () => {
    const state = run(
      game({ ...block, ...shield }),
      [1000, play("block")],
      [2000, target("bruno")],
      [3000, away("ana")],
    );
    expect(hand(state, "ana")).toEqual(["block"]);
    expect(hand(state, "bruno")).toEqual(["shield"]);
    expect(state.effects).toEqual([]);
    expectTurnOf(state, "bruno");
  });

  it("the target away during the countdown, a rare card with its rounds", () => {
    const toll = { ...up("toll"), roundsLeft: 1 };
    const state = run(
      game({ ana: { hand: [toll] }, ...shield }),
      [1000, play("toll")],
      [2000, target("bruno")],
      [3000, away("bruno")],
    );
    expect(player(state, "ana").hand).toEqual([toll]);
    expectTurnOf(state, "ana");
    // The clock stood still from the countdown's start.
    expect(timeLeft(state.turnTimer!, 3000)).toBe(58000);
  });

  it("the deflector away during their pick", () => {
    const state = run(
      game({ ...block, bruno: { hand: [up("deflect")] } }),
      [1000, play("block")],
      [2000, target("bruno")],
      [3000, defend("deflect")],
      [4000, away("bruno")],
    );
    expect(hand(state, "ana")).toEqual(["block"]);
    expect(hand(state, "bruno")).toEqual([]);
    expectTurnOf(state, "ana");
  });

  /** Ana's Block, deflected by Bruno to Carla and by her to Davi. */
  const twice = () =>
    run(
      game({
        ...block,
        bruno: { hand: [up("deflect")] },
        carla: { hand: [up("deflect")] },
        davi: { hand: [up("shield")] },
      }),
      [1000, play("block")],
      [2000, target("bruno")],
      [3000, defend("deflect")],
      [4000, redirect("carla")],
      [5000, defend("deflect")],
      [6000, redirect("davi")],
    );

  it.each(["ana", "carla", "davi"])(
    "%s, caster, last deflector or target, away after two deflects",
    (id) => {
      const state = run(twice(), [7000, away(id)]);
      expect(hand(state, "ana")).toEqual(["block"]);
      expect(state.effects).toEqual([]);
      expectTurnOf(state, id === "ana" ? "bruno" : "ana");
    },
  );

  it("an earlier deflector away leaves the attack going (owner decision 234)", () => {
    const before = twice();
    const state = run(before, [7000, away("bruno")]);
    expect(state.phase).toEqual(before.phase);
    expect(state.countdown).toEqual(before.countdown);
  });

  /** Bruno's Pressure on ana's turn, on Carla and her Shield. */
  const pressure = () =>
    run(
      game({
        bruno: { hand: [up("pressure")] },
        carla: { hand: [up("shield")] },
      }),
      [1000, play("pressure", "bruno")],
    );

  it.each([
    ["ana", "bruno"],
    ["bruno", "ana"],
  ])("someone else's Pressure being aimed, %s away", (id, turn) => {
    const state = run(pressure(), [2000, away(id)]);
    expect(hand(state, "bruno")).toEqual(["pressure"]);
    expectTurnOf(state, turn);
  });

  it.each([
    ["ana", "bruno"],
    ["bruno", "ana"],
    ["carla", "ana"],
  ])("someone else's Pressure being defended, %s away", (id, turn) => {
    const state = run(pressure(), [2000, target("carla")], [3000, away(id)]);
    expect(hand(state, "bruno")).toEqual(["pressure"]);
    expectTurnOf(state, turn);
  });

  it.each([
    ["ana", "bruno"],
    ["bruno", "ana"],
  ])("a Card Steal pick, %s away", (id, turn) => {
    const state = run(
      game({
        ana: { hand: [up("card-steal")] },
        bruno: { hand: [up("curse")] },
      }),
      [1000, play("card-steal")],
      [2000, target("bruno")],
      [3000, away(id)],
    );
    expect(hand(state, "ana")).toEqual(["card-steal"]);
    expect(hand(state, "bruno")).toEqual(["curse"]);
    expect(state.effects).toEqual([]);
    expectTurnOf(state, turn);
  });

  it.each([
    ["ana", "bruno"],
    ["bruno", "ana"],
    ["carla", "ana"],
  ])("a deflected Card Steal's pick, %s away", (id, turn) => {
    const state = run(
      game({
        ana: { hand: [up("card-steal")] },
        bruno: { hand: [up("deflect"), up("card-steal")] },
        carla: { hand: [up("curse")] },
      }),
      [1000, play("card-steal")],
      [2000, target("bruno")],
      [3000, defend("deflect")],
      [4000, redirect("carla")],
    );
    expect(state.phase).toMatchObject({
      kind: "choosingSteal",
      play: { player: "bruno" },
    });
    const next = run(state, [5000, away(id)]);
    expect(hand(next, "ana")).toEqual(["card-steal"]);
    expect(hand(next, "bruno")).toEqual(["card-steal"]);
    expect(hand(next, "carla")).toEqual(["curse"]);
    expect(next.effects).toEqual([]);
    expectTurnOf(next, turn);
  });

  it("away in the pause after a miss passes the turn, and Second Chance stays", () => {
    const state = run(game({ ana: { hand: [up("second-chance")] } }), [
      1000,
      miss,
    ]);
    expect(state.phase.kind).toBe("afterMiss");
    const next = run(state, [2000, away("ana")]);
    expect(hand(next, "ana")).toEqual(["second-chance"]);
    expect(player(next, "ana").wrongGuesses).toBe(1);
    expectTurnOf(next, "bruno");
  });

  it("someone not involved going away or coming back only closes Cancelar", () => {
    const picking = run(game(block), [1000, play("block")]);
    expect(pickCancel(hostView(picking), 2000).usable).toBe(true);
    const gone = run(picking, [2000, away("carla")]);
    expect(gone.phase).toEqual(picking.phase);
    expect(gone.turnTimer).toEqual(picking.turnTimer);
    expect(pickCancel(hostView(gone), 2000).usable).toBe(false);

    const again = run(game(block), [500, away("carla")], [1000, play("block")]);
    expect(pickCancel(hostView(again), 2000).usable).toBe(true);
    const returned = run(again, [2000, back("carla")]);
    expect(returned.phase).toEqual(again.phase);
    expect(pickCancel(hostView(returned), 2000).usable).toBe(false);
  });

  it("open details of an attack that ends close, and the clock runs", () => {
    const state = run(
      game({ ...block, ...shield }),
      [1000, play("block")],
      [2000, target("bruno")],
      [3000, { type: "openCardDetails", details: { kind: "attack" } }],
      [4000, away("bruno")],
    );
    expect(state.cardDetails).toBeNull();
    expectTurnOf(state, "ana");
  });
});

describe("a pick whose only valid target goes away", () => {
  it("a Block goes back to its player, whose turn goes on (owner decision 234)", () => {
    const state = run(
      game(
        { ana: { hand: [up("block")] } },
        {
          effects: [
            effect("block", "ana", "carla"),
            effect("block", "ana", "davi"),
          ],
        },
      ),
      [1000, play("block")],
    );
    expect(hostView(state).targets).toEqual(["bruno"]);
    const next = run(state, [2000, away("bruno")]);
    expect(hand(next, "ana")).toEqual(["block"]);
    expectTurnOf(next, "ana");
  });

  it("a Deflect falls back on the attacker (owner decision 99)", () => {
    const state = run(
      game({
        ana: { hand: [up("toll")] },
        bruno: { hand: [up("deflect")] },
        davi: { out: true },
      }),
      [1000, play("toll")],
      [2000, target("bruno")],
      [3000, defend("deflect")],
    );
    expect(hostView(state).targets).toEqual(["ana", "carla"]);
    const next = run(state, [4000, away("carla")]);
    expect(next.effects).toMatchObject([
      { card: "toll", from: "bruno", on: "ana" },
    ]);
    expect(hand(next, "ana")).toEqual([]);
    expectTurnOf(next, "ana");
  });

  it("a Deflect that can't fall back gives the card back to its player", () => {
    const blocked = [
      effect("block", "carla", "ana"),
      effect("block", "carla", "davi"),
    ];
    const state = run(
      game(
        {
          ana: { hand: [up("block")] },
          bruno: { hand: [up("deflect")] },
        },
        { effects: blocked },
      ),
      [1000, play("block")],
      [2000, target("bruno")],
      [3000, defend("deflect")],
    );
    expect(hostView(state).targets).toEqual(["carla"]);
    const next = run(state, [4000, away("carla")]);
    expect(hand(next, "ana")).toEqual(["block"]);
    expect(next.effects).toEqual(blocked);
    expectTurnOf(next, "ana");
  });
});

describe("when away and back are refused", () => {
  const gone = { carla: { away: true } };

  it.each([
    ["the podium", { kind: "podium", winners: ["ana"] }],
    ["the lobby", { kind: "lobby" }],
    ["a Cut In guess", { kind: "cutInGuess", player: "bruno" }],
  ] as const)("both in %s", (_, phase) => {
    const state = game(gone, { phase: phase as GameState["phase"] });
    refused(state, away("bruno"));
    refused(state, back("carla"));
  });

  it("away twice, back while present, and an unknown player", () => {
    const state = game(gone);
    refused(state, away("carla"));
    refused(state, back("bruno"));
    refused(state, away("zé"));
    refused(state, back("zé"));
  });

  it.each([
    ["full-hand choice", [up("block"), up("curse"), up("double")]],
    ["shown streak card", []],
  ])("away while their own %s waits", (_, cards) => {
    const state = game(
      { ana: { hand: cards } },
      {
        pendingCards: [
          { id: 1, player: "ana", card: "x-ray", source: "streak" },
        ],
        pauseReasons: ["incomingCard"],
      },
    );
    refused(state, away("ana"));
    // Another player's waiting card stops nobody.
    const next = run(state, [1000, away("bruno")]);
    expect(next.pendingCards).toEqual(state.pendingCards);
  });

  it("away while their last-place card is shown", () => {
    const state = game(
      {},
      {
        phase: { kind: "roundEnd", end: { kind: "nobody" } },
        turn: null,
        heldBack: [
          { kind: "lastPlaceCards", players: ["bruno"] },
          { kind: "shopOrRoundStart" },
        ],
      },
    );
    refused(state, away("bruno"));
    expect(player(run(state, [1000, away("ana")]), "ana").away).toBe(true);
  });

  it("both in the shop, until awayInShop answers", () => {
    const state = game(gone, {
      phase: { kind: "shop", order: ids, index: 0, option: null },
      turn: null,
    });
    refused(state, away("bruno"));
    refused(state, back("carla"));
  });

  it("two present players refuse a third away and a removal, but not of an away player", () => {
    const state = game({ carla: { away: true }, davi: { away: true } });
    for (const id of ["ana", "bruno"]) {
      refused(state, away(id));
      refused(state, { type: "playerLeaves", player: id });
    }
    const next = run(state, [1000, { type: "playerLeaves", player: "davi" }]);
    expect(next.players.map((p) => p.id)).toEqual(["ana", "bruno", "carla"]);
  });

  it("away players count toward the maximum of 8", () => {
    const eight = Array.from({ length: 8 }, (_, i) => makePlayer(`p${i}`));
    const state = run(
      game(
        {},
        {
          players: eight,
          phase: { kind: "roundEnd", end: { kind: "nobody" } },
          turn: null,
        },
      ),
      [1000, away("p7")],
    );
    refused(state, { type: "playerJoins", name: "nona" });
  });
});

describe("coming back", () => {
  it("they play when the turn reaches their seat", () => {
    const state = run(
      game(),
      [1000, away("bruno")],
      [2000, back("bruno")],
      [61000, pass],
    );
    expectTurnOf(state, "bruno");
    expect("away" in player(state, "bruno")).toBe(false);
  });

  it("out this round, they stay out and play the next", () => {
    const state = run(
      game({ bruno: { out: true } }),
      [1000, away("bruno")],
      [2000, back("bruno")],
      [61000, pass],
    );
    expect(player(state, "bruno").out).toBe(true);
    expectTurnOf(state, "carla");
    const next = run(
      {
        ...state,
        phase: { kind: "roundEnd", end: { kind: "nobody" } },
        turn: null,
      },
      [70000, nextRound],
    );
    expectTurnOf(next, "bruno");
  });

  it("back to the lobby and a new game start everyone present", () => {
    const state = game(
      { bruno: { away: true } },
      { phase: { kind: "podium", winners: ["ana"] }, turn: null },
    );
    const next = run(state, [1000, { type: "backToLobby" }]);
    expect(next.players.some((p) => p.away)).toBe(false);
  });
});

it("the same actions with the same values give the same game", () => {
  const steps: Step[] = [
    [1000, play("block")],
    [2000, target("bruno")],
    [3000, away("bruno")],
    [4000, away("ana")],
    [5000, back("bruno")],
    [70000, pass],
    [71000, back("ana")],
    [72000, { type: "callLetter", letter: "Q" }],
  ];
  const start = game(
    { ana: { hand: [up("block")] }, bruno: { hand: [up("shield")] } },
    { round: makeRound(), settings: { ...sampleSettings } },
  );
  expect(run(start, ...steps)).toEqual(run(start, ...steps));
});
