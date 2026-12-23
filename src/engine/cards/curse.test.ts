import { describe, expect, it } from "vitest";
import { makePlayer, makeRound, makeState } from "../../fixtures";
import { toHeldCard } from "../hand";
import { reduce } from "../reduce";
import type {
  ActionInput,
  ActiveEffect,
  CardId,
  GameState,
  Letter,
  Player,
} from "../types";
import { fold } from "../word";
import { publicView } from "../view";
import { getCard } from "./index";

// "pão de queijo": p0 ã1 o2 _3 d4 e5 _6 q7 u8 e9 i10 j11 o12

const act = (state: GameState, input: ActionInput) =>
  reduce(state, { ...input, now: 1000, seed: 1 });

const call = (state: GameState, letter: Letter) =>
  act(state, { type: "callLetter", letter });

const player = (state: GameState, id: string): Player =>
  state.players.find((p) => p.id === id)!;

const curses = (state: GameState) =>
  state.effects.filter((e) => e.card === "curse");

const curseOn = (on: string, id = 50): ActiveEffect => ({
  id,
  card: "curse",
  from: "ana",
  on,
  sinceRound: 1,
  spent: false,
});

/** Ana curses `target`, who holds `hand`; no turn timer. */
function curse(
  target: string,
  options: {
    hand?: CardId[];
    out?: string[];
    overrides?: Partial<GameState>;
  } = {},
): GameState {
  const state = makeState({
    players: ["ana", "bruno", "carla"].map((id) =>
      makePlayer(id, {
        hand:
          id === "ana"
            ? [toHeldCard("curse")]
            : id === target
              ? (options.hand ?? []).map(toHeldCard)
              : [],
        out: options.out?.includes(id) ?? false,
      }),
    ),
    ...options.overrides,
  });
  const playing = act(state, {
    type: "playCard",
    player: "ana",
    card: "curse",
  });
  return act(playing, { type: "chooseTarget", target });
}

/** Bruno cursed by ana, and now bruno's turn. */
function cursed(overrides: Partial<GameState> = {}): GameState {
  return act(curse("bruno", { overrides }), { type: "passTurn" });
}

describe("curse", () => {
  it("is registered as a turn attack that needs a target", () => {
    expect(getCard("curse")).toMatchObject({
      type: "attack",
      timing: "turn",
      needs: "target",
    });
  });

  it("lands on the target", () => {
    const state = cursed();
    expect(state.turn?.player).toBe("bruno");
    expect(state.effects).toEqual([
      expect.objectContaining({ card: "curse", from: "ana", on: "bruno" }),
    ]);
  });

  it("marks the player cursed in the view", () => {
    const view = publicView(cursed());
    expect(view.players.map((p) => [p.id, p.cursed])).toEqual([
      ["ana", false],
      ["bruno", true],
      ["carla", false],
    ]);
  });

  it("makes the next correct letter score nothing", () => {
    const next = call(cursed(), "E");
    expect(player(next, "bruno").score).toBe(0);
    expect(player(next, "bruno").roundPoints).toBe(0);
    expect(next.round?.revealed).toEqual(expect.arrayContaining([5, 9]));
  });

  it("is lifted by that letter", () => {
    const next = call(cursed(), "E");
    expect(curses(next)).toEqual([]);
    expect(publicView(next).players.find((p) => p.id === "bruno")?.cursed).toBe(
      false,
    );
  });

  it("lets the letter after score as normal", () => {
    const next = call(call(cursed(), "E"), "O");
    expect(player(next, "bruno").score).toBe(2);
  });

  it("still counts the cursed letter for the streak", () => {
    expect(player(call(cursed(), "E"), "bruno").streak).toBe(1);
  });

  it("still gives the prize card for the cursed letter", () => {
    const next = call(cursed({ round: makeRound({ prizePosition: 7 }) }), "Q");
    expect(player(next, "bruno").score).toBe(0);
    expect(next.events).toContainEqual(
      expect.objectContaining({
        kind: "cardEarned",
        player: "bruno",
        source: "prize",
      }),
    );
  });

  it("stays on through wrong letters", () => {
    const next = call(cursed(), "Z");
    expect(player(next, "bruno").wrongLetters).toBe(1);
    expect(curses(next)).toHaveLength(1);
  });

  it("lets a word guess score as normal and stays on", () => {
    const next = act(cursed(), { type: "judgeGuess", correct: true });
    expect(next.phase.kind).toBe("roundEnd");
    // 11 hidden letters, doubled.
    expect(player(next, "bruno").score).toBe(22);
    expect(curses(next)).toHaveLength(1);
  });

  it("carries into the next round", () => {
    const ended = act(cursed(), { type: "judgeGuess", correct: true });
    const started = act(act(ended, { type: "nextRound" }), {
      type: "closeLastPlaceCards",
    });
    expect(started.phase.kind).toBe("turn");
    expect(curses(started)).toEqual([expect.objectContaining({ on: "bruno" })]);

    const word = started.round!.word;
    const letter = fold(word).replace(/[^A-Z]/g, "")[0] as Letter;
    const bruno = { ...started, turn: { ...started.turn!, player: "bruno" } };
    const next = call(bruno, letter);
    expect(next.round!.revealed.length).toBeGreaterThan(0);
    expect(player(next, "bruno").score).toBe(22);
    expect(curses(next)).toEqual([]);
  });

  it("stays on through an X-Ray, which still scores", () => {
    const state = cursed();
    const withXRay = {
      ...state,
      players: state.players.map((p) =>
        p.id === "bruno" ? { ...p, hand: [toHeldCard("x-ray")] } : p,
      ),
    };
    const playing = act(withXRay, {
      type: "playCard",
      player: "bruno",
      card: "x-ray",
    });
    const next = act(playing, { type: "choosePosition", position: 5 });
    expect(player(next, "bruno").score).toBe(2);
    expect(curses(next)).toHaveLength(1);
  });

  it("waits through the round on an out player", () => {
    const state = curse("carla", { out: ["carla"] });
    expect(curses(state)).toEqual([expect.objectContaining({ on: "carla" })]);
    const next = call(state, "E");
    expect(player(next, "ana").score).toBe(2);
    expect(curses(next)).toHaveLength(1);
  });

  it("is cancelled by a Shield", () => {
    const state = curse("bruno", { hand: ["shield"] });
    expect(state.phase.kind).toBe("reaction");
    const next = act(state, { type: "playDefense", card: "shield" });
    expect(next.effects).toEqual([]);
  });

  it("needs two correct letters when stacked twice", () => {
    const state = makeState({
      turn: { player: "bruno" },
      effects: [curseOn("bruno", 50), curseOn("bruno", 51)],
    });
    const first = call(state, "E");
    expect(player(first, "bruno").score).toBe(0);
    expect(curses(first)).toHaveLength(1);
    const second = call(first, "O");
    expect(player(second, "bruno").score).toBe(0);
    expect(curses(second)).toEqual([]);
  });

  it("only touches its target", () => {
    const state = makeState({ effects: [curseOn("bruno")] });
    const next = call(state, "E");
    expect(player(next, "ana").score).toBe(2);
    expect(curses(next)).toHaveLength(1);
  });

  it("can only be aimed at who is present", () => {
    const players = [
      makePlayer("ana", { hand: [toHeldCard("curse")] }),
      makePlayer("bruno", { away: true }),
      makePlayer("carla"),
    ];
    const aiming = act(makeState({ players }), {
      type: "playCard",
      player: "ana",
      card: "curse",
    });
    expect(act(aiming, { type: "chooseTarget", target: "bruno" })).toBe(aiming);
    const next = act(aiming, { type: "chooseTarget", target: "carla" });
    expect(curses(next)).toMatchObject([{ on: "carla" }]);
  });
});
