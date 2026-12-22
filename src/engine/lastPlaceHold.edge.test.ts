import { describe, expect, it } from "vitest";
import { makePlayer, makeRound, makeState, sampleSettings } from "../fixtures";
import { config } from "./config";
import { isDefense } from "./deck";
import { toHeldCard } from "./hand";
import { reduce } from "./reduce";
import { createRng } from "./rng";
import type {
  ActionInput,
  CardId,
  GameState,
  HeldCard,
  PlayerId,
  Settings,
} from "./types";
import { hostView, publicView } from "./view";

// The last-place hold (getting-cards.md, Last place) against everything else
// that can happen between two rounds.

const act = (state: GameState, input: ActionInput, now = 1000, seed = 1) =>
  reduce(state, { ...input, now, seed });
const next = (state: GameState, now?: number, seed?: number) =>
  act(state, { type: "nextRound" }, now, seed);
/** Continuar. */
const goOn = (state: GameState, now?: number, seed?: number) =>
  act(state, { type: "closeLastPlaceCards" }, now, seed);
const leave = (state: GameState, player: PlayerId, now?: number) =>
  act(state, { type: "playerLeaves", player }, now);
const giveUp = (state: GameState, now?: number) =>
  act(
    state,
    {
      type: "resolveIncomingCard",
      pending: state.pendingCards[0]!.id,
      discard: "new",
    },
    now,
  );

const full: CardId[] = ["block", "curse", "double"];
const turnMs = sampleSettings.turnSeconds * 1000;
const withShop: Partial<Settings> = { shop: true };

const seat = (id: PlayerId, score: number, hand: CardId[] = []) =>
  makePlayer(id, { score, hand: hand.map(toHeldCard) });

/** Round 1 is over; ana started it. */
const roundEnd = (
  players: GameState["players"],
  settings: Partial<Settings> = {},
  overrides: Partial<GameState> = {},
) =>
  makeState({
    phase: { kind: "roundEnd", end: { kind: "completed" } },
    turn: null,
    settings: { ...sampleSettings, ...settings },
    players,
    nextId: 10,
    ...overrides,
  });

/** ana (full) and bruno (room) tied for last; carla and dora ahead. */
const tied = (settings?: Partial<Settings>) =>
  roundEnd(
    [
      seat("ana", 0, full),
      seat("bruno", 0),
      seat("carla", 5),
      seat("dora", 9, ["toll"]),
    ],
    settings,
  );

const handOf = (state: GameState, id: PlayerId) =>
  state.players.find((p) => p.id === id)!.hand;
const kinds = (state: GameState) => state.events.map((e) => e.kind);
const shown = (state: GameState) =>
  publicView(state).lastPlaceCards?.map((c) => c.player);

/** The card each player was given, from the press that showed them. */
const given = (held: GameState) =>
  held.events.flatMap((e) =>
    e.kind === "cardEarned" ? [[e.player, e.card] as const] : [],
  );

/** The real card behind each shown one, through the position it opens. */
const pointed = (held: GameState) =>
  publicView(held).lastPlaceCards!.map(({ player, at }) => {
    if (at.kind === "pending")
      return [
        player,
        held.pendingCards.find((p) => p.id === at.id)?.card,
      ] as const;
    if (at.kind === "attack" || at.kind === "waiting")
      throw new Error(`${player}'s card points at ${at.kind}`);
    return [player, handOf(held, at.owner)[at.index]?.card] as const;
  });

describe("nothing but Continuar moves the game during the hold", () => {
  // Every action that must do nothing. The others: Continuar,
  // endGame, setPause, card details, players, the mode and the ticks have their tests.
  type Allowed =
    | "closeLastPlaceCards"
    | "endGame"
    | "setPause"
    | "openCardDetails"
    | "closeCardDetails"
    | "playerLeaves"
    | "playerJoins"
    | "setScreenMode"
    | "setTickSeconds";
  // A Record, so a new action has to pick a side.
  const refused: {
    [K in Exclude<ActionInput["type"], Allowed>]: Extract<
      ActionInput,
      { type: K }
    >;
  } = {
    openLobby: { type: "openLobby" },
    addPlayer: { type: "addPlayer", name: "Eva" },
    removePlayer: { type: "removePlayer", player: "ana" },
    movePlayer: { type: "movePlayer", player: "ana", toIndex: 2 },
    renamePlayer: { type: "renamePlayer", player: "ana", name: "Eva" },
    updateSettings: { type: "updateSettings", settings: { shop: true } },
    createGame: { type: "createGame" },
    openWords: { type: "openWords" },
    swapWord: { type: "swapWord", index: 0 },
    editWord: { type: "editWord", index: 0, word: "bolo", category: "food" },
    moreWords: { type: "moreWords" },
    startRound: { type: "startRound" },
    nextRound: { type: "nextRound" },
    closeNobodyCanBuy: { type: "closeNobodyCanBuy" },
    playAgain: { type: "playAgain" },
    backToLobby: { type: "backToLobby" },
    callLetter: { type: "callLetter", letter: "A" },
    guessWord: { type: "guessWord", guess: "pão de queijo", by: "dora" },
    judgeGuess: { type: "judgeGuess", correct: true, by: "dora" },
    passTurn: { type: "passTurn" },
    timerExpired: { type: "timerExpired", timerId: "1" },
    playCard: { type: "playCard", player: "dora", card: "cut-in" },
    chooseTarget: { type: "chooseTarget", target: "ana" },
    choosePosition: { type: "choosePosition", position: 0 },
    chooseLetter: { type: "chooseLetter", letter: "A" },
    chooseSteal: { type: "chooseSteal", from: "ana", card: "block" },
    playDefense: { type: "playDefense", card: "shield" },
    letAttackThrough: { type: "letAttackThrough" },
    chooseRedirectTarget: { type: "chooseRedirectTarget", target: "ana" },
    declineAfterMiss: { type: "declineAfterMiss" },
    resolveIncomingCard: {
      type: "resolveIncomingCard",
      pending: 10,
      discard: 0,
    },
    shopChoose: { type: "shopChoose", option: "rare" },
    shopBuy: { type: "shopBuy" },
    shopSkip: { type: "shopSkip" },
    undo: { type: "undo" },
  };

  const held = next(
    roundEnd(
      [
        seat("ana", 0, full),
        seat("bruno", 0, ["pressure"]),
        seat("carla", 9, ["shield"]),
        seat("dora", 9, ["cut-in"]),
      ],
      withShop,
    ),
  );
  it.each(Object.values(refused))("$type is refused", (input) => {
    expect(held.pendingCards[0]?.id).toBe(10);
    expect(act(held, input)).toBe(held);
  });
});

describe("every size of tie", () => {
  // Hands of 0 to 3, some with a defense, so the cards land everywhere.
  const hands: CardId[][] = [
    full,
    [],
    ["shield", "curse"],
    ["reverse", "reverse", "pressure"],
    ["x-ray"],
    ["deflect", "block", "curse"],
    ["pressure", "double"],
  ];

  it.each([1, 2, 3, 4, 5, 6, 7])(
    "%i in last place: each shown card is the one they got, then the full hands choose and one round starts",
    (count) => {
      for (let seed = 1; seed <= 10; seed++) {
        // Turned by the seed, so every hand also ends up alone or first.
        const last = Array.from({ length: count }, (_, i) =>
          seat(`p${i}`, 0, hands[(i + seed) % hands.length]),
        );
        const start = roundEnd([
          seat("top", 9),
          ...last,
          ...(count === 1 ? [seat("mid", 5)] : []),
        ]);
        const held = next(start, 1000, seed);
        const choosers = last
          .filter((p) => p.hand.length === config.handSize)
          .map((p) => p.id);
        expect(given(held).map(([id]) => id)).toEqual(last.map((p) => p.id));

        let state = held;
        if (count > 1 || choosers.length === 0) {
          expect(pointed(held)).toEqual(given(held));
          for (const { player, card } of publicView(held).lastPlaceCards!) {
            const real = given(held).find(([id]) => id === player)![1];
            expect(card.faceDown).toBe(isDefense(real));
          }
          expect(publicView(held).pendingCards).toEqual([]);
          state = goOn(held, 1000, seed);
        }
        expect(state.pendingCards.map((p) => p.player)).toEqual(choosers);
        for (const id of choosers) {
          expect(state.phase.kind).toBe("roundEnd");
          expect(state.pendingCards[0]?.player).toBe(id);
          state = giveUp(state);
        }
        expect(state.phase.kind).toBe("turn");
        expect(state.roundNumber).toBe(2);
        expect(state.usedWords).toHaveLength(1);
        expect(state.pauseReasons).toEqual([]);
        expect(state.players.map((p) => p.score)).toEqual(
          start.players.map((p) => p.score),
        );
      }
    },
  );
});

describe("rare cards", () => {
  const toll = (roundsLeft: number): HeldCard => ({
    ...toHeldCard("toll"),
    roundsLeft,
  });

  it("a rare expiring from a full hand makes room, and the shown card is the new one", () => {
    const ana = makePlayer("ana", {
      hand: [toll(1), toHeldCard("shield"), toHeldCard("curse")],
    });
    const held = next(roundEnd([ana, seat("bruno", 4), seat("carla", 9)]));
    expect(held.pendingCards).toEqual([]);
    expect(publicView(held).lastPlaceCards).toMatchObject([
      { player: "ana", at: { kind: "hand", owner: "ana", index: 2 } },
    ]);
    expect(pointed(held)).toEqual(given(held));
    expect(goOn(held).phase.kind).toBe("turn");
  });

  it("a rare last-place card is shown with its 3 rounds and starts the round with them", () => {
    const start = roundEnd([seat("ana", 0), seat("bruno", 4), seat("c", 9)]);
    // 1 time in 10, so some of these seeds give one.
    const rare = Array.from({ length: 100 }, (_, i) =>
      next(start, 1000, i + 1),
    ).filter((held) => handOf(held, "ana")[0]?.roundsLeft != null);
    expect(rare.length).toBeGreaterThan(0);
    for (const held of rare) {
      expect(publicView(held).lastPlaceCards?.[0]?.card).toEqual({
        faceDown: false,
        card: handOf(held, "ana")[0]!.card,
        roundsLeft: config.rareExpiryRounds,
      });
      expect(handOf(goOn(held), "ana")[0]?.roundsLeft).toBe(
        config.rareExpiryRounds,
      );
    }
  });
});

describe("the shop after the hold", () => {
  it("nobody able to pay: the notice comes with Continuar and waits for its own", () => {
    const held = next(
      roundEnd([seat("ana", 0), seat("bruno", 1), seat("carla", 1)], withShop),
    );
    expect(kinds(held)).toEqual(["cardEarned", "lastPlaceShown"]);
    const notice = goOn(held, 50_000);
    expect(kinds(notice)).toEqual(["lastPlaceClosed", "shopSkipped"]);
    expect(notice.phase).toMatchObject({ kind: "shop", nobodyCanBuy: true });
    const started = act(notice, { type: "closeNobodyCanBuy" }, 60_000);
    expect(started.phase.kind).toBe("turn");
    expect(started.turnTimer?.endsAt).toBe(60_000 + turnMs);
  });

  it("a tied full hand chooses between Continuar and the shop, which gets its whole clock", () => {
    // The shop starts with carla, the first who can pay.
    const round = makeRound({ startingPlayer: "bruno" });
    const choosing = goOn(next({ ...tied(withShop), round }), 50_000);
    expect(choosing.phase.kind).toBe("roundEnd");
    expect(choosing.countdown).toBeNull();
    const shop = giveUp(choosing, 90_000);
    expect(shop.phase.kind).toBe("shop");
    expect(shop.countdown).toMatchObject({
      owner: "carla",
      remainingMs: config.shopSeconds * 1000,
    });
    expect(shop.countdown!.endsAt).toBeGreaterThanOrEqual(
      90_000 + config.shopSeconds * 1000,
    );
    expect(shop.pauseReasons).toEqual([]);
  });

  it("a player who joined during the hold takes a shop turn but gets no last-place card", () => {
    const held = next(
      roundEnd([seat("ana", 3), seat("bruno", 5), seat("carla", 9)], withShop),
    );
    const joined = act(held, { type: "playerJoins", name: "Eva" });
    const eva = joined.players.at(-1)!;
    expect(shown(joined)).toEqual(["ana"]);
    const shop = goOn(joined);
    expect(shop.phase).toMatchObject({
      kind: "shop",
      order: ["bruno", "carla", eva.id, "ana"],
    });
    expect(handOf(shop, eva.id)).toEqual([]);
  });
});

describe("players who come and go during the hold", () => {
  it("a shown player who leaves and comes back is a new player with no card", () => {
    const left = leave(next(tied()), "bruno");
    const back = act(left, { type: "playerJoins", name: "bruno" });
    const again = back.players.at(-1)!;
    expect(again).toMatchObject({ name: "bruno", score: 0, hand: [] });
    expect(again.id).not.toBe("bruno");
    expect(shown(back)).toEqual(["ana"]);

    const started = giveUp(goOn(back));
    expect(started.phase.kind).toBe("turn");
    expect(handOf(started, again.id)).toEqual([]);
  });

  it("the last shown player leaving from the menu starts the round stopped, with a whole clock", () => {
    const held = next(
      roundEnd([seat("ana", 0), seat("bruno", 4), seat("carla", 9)]),
    );
    const menu = act(held, { type: "setPause", reason: "menu", paused: true });
    const started = leave(menu, "ana", 5000);
    expect(started.phase.kind).toBe("turn");
    // ana started round 1, so the one seated after her starts round 2.
    expect(started.turn?.player).toBe("bruno");
    expect(started.turnTimer?.endsAt).toBeNull();
    const closed = act(
      started,
      { type: "setPause", reason: "menu", paused: false },
      70_000,
    );
    expect(closed.turnTimer?.endsAt).toBe(70_000 + turnMs);
  });

  it("the last shown player leaving with their card's details open leaves none open", () => {
    const held = next(
      roundEnd([seat("ana", 0), seat("bruno", 4), seat("carla", 9)]),
    );
    const { at } = publicView(held).lastPlaceCards![0]!;
    const open = act(held, { type: "openCardDetails", details: at });
    const started = leave(open, "ana");
    expect(started.phase.kind).toBe("turn");
    expect(started.cardDetails).toBeNull();
    expect(started.pauseReasons).toEqual([]);
    expect(started.turnTimer?.endsAt).not.toBeNull();
  });

  it("everyone ahead leaving keeps the tied cards shown, and the last two can't leave", () => {
    const held = leave(leave(next(tied()), "carla"), "dora");
    expect(shown(held)).toEqual(["ana", "bruno"]);
    expect(leave(held, "ana")).toBe(held);
    expect(giveUp(goOn(held)).phase.kind).toBe("turn");
  });
});

describe("the hold in a saved or finished game", () => {
  it("switching the screen mode changes nothing else", () => {
    const held = next(tied());
    const split = act(held, { type: "setScreenMode", mode: "split" });
    expect(publicView(split).lastPlaceCards).toEqual(
      publicView(held).lastPlaceCards,
    );
    expect(split.heldBack).toEqual(held.heldBack);
    expect(goOn(split).phase).toEqual(goOn(held).phase);
  });

  it("a game saved as JSON during the hold or the choice goes on the same", () => {
    const save = (state: GameState) =>
      JSON.parse(JSON.stringify(state)) as GameState;
    const held = next(tied(withShop));
    const choosing = goOn(held, 2000, 7);
    expect(publicView(save(held))).toEqual(publicView(held));
    expect(goOn(save(held), 2000, 7)).toEqual(choosing);
    expect(giveUp(save(choosing), 3000)).toEqual(giveUp(choosing, 3000));
  });

  it("Play Again after ending the game during the hold starts clean", () => {
    const ended = act(next(tied()), { type: "endGame" });
    expect(ended.players.map((p) => p.score)).toEqual([0, 0, 5, 9]);
    const again = act(ended, { type: "playAgain" });
    expect(again.phase.kind).toBe("turn");
    expect(again.heldBack ?? []).toEqual([]);
    expect(again.pendingCards).toEqual([]);
    expect(publicView(again).lastPlaceCards).toBeNull();

    const lobby = act(ended, { type: "backToLobby" });
    expect(lobby.heldBack ?? []).toEqual([]);
  });
});

// cards.md, Hidden defense cards: another defense must look the same.
it("no view changes when the held defenses are other defenses", () => {
  const other = (card: CardId): CardId =>
    !isDefense(card) ? card : card === "shield" ? "capture" : "shield";
  const swap = (state: GameState): GameState => ({
    ...state,
    players: state.players.map((p) => ({
      ...p,
      hand: p.hand.map((h) => ({ ...h, card: other(h.card) })),
    })),
    pendingCards: state.pendingCards.map((p) => ({
      ...p,
      card: other(p.card),
    })),
    events: state.events.map((e) =>
      e.kind === "cardEarned" ? { ...e, card: other(e.card) } : e,
    ),
  });
  const held = next(tied());
  expect(given(held).every(([, card]) => isDefense(card))).toBe(true);
  const opened = publicView(held).lastPlaceCards!.map(({ at }) =>
    act(held, { type: "openCardDetails", details: at }),
  );
  for (const state of [held, ...opened, goOn(held)]) {
    expect(publicView(swap(state))).toEqual(publicView(state));
    expect(hostView(swap(state))).toEqual(hostView(state));
  }
});

// Whatever the host does between rounds, for several rounds in a row.
it("any sequence around the hold keeps hands, scores, turns and replays right", () => {
  let holds = 0;
  let ended = 0;
  for (let seed = 1; seed <= 25; seed++) {
    const rng = createRng(seed, "walk");
    const pick = <T>(list: readonly T[]) =>
      list[Math.floor(rng() * list.length)]!;
    let state = roundEnd(
      ["ana", "bruno", "carla", "dora", "eva"].map((id) =>
        seat(
          id,
          pick([0, 0, 3, 9]),
          pick([full, [], ["shield", "toll"], ["deflect", "cut-in", "x-ray"]]),
        ),
      ),
      { gameEnd: { kind: "endless" }, shop: seed % 2 === 0 },
    );
    for (let step = 0; step < 30; step++) {
      const hold = publicView(state).lastPlaceCards;
      const pending = state.pendingCards[0];
      const actions: ActionInput[] = [
        { type: "nextRound" },
        { type: "closeLastPlaceCards" },
        { type: "playerLeaves", player: pick(state.players).id },
        { type: "playerJoins", name: `N${state.nextId}` },
        {
          type: "setPause",
          reason: pick(["manual", "menu"] as const),
          paused: rng() < 0.4,
        },
        { type: "closeCardDetails" },
        { type: "shopSkip" },
        ...(hold
          ? [{ type: "openCardDetails" as const, details: pick(hold).at }]
          : []),
        ...(pending
          ? [
              {
                type: "resolveIncomingCard" as const,
                pending: pending.id,
                discard: pick(["new", 0, 1, 2, 3] as const),
              },
            ]
          : []),
        // To the next round end; a wrong guess never scores.
        ...(state.phase.kind === "turn"
          ? Array.from({ length: 12 }, () => ({
              type: "judgeGuess" as const,
              correct: false,
            }))
          : []),
      ];
      const action = pick(actions);
      const now = 1000 * step;
      const after = act(state, action, now, seed + step);
      expect(act(structuredClone(state), action, now, seed + step)).toEqual(
        after,
      );
      if (after === state) continue;

      for (const p of after.players) {
        expect(p.hand.length).toBeLessThanOrEqual(config.handSize);
        const single = p.hand.map((h) => h.card).filter((c) => !isDefense(c));
        expect(new Set(single).size).toBe(single.length);
        const before = state.players.find((b) => b.id === p.id);
        if (before) expect(p.score).toBe(before.score);
      }
      const ids = after.events.map((e) => e.id);
      expect(new Set(ids).size).toBe(ids.length);

      const view = publicView(after);
      if (view.lastPlaceCards) {
        holds++;
        expect(view.lastPlaceCards.length).toBeGreaterThan(0);
        expect(after.phase.kind).toBe("roundEnd");
        expect(after.turnTimer).toBeNull();
        expect(after.countdown).toBeNull();
        // Only a leaver or Continuar takes a card off the screen.
        if (hold)
          expect(view.lastPlaceCards).toEqual(
            hold.filter((c) => after.players.some((p) => p.id === c.player)),
          );
        expect(pointed(after).every(([, card]) => card)).toBe(true);
      } else if (hold) {
        ended++;
        expect(["closeLastPlaceCards", "playerLeaves"]).toContain(action.type);
        // Never stuck: a choice, the shop or the round comes next.
        expect(
          after.pendingCards.length > 0 || after.phase.kind !== "roundEnd",
        ).toBe(true);
      }
      if (after.phase.kind === "turn") {
        const turn = after.players.find((p) => p.id === after.turn?.player);
        expect(turn?.out).toBe(false);
        expect(after.heldBack ?? []).toEqual([]);
        expect(after.roundNumber - state.roundNumber).toBeLessThanOrEqual(1);
      }
      state = after;
    }
  }
  // The walk did reach what it checks.
  expect(holds).toBeGreaterThan(20);
  expect(ended).toBeGreaterThan(8);
});
