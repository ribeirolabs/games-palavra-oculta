import { describe, expect, it } from "vitest";
import { makePlayer, makeState } from "../../fixtures";
import { toHeldCard } from "../hand";
import { landAttack } from "../reaction";
import { redirectAttack } from "../redirect";
import { reduce } from "../reduce";
import { startTurnFrom } from "../turn";
import type {
  ActionInput,
  ActiveEffect,
  Attack,
  CardId,
  GameState,
  HeldCard,
  PlayerId,
} from "../types";
import { publicView } from "../view";
import { getCard } from "./index";

const meta = { now: 1000, seed: 1 };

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

const playPressure = (
  s: GameState,
  target: PlayerId = "bruno",
  player: PlayerId = "ana",
) =>
  act(act(s, { type: "playCard", player, card: "pressure" }), {
    type: "chooseTarget",
    target,
  });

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
  it("is registered as an attack for any turn, with a target", () => {
    expect(getCard("pressure")).toMatchObject({
      type: "attack",
      timing: "anyTurn",
      needs: "target",
    });
  });

  it("hits the chosen player", () => {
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

  it("the next turn lasts 5 seconds", () => {
    expect(turnOf(pass(playPressure(setup())))).toEqual(["bruno", 5000]);
  });

  it("the following turn is normal", () => {
    const bruno = pass(playPressure(setup()));
    const carla = pass(bruno);
    const ana = pass(carla);
    const brunoAgain = pass(ana);
    expect(turnOf(carla)).toEqual(["carla", 60000]);
    expect(turnOf(ana)).toEqual(["ana", 60000]);
    expect(turnOf(brunoAgain)).toEqual(["bruno", 60000]);
    expect(pressures(brunoAgain)).toEqual([]);
  });

  it("hits a chosen player who is out", () => {
    const next = playPressure(setup({ out: ["bruno"] }));
    expect(pressures(next)).toMatchObject([{ on: "bruno", spent: false }]);
  });

  it("the chosen player can defend", () => {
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

  it("a deflected Pressure goes to the new target", () => {
    const state: GameState = {
      ...setup({ hands: {} }),
      phase: {
        kind: "choosingRedirectTarget",
        attack: { card: "pressure", from: "ana", target: "bruno", chain: [] },
      },
    };
    const deflected = act(state, {
      type: "chooseRedirectTarget",
      target: "carla",
    });
    expect(pressures(deflected)).toMatchObject([
      { from: "bruno", on: "carla", spent: false },
    ]);
    const bruno = pass(deflected);
    expect(turnOf(bruno)).toEqual(["bruno", 60000]);
    expect(turnOf(pass(bruno))).toEqual(["carla", 5000]);
  });

  it("a reversed Pressure drops the attacker to 5 seconds at once", () => {
    const running = startTurnFrom(setup({ hands: {} }), "ana", 1000);
    const attack: Attack = {
      card: "pressure",
      from: "ana",
      target: "bruno",
      chain: [],
    };
    const landed = landAttack(
      running,
      redirectAttack(attack, "reverse", "ana"),
      meta,
    );
    expect(pressures(landed)).toMatchObject([
      { from: "bruno", on: "ana", spent: true },
    ]);
    expect(turnOf(landed)).toEqual(["ana", 5000]);
    expect(turnOf(pass(pass(pass(landed))))).toEqual(["ana", 60000]);
  });

  it("carries into the next round", () => {
    const ended = act(playPressure(setup()), {
      type: "judgeGuess",
      correct: true,
    });
    expect(ended.phase.kind).toBe("roundEnd");
    expect(pressures(ended)).toMatchObject([{ on: "bruno", spent: false }]);
    const shown = act(ended, { type: "nextRound" });
    expect(turnOf(act(shown, { type: "closeLastPlaceCards" }))).toEqual([
      "bruno",
      5000,
    ]);
  });

  it("a Pressure on an out player waits for the next round", () => {
    const state = setup({
      hands: {},
      out: ["carla"],
      effects: [waiting("pressure", "carla")],
    });
    const back = pass(pass(state));
    expect(back.turn?.player).toBe("ana");
    expect(pressures(back)).toMatchObject([{ on: "carla", spent: false }]);

    const ended = act(back, { type: "judgeGuess", correct: true });
    const started = act(act(ended, { type: "nextRound" }), {
      type: "closeLastPlaceCards",
    });
    expect(started.turn?.player).toBe("bruno");
    expect(turnOf(pass(started))).toEqual(["carla", 5000]);
  });

  it("waits through a turn lost to Block", () => {
    const state = setup({
      hands: {},
      effects: [
        waiting("block", "bruno", 90),
        waiting("pressure", "bruno", 91),
      ],
    });
    const carla = pass(state);
    expect(turnOf(carla)).toEqual(["carla", 60000]);
    expect(pressures(carla)).toMatchObject([{ on: "bruno", spent: false }]);
    expect(turnOf(pass(pass(carla)))).toEqual(["bruno", 5000]);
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
    const aimed = act(setup(), {
      type: "playCard",
      player: "ana",
      card: "pressure",
    });
    expect(act(aimed, { type: "chooseTarget", target: "ana" })).toBe(aimed);
  });

  it("can be played on another player's turn", () => {
    const state = setup({ hands: { bruno: [up("pressure")] } });
    expect(pressures(playPressure(state, "carla", "bruno"))).toMatchObject([
      { from: "bruno", on: "carla", spent: false },
    ]);
  });

  it("Pressure can't be played when the only player to pick is away", () => {
    const state = (away: boolean) =>
      makeState({
        players: [
          makePlayer("ana"),
          makePlayer("bruno"),
          makePlayer("carla", { away }),
        ],
        effects: [waiting("pressure", "bruno")],
      });
    expect(getCard("pressure")?.canPlay(state(true), "ana")).toBe(false);
    expect(getCard("pressure")?.canPlay(state(false), "ana")).toBe(true);
  });
});
