import { describe, expect, it, vi } from "vitest";
import { makePlayer, makeState } from "../../fixtures";
import { toHeldCard } from "../hand";
import { reduce } from "../reduce";
import { startTimer } from "../timer";
import type {
  ActionInput,
  CardDefinition,
  CardId,
  GameState,
  Player,
  PlayerId,
} from "../types";

// The real Second Chance plus fakes that follow cards.md for the cards it
// meets: Banned Letter, Cut In, Double and Curse.
const { fakes } = vi.hoisted(() => {
  const base = {
    type: "advantage",
    needs: "nothing",
    canPlay: () => true,
    play: (state: GameState) => state,
  };
  const effectOn = (state: GameState, card: CardId, player: PlayerId) =>
    state.effects.find((e) => e.card === card && e.on === player && !e.spent);
  const drop = (state: GameState, id: number): GameState => ({
    ...state,
    effects: state.effects.filter((e) => e.id !== id),
  });
  return {
    fakes: [
      { ...base, id: "banned-letter", timing: "afterMiss", needs: "letter" },
      {
        ...base,
        id: "cut-in",
        timing: "outOfTurn",
        play: (state, play) => ({
          ...state,
          phase: { kind: "cutInGuess", player: play.player },
        }),
      },
      {
        // cards.md, Double: a wrong letter or guess uses it up too.
        ...base,
        id: "double",
        timing: "turn",
        scoreLetter: (state, player, points) => {
          const e = effectOn(state, "double", player);
          return e
            ? { state: drop(state, e.id), points: points * 2 }
            : { state, points };
        },
        guessMissed: (state, player) => {
          const e = effectOn(state, "double", player);
          return e ? drop(state, e.id) : state;
        },
      },
      {
        // cards.md, Curse: the next correct letter scores nothing; wrong
        // letters keep them cursed.
        ...base,
        id: "curse",
        type: "attack",
        timing: "turn",
        scoreLetter: (state, player, points) => {
          const e = effectOn(state, "curse", player);
          return e && points > 0
            ? { state: drop(state, e.id), points: 0 }
            : { state, points };
        },
      },
    ] as CardDefinition[],
  };
});
vi.mock("./index", async () => {
  const { default: real } = await import("./second-chance");
  const cards: CardDefinition[] = [real, ...fakes];
  return {
    getCard: (id: CardId) => cards.find((card) => card.id === id),
    allCards: () => cards,
  };
});

/** Ana's turn on "pão de queijo", turn timer started at 0 for 60 s. */
function game(
  players: Partial<Record<PlayerId, Partial<Player>>> = {},
  over: Partial<GameState> = {},
): GameState {
  return startTimer(
    makeState({
      players: ["ana", "bruno", "carla"].map((id) =>
        makePlayer(id, {
          ...(id === "ana" && { hand: [toHeldCard("second-chance")] }),
          ...players[id],
        }),
      ),
      ...over,
    }),
    "turnTimer",
    { kind: "turn", owner: "ana", durationMs: 60000 },
    0,
  );
}

const act = (state: GameState, input: ActionInput, now: number, seed = 1) =>
  reduce(state, { ...input, now, seed });
const letter = (state: GameState, l: string, now: number) =>
  act(state, { type: "callLetter", letter: l as never }, now);
const miss = (state: GameState, now = 10000) => letter(state, "Z", now);
const wrongGuess = (state: GameState, now = 10000, by?: PlayerId) =>
  act(state, { type: "judgeGuess", correct: false, by }, now);
const play = (
  state: GameState,
  now = 12000,
  player: PlayerId = "ana",
  card: CardId = "second-chance",
) => act(state, { type: "playCard", player, card }, now);
const pause = (state: GameState, paused: boolean, now: number) =>
  act(state, { type: "setPause", reason: "manual", paused }, now);

const who = (state: GameState, id: PlayerId) =>
  state.players.find((p) => p.id === id)!;
const hand = (state: GameState, id: PlayerId = "ana") =>
  who(state, id).hand.map((held) => held.card);
const effect = (card: CardId, on: PlayerId) => ({
  id: 900,
  card,
  from: "bruno",
  on,
  sinceRound: 1,
  spent: false,
});

describe("Second Chance edge cases", () => {
  it("after a wrong letter the pause names the letter and the saved turn can call again", () => {
    const missed = miss(game());
    expect(missed.phase).toMatchObject({ kind: "afterMiss", missed: "Z" });
    const saved = play(missed);
    expect(saved.turn).toMatchObject({ player: "ana", lettersCalled: 1 });
    const next = letter(saved, "E", 13000);
    expect(who(next, "ana").roundPoints).toBe(2);
    expect(next.turn?.player).toBe("ana");
  });

  it("after a wrong typed guess the pause opens without a letter, and the save keeps the turn", () => {
    const missed = act(
      game(),
      { type: "guessWord", guess: "pão de queixo" },
      10000,
    );
    expect(missed.phase.kind).toBe("afterMiss");
    expect(missed.phase).not.toHaveProperty("missed");
    const saved = play(missed);
    expect(saved.turn?.player).toBe("ana");
    expect(who(saved, "ana").wrongGuesses).toBe(1);
  });

  it("a saved wrong guess still counts: the next wrong guess puts the player out and offers nothing, even holding Banned Letter", () => {
    const state = game({
      ana: {
        hand: (["second-chance", "banned-letter"] as CardId[]).map(toHeldCard),
      },
    });
    const saved = play(wrongGuess(state));
    const out = wrongGuess(saved, 13000);
    expect(who(out, "ana").out).toBe(true);
    expect(out.phase.kind).not.toBe("afterMiss");
    expect(out.turn?.player).toBe("bruno");
    expect(hand(out)).toEqual(["banned-letter"]);
  });

  it("the guess that puts the player out offers nothing, and the card can't be played at zero or by the host later", () => {
    const out = wrongGuess(game({ ana: { wrongGuesses: 1 } }));
    expect(out.phase.kind).toBe("turn");
    expect(out.countdown).toBeNull();
    expect(out.pauseReasons).not.toContain("afterMiss");
    expect(play(out, 99999)).toBe(out);
    expect(act(out, { type: "declineAfterMiss" }, 12000)).toBe(out);
  });

  it("the last player still in going out on a guess ends the round and keeps the card", () => {
    const state = game({
      ana: { wrongGuesses: 1 },
      bruno: { out: true },
      carla: { out: true },
    });
    const ended = wrongGuess(state);
    expect(ended.phase.kind).toBe("roundEnd");
    expect(hand(ended)).toEqual(["second-chance"]);
    expect(play(ended)).toBe(ended);
  });

  it("a Cut In miss opens no pause for the Cut In player, and the interrupted turn goes on", () => {
    const state = game({
      bruno: {
        hand: (["cut-in", "second-chance"] as CardId[]).map(toHeldCard),
      },
    });
    const guessing = play(state, 5000, "bruno", "cut-in");
    expect(guessing.phase).toEqual({ kind: "cutInGuess", player: "bruno" });
    const missed = wrongGuess(guessing, 6000, "bruno");
    expect(missed.phase).toEqual({ kind: "turn" });
    expect(missed.turn?.player).toBe("ana");
    expect(who(missed, "bruno").wrongGuesses).toBe(1);
    expect(play(missed, 7000, "bruno")).toBe(missed);
    expect(hand(missed, "bruno")).toEqual(["second-chance"]);
    // Ana's own miss afterwards still opens her pause.
    const own = miss(missed, 8000);
    expect(own.phase).toMatchObject({ kind: "afterMiss", player: "ana" });
  });

  it("a Cut In miss doesn't open the interrupted player's pause either", () => {
    const state = game({ bruno: { hand: [toHeldCard("cut-in")] } });
    const missed = wrongGuess(
      play(state, 5000, "bruno", "cut-in"),
      6000,
      "bruno",
    );
    expect(missed.phase).toEqual({ kind: "turn" });
    expect(play(missed, 7000)).toBe(missed);
  });

  it("after a saved wrong letter Cut In is closed, because a letter was called", () => {
    const saved = play(miss(game({ bruno: { hand: [toHeldCard("cut-in")] } })));
    expect(play(saved, 13000, "bruno", "cut-in")).toBe(saved);
  });

  it("Double is used up by the saved wrong letter: the next correct letter scores single", () => {
    const state = game({}, { effects: [effect("double", "ana")] });
    const saved = play(miss(state));
    expect(saved.effects).toEqual([]);
    const next = letter(saved, "E", 13000);
    expect(who(next, "ana").roundPoints).toBe(2);
  });

  it("Double is used up by a saved wrong guess too", () => {
    const state = game({}, { effects: [effect("double", "ana")] });
    const saved = play(wrongGuess(state));
    expect(saved.effects).toEqual([]);
    expect(who(letter(saved, "E", 13000), "ana").roundPoints).toBe(2);
  });

  it("a cursed player stays cursed through a saved wrong letter: the next correct letter scores nothing but keeps the streak", () => {
    const state = game(
      { ana: { streak: 1 } },
      { effects: [effect("curse", "ana")] },
    );
    const saved = play(miss(state));
    expect(saved.effects).toHaveLength(1);
    const first = letter(saved, "E", 13000);
    expect(who(first, "ana").roundPoints).toBe(0);
    expect(who(first, "ana").streak).toBe(2);
    expect(first.effects).toEqual([]);
    expect(who(letter(first, "P", 14000), "ana").roundPoints).toBe(1);
  });

  it("in the pause the player can't call a letter or guess before choosing", () => {
    const missed = miss(game());
    expect(letter(missed, "E", 11000)).toBe(missed);
    expect(wrongGuess(missed, 11000)).toBe(missed);
    expect(act(missed, { type: "judgeGuess", correct: true }, 11000)).toBe(
      missed,
    );
  });

  it("played twice, the second play is refused", () => {
    const saved = play(miss(game()));
    expect(play(saved, 12500)).toBe(saved);
  });

  it("another player can't play it in the pause, even holding one", () => {
    const missed = miss(
      game({ bruno: { hand: [toHeldCard("second-chance")] } }),
    );
    expect(play(missed, 12000, "bruno")).toBe(missed);
    expect(play(missed, 12000, "carla")).toBe(missed);
  });

  it("another player's miss opens nothing for a holder who is not on turn", () => {
    const state = game({
      ana: { hand: [] },
      bruno: { hand: [toHeldCard("second-chance")] },
    });
    const missed = miss(state);
    expect(missed.phase.kind).toBe("turn");
    expect(missed.turn?.player).toBe("bruno");
    // Bruno's own turn now: still no pause to play into.
    expect(play(missed, 12000, "bruno")).toBe(missed);
  });

  it("at countdown zero and long after, the host can still play it and the turn timer keeps its time left", () => {
    const missed = miss(game());
    const late = missed.countdown!.endsAt! + 30000;
    const saved = play(missed, late);
    expect(saved.phase).toEqual({ kind: "turn" });
    expect(saved.turn?.player).toBe("ana");
    expect(saved.turnTimer?.endsAt).toBe(late + 50000);
  });

  it("under the host's pause it is refused; after resuming it keeps the time the turn had at the miss", () => {
    const missed = miss(game());
    const held = pause(missed, true, 11000);
    expect(play(held, 12000)).toBe(held);
    const resumed = pause(held, false, 20000);
    expect(resumed.countdown?.endsAt).toBe(24000);
    const saved = play(resumed, 21000);
    expect(saved.turnTimer?.endsAt).toBe(71000);
    expect(saved.pauseReasons).toEqual([]);
  });

  it("with card details open it is refused; after closing it is accepted", () => {
    const missed = miss(game());
    const open = act(
      missed,
      { type: "openCardDetails", details: { owner: "ana", index: 0 } },
      11000,
    );
    expect(play(open, 12000)).toBe(open);
    const closed = act(open, { type: "closeCardDetails" }, 13000);
    const saved = play(closed, 14000);
    expect(saved.turn?.player).toBe("ana");
    expect(saved.turnTimer?.endsAt).toBe(64000);
  });

  it("with a full-hand choice waiting it is refused, and so is moving on", () => {
    const missed = miss(game());
    const waiting: GameState = {
      ...missed,
      pendingCards: [
        { id: 800, player: "bruno", card: "double", source: "shop" },
      ],
    };
    expect(play(waiting)).toBe(waiting);
    expect(act(waiting, { type: "declineAfterMiss" }, 12000)).toBe(waiting);
  });

  it("the saved turn keeps the streak and builds on it; a second miss resets it and gives the next player a fresh timer", () => {
    const saved = play(miss(game({ ana: { streak: 1 } })));
    const hit = letter(saved, "E", 13000);
    expect(who(hit, "ana").streak).toBe(2);
    const passed = letter(hit, "K", 14000);
    expect(who(passed, "ana").streak).toBe(0);
    expect(passed.turn?.player).toBe("bruno");
    expect(passed.turnTimer).toMatchObject({ owner: "bruno", endsAt: 74000 });
  });

  it("the save changes no score and only removes the card from the hand", () => {
    const missed = miss(game({ ana: { score: 7 }, bruno: { score: 3 } }));
    const saved = play(missed);
    expect(saved.players.map((p) => p.score)).toEqual([7, 3, 0]);
    expect(hand(saved)).toEqual([]);
    expect(saved.round).toEqual(missed.round);
  });

  it("the same actions with the same values give the same game", () => {
    const run = () => {
      let s = game({ ana: { streak: 1 } });
      s = miss(s);
      s = pause(s, true, 11000);
      s = pause(s, false, 15000);
      s = play(s, 16000);
      s = letter(s, "E", 17000);
      s = wrongGuess(s, 18000);
      return s;
    };
    expect(run()).toEqual(run());
  });
});
