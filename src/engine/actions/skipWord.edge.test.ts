import { describe, expect, it } from "vitest";
import {
  makePlayer,
  makeRound,
  makeState,
  sampleSettings,
} from "../../fixtures";
import { config } from "../config";
import { isDefense } from "../deck";
import { toHeldCard } from "../hand";
import { reduce } from "../reduce";
import { createRng, pick, randomInt } from "../rng";
import { startTimer } from "../timer";
import type {
  ActionInput,
  CardDetails,
  CardId,
  GameState,
  HeldCard,
  Letter,
  Player,
  PlayerId,
} from "../types";
import { hostView } from "../view";
import { restore } from "../../storage/history";

// rules.md, Round end, Word skipped: unusual combinations, through the real
// reduce and the real cards.

const act = (state: GameState, action: ActionInput, now = 1000, seed = 7) =>
  reduce(state, { ...action, now, seed });
const skip = (state: GameState) => act(state, { type: "skipWord" });
/** Every step must be accepted, or the test would check nothing. */
const run = (state: GameState, ...actions: ActionInput[]) =>
  actions.reduce((s, a) => {
    const next = act(s, a);
    expect(next, JSON.stringify(a)).not.toBe(s);
    return next;
  }, state);

const play = (player: PlayerId, card: CardId): ActionInput => ({
  type: "playCard",
  player,
  card,
});
const at = (target: PlayerId): ActionInput => ({
  type: "chooseTarget",
  target,
});
const defend = (card: "reverse" | "deflect"): ActionInput => ({
  type: "playDefense",
  card,
});
const deflectTo = (target: PlayerId): ActionInput => ({
  type: "chooseRedirectTarget",
  target,
});
const call = (letter: Letter): ActionInput => ({ type: "callLetter", letter });
const skipWord: ActionInput = { type: "skipWord" };
const nextRound: ActionInput = { type: "nextRound" };

const hand = (...cards: CardId[]): HeldCard[] => cards.map(toHeldCard);
const left = (card: CardId, roundsLeft: number): HeldCard => ({
  ...toHeldCard(card),
  roundsLeft,
});
const player = (state: GameState, id: PlayerId) =>
  state.players.find((p) => p.id === id)!;
const cardsIn = (state: GameState, id: PlayerId) =>
  player(state, id).hand.map((h) => h.card);

/**
 * Ana's turn on "pão de queijo", 60 seconds on the clock. Equal scores, so no
 * last-place card comes. Bruno starts the next round, on "banana".
 */
function game(
  seats: Partial<Record<PlayerId, Partial<Player>>> = {},
  overrides: Partial<GameState> = {},
): GameState {
  return startTimer(
    makeState({
      players: ["ana", "bruno", "carla"].map((id) =>
        makePlayer(id, { score: 5, ...seats[id] }),
      ),
      words: [
        { word: "banana", category: "food" },
        { word: "batata", category: "food" },
      ],
      nextId: 100,
      ...overrides,
    }),
    "turnTimer",
    { kind: "turn", owner: "ana", durationMs: 60_000 },
    0,
  );
}

describe("a skip during a long attack chain", () => {
  it("a Pressure played out of turn and deflected goes back to its player, away or not, and presses nobody", () => {
    for (const away of [false, true]) {
      const open = run(
        game({
          ana: { hand: hand("deflect") },
          bruno: { hand: hand("pressure") },
          carla: { hand: hand("shield") },
        }),
        play("bruno", "pressure"),
        at("ana"),
        defend("deflect"),
        deflectTo("carla"),
      );
      expect(open.phase.kind).toBe("reaction");
      const gone = {
        ...open,
        players: open.players.map((p) =>
          p.id === "bruno" ? { ...p, away } : p,
        ),
      };
      const next = run(gone, skipWord);
      expect(cardsIn(next, "bruno")).toEqual(["pressure"]);
      expect(cardsIn(next, "ana")).toEqual([]);
      expect(cardsIn(next, "carla")).toEqual(["shield"]);
      expect(next.effects).toEqual([]);
    }
  });

  it("a Deflect after a Reverse, picked or sent on: the card goes back to who played it, both defenses stay spent", () => {
    const picking = run(
      game({
        ana: { hand: [left("toll", 2), ...hand("deflect")] },
        bruno: { hand: hand("reverse") },
        carla: { hand: hand("shield") },
      }),
      play("ana", "toll"),
      at("bruno"),
      defend("reverse"),
      defend("deflect"),
    );
    expect(picking.phase.kind).toBe("choosingRedirectTarget");
    const sent = run(picking, deflectTo("carla"));
    expect(sent.phase.kind).toBe("reaction");
    for (const open of [picking, sent]) {
      const next = run(open, skipWord);
      expect(player(next, "ana").hand).toEqual([left("toll", 2)]);
      expect(cardsIn(next, "bruno")).toEqual([]);
      expect(cardsIn(next, "carla")).toEqual(["shield"]);
    }
  });
});

describe("a card given back by a skip is held like any other", () => {
  it("it fills the hand, so the last-place card waits for a choice and is never its copy", () => {
    const open = run(
      game({
        ana: { score: 1, hand: hand("pressure", "shield", "double") },
        bruno: { hand: hand("shield") },
      }),
      play("ana", "pressure"),
      at("bruno"),
    );
    const ended = run(open, skipWord);
    expect(cardsIn(ended, "ana")).toEqual(["shield", "double", "pressure"]);
    for (let seed = 0; seed < 50; seed++) {
      const given = act(ended, nextRound, 1000, seed);
      expect(given.pendingCards).toMatchObject([{ player: "ana" }]);
      expect(["double", "pressure"]).not.toContain(given.pendingCards[0]!.card);
    }
  });

  it("its rounds left go down at the end of the skipped round, and at zero it leaves", () => {
    for (const [rounds, after] of [
      [2, [1]],
      [1, []],
    ] as const) {
      const toll = run(
        game({
          ana: { hand: [left("toll", rounds)] },
          bruno: { hand: hand("shield") },
        }),
        play("ana", "toll"),
        at("bruno"),
      );
      const cutIn = run(
        game({ ana: { hand: [left("cut-in", rounds)] } }),
        // A wrong letter hands bruno the turn.
        call("Z"),
        play("ana", "cut-in"),
      );
      for (const open of [toll, cutIn]) {
        const next = run(open, skipWord, nextRound);
        expect(next.phase.kind).toBe("turn");
        expect(player(next, "ana").hand.map((h) => h.roundsLeft)).toEqual(
          after,
        );
      }
    }
  });
});

describe("what was already in effect when the word is skipped", () => {
  it("Double, Extra Life and Toll end with the round", () => {
    // Carla started, so ana starts the next one.
    const next = run(
      game(
        {
          ana: { hand: hand("double", "extra-life", "toll") },
        },
        { round: makeRound({ startingPlayer: "carla" }) },
      ),
      play("ana", "double"),
      play("ana", "extra-life"),
      play("ana", "toll"),
      at("bruno"),
      skipWord,
      nextRound,
    );
    expect(next.turn?.player).toBe("ana");
    expect(next.effects).toEqual([]);
    expect(player(run(next, call("B")), "ana").roundPoints).toBe(1);
    const miss: ActionInput = { type: "judgeGuess", correct: false };
    const missed = run(next, miss, miss, miss, miss);
    expect(player(missed, "ana").out).toBe(true);
  });

  it("Block, Pressure and Curse wait for the turn they affect in the next round", () => {
    const next = run(
      game({
        ana: { hand: hand("block", "pressure", "curse") },
      }),
      play("ana", "block"),
      at("bruno"),
      play("ana", "pressure"),
      at("carla"),
      play("ana", "curse"),
      at("carla"),
      skipWord,
      nextRound,
    );
    // Bruno would start, but loses that turn.
    expect(next.turn?.player).toBe("carla");
    expect(next.turnTimer?.durationMs).toBe(config.pressureSeconds * 1000);
    const cursed = run(next, call("B"));
    expect(player(cursed, "carla").roundPoints).toBe(0);
    expect(player(run(cursed, call("N")), "carla").roundPoints).toBe(2);
  });

  it("a Pressure on the skipped turn is spent: its player starts the next round with full time", () => {
    const next = run(
      game(
        { bruno: { hand: hand("pressure") } },
        { round: makeRound({ startingPlayer: "carla" }) },
      ),
      play("bruno", "pressure"),
      at("ana"),
      skipWord,
      nextRound,
    );
    expect(next.turn?.player).toBe("ana");
    expect(next.turnTimer?.durationMs).toBe(60_000);
    expect(next.effects).toEqual([]);
  });

  it("a carried streak stays frozen through two skipped words, then its next letter counts on", () => {
    const next = run(
      game({ ana: { streak: 1 }, carla: { streak: 2, streakFrozen: true } }),
      skipWord,
      nextRound,
      skipWord,
      nextRound,
    );
    expect(next.turn?.player).toBe("carla");
    expect(next.players.map((p) => p.streak)).toEqual([0, 0, 2]);
    // The third in a row earns the streak card.
    const earned = run(next, call("B"));
    expect(earned.pendingCards).toMatchObject([
      { player: "carla", source: "streak" },
    ]);
  });
});

describe("when the host can skip", () => {
  it("a second skip changes nothing until the next word is in play", () => {
    const ended = skip(game());
    expect(skip(ended)).toBe(ended);
    expect(run(ended, nextRound, skipWord).phase.kind).toBe("roundEnd");
  });

  it("again after undoing a skip during an attack: the card comes back once", () => {
    const open = run(
      game({ ana: { hand: hand("block") }, bruno: { hand: hand("shield") } }),
      play("ana", "block"),
      at("bruno"),
    );
    const undone = restore({ state: open, at: 1000 }, skip(open), 1000);
    expect(undone.phase.kind).toBe("reaction");
    expect(cardsIn(undone, "ana")).toEqual([]);
    const next = run(undone, skipWord);
    expect(next.phase).toEqual(skip(open).phase);
    expect(next.players).toEqual(skip(open).players);
    expect(next.pauseReasons).toEqual([]);
  });

  it("with a streak and a prize card from one letter, only after both Continuar, and both are kept", () => {
    const both = run(
      game(
        { ana: { streak: 2 } },
        // The "q", a star no other letter shares.
        { round: makeRound({ prizePosition: 7 }) },
      ),
      call("Q"),
    );
    const keep = (state: GameState) =>
      run(state, {
        type: "resolveIncomingCard",
        pending: state.pendingCards[0]!.id,
        discard: player(state, "ana").hand.length,
      });
    expect(both.pendingCards).toHaveLength(1);
    expect(skip(both)).toBe(both);
    const second = keep(both);
    expect(second.pendingCards).toMatchObject([{ source: "prize" }]);
    expect(skip(second)).toBe(second);
    const settled = keep(second);
    const next = run(settled, skipWord);
    expect(player(next, "ana").hand).toEqual(player(settled, "ana").hand);
    expect(player(next, "ana").hand).toHaveLength(2);
    expect(player(next, "ana").score).toBe(6);
  });

  it.each<[string, CardDetails]>([
    ["a hand card", { kind: "hand", owner: "carla", index: 0 }],
    ["a played Double", { kind: "waiting", owner: "ana" }],
    ["the attack being aimed", { kind: "attack" }],
  ])(
    "with the details of %s open: the next turn's clock runs",
    (_, details) => {
      const next = run(
        game({
          ana: { hand: hand("double", "block") },
          carla: { hand: hand("shield") },
        }),
        play("ana", "double"),
        play("ana", "block"),
        { type: "openCardDetails", details },
        skipWord,
        nextRound,
      );
      expect(next.cardDetails).toBeNull();
      expect(next.pauseReasons).toEqual([]);
      expect(next.turnTimer?.endsAt).toBe(61_000);
      expect(cardsIn(next, "ana")).toEqual(["block"]);
    },
  );

  it("in a Points game, letter points that reached the target end the game after the skip", () => {
    const settings = {
      ...sampleSettings,
      gameEnd: { kind: "points", target: 7 } as const,
    };
    // Two "E" bring ana from 5 to 7.
    const reached = run(game({}, { settings }), call("E"), skipWord);
    expect(run(reached, nextRound).phase).toEqual({
      kind: "podium",
      winners: ["ana"],
    });
    const short = run(game({}, { settings }), call("P"), skipWord, nextRound);
    expect(short.phase.kind).not.toBe("podium");
  });
});

it("at any step of random games, a skip only gives back the open card, and the next word can be played", () => {
  const cards: CardId[] = [
    ...config.rarity.common,
    ...config.rarity.uncommon,
    ...config.rarity.rare,
    "deflect",
    "reverse",
  ];
  const letters = "ABDEIJOPQUXZ".split("") as Letter[];
  const ids = ["ana", "bruno", "carla"];
  const overWithRound: CardId[] = [
    "double",
    "extra-life",
    "toll",
    "all-or-nothing",
    "card-steal",
  ];
  const sorted = (held: HeldCard[]) =>
    held.map((h) => `${h.card} ${h.faceUp} ${h.roundsLeft}`).sort();
  // Phases a skip came in, so the walk can't pass by missing one.
  const seen = new Set<string>();

  for (let seed = 0; seed < 400; seed++) {
    const rng = createRng(seed, "skip-word");
    const seats = Object.fromEntries(
      ids.map((id) => {
        const held: HeldCard[] = [];
        while (held.length < 3) {
          const card = pick(rng, cards);
          if (isDefense(card) || !held.some((h) => h.card === card))
            held.push(toHeldCard(card));
        }
        return [id, { hand: held, roundPoints: 1 }];
      }),
    );
    let s = game(seats, { round: makeRound({ prizePosition: 7 }) });
    /** The card played and not settled yet, noted when it left the hand. */
    let open: { by: PlayerId; held: HeldCard } | null = null;

    for (let step = 0; step < 25 && s.phase.kind !== "roundEnd"; step++) {
      const where = `seed ${seed}, step ${step}, ${s.phase.kind}`;
      const ended = skip(s);
      if (s.pendingCards.length > 0) {
        expect(ended, where).toBe(s);
      } else {
        seen.add(s.phase.kind);
        expect(ended.phase, where).toMatchObject({
          kind: "roundEnd",
          end: { kind: "nobody", skipped: true },
        });
        for (const p of s.players) {
          const now = player(ended, p.id);
          const back = open?.by === p.id ? [open.held] : [];
          expect(sorted(now.hand), where).toEqual(sorted([...p.hand, ...back]));
          expect(now.hand.length, where).toBeLessThanOrEqual(config.handSize);
          const single = now.hand.filter((h) => !isDefense(h.card));
          expect(new Set(single.map((h) => h.card)).size, where).toBe(
            single.length,
          );
          expect([now.score, now.roundPoints, now.out], where).toEqual([
            p.score,
            p.roundPoints,
            p.out,
          ]);
        }
        expect(ended.effects, where).toEqual(
          s.effects.filter((e) => !overWithRound.includes(e.card)),
        );
        expect(
          [ended.turn, ended.turnTimer, ended.countdown, ended.cardDetails],
          where,
        ).toEqual([null, null, null, null]);
        expect(ended.pauseReasons, where).toEqual([]);

        // Refused when no last-place card is shown.
        let next = act(act(ended, nextRound), { type: "closeLastPlaceCards" });
        for (const { id } of next.pendingCards)
          next = act(next, {
            type: "resolveIncomingCard",
            pending: id,
            discard: "new",
          });
        expect(next.phase.kind, where).toBe("turn");
        expect(next.turnTimer?.endsAt, where).not.toBeNull();
      }

      const { targets } = hostView(s);
      const actions: ActionInput[] = [
        ...ids.flatMap((id) => [
          ...player(s, id).hand.map((h) => play(id, h.card)),
          ...player(s, id).hand.map((h): ActionInput => ({
            type: "chooseSteal",
            from: id,
            card: h.card,
          })),
        ]),
        ...targets.flatMap((id) => [at(id), deflectTo(id)]),
        ...(["shield", "reverse", "deflect", "capture"] as const).map(
          (card): ActionInput => ({ type: "playDefense", card }),
        ),
        { type: "letAttackThrough" },
        { type: "declineAfterMiss" },
        { type: "judgeGuess", correct: false },
        ...letters.flatMap((letter): ActionInput[] => [
          call(letter),
          { type: "chooseLetter", letter },
        ]),
        { type: "choosePosition", position: randomInt(rng, 13) },
        ...s.pendingCards.map(({ id }): ActionInput => ({
          type: "resolveIncomingCard",
          pending: id,
          discard: randomInt(rng, 4),
        })),
      ];
      // Shuffled by picking until one is accepted.
      for (let tries = 0; tries < 200; tries++) {
        const action = pick(rng, actions);
        const next = act(s, action, 1000, seed * 100 + step);
        if (next === s) continue;
        if (action.type === "playCard") {
          const held = player(s, action.player).hand.find(
            (h) => h.card === action.card,
          )!;
          open = { by: action.player, held };
        }
        if (["turn", "afterMiss", "roundEnd"].includes(next.phase.kind))
          open = null;
        s = next;
        break;
      }
    }
  }
  expect([...seen].sort()).toEqual([
    "afterMiss",
    "choosingLetter",
    "choosingPosition",
    "choosingRedirectTarget",
    "choosingSteal",
    "choosingTarget",
    "cutInGuess",
    "reaction",
    "turn",
  ]);
});
