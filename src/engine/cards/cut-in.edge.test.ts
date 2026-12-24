import { describe, expect, it } from "vitest";
import { cardWait, makePlayer, makeRound, makeState } from "../../fixtures";
import { continueHeldCards } from "../../fixtures/fix-streak-card-dismiss";
import { toHeldCard } from "../hand";
import { reduce } from "../reduce";
import { startTimer } from "../timer";
import type {
  ActionInput,
  ActiveEffect,
  CardId,
  GameState,
  Letter,
  Player,
  RoundState,
} from "../types";
import { hostView } from "../view";

/** Ana to play with a 60 s turn timer started at 0 (ends at 60000). */
function setup(
  options: {
    hands?: Partial<Record<string, CardId[]>>;
    players?: Partial<Record<string, Partial<Player>>>;
    effects?: Omit<ActiveEffect, "id" | "sinceRound" | "spent">[];
    round?: Partial<RoundState>;
    turnPlayer?: string;
  } = {},
): GameState {
  const hands = options.hands ?? { bruno: ["cut-in"] };
  const turnPlayer = options.turnPlayer ?? "ana";
  const state = makeState({
    players: ["ana", "bruno", "carla"].map((id) =>
      makePlayer(id, {
        hand: (hands[id] ?? []).map(toHeldCard),
        ...options.players?.[id],
      }),
    ),
    round: makeRound(options.round),
    turn: { player: turnPlayer },
    effects: (options.effects ?? []).map((e, i) => ({
      ...e,
      id: 100 + i,
      sinceRound: 1,
      spent: false,
    })),
  });
  return startTimer(
    state,
    "turnTimer",
    { kind: "turn", owner: turnPlayer, durationMs: 60000 },
    0,
  );
}

// The host presses Continuar on every streak card shown.
const act = (state: GameState, input: ActionInput, now: number) =>
  continueHeldCards(reduce(state, { ...input, now, seed: 7 }), now, 7);

const cutIn = (state: GameState, now = 10000, player = "bruno") =>
  act(state, { type: "playCard", player, card: "cut-in" }, now);

const judge = (state: GameState, correct: boolean, now = 30000) =>
  act(state, { type: "judgeGuess", correct }, now);

const pass = (state: GameState) =>
  act(state, { type: "passTurn" }, state.turnTimer?.endsAt ?? 0);

const player = (state: GameState, id: string) =>
  state.players.find((p) => p.id === id)!;

describe("cut-in edge cases", () => {
  it("is refused during the turn player's after-miss pause, and allowed once Second Chance keeps the turn", () => {
    const state = setup({
      hands: { ana: ["second-chance"], bruno: ["cut-in"] },
    });
    const missed = act(state, { type: "guessWord", guess: "batata" }, 5000);
    expect(missed.phase.kind).toBe("afterMiss");
    expect(cutIn(missed, 6000)).toBe(missed);

    const kept = act(
      missed,
      { type: "playCard", player: "ana", card: "second-chance" },
      8000,
    );
    // 55 s left at the miss, resumed at 8000.
    expect(kept.turnTimer).toMatchObject({
      endsAt: 63000 + cardWait("secondChance"),
    });
    const opened = cutIn(kept, 10000);
    expect(opened.phase).toMatchObject({ kind: "cutInGuess", player: "bruno" });
    expect(opened.turnTimer).toMatchObject({
      endsAt: null,
      remainingMs: 53000 + cardWait("secondChance"),
    });
    const next = judge(opened, false, 30000);
    expect(next.turnTimer).toMatchObject({
      endsAt: 83000 + cardWait("secondChance"),
    });
    expect(next.turn).toEqual(kept.turn);
  });

  it("a right Cut In guess pays the guesser's Toll to the player who played it", () => {
    const state = setup({
      effects: [{ card: "toll", from: "carla", on: "bruno" }],
    });
    const next = judge(cutIn(state), true);
    expect(next.phase).toMatchObject({
      kind: "roundEnd",
      end: { kind: "guessed", by: "bruno" },
    });
    // 11 hidden letters: 22, half to carla.
    expect(player(next, "bruno").roundPoints).toBe(11);
    expect(player(next, "carla").roundPoints).toBe(11);
    expect(player(next, "ana").roundPoints).toBe(0);
  });

  it("a right Cut In guess adds to the guesser's streak and carries it, and resets the turn player's", () => {
    const state = setup({ players: { ana: { streak: 1 } } });
    const next = judge(cutIn(state), true);
    expect(player(next, "bruno").streak).toBe(1);
    expect(player(next, "ana").streak).toBe(0);
  });

  it("a Toll the guesser played on the turn player pays nothing when the guesser cuts in and wins", () => {
    const state = setup({
      effects: [{ card: "toll", from: "bruno", on: "ana" }],
    });
    const next = judge(cutIn(state), true);
    expect(player(next, "bruno").roundPoints).toBe(22);
    expect(player(next, "ana").roundPoints).toBe(0);
  });

  it("the guesser's All or Nothing from their own last turn doesn't triple a later Cut In guess", () => {
    // Owner decision 47: All or Nothing ends with the turn.
    const state = setup({
      turnPlayer: "bruno",
      hands: { bruno: ["all-or-nothing", "cut-in"] },
      players: { bruno: { roundPoints: 1, score: 1 } },
    });
    const bet = act(
      state,
      { type: "playCard", player: "bruno", card: "all-or-nothing" },
      1000,
    );
    const carlaTurn = pass(bet);
    expect(carlaTurn.turn?.player).toBe("carla");
    const anaReal = pass(carlaTurn);
    expect(anaReal.turn?.player).toBe("ana");
    const now = anaReal.turnTimer!.endsAt! - 50000;
    const next = judge(cutIn(anaReal, now), true, now + 1000);
    expect(player(next, "bruno").roundPoints).toBe(1 + 22);
  });

  it("a missed Cut In with Extra Life on the guesser keeps them in at the base limit", () => {
    const state = setup({
      players: { bruno: { wrongGuesses: 1 } },
      effects: [{ card: "extra-life", from: "bruno", on: "bruno" }],
    });
    const next = judge(cutIn(state), false);
    expect(player(next, "bruno").wrongGuesses).toBe(2);
    expect(player(next, "bruno").out).toBe(false);
  });

  it("a cursed player's right Cut In guess scores in full and the curse stays", () => {
    const state = setup({
      effects: [{ card: "curse", from: "carla", on: "bruno" }],
    });
    const next = judge(cutIn(state), true);
    expect(player(next, "bruno").roundPoints).toBe(22);
    expect(next.effects.some((e) => e.card === "curse")).toBe(true);
  });

  it("a missed Cut In leaves the guesser's frozen carried streak alone", () => {
    const state = setup({
      players: { bruno: { streak: 2, streakFrozen: true } },
    });
    const next = judge(cutIn(state), false);
    expect(player(next, "bruno").streak).toBe(2);
  });

  it("a right Cut In guess that completes a carried streak and reveals the star gives the streak card and no prize", () => {
    const state = setup({
      hands: { bruno: ["cut-in", "shield", "extra-life"] },
      players: { bruno: { streak: 2, streakFrozen: true } },
      round: { prizePosition: 0 },
    });
    const next = judge(cutIn(state), true);
    const bruno = player(next, "bruno");
    expect(bruno.hand).toHaveLength(3);
    expect(bruno.streak).toBe(0);
    expect(next.pendingCards).toEqual([]);
    expect(
      next.events.flatMap((e) => (e.kind === "cardEarned" ? [e.source] : [])),
    ).toEqual(["streak"]);
    // owner decision 126: the word plays first, then the card, until Continuar
    expect(next.events.map((e) => e.kind).slice(-3)).toEqual([
      "roundEnded",
      "cardEarned",
      "incomingCardResolved",
    ]);
    expect(next.phase.kind).toBe("roundEnd");
  });

  it("two players cut in on the same turn: both misses count for themselves and the turn keeps its time", () => {
    const state = setup({ hands: { bruno: ["cut-in"], carla: ["cut-in"] } });
    const first = judge(cutIn(state, 10000), false, 30000);
    expect(first.turnTimer).toMatchObject({ endsAt: 80000 });
    const second = cutIn(first, 40000, "carla");
    expect(second.turnTimer).toMatchObject({
      endsAt: null,
      remainingMs: 40000,
    });
    const next = judge(second, false, 50000);
    expect(player(next, "bruno").wrongGuesses).toBe(1);
    expect(player(next, "carla").wrongGuesses).toBe(1);
    expect(player(next, "ana").wrongGuesses).toBe(0);
    expect(next.turn).toEqual(state.turn);
    expect(next.turnTimer).toMatchObject({ endsAt: 90000 });
  });

  it("after a missed Cut In, a second player's right Cut In wins the round", () => {
    const state = setup({ hands: { bruno: ["cut-in"], carla: ["cut-in"] } });
    const missed = judge(cutIn(state), false);
    expect(hostView(missed).cutIn).toEqual(["carla"]);
    const next = judge(cutIn(missed, 40000, "carla"), true, 50000);
    expect(next.phase).toMatchObject({
      kind: "roundEnd",
      end: { kind: "guessed", by: "carla" },
    });
  });

  it("the turn player can't answer the guess of someone who cut in", () => {
    const opened = cutIn(setup());
    expect(
      act(opened, { type: "judgeGuess", correct: true, by: "ana" }, 30000),
    ).toBe(opened);
    expect(
      act(
        opened,
        { type: "guessWord", guess: "pão de queijo", by: "ana" },
        30000,
      ),
    ).toBe(opened);
  });

  it("a player under another player's Banned Letter can cut in and type a guess with that letter", () => {
    const state = setup({ round: { banned: [{ letter: "Q", by: "carla" }] } });
    const next = act(
      cutIn(state),
      { type: "guessWord", guess: "pão de queijo", by: "bruno" },
      30000,
    );
    expect(next.phase).toMatchObject({
      kind: "roundEnd",
      end: { kind: "guessed", by: "bruno" },
    });
  });

  it("the guesser's own Banned Letter survives their Cut In and lifts when their turn starts", () => {
    const state = setup({ round: { banned: [{ letter: "Z", by: "bruno" }] } });
    const missed = judge(cutIn(state), false);
    expect(missed.round?.banned).toEqual([{ letter: "Z", by: "bruno" }]);
    const brunoTurn = pass(missed);
    expect(brunoTurn.turn?.player).toBe("bruno");
    expect(brunoTurn.round?.banned).toEqual([]);
  });

  it("a blocked player can cut in and still loses their next turn", () => {
    const state = setup({
      effects: [{ card: "block", from: "carla", on: "bruno" }],
    });
    const missed = judge(cutIn(state), false);
    expect(pass(missed).turn?.player).toBe("carla");
  });

  it("the peek and card details during the guess hold it, and the turn keeps its exact time", () => {
    const state = setup({
      hands: { bruno: ["cut-in"], carla: ["extra-life"] },
    });
    const opened = cutIn(state, 10000);
    const peek = act(
      opened,
      { type: "setPause", reason: "peek", paused: true },
      12000,
    );
    expect(judge(peek, false, 13000)).toBe(peek);
    const unpeeked = act(
      peek,
      { type: "setPause", reason: "peek", paused: false },
      14000,
    );
    const details = act(
      unpeeked,
      { type: "openCardDetails", details: { owner: "carla", index: 0 } },
      15000,
    );
    expect(judge(details, false, 16000)).toBe(details);
    const closed = act(details, { type: "closeCardDetails" }, 25000);
    expect(closed.turnTimer).toMatchObject({
      endsAt: null,
      remainingMs: 50000,
    });
    const next = judge(closed, false, 30000);
    expect(player(next, "bruno").wrongGuesses).toBe(1);
    expect(next.turnTimer).toMatchObject({ endsAt: 80000 });
  });

  it("the host's pause during the guess leaves the turn's time exact", () => {
    const opened = cutIn(setup(), 10000);
    const paused = act(
      opened,
      { type: "setPause", reason: "manual", paused: true },
      20000,
    );
    const resumed = act(
      paused,
      { type: "setPause", reason: "manual", paused: false },
      40000,
    );
    expect(resumed.turnTimer).toMatchObject({
      endsAt: null,
      remainingMs: 50000,
    });
    expect(judge(resumed, false, 50000).turnTimer).toMatchObject({
      endsAt: 100000,
    });
  });

  it("a host pause refuses a new Cut In", () => {
    const paused = act(
      setup(),
      { type: "setPause", reason: "manual", paused: true },
      5000,
    );
    expect(cutIn(paused)).toBe(paused);
  });

  it("when the turn player leaves during a Cut In, their turn passes to the next player", () => {
    const opened = cutIn(setup(), 10000);
    const next = act(opened, { type: "playerLeaves", player: "ana" }, 20000);
    expect(next.players.map((p) => p.id)).toEqual(["bruno", "carla"]);
    expect(next.turn?.player).toBe("bruno");
  });

  it("when the guesser leaves, the turn they cut into goes on with the time it had", () => {
    const opened = cutIn(setup(), 10000);
    const next = act(opened, { type: "playerLeaves", player: "bruno" }, 20000);
    expect(next.phase).toEqual({ kind: "turn" });
    expect(next.turn).toEqual(opened.turn);
    expect(next.pauseReasons).not.toContain("reaction");
    expect(next.turnTimer).toMatchObject({ endsAt: 70000 });
  });

  it("when a third player leaves during the guess, the guess still waits with the timer stopped", () => {
    const opened = cutIn(setup(), 10000);
    const next = act(opened, { type: "playerLeaves", player: "carla" }, 20000);
    expect(next.phase).toMatchObject({ kind: "cutInGuess", player: "bruno" });
    expect(next.turnTimer).toMatchObject({ endsAt: null, remainingMs: 50000 });
    expect(player(judge(next, false), "bruno").wrongGuesses).toBe(1);
  });

  it("a Cut In with 1 ms left keeps that 1 ms: the host can't pass during the guess, nor until it runs out after", () => {
    const opened = cutIn(setup(), 59999);
    expect(opened.turnTimer).toMatchObject({ endsAt: null, remainingMs: 1 });
    expect(act(opened, { type: "passTurn" }, 90000)).toBe(opened);
    const missed = judge(opened, false, 90000);
    expect(missed.turnTimer).toMatchObject({ endsAt: 90001 });
    expect(act(missed, { type: "passTurn" }, 90000)).toBe(missed);
    expect(act(missed, { type: "passTurn" }, 90001).turn?.player).toBe("bruno");
  });

  it("the same Cut In sequence with the same values gives the same game", () => {
    const run = () => {
      let state = setup({
        hands: { bruno: ["cut-in"], carla: ["cut-in"] },
        round: { prizePosition: 0 },
      });
      state = cutIn(state, 10000);
      state = judge(state, false, 20000);
      state = cutIn(state, 25000, "carla");
      state = judge(state, true, 30000);
      return state;
    };
    expect(run()).toEqual(run());
  });

  it("a Double leaves the offer open, and the next turn offers it to the other holders only", () => {
    const state = setup({
      hands: { ana: ["double"], bruno: ["cut-in"], carla: ["cut-in"] },
    });
    expect(hostView(state).cutIn).toEqual(["bruno", "carla"]);
    const doubled = act(
      state,
      { type: "playCard", player: "ana", card: "double" },
      1000,
    );
    expect(hostView(doubled).cutIn).toEqual(["bruno", "carla"]);
    expect(cutIn(doubled).phase).toMatchObject({
      kind: "cutInGuess",
      player: "bruno",
    });

    const brunoTurn = pass(doubled);
    expect(brunoTurn.turn?.player).toBe("bruno");
    expect(hostView(brunoTurn).cutIn).toEqual(["carla"]);
    expect(cutIn(brunoTurn, 61000, "carla").phase).toMatchObject({
      kind: "cutInGuess",
      player: "carla",
    });
  });

  it("the offer is closed while an attack's target is chosen, and open once the attack lands", () => {
    const state = setup({ hands: { ana: ["block"], bruno: ["cut-in"] } });
    const choosing = act(
      state,
      { type: "playCard", player: "ana", card: "block" },
      1000,
    );
    expect(hostView(choosing).cutIn).toEqual([]);
    expect(cutIn(choosing)).toBe(choosing);
    const landed = act(
      choosing,
      { type: "chooseTarget", target: "carla" },
      2000,
    );
    expect(landed.phase).toEqual({ kind: "turn" });
    expect(landed.effects.some((e) => e.card === "block")).toBe(true);
    expect(hostView(landed).cutIn).toEqual(["bruno"]);
    expect(cutIn(landed).phase).toMatchObject({
      kind: "cutInGuess",
      player: "bruno",
    });
  });

  it("the offer is closed during the defense countdown, and open once the target leaves", () => {
    const state = setup({
      hands: { ana: ["curse"], bruno: ["cut-in"], carla: ["shield"] },
    });
    const choosing = act(
      state,
      { type: "playCard", player: "ana", card: "curse" },
      1000,
    );
    const attacked = act(
      choosing,
      { type: "chooseTarget", target: "carla" },
      2000,
    );
    expect(attacked.phase.kind).toBe("reaction");
    expect(hostView(attacked).cutIn).toEqual([]);
    expect(cutIn(attacked)).toBe(attacked);
    const back = act(attacked, { type: "playerLeaves", player: "carla" }, 3000);
    expect(back.phase).toEqual({ kind: "turn" });
    expect(player(back, "ana").hand.map((h) => h.card)).toEqual(["curse"]);
    expect(hostView(back).cutIn).toEqual(["bruno"]);
    expect(cutIn(back).phase).toMatchObject({
      kind: "cutInGuess",
      player: "bruno",
    });
  });

  it("the offer is open after a Double, a miss and Second Chance", () => {
    const state = setup({
      hands: { ana: ["double", "second-chance"], bruno: ["cut-in"] },
    });
    const doubled = act(
      state,
      { type: "playCard", player: "ana", card: "double" },
      1000,
    );
    const missed = act(doubled, { type: "guessWord", guess: "batata" }, 5000);
    const kept = act(
      missed,
      { type: "playCard", player: "ana", card: "second-chance" },
      8000,
    );
    expect(kept.phase).toEqual({ kind: "turn" });
    expect(kept.turn).toMatchObject({ player: "ana" });
    expect(hostView(kept).cutIn).toEqual(["bruno"]);
    expect(cutIn(kept).phase).toMatchObject({
      kind: "cutInGuess",
      player: "bruno",
    });
  });

  it("after a missed Cut In, a second holder can cut in after the turn player's card", () => {
    const state = setup({
      hands: { ana: ["double"], bruno: ["cut-in"], carla: ["cut-in"] },
    });
    const missed = judge(cutIn(state), false);
    expect(hostView(missed).cutIn).toEqual(["carla"]);
    const doubled = act(
      missed,
      { type: "playCard", player: "ana", card: "double" },
      31000,
    );
    expect(doubled.turn).toMatchObject({ player: "ana" });
    expect(hostView(doubled).cutIn).toEqual(["carla"]);
    expect(cutIn(doubled, 32000, "carla").phase).toMatchObject({
      kind: "cutInGuess",
      player: "carla",
    });
  });

  describe("after a letter", () => {
    const anaPlays = (state: GameState, card: CardId, now: number) =>
      act(state, { type: "playCard", player: "ana", card }, now);
    const call = (state: GameState, letter: Letter, now = 5000) =>
      act(state, { type: "callLetter", letter }, now);
    /** Ana called the two Os, then played Double and All or Nothing. */
    const betting = () => {
      const state = setup({
        hands: { ana: ["double", "all-or-nothing"], bruno: ["cut-in"] },
      });
      const doubled = anaPlays(call(state, "O"), "double", 6000);
      return anaPlays(doubled, "all-or-nothing", 6000);
    };

    it("a missed Cut In leaves the turn, its time and the waiting cards as they were", () => {
      const state = betting();
      expect(state.effects).toHaveLength(2);
      // The letter filled the timer up: it ends at 65000.
      const next = judge(cutIn(state, 10000), false, 30000);
      expect(next.phase).toEqual({ kind: "turn" });
      expect(next.turn).toEqual(state.turn);
      expect(next.effects).toEqual(state.effects);
      expect(next.turnTimer).toMatchObject({
        endsAt: 85000 + cardWait("waiting"),
      });
      expect(player(next, "ana")).toEqual(player(state, "ana"));
    });

    it("a right Cut In scores without the turn player's multipliers, as the word's value showed", () => {
      const state = betting();
      // 9 letters hidden: 18, doubled and tripled for ana only.
      expect(hostView(state).wordValue).toBe(18 * 6);
      const opened = cutIn(state);
      expect(hostView(opened).wordValue).toBe(18);
      const next = judge(opened, true);
      expect(player(next, "bruno").roundPoints).toBe(18);
      expect(player(next, "ana").roundPoints).toBe(2);
    });

    it("a missed Cut In in a Pressure turn resumes the time it had", () => {
      const carla = setup({
        turnPlayer: "carla",
        hands: { carla: ["pressure"], ana: ["double"], bruno: ["cut-in"] },
      });
      const pressed = pass(
        act(
          act(
            carla,
            { type: "playCard", player: "carla", card: "pressure" },
            1000,
          ),
          { type: "chooseTarget", target: "ana" },
          1000,
        ),
      );
      expect(pressed.turnTimer).toMatchObject({
        owner: "ana",
        endsAt: 65000 + cardWait("hit"),
      });
      // The letter fills the 5 s up again: it ends at 67000. The Double holds it.
      const state = anaPlays(call(pressed, "O", 62000), "double", 63000);
      const opened = cutIn(state, 64000);
      expect(opened.turnTimer).toMatchObject({
        endsAt: null,
        remainingMs: 4000,
      });
      expect(judge(opened, false, 90000).turnTimer).toMatchObject({
        endsAt: 94000,
      });
    });

    it.each<
      [
        string,
        CardId[],
        (state: GameState) => GameState,
        (open: GameState) => ActionInput,
      ]
    >([
      [
        "X-Ray's position",
        ["x-ray"],
        (state) => anaPlays(state, "x-ray", 6000),
        () => ({ type: "choosePosition", position: 0 }),
      ],
      [
        "a defense countdown",
        ["block"],
        (state) =>
          act(
            anaPlays(state, "block", 6000),
            { type: "chooseTarget", target: "carla" },
            6000,
          ),
        () => ({ type: "letAttackThrough" }),
      ],
      [
        "the pause after a miss",
        ["second-chance"],
        (state) => call(state, "Z", 6000),
        () => ({ type: "playCard", player: "ana", card: "second-chance" }),
      ],
      [
        "a full-hand choice",
        ["double", "curse", "extra-life"],
        (state) => call(call(state, "E"), "A"),
        (open) => ({
          type: "resolveIncomingCard",
          pending: open.pendingCards[0]!.id,
          discard: 0,
        }),
      ],
    ])("Cut In waits for %s", (_, hand, opens, closes) => {
      const called = call(
        setup({ hands: { ana: hand, bruno: ["cut-in"], carla: ["shield"] } }),
        "O",
      );
      expect(hostView(called).cutIn).toEqual(["bruno"]);
      const open = opens(called);
      expect(hostView(open).cutIn).toEqual([]);
      expect(cutIn(open, 7000)).toBe(open);
      const closed = act(open, closes(open), 8000);
      expect(hostView(closed).cutIn).toEqual(["bruno"]);
      expect(cutIn(closed).phase).toMatchObject({
        kind: "cutInGuess",
        player: "bruno",
      });
    });

    it("a right Cut In ends every waiting card of the round, while a Curse and a Block reversed onto the turn player carry on", () => {
      const state = setup({
        hands: {
          ana: ["double", "all-or-nothing", "block"],
          bruno: ["reverse"],
          carla: ["cut-in"],
        },
        effects: [
          { card: "toll", from: "ana", on: "carla" },
          { card: "curse", from: "ana", on: "carla" },
        ],
        // The next round starts with ana.
        round: { startingPlayer: "carla" },
      });
      const bet = anaPlays(
        anaPlays(call(state, "O"), "double", 6000),
        "all-or-nothing",
        6000,
      );
      const reversed = act(
        act(
          anaPlays(bet, "block", 7000),
          { type: "chooseTarget", target: "bruno" },
          7000,
        ),
        { type: "playDefense", card: "reverse" },
        8000,
      );
      const won = judge(cutIn(reversed, 10000, "carla"), true);
      // 9 letters hidden: 18, half to ana's Toll on top of her 2 points.
      expect(player(won, "carla").roundPoints).toBe(9);
      expect(player(won, "ana").roundPoints).toBe(2 + 9);
      expect(won.effects.map(({ card, on }) => [card, on])).toEqual([
        ["curse", "carla"],
        ["block", "ana"],
      ]);
      const shown = act(won, { type: "nextRound" }, 40000);
      const next = act(shown, { type: "closeLastPlaceCards" }, 40000);
      expect(next.turn?.player).toBe("bruno");
      expect(hostView(next).players[2]).toMatchObject({ cursed: true });
    });

    it("a holder whose missed Cut In puts her out mid-turn can't be tolled, but can still be cursed", () => {
      const state = setup({
        hands: { ana: ["toll", "curse"], bruno: ["cut-in"] },
        players: { bruno: { wrongGuesses: 1 } },
      });
      const missed = judge(cutIn(call(state, "O")), false);
      expect(player(missed, "bruno").out).toBe(true);
      const tolling = anaPlays(missed, "toll", 31000);
      expect(hostView(tolling).targets).toEqual(["carla"]);
      const tolled = act(
        tolling,
        { type: "chooseTarget", target: "carla" },
        32000,
      );
      expect(hostView(anaPlays(tolled, "curse", 33000)).targets).toEqual([
        "bruno",
        "carla",
      ]);
    });
  });
});
