import { describe, expect, it } from "vitest";
import { makePlayer, makeState } from "../../fixtures";
import { toHeldCard } from "../hand";
import { reduce } from "../reduce";
import type {
  ActionInput,
  ActiveEffect,
  CardId,
  GameState,
  HeldCard,
  PlayerId,
} from "../types";
import { publicView } from "../view";
import { getCard } from "./index";

const act = (state: GameState, action: ActionInput, now = 1000) =>
  reduce(state, { ...action, now, seed: 1 } as Parameters<typeof reduce>[1]);

/** `passTurn` is only accepted at zero, so it runs when the timer ends. */
const pass = (s: GameState) =>
  act(s, { type: "passTurn" }, s.turnTimer?.endsAt ?? 1000);

const up = (card: CardId): HeldCard => ({ ...toHeldCard(card), faceUp: true });

/** Ana, bruno and carla, ana to play holding Pressure, no turn timer. */
function setup(
  options: {
    hands?: Partial<Record<PlayerId, HeldCard[]>>;
    out?: PlayerId[];
    effects?: ActiveEffect[];
  } = {},
): GameState {
  const hands = options.hands ?? { ana: [up("pressure")] };
  return makeState({
    players: ["ana", "bruno", "carla"].map((id) =>
      makePlayer(id, {
        hand: hands[id] ?? [],
        out: options.out?.includes(id) ?? false,
      }),
    ),
    effects: options.effects ?? [],
  });
}

const playPressure = (s: GameState, player: PlayerId = "ana") =>
  act(s, { type: "playCard", player, card: "pressure" });

const pressures = (s: GameState) =>
  s.effects.filter((e) => e.card === "pressure");

const waiting = (card: CardId, on: PlayerId, id = 90): ActiveEffect => ({
  id,
  card,
  from: "ana",
  on,
  sinceRound: 1,
  spent: false,
});

/** Who plays now and how long their turn lasts. */
const turnOf = (s: GameState) => [s.turn?.player, s.turnTimer?.durationMs];

describe("pressure", () => {
  it("is registered as a turn attack with nothing to choose", () => {
    expect(getCard("pressure")).toMatchObject({
      type: "attack",
      timing: "turn",
      needs: "nothing",
    });
  });

  it("hits the next player", () => {
    const next = playPressure(setup());
    expect(next.events.filter((e) => e.kind === "attackHit")).toMatchObject([
      { attack: { card: "pressure", from: "ana", target: "bruno" } },
    ]);
    expect(pressures(next)).toMatchObject([
      { card: "pressure", from: "ana", on: "bruno", spent: false },
    ]);
    expect(next.phase.kind).toBe("turn");
    expect(next.players[0]!.hand).toEqual([]);
  });

  it("skips a player who is out", () => {
    const next = playPressure(setup({ out: ["bruno"] }));
    expect(pressures(next)).toMatchObject([{ on: "carla" }]);
  });

  it("the next player can defend", () => {
    const attacked = playPressure(
      setup({
        hands: { ana: [up("pressure")], bruno: [toHeldCard("shield")] },
      }),
    );
    expect(attacked.phase).toMatchObject({
      kind: "reaction",
      attack: { target: "bruno" },
    });
    expect(attacked.countdown?.kind).toBe("reaction");
    expect(pressures(attacked)).toEqual([]);

    const hit = act(attacked, { type: "letAttackThrough" });
    expect(pressures(hit)).toMatchObject([{ on: "bruno" }]);
  });

  it("a shielded Pressure does nothing", () => {
    const attacked = playPressure(
      setup({
        hands: { ana: [up("pressure")], bruno: [toHeldCard("shield")] },
      }),
    );
    const shielded = act(attacked, { type: "playDefense", card: "shield" });
    expect(pressures(shielded)).toEqual([]);
    expect(turnOf(pass(shielded))).toEqual(["bruno", 60000]);
  });

  it("isn't used up while the next player is looked up", () => {
    const state = setup({
      hands: {},
      effects: [
        waiting("block", "bruno", 90),
        waiting("pressure", "bruno", 91),
      ],
    });
    expect(publicView(state).nextPlayer).toBe("carla");
    expect(pressures(state)).toEqual([waiting("pressure", "bruno", 91)]);
  });

  it("can't be played on yourself", () => {
    const state = makeState({
      players: [
        makePlayer("ana", { hand: [up("pressure")] }),
        makePlayer("bruno", { out: true }),
      ],
    });
    expect(getCard("pressure")?.canPlay(state, "ana")).toBe(false);
    expect(playPressure(state)).toBe(state);
  });

  it("is played only on your turn", () => {
    const state = setup({ hands: { bruno: [up("pressure")] } });
    expect(playPressure(state, "bruno")).toBe(state);
  });
});
