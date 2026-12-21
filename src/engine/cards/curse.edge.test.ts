import { beforeEach, describe, expect, it, vi } from "vitest";
import { makePlayer, makeRound, makeState } from "../../fixtures";
import { continueStreakCards } from "../../fixtures/fix-streak-card-dismiss";
import { toHeldCard } from "../hand";
import { reduce } from "../reduce";
import { redirectAttack } from "../redirect";
import type {
  Action,
  ActionInput,
  ActiveEffect,
  CardDefinition,
  CardId,
  GameState,
  Letter,
  Player,
} from "../types";
import { hostView, publicView } from "../view";
import { fold } from "../word";

// Curse mixed with other rules. Curse, Shield, Capture and X-Ray are the real
// files; Reverse and Deflect are fakes (their files don't exist yet).
const { fakes } = vi.hoisted(() => ({
  fakes: {} as Partial<Record<string, CardDefinition>>,
}));
vi.mock("./index", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./index")>();
  return {
    ...actual,
    getCard: (id: CardId) => fakes[id] ?? actual.getCard(id),
  };
});

beforeEach(() => {
  const defense = (
    id: "reverse" | "deflect",
    play: CardDefinition["play"],
  ): CardDefinition => ({
    id,
    type: "reaction",
    timing: "defense",
    needs: "nothing",
    canPlay: (s, player) =>
      s.phase.kind === "reaction" && s.phase.attack.target === player,
    play,
  });
  fakes.reverse = defense("reverse", (s) =>
    s.phase.kind === "reaction"
      ? {
          ...s,
          phase: {
            kind: "reaction",
            attack: redirectAttack(
              s.phase.attack,
              "reverse",
              s.phase.attack.from,
            ),
          },
        }
      : s,
  );
  fakes.deflect = defense("deflect", (s) =>
    s.phase.kind === "reaction"
      ? {
          ...s,
          phase: { kind: "choosingRedirectTarget", attack: s.phase.attack },
        }
      : s,
  );
});

// "pão de queijo": p0 ã1 o2 _3 d4 e5 _6 q7 u8 e9 i10 j11 o12

// The host presses Continuar on every streak card shown.
const act = (state: GameState, input: ActionInput, seed = 1) =>
  continueStreakCards(
    reduce(state, { ...input, now: 1000, seed } as Action),
    1000,
    seed,
  );
const call = (state: GameState, letter: Letter) =>
  act(state, { type: "callLetter", letter });
const player = (state: GameState, id: string): Player =>
  state.players.find((p) => p.id === id)!;
const curses = (state: GameState) =>
  state.effects.filter((e) => e.card === "curse");
const cursedIn = (state: GameState) =>
  publicView(state)
    .players.filter((p) => p.cursed)
    .map((p) => p.id);
const turnOf = (state: GameState, id: string): GameState => ({
  ...state,
  phase: { kind: "turn" },
  turn: { player: id },
});
const curseOn = (on: string, from = "ana", id = 50): ActiveEffect => ({
  id,
  card: "curse",
  from,
  on,
  sinceRound: 1,
  spent: false,
});

/** Ana (to play) holds Curse; the others hold `hands`. */
function game(
  hands: Partial<Record<string, CardId[]>> = {},
  out: string[] = [],
  overrides: Partial<GameState> = {},
): GameState {
  return makeState({
    players: ["ana", "bruno", "carla"].map((id) =>
      makePlayer(id, {
        hand: (id === "ana" ? ["curse" as CardId] : (hands[id] ?? [])).map(
          toHeldCard,
        ),
        out: out.includes(id),
      }),
    ),
    ...overrides,
  });
}

/** Ana plays Curse at `target`. */
function aim(state: GameState, target: string): GameState {
  const playing = act(state, {
    type: "playCard",
    player: "ana",
    card: "curse",
  });
  return act(playing, { type: "chooseTarget", target });
}

/** Bruno cursed by ana, bruno to play. */
const brunoCursed = (overrides: Partial<GameState> = {}) =>
  turnOf(aim(game({}, [], overrides), "bruno"), "bruno");

describe("curse edge cases", () => {
  it("a cursed letter that completes the word scores nothing and lifts the curse", () => {
    const allButJ = [0, 1, 2, 4, 5, 7, 8, 9, 10, 12];
    const state = brunoCursed({ round: makeRound({ revealed: allButJ }) });
    const next = call(state, "J");
    expect(next.phase.kind).toBe("roundEnd");
    expect(player(next, "bruno").score).toBe(0);
    expect(curses(next)).toEqual([]);
  });

  it("a cursed letter that completes a streak still earns the streak card", () => {
    const state = brunoCursed();
    const length = state.settings.streakLength;
    const primed = {
      ...state,
      players: state.players.map((p) =>
        p.id === "bruno" ? { ...p, streak: length - 1 } : p,
      ),
    };
    const next = call(primed, "E");
    expect(player(next, "bruno").score).toBe(0);
    expect(next.events).toContainEqual(
      expect.objectContaining({
        kind: "cardEarned",
        player: "bruno",
        source: "streak",
      }),
    );
  });

  it("a cursed letter on the star and a streak gives both cards and no points", () => {
    const state = brunoCursed({ round: makeRound({ prizePosition: 7 }) });
    const primed = {
      ...state,
      players: state.players.map((p) =>
        p.id === "bruno"
          ? { ...p, streak: state.settings.streakLength - 1 }
          : p,
      ),
    };
    const next = call(primed, "Q");
    expect(player(next, "bruno").score).toBe(0);
    const sources = next.events
      .filter((e) => e.kind === "cardEarned")
      .map((e) => (e as { source: string }).source);
    expect(sources).toEqual(["streak", "prize"]);
  });

  it("several wrong letters in a row keep the curse for the next correct one", () => {
    let state = brunoCursed();
    for (const letter of ["Z", "X"] as Letter[]) {
      state = turnOf(call(state, letter), "bruno");
    }
    expect(player(state, "bruno").wrongLetters).toBe(2);
    expect(curses(state)).toHaveLength(1);
    const hit = call(state, "E");
    expect(player(hit, "bruno").score).toBe(0);
    expect(curses(hit)).toEqual([]);
  });

  it("a wrong word guess while cursed keeps the curse", () => {
    const next = act(brunoCursed(), { type: "judgeGuess", correct: false });
    expect(player(next, "bruno").wrongGuesses).toBe(1);
    expect(curses(next)).toHaveLength(1);
  });

  it("a correct word guess scores in full after X-Ray, and the curse still waits", () => {
    const state = brunoCursed();
    const withXRay = {
      ...state,
      players: state.players.map((p) =>
        p.id === "bruno" ? { ...p, hand: [toHeldCard("x-ray")] } : p,
      ),
    };
    const xrayed = act(
      act(withXRay, { type: "playCard", player: "bruno", card: "x-ray" }),
      { type: "choosePosition", position: 2 },
    );
    expect(player(xrayed, "bruno").score).toBe(2);
    expect(curses(xrayed)).toHaveLength(1);
    // 9 letters still hidden, 2 points each.
    const guessed = act(xrayed, { type: "judgeGuess", correct: true });
    expect(player(guessed, "bruno").score).toBe(2 + 18);
    expect(curses(guessed)).toHaveLength(1);
  });

  it("an X-Ray on a single letter scores nothing and keeps the curse", () => {
    const state = brunoCursed();
    const withXRay = {
      ...state,
      players: state.players.map((p) =>
        p.id === "bruno" ? { ...p, hand: [toHeldCard("x-ray")] } : p,
      ),
    };
    const next = act(
      act(withXRay, { type: "playCard", player: "bruno", card: "x-ray" }),
      { type: "choosePosition", position: 11 },
    );
    expect(player(next, "bruno").score).toBe(0);
    expect(curses(next)).toHaveLength(1);
  });

  it("two curses keep the mark on until the second correct letter", () => {
    const state = turnOf(
      makeState({
        effects: [curseOn("bruno", "ana", 50), curseOn("bruno", "carla", 51)],
      }),
      "bruno",
    );
    const first = call(state, "E");
    expect(cursedIn(first)).toEqual(["bruno"]);
    const second = call(first, "O");
    expect(player(second, "bruno").score).toBe(0);
    expect(cursedIn(second)).toEqual([]);
    const third = call(second, "D");
    expect(player(third, "bruno").score).toBe(1);
  });

  it("a second Curse played on a cursed player stacks", () => {
    const once = aim(game(), "bruno");
    const again = aim(
      {
        ...once,
        players: once.players.map((p) =>
          p.id === "ana" ? { ...p, hand: [toHeldCard("curse")] } : p,
        ),
      },
      "bruno",
    );
    expect(curses(again)).toHaveLength(2);
    expect(new Set(curses(again).map((e) => e.id)).size).toBe(2);
  });

  it("a curse on an out player carries into the next round and costs their first correct letter", () => {
    const state = aim(game({}, ["carla"]), "carla");
    const ended = act(state, { type: "judgeGuess", correct: true });
    expect(ended.phase.kind).toBe("roundEnd");
    const started = act(act(ended, { type: "nextRound" }), {
      type: "closeLastPlaceCards",
    });
    expect(player(started, "carla").out).toBe(false);
    expect(cursedIn(started)).toEqual(["carla"]);
    const letter = fold(started.round!.word).replace(
      /[^A-Z]/g,
      "",
    )[0] as Letter;
    const next = call(turnOf(started, "carla"), letter);
    expect(next.round!.revealed.length).toBeGreaterThan(0);
    expect(player(next, "carla").score).toBe(0);
    expect(curses(next)).toEqual([]);
  });

  it("a curse let through by the host lands and leaves the defense face up", () => {
    const state = aim(game({ bruno: ["shield"] }), "bruno");
    expect(state.phase.kind).toBe("reaction");
    const next = act(state, { type: "letAttackThrough" });
    expect(cursedIn(next)).toEqual(["bruno"]);
    expect(player(next, "bruno").hand).toEqual([
      { ...toHeldCard("shield"), faceUp: true },
    ]);
  });

  it("a reversed curse lands on the attacker, whose next letter then scores nothing", () => {
    const state = aim(game({ bruno: ["reverse"] }), "bruno");
    const next = act(state, { type: "playDefense", card: "reverse" });
    expect(next.phase.kind).toBe("turn");
    expect(next.turn?.player).toBe("ana");
    expect(cursedIn(next)).toEqual(["ana"]);
    const letter = call(next, "E");
    expect(player(letter, "ana").score).toBe(0);
    expect(curses(letter)).toEqual([]);
  });

  it("a deflected curse lands on the chosen player, even one who is out", () => {
    const state = aim(game({ bruno: ["deflect"] }, ["carla"]), "bruno");
    const deflected = act(state, { type: "playDefense", card: "deflect" });
    const next = act(deflected, {
      type: "chooseRedirectTarget",
      target: "carla",
    });
    expect(cursedIn(next)).toEqual(["carla"]);
  });

  it("a reversed curse after a deflect goes to the player who deflected", () => {
    const state = aim(
      game({ bruno: ["deflect"], carla: ["reverse"] }),
      "bruno",
    );
    const deflected = act(state, { type: "playDefense", card: "deflect" });
    const atCarla = act(deflected, {
      type: "chooseRedirectTarget",
      target: "carla",
    });
    expect(atCarla.phase.kind).toBe("reaction");
    const next = act(atCarla, { type: "playDefense", card: "reverse" });
    expect(cursedIn(next)).toEqual(["bruno"]);
  });

  it("a deflected curse can be shielded by the new target", () => {
    const state = aim(game({ bruno: ["deflect"], carla: ["shield"] }), "bruno");
    const deflected = act(state, { type: "playDefense", card: "deflect" });
    const atCarla = act(deflected, {
      type: "chooseRedirectTarget",
      target: "carla",
    });
    const next = act(atCarla, { type: "playDefense", card: "shield" });
    expect(curses(next)).toEqual([]);
    expect(next.turn?.player).toBe("ana");
  });

  it("a captured curse lands nowhere and the captor keeps it to play later", () => {
    const state = aim(game({ bruno: ["capture", "shield", "x-ray"] }), "bruno");
    const captured = act(state, { type: "playDefense", card: "capture" });
    expect(curses(captured)).toEqual([]);
    expect(player(captured, "bruno").hand.map((h) => h.card)).toEqual([
      "shield",
      "x-ray",
      "curse",
    ]);
    const playing = act(turnOf(captured, "bruno"), {
      type: "playCard",
      player: "bruno",
      card: "curse",
    });
    const next = act(playing, { type: "chooseTarget", target: "carla" });
    expect(curses(next)).toEqual([
      expect.objectContaining({ from: "bruno", on: "carla" }),
    ]);
  });

  it("a curse captured by a player who already holds Curse is discarded", () => {
    const state = aim(game({ bruno: ["capture", "curse"] }), "bruno");
    const next = act(state, { type: "playDefense", card: "capture" });
    expect(curses(next)).toEqual([]);
    expect(player(next, "bruno").hand.map((h) => h.card)).toEqual(["curse"]);
  });

  it("a curse ends when the cursed player leaves", () => {
    const state = makeState({
      players: ["ana", "bruno", "carla", "dani"].map((id) => makePlayer(id)),
      effects: [curseOn("bruno")],
    });
    const next = act(state, { type: "playerLeaves", player: "bruno" });
    expect(curses(next)).toEqual([]);
  });

  it("a curse ends when the player who cast it leaves", () => {
    const state = turnOf(
      makeState({
        players: ["ana", "bruno", "carla", "dani"].map((id) => makePlayer(id)),
        effects: [curseOn("bruno", "carla", 50), curseOn("bruno", "dani", 51)],
      }),
      "bruno",
    );
    const next = act(state, { type: "playerLeaves", player: "carla" });
    expect(curses(next)).toEqual([expect.objectContaining({ from: "dani" })]);
    expect(cursedIn(next)).toEqual(["bruno"]);
  });

  it("a target who leaves during the countdown sends the Curse back to its player", () => {
    const four = makeState({
      players: ["ana", "bruno", "carla", "dani"].map((id) =>
        makePlayer(id, {
          hand: [toHeldCard(id === "ana" ? "curse" : "shield")],
        }),
      ),
    });
    const state = aim(four, "bruno");
    expect(state.phase.kind).toBe("reaction");
    const next = act(state, { type: "playerLeaves", player: "bruno" });
    expect(curses(next)).toEqual([]);
    expect(player(next, "ana").hand.map((h) => h.card)).toEqual(["curse"]);
  });

  it("the cursed mark shows in the public and host views only while it is on", () => {
    const state = brunoCursed();
    const host = (s: GameState) =>
      hostView(s)
        .players.filter((p) => p.cursed)
        .map((p) => p.id);
    expect(cursedIn(game())).toEqual([]);
    expect(host(game())).toEqual([]);
    expect(cursedIn(state)).toEqual(["bruno"]);
    expect(host(state)).toEqual(["bruno"]);
    const lifted = call(state, "E");
    expect(cursedIn(lifted)).toEqual([]);
    expect(host(lifted)).toEqual([]);
  });

  it("a new game after the podium starts with no curse", () => {
    const state = makeState({
      phase: { kind: "podium", winners: ["ana"] },
      effects: [curseOn("bruno")],
    });
    const next = act(state, { type: "playAgain" });
    expect(next.phase.kind).toBe("turn");
    expect(curses(next)).toEqual([]);
  });

  it("the same actions and seeds replay to the same game", () => {
    const actions: ActionInput[] = [
      { type: "playCard", player: "ana", card: "curse" },
      { type: "chooseTarget", target: "bruno" },
      { type: "playDefense", card: "deflect" },
      { type: "chooseRedirectTarget", target: "carla" },
      { type: "callLetter", letter: "Z" },
      { type: "callLetter", letter: "E" },
      { type: "callLetter", letter: "O" },
      { type: "judgeGuess", correct: true },
      { type: "nextRound" },
      { type: "closeLastPlaceCards" },
    ];
    const run = () =>
      actions.reduce(
        (s, a, i) => act(s, a, 100 + i),
        game({ bruno: ["deflect"] }),
      );
    const first = run();
    expect(first.roundNumber).toBe(2);
    expect(run()).toEqual(first);
  });
});
