import { describe, expect, it } from "vitest";
import {
  cardWait,
  makePlayer,
  makeRound,
  makeState,
  revealWait,
  sampleSettings,
} from "../../fixtures";
import { canPlayCard } from "../actions/playCard";
import { config } from "../config";
import { toHeldCard } from "../hand";
import { createRng, pick } from "../rng";
import { reduce } from "../reduce";
import { startTimer, timeLeft } from "../timer";
import type {
  Action,
  ActionInput,
  ActiveEffect,
  CardId,
  GameState,
  PlayerId,
} from "../types";
import { hostView, isHeldCard, publicView } from "../view";

// Pressure on any turn mixed with the other cards, through `reduce` only.
// Ana's 60 s turn timer started at 0 and plays are at 15000: 45 s left. The
// word is "pão de queijo". Expected values come from cards.md, rules.md,
// screens.md (Player leaves) and docs/plans/card-pressure-anytime.md.

const T = 15000;
const longWait = cardWait("letThrough");
const sentBack = cardWait("reversed", "hit");

const act = (state: GameState, action: ActionInput, now = T) =>
  reduce(state, { ...action, now, seed: 1 } as Action);

type Hands = Partial<Record<PlayerId, CardId[]>>;

/** Defenses are dealt face down, as in the game. */
function table(
  hands: Hands = { bruno: ["pressure"] },
  players: PlayerId[] = ["ana", "bruno", "carla"],
  overrides: Partial<GameState> = {},
): GameState {
  return startTimer(
    makeState({
      players: players.map((id) =>
        makePlayer(id, { hand: (hands[id] ?? []).map(toHeldCard) }),
      ),
      nextId: 100,
      ...overrides,
    }),
    "turnTimer",
    { kind: "turn", owner: "ana", durationMs: 60000 },
    0,
  );
}

const effect = (card: CardId, from: PlayerId, on: PlayerId): ActiveEffect => ({
  id: 1,
  card,
  from,
  on,
  sinceRound: 1,
  spent: false,
});

const play = (s: GameState, player: PlayerId, card: CardId, now = T) =>
  act(s, { type: "playCard", player, card }, now);
const choose = (s: GameState, target: PlayerId, now = T) =>
  act(s, { type: "chooseTarget", target }, now);
const press = (
  s: GameState,
  target: PlayerId,
  player: PlayerId = "bruno",
  now = T,
) => choose(play(s, player, "pressure", now), target, now);
const defend = (s: GameState, card: CardId, now = T) =>
  act(s, { type: "playDefense", card } as ActionInput, now);
const redirect = (s: GameState, target: PlayerId, now = T) =>
  act(s, { type: "chooseRedirectTarget", target }, now);
const letThrough = (s: GameState, now = T) =>
  act(s, { type: "letAttackThrough" }, now);
const call = (s: GameState, letter: string, now = T) =>
  act(s, { type: "callLetter", letter } as ActionInput, now);
const judge = (s: GameState, correct: boolean, now = T) =>
  act(s, { type: "judgeGuess", correct }, now);
const leave = (s: GameState, player: PlayerId, now = T) =>
  act(s, { type: "playerLeaves", player }, now);
const pass = (s: GameState) =>
  act(s, { type: "passTurn" }, s.turnTimer?.endsAt ?? 0);

const left = (s: GameState, now = T) => timeLeft(s.turnTimer!, now);
const turnOf = (s: GameState) => [s.turn?.player, s.turnTimer?.durationMs];
const player = (s: GameState, id: PlayerId) =>
  s.players.find((p) => p.id === id)!;
const cards = (s: GameState, id: PlayerId) =>
  player(s, id).hand.map((h) => h.card);
const marked = (s: GameState) =>
  publicView(s).players.flatMap((p) => (p.pressured ? [p.id] : []));
const pressures = (s: GameState) =>
  s.effects
    .filter((e) => e.card === "pressure")
    .map(({ from, on, spent }) => ({ from, on, spent }));

describe("Pressure hitting a turn with other cards in it", () => {
  it("ana's waiting Doubles survive it and double her next letter", () => {
    const doubled = play(
      table({ ana: ["double"], bruno: ["pressure"] }),
      "ana",
      "double",
    );
    const hit = press(doubled, "ana");
    // "O" shows 2 times: pão and queijo. "ã" isn't an O.
    const s = call(hit, "O", T + 1000);
    expect(player(s, "ana").score).toBe(4);
    expect(left(s, T + 1000)).toBe(5000);
    expect(marked(s)).toEqual(["ana"]);
  });

  it("ana's All or Nothing survives it: her guess still scores triple", () => {
    const lettered = call(
      table({ ana: ["all-or-nothing"], bruno: ["pressure"] }),
      "P",
    );
    const bet = play(lettered, "ana", "all-or-nothing");
    const won = judge(press(bet, "ana"), true, T + 1000);
    // 11 letters, 1 shown: 1 + 2 * 10 * 3.
    expect(player(won, "ana").score).toBe(61);
  });

  it("a cursed ana's letter scores nothing and lifts the curse, but she stays under Pressure", () => {
    const s = call(
      press(
        table(undefined, undefined, {
          effects: [effect("curse", "carla", "ana")],
        }),
        "ana",
      ),
      "P",
      T + 2000,
    );
    expect(player(s, "ana").score).toBe(0);
    expect(s.effects.map((e) => e.card)).toEqual(["pressure"]);
    expect(left(s, T + 2000)).toBe(5000);
  });

  it("playing Extra Life under Pressure gives no time back", () => {
    const hit = press(
      table({ ana: ["extra-life"], bruno: ["pressure"] }),
      "ana",
    );
    const s = play(hit, "ana", "extra-life", T + 2000);
    expect(publicView(s).players[0]?.maxWrongGuesses).toBe(3);
    expect(s.turnTimer?.endsAt).toBe(T + 5000 + cardWait("hit", "extraLife"));
  });

  it("ana aiming her own Pressure under Pressure stops what is left of her 5 seconds", () => {
    const hit = press(table({ ana: ["pressure"], bruno: ["pressure"] }), "ana");
    const aimed = play(hit, "ana", "pressure", T + 2000);
    const s = choose(aimed, "bruno", T + 20000);
    expect(s.turnTimer?.endsAt).toBe(T + 20000 + 3000 + cardWait("hit", "hit"));
    expect(turnOf(pass(s))).toEqual(["bruno", 5000]);
  });

  it("a letter called at zero under Pressure gives back 5 seconds, not 10", () => {
    const s = call(press(table(), "ana"), "A", T + 9000);
    expect(s.turnTimer?.endsAt).toBe(T + 9000 + 5000);
  });

  it("one let through at zero leaves zero, so the host can pass at once", () => {
    const attacked = press(
      table({ ana: ["shield"], bruno: ["pressure"] }),
      "ana",
      "bruno",
      60000,
    );
    const s = letThrough(attacked, 61000);
    expect(left(s, 61000)).toBe(0);
    expect(act(s, { type: "passTurn" }, 61000).turn?.player).toBe("bruno");
  });

  it("at zero, bruno can still press carla before the host passes", () => {
    const s = press(table(), "carla", "bruno", 70000);
    expect(left(s, 70000)).toBe(0);
    const bruno = act(s, { type: "passTurn" }, 70000);
    expect(turnOf(bruno)).toEqual(["bruno", 60000]);
    expect(turnOf(pass(bruno))).toEqual(["carla", 5000]);
  });
});

describe("Pressure and Cut In", () => {
  const hands: Hands = { bruno: ["pressure"], carla: ["cut-in"] };

  it("a missed Cut In under Pressure gives ana back the time she had, not 5 seconds", () => {
    const cut = play(press(table(hands), "ana"), "carla", "cut-in", T + 2000);
    const s = judge(cut, false, T + 30000);
    expect(s.turn?.player).toBe("ana");
    expect(s.turnTimer?.endsAt).toBe(T + 30000 + 3000 + cardWait("hit"));
    expect(marked(s)).toEqual(["ana"]);
  });

  it("bruno can press ana after missing his own Cut In", () => {
    const s = judge(
      play(table({ bruno: ["cut-in", "pressure"] }), "bruno", "cut-in"),
      false,
      T + 9000,
    );
    const hit = press(s, "ana", "bruno", T + 9000);
    expect(hit.turnTimer?.endsAt).toBe(T + 9000 + cardWait("hit") + 5000);
  });

  it("a Cut In miss that puts bruno out takes his Pressure away from this round", () => {
    const start = table({ bruno: ["cut-in", "pressure"] });
    player(start, "bruno").wrongGuesses = 1;
    const s = judge(play(start, "bruno", "cut-in"), false, T + 1000);
    expect(player(s, "bruno").out).toBe(true);
    expect(play(s, "bruno", "pressure", T + 1000)).toBe(s);
    expect(cards(s, "bruno")).toEqual(["pressure"]);
    expect(s.turnTimer?.endsAt).toBe(T + 1000 + 45000);
  });

  it("the round won by a Cut In keeps carla's waiting Pressure for her own turn", () => {
    const cut = play(
      press(table({ bruno: ["pressure"], carla: ["cut-in"] }), "carla"),
      "carla",
      "cut-in",
    );
    const ended = judge(cut, true);
    expect(ended.phase.kind).toBe("roundEnd");
    expect(marked(ended)).toEqual(["carla"]);
    expect(ended.pauseReasons).toEqual([]);
  });
});

describe("Pressure changing hands", () => {
  it("ana steals bruno's Pressure and plays it on him in the same turn", () => {
    const robbing = choose(
      play(
        table({ ana: ["card-steal"], bruno: ["pressure", "curse"] }),
        "ana",
        "card-steal",
      ),
      "bruno",
    );
    expect(robbing.phase.kind).toBe("choosingSteal");
    expect(play(robbing, "bruno", "pressure")).toBe(robbing);
    const stolen = act(robbing, {
      type: "chooseSteal",
      from: "bruno",
      card: "pressure",
    });
    expect(canPlayCard(stolen, "bruno", "pressure")).toBe(false);
    const s = press(stolen, "bruno", "ana");
    expect(turnOf(pass(s))).toEqual(["bruno", 5000]);
  });

  it("ana captures bruno's Pressure with a full hand and plays it back at him", () => {
    const captured = defend(
      press(
        table({ ana: ["capture", "block", "curse"], bruno: ["pressure"] }),
        "ana",
      ),
      "capture",
      T + 3000,
    );
    expect(cards(captured, "ana")).toEqual(["block", "curse", "pressure"]);
    expect(captured.pendingCards).toEqual([]);
    const s = press(captured, "bruno", "ana", T + 3000);
    expect(s.turnTimer?.endsAt).toBe(T + 3000 + cardWait("hit") + 45000);
    expect(cards(s, "ana")).toEqual(["block", "curse"]);
    expect(turnOf(pass(s))).toEqual(["bruno", 5000]);
  });

  it("captured by a player who already holds Pressure, the card is discarded", () => {
    const s = defend(
      press(
        table({ ana: ["capture", "pressure"], bruno: ["pressure"] }),
        "ana",
      ),
      "capture",
    );
    expect(s.players.map((p) => cards(s, p.id))).toEqual([
      ["pressure"],
      [],
      [],
    ]);
  });

  it("captured by carla while she is out, it waits for the next round to be played", () => {
    const start = table({ bruno: ["pressure"], carla: ["capture"] });
    player(start, "carla").out = true;
    const s = defend(press(start, "carla"), "capture");
    expect(cards(s, "carla")).toEqual(["pressure"]);
    expect(play(s, "carla", "pressure")).toBe(s);
  });
});

describe("chains of an out-of-turn Pressure", () => {
  it("deflected onto ana, who reverses it: it goes to the player who deflected", () => {
    const onAna = redirect(
      defend(
        press(
          table({
            ana: ["reverse"],
            bruno: ["pressure"],
            carla: ["deflect"],
          }),
          "carla",
        ),
        "deflect",
        T + 2000,
      ),
      "ana",
      T + 8000,
    );
    expect(left(onAna, T + 12000)).toBe(45000);
    const s = defend(onAna, "reverse", T + 12000);
    expect(pressures(s)).toEqual([{ from: "ana", on: "carla", spent: false }]);
    expect(s.turnTimer?.endsAt).toBe(T + 12000 + sentBack + 45000);
    const bruno = pass(s);
    expect(turnOf(bruno)).toEqual(["bruno", 60000]);
    expect(turnOf(pass(bruno))).toEqual(["carla", 5000]);
  });

  it("deflected by ana to carla, who reverses it: ana drops to 5 seconds after the scene", () => {
    const s = defend(
      redirect(
        defend(
          press(
            table({
              ana: ["deflect"],
              bruno: ["pressure"],
              carla: ["reverse"],
            }),
            "ana",
          ),
          "deflect",
        ),
        "carla",
      ),
      "reverse",
    );
    expect(pressures(s)).toEqual([{ from: "carla", on: "ana", spent: true }]);
    expect(s.turnTimer?.endsAt).toBe(T + sentBack + 5000);
  });

  it("deflected onto ana, who has a defense and lets it through: the long wait", () => {
    const onAna = redirect(
      defend(
        press(
          table({ ana: ["shield"], bruno: ["pressure"], carla: ["deflect"] }),
          "carla",
        ),
        "deflect",
      ),
      "ana",
    );
    const s = letThrough(onAna);
    expect(s.turnTimer?.endsAt).toBe(T + longWait + 5000);
    expect(cards(s, "ana")).toEqual(["shield"]);
  });

  it("reversed four times between ana and bruno, it lands on ana", () => {
    const hands: Hands = {
      ana: ["reverse", "reverse"],
      bruno: ["pressure", "reverse", "reverse"],
    };
    let s = press(table(hands), "ana");
    for (let i = 0; i < 4; i++) s = defend(s, "reverse", T + i * 1000);
    expect(s.phase.kind).toBe("turn");
    expect(pressures(s)).toEqual([{ from: "bruno", on: "ana", spent: true }]);
    expect(s.players.flatMap((p) => p.hand)).toEqual([]);
    expect(s.turnTimer?.endsAt).toBe(T + 3000 + sentBack + 5000);
  });

  it("an out player can deflect it onto ana", () => {
    const start = table({ bruno: ["pressure"], carla: ["deflect"] });
    player(start, "carla").out = true;
    const s = redirect(defend(press(start, "carla"), "deflect"), "ana");
    expect(turnOf(s)).toEqual(["ana", 5000]);
  });
});

describe("the wait under the scene, interrupted", () => {
  const at = T + 1000;
  const back = T + 20000;

  // Each one stops ana's timer during the wait, then lets it run at `back`.
  it.each<[string, CardId[], Hands, (s: GameState) => GameState]>([
    [
      "a missed Cut In",
      [],
      { carla: ["cut-in"] },
      (s) => judge(play(s, "carla", "cut-in", at), false, back),
    ],
    [
      "a miss and Second Chance",
      ["second-chance"],
      {},
      (s) => play(call(s, "Z", at), "ana", "second-chance", back),
    ],
    [
      "card details",
      [],
      {},
      (s) =>
        act(
          act(
            s,
            { type: "openCardDetails", details: { owner: "ana", index: 0 } },
            at,
          ),
          { type: "closeCardDetails" },
          back,
        ),
    ],
    [
      "her own attack, shielded",
      ["block"],
      { carla: ["shield"] },
      (s) =>
        defend(
          choose(play(s, "ana", "block", at), "carla", at),
          "shield",
          back,
        ),
    ],
    [
      "another Pressure, on carla",
      [],
      { carla: ["shield"], dora: ["pressure"] },
      (s) => defend(press(s, "carla", "dora", at), "shield", back),
    ],
  ])("%s ends it, with 5 seconds left", (_, ana, others, interrupt) => {
    const hit = letThrough(
      press(
        table({ ana: ["shield", ...ana], bruno: ["pressure"], ...others }, [
          "ana",
          "bruno",
          "carla",
          "dora",
        ]),
        "ana",
      ),
    );
    expect(hit.turnTimer?.endsAt).toBe(T + longWait + 5000);
    const s = interrupt(hit);
    expect(turnOf(s)).toEqual(["ana", 5000]);
    expect(s.pauseReasons).toEqual([]);
    expect(left(s, back)).toBe(5000);
  });

  it("a wrong letter during it passes the turn, with a normal timer", () => {
    const hit = letThrough(
      press(table({ ana: ["shield"], bruno: ["pressure"] }), "ana"),
    );
    const s = call(hit, "Z", at);
    expect(turnOf(s)).toEqual(["bruno", 60000]);
    expect(s.turnTimer?.endsAt).toBe(at + 60000);
    expect(marked(s)).toEqual([]);
  });

  it("a letter during it that fills the hand keeps 5 seconds through the choice", () => {
    const start = table(
      { ana: ["shield", "block", "curse"], bruno: ["pressure"] },
      undefined,
      { round: makeRound({ prizePosition: 0 }) },
    );
    const waiting = call(letThrough(press(start, "ana")), "P", at);
    expect(waiting.pendingCards).toHaveLength(1);
    const s = act(
      waiting,
      {
        type: "resolveIncomingCard",
        pending: waiting.pendingCards[0]!.id,
        discard: 1,
      },
      back,
    );
    expect(s.turnTimer?.endsAt).toBe(
      back + 5000 + config.choiceWaitSeconds.keep * 1000,
    );
    expect(player(s, "ana").hand).toHaveLength(3);
  });
});

describe("Pressure and Block", () => {
  it("ana hit on her turn and blocked after it loses a turn, then plays a normal one", () => {
    const hit = press(
      table(undefined, undefined, {
        effects: [effect("block", "carla", "ana")],
      }),
      "ana",
    );
    const bruno = pass(hit);
    const again = pass(pass(bruno));
    expect(turnOf(again)).toEqual(["bruno", 60000]);
    expect(marked(again)).toEqual([]);
    expect(turnOf(pass(pass(again)))).toEqual(["ana", 60000]);
  });

  it("carla, blocked and pressed with everyone else out, loses a turn and plays 5 seconds", () => {
    const start = table(undefined, undefined, {
      effects: [effect("block", "ana", "carla")],
    });
    player(start, "ana").wrongGuesses = 1;
    player(start, "bruno").wrongGuesses = 1;
    const bruno = judge(press(start, "carla"), false);
    expect(turnOf(bruno)).toEqual(["bruno", 60000]);
    const s = judge(bruno, false);
    expect(s.players.map((p) => p.out)).toEqual([true, true, false]);
    expect(turnOf(s)).toEqual(["carla", 5000]);
  });

  it("the last player in, hit on her own turn, has a normal turn after passing", () => {
    const start = table();
    player(start, "carla").out = true;
    player(start, "bruno").wrongGuesses = 1;
    const bruno = pass(press(start, "carla"));
    const ana = judge(bruno, false);
    expect(turnOf(ana)).toEqual(["ana", 60000]);
    expect(turnOf(pass(ana))).toEqual(["ana", 60000]);
    expect(marked(pass(ana))).toEqual(["carla"]);
  });
});

describe("leaving around a Pressure, three players down to two", () => {
  it("ana leaves while bruno attacks carla: his Pressure is back and he can press carla again", () => {
    const s = leave(
      press(table({ bruno: ["pressure"], carla: ["shield"] }), "carla"),
      "ana",
      T + 1000,
    );
    expect(turnOf(s)).toEqual(["bruno", 60000]);
    expect(cards(s, "bruno")).toEqual(["pressure"]);
    const again = letThrough(press(s, "carla", "bruno", T + 2000), T + 3000);
    expect(turnOf(pass(again))).toEqual(["carla", 5000]);
  });

  it("carla leaves during ana's Deflect pick: it falls back on bruno and ana keeps her time", () => {
    const picking = defend(
      press(table({ ana: ["deflect"], bruno: ["pressure"] }), "ana"),
      "deflect",
    );
    const s = leave(picking, "carla", T + 6000);
    expect(pressures(s)).toEqual([{ from: "ana", on: "bruno", spent: false }]);
    expect(s.turnTimer?.endsAt).toBe(T + 6000 + cardWait("hit") + 45000);
    expect(turnOf(pass(s))).toEqual(["bruno", 5000]);
  });

  it("and when bruno has a Shield he gets his own countdown, with ana's time still stopped", () => {
    const picking = defend(
      press(table({ ana: ["deflect"], bruno: ["pressure", "shield"] }), "ana"),
      "deflect",
    );
    const s = leave(picking, "carla", T + 6000);
    expect(s.phase).toMatchObject({
      kind: "reaction",
      attack: { target: "bruno" },
    });
    expect(s.countdown?.endsAt).toBe(T + 11000 + revealWait());
    expect(left(s, T + 10000)).toBe(45000);
    const shielded = defend(s, "shield", T + 10000);
    expect(shielded.turnTimer?.endsAt).toBe(
      T + 10000 + cardWait("shield") + 45000,
    );
    expect(marked(shielded)).toEqual([]);
  });

  it("bruno's full hand is full again when the card comes back", () => {
    const s = leave(
      press(
        table({ bruno: ["pressure", "block", "curse"], carla: ["shield"] }),
        "carla",
      ),
      "carla",
    );
    expect(cards(s, "bruno")).toEqual(["block", "curse", "pressure"]);
    expect(s.pendingCards).toEqual([]);
    expect(left(s)).toBe(45000);
  });

  it("once whoever pressed ana leaves, carla can press her again without adding time", () => {
    const hit = press(
      table({ bruno: ["pressure"], carla: ["pressure"] }, [
        "ana",
        "bruno",
        "carla",
      ]),
      "ana",
    );
    const s = press(leave(hit, "bruno", T + 1000), "ana", "carla", T + 2000);
    expect(s.turnTimer?.endsAt).toBe(T + 5000 + cardWait("hit", "hit"));
    expect(marked(s)).toEqual(["ana"]);
  });

  it.each<[PlayerId, PlayerId[]]>([
    ["bruno", ["dora"]],
    ["carla", []],
  ])(
    "bruno's Pressure, deflected by carla onto dora: after %s leaves, %j are under it",
    (leaver, under) => {
      const sent = redirect(
        defend(
          press(
            table({ bruno: ["pressure"], carla: ["deflect"] }, [
              "ana",
              "bruno",
              "carla",
              "dora",
            ]),
            "carla",
          ),
          "deflect",
        ),
        "dora",
      );
      // Owner decision 68: only the deflector leaving ends it.
      expect(marked(leave(sent, leaver))).toEqual(under);
    },
  );

  it("with two players nobody can leave an open pick or countdown", () => {
    const aimed = play(table(undefined, ["ana", "bruno"]), "bruno", "pressure");
    expect(leave(aimed, "ana")).toBe(aimed);
    const attacked = press(
      table({ ana: ["shield"], bruno: ["pressure"] }, ["ana", "bruno"]),
      "ana",
    );
    expect(leave(attacked, "bruno")).toBe(attacked);
  });
});

describe("Pressure across rounds and games", () => {
  it("the player who starts the next round under Pressure has 5 seconds from its start", () => {
    const ended = judge(
      press(table({ carla: ["pressure"] }), "bruno", "carla"),
      true,
    );
    const s = act(
      act(ended, { type: "nextRound" }, T + 5000),
      { type: "closeLastPlaceCards" },
      T + 6000,
    );
    expect(turnOf(s)).toEqual(["bruno", 5000]);
    expect(s.turnTimer?.endsAt).toBe(T + 6000 + 5000);
  });

  it.each<[string, GameState]>([
    ["pick", play(table(), "bruno", "pressure")],
    [
      "countdown",
      press(table({ ana: ["shield"], bruno: ["pressure"] }), "ana"),
    ],
  ])(
    "a game ended during bruno's %s leaves no stopped timer in the next one",
    (_, s) => {
      const again = act(act(s, { type: "endGame" }), { type: "playAgain" });
      expect(again.pauseReasons).toEqual(["manual"]);
      const on = act(
        again,
        { type: "setPause", reason: "manual", paused: false },
        T + 1000,
      );
      expect(on.countdown).toBeNull();
      expect(on.turnTimer?.endsAt).toBe(T + 1000 + 60000);
    },
  );
});

// Random games, with Pressure in most hands, checked after every action.

const deck: CardId[] = [
  "pressure",
  "pressure",
  "pressure",
  "shield",
  "reverse",
  "deflect",
  "capture",
  "cut-in",
  "double",
  "block",
  "curse",
  "extra-life",
  "second-chance",
  "card-steal",
];
const defenseIds: CardId[] = ["shield", "reverse", "deflect", "capture"];
const isDefense = (card: CardId) => defenseIds.includes(card);

function deal(seed: number): GameState {
  const rng = createRng(seed, "deal");
  const ids = ["ana", "bruno", "carla", "dora"].slice(0, 2 + (seed % 3));
  const hands: Hands = {};
  for (const id of ids) {
    const hand: CardId[] = [];
    while (hand.length < 3) {
      const card = pick(rng, deck);
      if (isDefense(card) || !hand.includes(card)) hand.push(card);
    }
    hands[id] = hand;
  }
  return table(hands, ids, {
    settings: { ...sampleSettings, gameEnd: { kind: "endless" } },
    round: makeRound({ prizePosition: seed % 2 ? 0 : null }),
  });
}

/** Every action worth trying now; `reduce` refuses the illegal ones. */
function moves(s: GameState): ActionInput[] {
  const ids = s.players.map((p) => p.id);
  const { phase } = s;
  const host: ActionInput[] = [
    { type: "setPause", reason: "menu", paused: s.pauseReasons.length === 0 },
    ...ids.map((player) => ({ type: "playerLeaves", player }) as const),
  ];
  if (s.pauseReasons.includes("menu"))
    return [{ type: "setPause", reason: "menu", paused: false }, ...host];
  if (s.cardDetails) return [{ type: "closeCardDetails" }];
  const pending = s.pendingCards[0];
  // A streak card shown with room in the hand only has Continuar.
  const choices = (all: readonly (number | "new")[]) =>
    pending && isHeldCard(pending, s.players)
      ? [player(s, pending.player).hand.length]
      : all;
  if (pending && phase.kind !== "roundEnd")
    return choices(["new", 0, 1, 2]).map((discard) => ({
      type: "resolveIncomingCard",
      pending: pending.id,
      discard,
    }));
  const usual: ActionInput[] = [
    { type: "openCardDetails", details: { owner: ids[0]!, index: 0 } },
    ...host.slice(0, 1),
    ...(Number(s.nextId) % 4 === 0 ? host : []),
  ];
  switch (phase.kind) {
    case "turn": {
      const played = s.players.flatMap((p) =>
        p.hand.map(
          ({ card }) => ({ type: "playCard", player: p.id, card }) as const,
        ),
      );
      const pressing = played.filter((a) => a.card === "pressure");
      return [
        ...usual,
        ...played,
        ...pressing,
        ...pressing,
        { type: "passTurn" },
        { type: "judgeGuess", correct: false },
        ...(["P", "A", "O", "D", "E", "Z", "W", "X"] as const).map(
          (letter) => ({ type: "callLetter", letter }) as const,
        ),
        ...(Number(s.nextId) % 9 === 0
          ? [{ type: "judgeGuess", correct: true } as const]
          : []),
      ];
    }
    case "choosingTarget":
      return [
        ...usual,
        ...ids.map((target) => ({ type: "chooseTarget", target }) as const),
      ];
    case "choosingRedirectTarget":
      return [
        ...usual,
        ...ids.map(
          (target) => ({ type: "chooseRedirectTarget", target }) as const,
        ),
      ];
    case "reaction":
      return [
        ...usual,
        { type: "letAttackThrough" },
        ...defenseIds.map(
          (card) => ({ type: "playDefense", card }) as ActionInput,
        ),
      ];
    case "choosingSteal":
      return [
        ...usual,
        ...s.players.flatMap((p) =>
          p.hand.map(
            ({ card }) =>
              ({ type: "chooseSteal", from: p.id, card }) as ActionInput,
          ),
        ),
      ];
    case "afterMiss":
      return [
        ...usual,
        { type: "declineAfterMiss" },
        { type: "playCard", player: phase.player, card: "second-chance" },
      ];
    case "cutInGuess":
      return [...usual, { type: "judgeGuess", correct: false }];
    case "roundEnd":
      return [
        { type: "closeLastPlaceCards" },
        { type: "nextRound" },
        ...(pending
          ? choices([0, "new"]).map(
              (discard) =>
                ({
                  type: "resolveIncomingCard",
                  pending: pending.id,
                  discard,
                }) as const,
            )
          : []),
      ];
    default:
      return [];
  }
}

/** The attack card between hands, if one is. */
const inFlight = (s: GameState): CardId[] =>
  s.phase.kind === "choosingTarget"
    ? [s.phase.play.card]
    : s.phase.kind === "reaction" || s.phase.kind === "choosingRedirectTarget"
      ? [s.phase.attack.card]
      : [];

const allOf = (s: GameState): number =>
  s.players.flatMap((p) => p.hand).length +
  s.pendingCards.length +
  inFlight(s).length;

/** Cards that left the game in an action that isn't a leave. */
function spentBy(before: GameState, action: ActionInput, after: GameState) {
  const hits = after.events.filter((e) => e.kind === "attackHit").length;
  switch (action.type) {
    case "playCard":
      return inFlight(after).length > 0 ? 0 : 1;
    case "playDefense": {
      const { phase } = before;
      if (phase.kind !== "reaction") return 0;
      const { attack } = phase;
      const kept =
        action.card === "capture" &&
        !cards(before, attack.target).includes(attack.card);
      const ended = after.events.some((e) => e.kind === "attackDefended");
      return 1 + (ended && !kept ? 1 : 0) + hits;
    }
    case "resolveIncomingCard": {
      // Continuar on a streak card shown: it only goes into the hand.
      const card = before.pendingCards.find((p) => p.id === action.pending);
      return card && isHeldCard(card, before.players) ? 0 : 1;
    }
    default:
      return hits;
  }
}

/** Every face-down defense swapped for another one: no view may notice. */
const swapped = (s: GameState): GameState => ({
  ...s,
  players: s.players.map((p) => ({
    ...p,
    hand: p.hand.map((h) =>
      h.faceUp ? h : { ...h, card: h.card === "shield" ? "capture" : "shield" },
    ),
  })),
});

function check(
  before: GameState,
  action: ActionInput,
  s: GameState,
  now: number,
) {
  const { phase } = s;
  // Hands: at most three, no two equal but defenses.
  for (const p of s.players) {
    expect(p.hand.length).toBeLessThanOrEqual(3);
    const others = p.hand.map((h) => h.card).filter((c) => !isDefense(c));
    expect(new Set(others).size).toBe(others.length);
  }

  // Cards: none lost or duplicated.
  const earned = s.events.filter(
    (e) => e.kind === "cardEarned" && e.source !== "steal",
  ).length;
  if (action.type === "playerLeaves") {
    if (s !== before)
      for (const p of s.players) {
        const was = cards(before, p.id);
        const has = cards(s, p.id);
        expect(has.slice(0, was.length)).toEqual(was);
        const extra = has.slice(was.length);
        if (extra.length > 0 && before.phase.kind !== "choosingSteal")
          expect(extra).toEqual(inFlight(before));
      }
  } else if (
    action.type !== "nextRound" &&
    action.type !== "closeLastPlaceCards" &&
    s !== before
  )
    expect(allOf(s)).toBe(allOf(before) - spentBy(before, action, s) + earned);

  // Scores move only with a letter or a right guess.
  if (action.type !== "callLetter" && action.type !== "judgeGuess")
    for (const p of s.players) expect(p.score).toBe(player(before, p.id).score);

  // Pressure: one waiting at most, and never aimed at someone under it.
  const under = marked(s);
  const waiting = pressures(s).flatMap((e) => (e.spent ? [] : [e.on]));
  expect(new Set(waiting).size).toBe(waiting.length);
  const view = hostView(s);
  if (inFlight(s)[0] === "pressure")
    for (const id of view.targets) expect(under).not.toContain(id);
  for (const e of s.effects) {
    expect(s.players.some((p) => p.id === e.from)).toBe(true);
    expect(s.players.some((p) => p.id === e.on)).toBe(true);
  }

  // Nobody can tell which defense is face down.
  expect(hostView(swapped(s))).toEqual(view);

  if (phase.kind === "roundEnd") return;
  // The turn belongs to someone who can play, and no timer stays stopped.
  const { turn, turnTimer } = s;
  expect(player(s, turn!.player).out).toBe(false);
  const holdsTurn =
    phase.kind === "reaction" ||
    phase.kind === "choosingRedirectTarget" ||
    phase.kind === "cutInGuess" ||
    (phase.kind === "choosingTarget" && phase.play.card === "pressure");
  expect(s.pauseReasons.includes("reaction")).toBe(holdsTurn);
  expect(s.pauseReasons.includes("afterMiss")).toBe(phase.kind === "afterMiss");
  expect(s.pauseReasons.includes("incomingCard")).toBe(
    s.pendingCards.length > 0,
  );
  expect(turnTimer!.endsAt === null).toBe(s.pauseReasons.length > 0);
  expect(turnTimer!.owner).toBe(turn!.player);
  expect(s.countdown !== null).toBe(
    phase.kind === "reaction" || phase.kind === "afterMiss",
  );
  if (phase.kind === "reaction" || phase.kind === "choosingRedirectTarget")
    for (const id of [phase.attack.from, phase.attack.target])
      expect(s.players.some((p) => p.id === id)).toBe(true);

  // Under Pressure, never more than 5 seconds.
  if (under.includes(turn!.player)) {
    expect(turnTimer!.durationMs).toBe(5000);
    expect(left(s, now)).toBeLessThanOrEqual(5000);
    if (turnTimer!.endsAt !== null)
      // A streak card's scene holds the 5 seconds back too.
      expect(
        turnTimer!.endsAt - Math.max(now, turnTimer!.heldUntil ?? now),
      ).toBeLessThanOrEqual(5000 + longWait * 1000);
  }
  if (before.phase.kind === "roundEnd") return;
  // A new turn has 5 seconds only when a Pressure waited for it.
  const isNew = turn!.player !== before.turn!.player;
  if (isNew) {
    const leaver = action.type === "playerLeaves" ? action.player : null;
    const waited = pressures(before).some(
      (e) => e.on === turn!.player && !e.spent && e.from !== leaver,
    );
    expect(turnTimer!.durationMs).toBe(waited ? 5000 : 60000);
  } else if (
    !["callLetter", "passTurn", "judgeGuess", "declineAfterMiss"].includes(
      action.type,
    )
  )
    expect(left(s, now)).toBeLessThanOrEqual(left(before, now));
}

function randomGame(seed: number, checked: boolean) {
  const rng = createRng(seed, "moves");
  let s = deal(seed);
  let now = T;
  const seen: string[] = [];
  for (let i = 0; i < 80; i++) {
    const options = moves(s);
    if (options.length === 0) break;
    const action = pick(rng, options);
    // Passing needs the timer at zero; otherwise up to 4 s go by.
    now =
      action.type === "passTurn" && s.turnTimer?.endsAt
        ? Math.max(now, s.turnTimer.endsAt)
        : now + Math.floor(rng() * 4000);
    const next = reduce(s, { ...action, now, seed: seed + i } as Action);
    if (next === s) continue;
    if (checked) {
      try {
        check(s, action, next, now);
      } catch (error) {
        throw new Error(
          `seed ${seed}, step ${i}: ${seen.slice(-6).join(" > ")} > ${JSON.stringify(action)}`,
          { cause: error },
        );
      }
    }
    const by = action.type === "playCard" && action.player !== s.turn?.player;
    seen.push(
      `${JSON.stringify(action)}${by ? " out of turn" : ""} in ${s.phase.kind}`,
    );
    s = next;
  }
  return { state: s, seen };
}

describe("random games full of Pressure", () => {
  it("never lose or copy a card, stop a timer for good, or name a hidden defense", () => {
    const seen = Array.from({ length: 60 }, (_, i) => i + 1).flatMap(
      (seed) => randomGame(seed, true).seen,
    );
    // The games reach what they are here for.
    const count = (...parts: string[]) =>
      seen.filter((line) => parts.every((p) => line.includes(p))).length;
    expect(count('"pressure"', "out of turn")).toBeGreaterThan(25);
    expect(count("playerLeaves", "choosingTarget")).toBeGreaterThan(2);
    expect(count("playerLeaves", "in reaction")).toBeGreaterThan(2);
    expect(count("playDefense")).toBeGreaterThan(25);
    expect(count("nextRound")).toBeGreaterThan(10);
  }, 30000);

  it("the same actions with the same values give the same game", () => {
    for (const seed of [3, 4, 5, 6])
      expect(randomGame(seed, false).state).toEqual(
        randomGame(seed, false).state,
      );
  });
});
