import { describe, expect, it } from "vitest";
import {
  FALLBACK_LENGTH,
  REVERSE_LENGTH,
} from "../../animations/anim-attack-redirect.timing";
import { HIT_EXIT } from "../../animations/anim-attack-defend.timing";
import { makePlayer, makeState } from "../../fixtures";
import { canPlayCard } from "../actions/playCard";
import { config } from "../config";
import { toHeldCard } from "../hand";
import { reduce } from "../reduce";
import { startTimer, timeLeft } from "../timer";
import type {
  Action,
  ActionInput,
  Attack,
  CardId,
  GameState,
  HeldCard,
  Phase,
  PlayerId,
} from "../types";
import { hostView, publicView } from "../view";

// Pressure on any player's turn, through `reduce` only. Ana's 60 s turn timer
// started at 0, and every play is at 15000, so she has 45 s left.

const T = 15000;

const act = (state: GameState, action: ActionInput, now = T) =>
  reduce(state, { ...action, now, seed: 1 } as Action);

const up = (card: CardId): HeldCard => ({ ...toHeldCard(card), faceUp: true });

type Hands = Partial<Record<PlayerId, CardId[]>>;

function table(
  hands: Hands = { bruno: ["pressure"] },
  players: PlayerId[] = ["ana", "bruno", "carla"],
  overrides: Partial<GameState> = {},
): GameState {
  return startTimer(
    makeState({
      players: players.map((id) =>
        makePlayer(id, { hand: (hands[id] ?? []).map(up) }),
      ),
      nextId: 100,
      ...overrides,
    }),
    "turnTimer",
    { kind: "turn", owner: "ana", durationMs: 60000 },
    0,
  );
}

const aim = (s: GameState, player: PlayerId = "bruno", now = T) =>
  act(s, { type: "playCard", player, card: "pressure" }, now);
const choose = (s: GameState, target: PlayerId, now = T) =>
  act(s, { type: "chooseTarget", target }, now);
const press = (
  s: GameState,
  target: PlayerId,
  player: PlayerId = "bruno",
  now = T,
) => choose(aim(s, player, now), target, now);
const defend = (s: GameState, card: CardId, now = T) =>
  act(s, { type: "playDefense", card } as ActionInput, now);
const redirect = (s: GameState, target: PlayerId, now = T) =>
  act(s, { type: "chooseRedirectTarget", target }, now);
const letThrough = (s: GameState, now = T) =>
  act(s, { type: "letAttackThrough" }, now);
const call = (s: GameState, letter: string, now = T) =>
  act(s, { type: "callLetter", letter } as ActionInput, now);
const leave = (s: GameState, player: PlayerId, now = T) =>
  act(s, { type: "playerLeaves", player }, now);
const pause = (s: GameState, paused: boolean, now = T) =>
  act(s, { type: "setPause", reason: "menu", paused }, now);
const pass = (s: GameState) =>
  act(s, { type: "passTurn" }, s.turnTimer?.endsAt ?? 0);

const left = (s: GameState, now = T) => timeLeft(s.turnTimer!, now);
const turnOf = (s: GameState) => [s.turn?.player, s.turnTimer?.durationMs];
const cards = (s: GameState, id: PlayerId) =>
  s.players.find((p) => p.id === id)?.hand.map((h) => h.card);
const marked = (s: GameState) =>
  publicView(s).players.flatMap((p) => (p.pressured ? [p.id] : []));
const pressures = (s: GameState) =>
  s.effects
    .filter((e) => e.card === "pressure")
    .map(({ from, on, spent }) => ({ from, on, spent }));

describe("playing Pressure", () => {
  it("is played on your own turn before or after a letter, on anyone else", () => {
    for (const s of [
      table({ ana: ["pressure"] }),
      call(table({ ana: ["pressure"] }), "A"),
    ]) {
      const aimed = aim(s, "ana");
      expect(hostView(aimed).targets).toEqual(["bruno", "carla"]);
      expect(aimed.turn?.cardsPlayed).toBe(1);
    }
  });

  it("can pick a player who is out", () => {
    const s = table();
    s.players[2]!.out = true;
    expect(hostView(aim(s)).targets).toEqual(["ana", "carla"]);
  });

  it("is played on another player's turn, whose cards played don't change", () => {
    const aimed = aim(call(table(), "A"));
    expect(aimed.phase).toMatchObject({
      kind: "choosingTarget",
      play: { player: "bruno", card: "pressure" },
    });
    expect(aimed.turn).toMatchObject({ player: "ana", cardsPlayed: 0 });
    expect(cards(aimed, "bruno")).toEqual([]);
  });

  it("is refused for a holder who is out", () => {
    const s = table();
    s.players[1]!.out = true;
    expect(aim(s)).toBe(s);
  });

  const play = { player: "carla", card: "block" } as const;
  const attack: Attack = { card: "block", from: "ana", target: "x", chain: [] };
  it.each<[string, Partial<GameState>]>([
    ...(
      [
        { kind: "choosingTarget", play },
        { kind: "choosingPosition", play },
        { kind: "reaction", attack },
        { kind: "choosingRedirectTarget", attack },
        { kind: "cutInGuess", player: "carla" },
        { kind: "afterMiss", player: "ana", cards: ["second-chance"] },
        { kind: "roundEnd", end: { kind: "nobody" } },
        { kind: "shop", order: ["ana"], index: 0, option: null },
      ] satisfies Phase[]
    ).map((phase): [string, Partial<GameState>] => [phase.kind, { phase }]),
    [
      "a full-hand choice",
      {
        pendingCards: [
          { id: 1, player: "ana", card: "block", source: "streak" },
        ],
      },
    ],
    ["open card details", { cardDetails: { owner: "ana", index: 0 } }],
    ["a host pause", { pauseReasons: ["manual"] }],
  ])("is refused during %s", (_, overrides) => {
    const s = table(undefined, undefined, overrides);
    expect(aim(s)).toBe(s);
  });

  it("waits for the pause after a miss, then is allowed once Second Chance is played", () => {
    const missed = call(
      table({ ana: ["second-chance"], bruno: ["pressure"] }),
      "Z",
    );
    expect(missed.phase.kind).toBe("afterMiss");
    expect(aim(missed)).toBe(missed);
    const saved = act(missed, {
      type: "playCard",
      player: "ana",
      card: "second-chance",
    });
    expect(aim(saved).phase.kind).toBe("choosingTarget");
  });

  it.each(["ana", "bruno"])(
    "stops the turn timer while %s picks, and Cut In waits too",
    (player) => {
      const s = table({ [player]: ["pressure"], carla: ["cut-in"] });
      const aimed = aim(s, player);
      expect(left(aimed, T + 10000)).toBe(45000);
      expect(hostView(aimed).cutIn).toEqual([]);
      const target = player === "ana" ? "bruno" : "carla";
      const landed = choose(aimed, target, T + 10000);
      expect(landed.pauseReasons).toEqual([]);
      expect(landed.turnTimer?.endsAt).toBe(T + 10000 + 45000);
      expect(hostView(landed).cutIn).toEqual(["carla"]);
    },
  );
});

describe("where Pressure lands", () => {
  it.each([
    [45000, 5000],
    [5000, 5000],
    [3000, 3000],
    [0, 0],
  ])(
    "the turn player with %i ms left has %i ms, counting at once",
    (before, after) => {
      const at = 60000 - before;
      const s = press(table(), "ana", "bruno", at);
      expect(s.turnTimer).toMatchObject({
        durationMs: 5000,
        endsAt: at + after,
      });
      expect(pressures(s)).toEqual([{ from: "bruno", on: "ana", spent: true }]);
    },
  );

  it("gives the cut timer a new id, so the bar is redrawn", () => {
    const s = table();
    expect(press(s, "ana").turnTimer?.id).not.toBe(s.turnTimer?.id);
  });

  it("a correct letter refills the turn player only up to 5 seconds", () => {
    const s = press(table(), "ana");
    expect(call(s, "A", T + 3000).turnTimer?.endsAt).toBe(T + 3000 + 5000);
  });

  it("Second Chance after a hit keeps the time left, and a letter still refills to 5", () => {
    const hit = press(
      table({ ana: ["second-chance"], bruno: ["pressure"] }),
      "ana",
    );
    const missed = call(hit, "Z", T + 2000);
    const saved = act(
      missed,
      { type: "playCard", player: "ana", card: "second-chance" },
      T + 4000,
    );
    expect(left(saved, T + 4000)).toBe(3000);
    expect(left(call(saved, "A", T + 5000), T + 5000)).toBe(5000);
  });

  it("anyone else has 5 seconds on their next turn, and a normal one after", () => {
    const s = press(table(), "carla");
    expect(left(s)).toBe(45000);
    const bruno = pass(s);
    expect(turnOf(bruno)).toEqual(["bruno", 60000]);
    const carla = pass(bruno);
    expect(turnOf(carla)).toEqual(["carla", 5000]);
    expect(turnOf(pass(pass(pass(carla))))).toEqual(["carla", 60000]);
  });

  it("a player hit on their turn and again after it has one 5 second turn more", () => {
    const hit = press(
      table({ bruno: ["pressure"], carla: ["pressure"] }),
      "ana",
    );
    const bruno = pass(hit);
    const again = press(bruno, "ana", "carla", bruno.turnTimer!.endsAt! - 1000);
    const ana = pass(pass(again));
    expect(turnOf(ana)).toEqual(["ana", 5000]);
    expect(pressures(ana)).toEqual([{ from: "carla", on: "ana", spent: true }]);
    expect(turnOf(pass(pass(pass(ana))))).toEqual(["ana", 60000]);
  });

  it("a blocked player loses that turn first", () => {
    const s = press(
      table(undefined, undefined, {
        effects: [
          {
            id: 1,
            card: "block",
            from: "ana",
            on: "carla",
            sinceRound: 1,
            spent: false,
          },
        ],
      }),
      "carla",
    );
    const ana = pass(pass(s));
    expect(turnOf(ana)).toEqual(["ana", 60000]);
    expect(marked(ana)).toEqual(["carla"]);
    expect(turnOf(pass(pass(ana)))).toEqual(["carla", 5000]);
  });

  it("the round ending keeps a waiting Pressure and uses up the turn player's", () => {
    const s = press(
      press(table({ bruno: ["pressure"], carla: ["pressure"] }), "carla"),
      "ana",
      "carla",
    );
    expect(marked(s)).toEqual(["ana", "carla"]);
    const ended = act(s, { type: "judgeGuess", correct: true });
    expect(marked(ended)).toEqual(["carla"]);
    const bruno = act(act(ended, { type: "nextRound" }), {
      type: "closeLastPlaceCards",
    });
    expect(turnOf(bruno)).toEqual(["bruno", 60000]);
    const carla = pass(bruno);
    expect(turnOf(carla)).toEqual(["carla", 5000]);
    expect(turnOf(pass(carla))).toEqual(["ana", 60000]);
  });

  it("works both ways with two players", () => {
    const two = ["ana", "bruno"];
    expect(turnOf(press(table(undefined, two), "ana"))).toEqual(["ana", 5000]);
    const s = press(table({ ana: ["pressure"] }, two), "bruno", "ana");
    expect(turnOf(pass(s))).toEqual(["bruno", 5000]);
  });
});

describe("the wait under the scene", () => {
  const { letThrough: longWait, sentBack } = config.pressureWaitSeconds;

  /** Ana holds a Shield and lets bruno's Pressure through at `T`. */
  const covered = (s = table({ ana: ["shield"], bruno: ["pressure"] })) =>
    letThrough(press(s, "ana"));

  it("covers the scenes' real lengths", () => {
    expect(longWait).toBeGreaterThanOrEqual(HIT_EXIT);
    expect(sentBack).toBeGreaterThanOrEqual(REVERSE_LENGTH);
    expect(sentBack).toBeGreaterThanOrEqual(FALLBACK_LENGTH);
  });

  it("shows 5 seconds until the scene of an attack let through ends, then counts down", () => {
    const s = covered();
    const end = T + longWait * 1000;
    expect([T, end, end + 1000].map((now) => left(s, now))).toEqual([
      5000, 5000, 4000,
    ]);
    expect(act(s, { type: "passTurn" }, end + 4999)).toBe(s);
    expect(act(s, { type: "passTurn" }, end + 5000).turn?.player).toBe("bruno");
  });

  it.each<[string, CardId, PlayerId[]]>([
    ["Reverse", "reverse", ["ana", "bruno", "carla"]],
    ["a Deflect with nobody to pick", "deflect", ["ana", "bruno"]],
  ])("waits for the scene of %s onto the turn player", (_, card, players) => {
    const s = defend(
      press(
        table({ ana: ["pressure"], bruno: [card] }, players),
        "bruno",
        "ana",
      ),
      card,
    );
    expect(s.turnTimer?.endsAt).toBe(T + sentBack * 1000 + 5000);
    expect(left(s)).toBe(5000);
  });

  it("a Deflect picked onto the turn player has no scene, so it counts at once", () => {
    const s = redirect(
      defend(
        press(table({ bruno: ["pressure"], carla: ["deflect"] }), "carla"),
        "deflect",
      ),
      "ana",
    );
    expect(s.turnTimer?.endsAt).toBe(T + 5000);
  });

  it("doesn't add time when less than 5 seconds were left", () => {
    const at = 57000;
    const s = letThrough(
      press(
        table({ ana: ["shield"], bruno: ["pressure"] }),
        "ana",
        "bruno",
        at,
      ),
      at,
    );
    expect(s.turnTimer?.endsAt).toBe(at + 3000);
  });

  it("a pause during the wait ends it, with 5 seconds left", () => {
    const paused = pause(covered(), true, T + 1000);
    expect(paused.turnTimer).toMatchObject({ endsAt: null, remainingMs: 5000 });
    const resumed = pause(paused, false, T + 9000);
    expect(resumed.turnTimer?.endsAt).toBe(T + 9000 + 5000);
  });

  it("a correct letter during the wait ends it, with 5 seconds left", () => {
    const s = call(covered(), "A", T + 1000);
    expect(s.turnTimer?.endsAt).toBe(T + 1000 + 5000);
  });

  it("a timer stopped by the menu has 5 seconds once resumed", () => {
    const picking = defend(
      press(table({ ana: ["pressure"], bruno: ["deflect"] }), "bruno", "ana"),
      "deflect",
    );
    const landed = leave(pause(picking, true), "carla");
    expect(pressures(landed)).toEqual([
      { from: "bruno", on: "ana", spent: true },
    ]);
    expect(landed.turnTimer).toMatchObject({ endsAt: null, remainingMs: 5000 });
    expect(pause(landed, false, T + 8000).turnTimer?.endsAt).toBe(
      T + 8000 + 5000,
    );
  });
});

describe("defending against Pressure", () => {
  it.each<CardId>(["shield", "capture"])(
    "the turn player keeps their time through the countdown and after %s",
    (card) => {
      const s = press(table({ bruno: ["pressure"], carla: [card] }), "carla");
      expect(left(s, T + 5000)).toBe(45000);
      expect(marked(s)).toEqual([]);
      const done = defend(s, card, T + 5000);
      expect(done.turnTimer?.endsAt).toBe(T + 5000 + 45000);
      expect(marked(done)).toEqual([]);
    },
  );

  it("reversed by the turn player, it waits for its sender's next turn", () => {
    const s = defend(
      press(table({ ana: ["reverse"], bruno: ["pressure"] }), "ana"),
      "reverse",
    );
    expect(left(s)).toBe(45000);
    expect(turnOf(pass(s))).toEqual(["bruno", 5000]);
  });

  /** Carla already pressed bruno, who then presses ana. */
  const pressedSender = (defense: CardId, players?: PlayerId[]) =>
    press(
      press(
        table(
          { ana: [defense], bruno: ["pressure"], carla: ["pressure"] },
          players,
        ),
        "bruno",
        "carla",
      ),
      "ana",
    );

  it("can't be reversed onto a sender already under Pressure", () => {
    const s = pressedSender("reverse");
    expect(hostView(s).playable).toEqual([]);
    expect(defend(s, "reverse")).toBe(s);
  });

  it("can't be deflected onto a sender already under Pressure", () => {
    const s = defend(pressedSender("deflect"), "deflect");
    expect(hostView(s).targets).toEqual(["carla"]);
    expect(redirect(s, "bruno")).toBe(s);
  });

  it("Deflect is refused when the only player left is already under Pressure", () => {
    const s = press(
      press(
        table(
          { ana: ["deflect"], bruno: ["pressure"], carla: ["pressure"] },
          ["ana", "bruno", "carla"],
          {
            effects: [
              {
                id: 1,
                card: "pressure",
                from: "ana",
                on: "carla",
                sinceRound: 1,
                spent: false,
              },
            ],
          },
        ),
        "bruno",
        "carla",
      ),
      "ana",
    );
    expect(hostView(s).playable).toEqual([]);
    expect(defend(s, "deflect")).toBe(s);
  });

  it("is discarded when a leave leaves Deflect only a sender already under Pressure", () => {
    const picking = defend(
      pressedSender("deflect", ["ana", "bruno", "carla", "dora"]),
      "deflect",
    );
    // Ana's own Pressure on carla, so only dora can take it.
    const only = {
      ...picking,
      effects: [
        ...picking.effects,
        { ...picking.effects[0]!, id: 99, from: "ana", on: "carla" },
      ],
    };
    const s = leave(only, "dora");
    expect(s.phase).toEqual({ kind: "turn" });
    expect(left(s)).toBe(45000);
    expect(s.players.flatMap((p) => p.hand)).toEqual([]);
  });
});

describe("who is under Pressure", () => {
  it("the mark lasts until the pressured turn ends", () => {
    const aimed = aim(table());
    expect(marked(aimed)).toEqual([]);
    const bruno = pass(choose(aimed, "carla"));
    expect(marked(bruno)).toEqual(["carla"]);
    const carla = pass(bruno);
    expect(marked(carla)).toEqual(["carla"]);
    expect(marked(pass(carla))).toEqual([]);
  });

  it("the turn player's mark lasts until their turn ends", () => {
    const s = press(table(), "ana");
    expect(marked(s)).toEqual(["ana"]);
    expect(marked(pass(s))).toEqual([]);
  });

  it("a player already under Pressure can't be picked, until their turn ends", () => {
    const s = press(table({ bruno: ["pressure"], carla: ["pressure"] }), "ana");
    const aimed = aim(s, "carla");
    expect(hostView(aimed).targets).toEqual(["bruno"]);
    expect(choose(aimed, "ana")).toBe(aimed);
    expect(hostView(aim(pass(s), "carla")).targets).toEqual(["ana", "bruno"]);
  });

  it("can't be played when everyone else is under Pressure", () => {
    const s = press(
      table({ ana: ["pressure"], bruno: ["pressure"] }, ["ana", "bruno"]),
      "ana",
    );
    const both = press(s, "bruno", "ana");
    const again = {
      ...both,
      players: both.players.map((p) => ({ ...p, hand: [up("pressure")] })),
    };
    expect(canPlayCard(again, "ana", "pressure")).toBe(false);
    expect(canPlayCard(again, "bruno", "pressure")).toBe(false);
  });

  it("the TV names no unrevealed defense during the pick and the countdown", () => {
    const s = table();
    s.players[0]!.hand = [toHeldCard("shield")];
    s.players[2]!.hand = [toHeldCard("capture")];
    const aimed = aim(s);
    expect(JSON.stringify(publicView(aimed))).not.toMatch(/shield|capture/);
    const countdown = choose(aimed, "ana");
    expect(JSON.stringify(publicView(countdown))).not.toContain("capture");
  });
});

describe("who can play Pressure out of turn", () => {
  const offered = (s: GameState) => hostView(s).pressure;
  const all: Hands = {
    ana: ["pressure"],
    bruno: ["pressure"],
    carla: ["pressure"],
  };

  it("every holder but the turn player, after letters too", () => {
    expect(offered(table(all))).toEqual(["bruno", "carla"]);
    expect(offered(call(table(all), "A"))).toEqual(["bruno", "carla"]);
    expect(offered(pass(table(all)))).toEqual(["ana", "carla"]);
  });

  it("nobody without the card, nor a holder who is out", () => {
    const s = table();
    expect(offered(s)).toEqual(["bruno"]);
    s.players[1]!.out = true;
    expect(offered(s)).toEqual([]);
  });

  it("nobody with no one left to pick", () => {
    const s = press(table(all, ["ana", "bruno"]), "ana");
    s.players[1]!.hand = [up("pressure")];
    expect(offered(s)).toEqual([]);
  });

  it("nobody during a pick and a countdown, then again once it lands", () => {
    const s = table({ bruno: ["pressure"], carla: ["pressure", "shield"] });
    const aimed = aim(s);
    expect(offered(aimed)).toEqual([]);
    const countdown = choose(aimed, "carla");
    expect(countdown.phase.kind).toBe("reaction");
    expect(offered(countdown)).toEqual([]);
    expect(offered(letThrough(countdown))).toEqual(["carla"]);
  });

  it("nobody during a Cut In guess, a full-hand choice, open card details and the round's end", () => {
    const refused: Partial<GameState>[] = [
      { phase: { kind: "cutInGuess", player: "carla" } },
      {
        pendingCards: [
          { id: 1, player: "ana", card: "block", source: "streak" },
        ],
      },
      { cardDetails: { owner: "ana", index: 0 } },
      { phase: { kind: "roundEnd", end: { kind: "nobody" } } },
    ];
    for (const overrides of refused)
      expect(offered(table(all, undefined, overrides))).toEqual([]);
  });

  it("still lists the holders during the host's pause, which the screens grey out", () => {
    const s = table(all, undefined, { pauseReasons: ["manual"] });
    expect(offered(s)).toEqual(["bruno", "carla"]);
    expect(aim(s)).toBe(s);
  });
});

describe("players leaving around a Pressure", () => {
  const five = ["ana", "bruno", "carla", "dora", "eva"];
  const attackOn = (
    target: PlayerId,
    from: PlayerId,
    chain: Attack["chain"] = [],
  ): Attack => ({
    card: "pressure",
    from,
    target,
    chain,
    caster: "bruno",
    roundsLeft: null,
  });
  const byCarla = { by: "carla", defense: "deflect", to: "dora" } as const;
  const byDora = { by: "dora", defense: "deflect", to: "eva" } as const;
  const byAna = { by: "ana", defense: "deflect", to: "carla" } as const;

  /** Ana's turn stopped since `T`, with bruno's card played. */
  const during = (
    kind: "reaction" | "choosingRedirectTarget",
    attack: Attack,
  ): GameState => {
    const s: GameState = {
      ...aim(table(undefined, five)),
      phase: { kind, attack },
    };
    return kind === "reaction"
      ? startTimer(
          s,
          "countdown",
          { kind: "reaction", owner: attack.target, durationMs: 5000 },
          T,
        )
      : s;
  };

  const cases: [string, PlayerId, Attack, "lost" | "back" | "goes on"][] = [
    ["the caster", "bruno", attackOn("carla", "bruno"), "lost"],
    [
      "the caster, now the target",
      "bruno",
      attackOn("bruno", "carla", [{ ...byCarla, to: "bruno" }]),
      "lost",
    ],
    [
      "the last sender",
      "dora",
      attackOn("eva", "dora", [byCarla, byDora]),
      "lost",
    ],
    [
      "the turn player, as the last sender",
      "ana",
      attackOn("carla", "ana", [byAna]),
      "lost",
    ],
    ["the target", "carla", attackOn("carla", "bruno"), "back"],
    ["the turn player, as the target", "ana", attackOn("ana", "bruno"), "back"],
    [
      "an earlier sender",
      "carla",
      attackOn("eva", "dora", [byCarla, byDora]),
      "lost",
    ],
    [
      "the turn player, as an earlier sender",
      "ana",
      attackOn("dora", "carla", [byAna, byCarla]),
      "lost",
    ],
    ["the turn player, uninvolved", "ana", attackOn("carla", "bruno"), "back"],
    ["anyone else", "eva", attackOn("carla", "bruno"), "goes on"],
  ];

  describe.each(["reaction", "choosingRedirectTarget"] as const)(
    "during %s",
    (kind) => {
      it.each(cases)("%s leaves (%s)", (_, leaver, attack, result) => {
        const s = leave(during(kind, attack), leaver, T + 1000);
        if (result === "goes on") {
          expect(s.phase).toEqual({ kind, attack });
          expect(left(s, T + 9000)).toBe(45000);
          return;
        }
        expect(s.phase).toEqual({ kind: "turn" });
        expect(s.countdown).toBeNull();
        expect(s.pauseReasons).toEqual([]);
        expect(pressures(s)).toEqual([]);
        if (leaver !== "bruno")
          expect(cards(s, "bruno")).toEqual(
            result === "back" ? ["pressure"] : [],
          );
        else expect(s.players.flatMap((p) => p.hand)).toEqual([]);
        if (leaver === "ana") {
          expect(turnOf(s)).toEqual(["bruno", 60000]);
          expect(s.turnTimer?.endsAt).toBe(T + 1000 + 60000);
        } else {
          expect(s.turn?.player).toBe("ana");
          expect(s.turnTimer?.endsAt).toBe(T + 1000 + 45000);
        }
      });
    },
  );

  it("the caster stays on the attack through a Reverse and a Deflect", () => {
    const s = press(
      table({
        ana: ["deflect"],
        bruno: ["pressure", "shield"],
        carla: ["reverse"],
      }),
      "carla",
    );
    expect(s.phase).toMatchObject({ attack: { caster: "bruno" } });
    expect(defend(s, "reverse").phase).toMatchObject({
      attack: { caster: "bruno", from: "carla", target: "bruno" },
    });
  });

  it("without a caster, in an older save, the turn player leaving discards the card", () => {
    const attack = { ...attackOn("carla", "ana"), caster: undefined };
    const s = leave(during("reaction", attack), "ana");
    expect(s.turn?.player).toBe("bruno");
    expect(s.players.flatMap((p) => p.hand)).toEqual([]);
  });

  it("without a caster, the target leaving gives the card to the turn player", () => {
    const attack = { ...attackOn("carla", "ana"), caster: undefined };
    const s = leave(during("reaction", attack), "carla");
    expect(cards(s, "ana")).toEqual(["pressure"]);
  });

  it("the picker leaving discards the card and the turn runs on", () => {
    const s = leave(aim(table()), "bruno", T + 4000);
    expect(s.phase).toEqual({ kind: "turn" });
    expect(s.turnTimer?.endsAt).toBe(T + 4000 + 45000);
    expect(s.players.flatMap((p) => p.hand)).toEqual([]);
  });

  it("the last valid target leaving a pick discards the card", () => {
    const pressed = press(
      table({ bruno: ["pressure"], carla: ["pressure"] }),
      "ana",
      "carla",
    );
    const s = leave(aim(pressed), "carla");
    // Carla's Pressure on ana goes with her, so ana can be picked again.
    expect(hostView(s).targets).toEqual(["ana"]);

    const byBruno = press(
      table({ bruno: ["pressure"], dora: ["pressure"] }, five.slice(0, 4)),
      "ana",
    );
    const stuck = {
      ...aim(byBruno, "dora"),
      effects: [
        ...byBruno.effects,
        { ...byBruno.effects[0]!, id: 99, on: "bruno", spent: false },
      ],
    };
    expect(hostView(stuck).targets).toEqual(["carla"]);
    const ended = leave(stuck, "carla", T + 2000);
    expect(ended.phase).toEqual({ kind: "turn" });
    expect(ended.turnTimer?.endsAt).toBe(T + 2000 + 5000);
    expect(cards(ended, "dora")).toEqual([]);
  });

  it("the turn player leaving someone else's pick gives the card back, with its rounds", () => {
    const aimed = aim(table());
    if (aimed.phase.kind === "choosingTarget") aimed.phase.play.roundsLeft = 2;
    const s = leave(aimed, "ana", T + 1000);
    expect(s.players.find((p) => p.id === "bruno")?.hand).toEqual([
      { card: "pressure", faceUp: true, roundsLeft: 2 },
    ]);
    expect(turnOf(s)).toEqual(["bruno", 60000]);
    expect(s.turnTimer?.endsAt).toBe(T + 1000 + 60000);
  });

  it("whoever cast it leaving ends the Pressure waiting on another player", () => {
    const s = leave(press(table(undefined, five), "carla"), "bruno");
    expect(marked(s)).toEqual([]);
    expect(turnOf(pass(s))).toEqual(["carla", 60000]);
  });

  it("whoever cast it leaving ends the turn player's mark, not their 5 second limit", () => {
    const s = leave(press(table(), "ana"), "bruno", T + 1000);
    expect(marked(s)).toEqual([]);
    expect(left(s, T + 1000)).toBe(4000);
    expect(left(call(s, "A", T + 2000), T + 2000)).toBe(5000);
  });
});

it("without a turn timer, Pressure still lands", () => {
  const s = press({ ...table(), turnTimer: null }, "ana");
  expect(s.turnTimer).toBeNull();
  expect(marked(s)).toEqual(["ana"]);
});
