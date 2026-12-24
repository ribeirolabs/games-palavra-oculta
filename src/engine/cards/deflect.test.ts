import { beforeAll, describe, expect, it, vi } from "vitest";
import { makePlayer, makeState } from "../../fixtures";
import { toHeldCard } from "../hand";
import { startAttack } from "../reaction";
import { redirectAttack } from "../redirect";
import { reduce } from "../reduce";
import { startTimer } from "../timer";
import type {
  Action,
  Attack,
  CardDefinition,
  CardId,
  DefenseCardId,
  GameState,
  HeldCard,
  PlayerId,
} from "../types";
import { hostView } from "../view";
import { deflectFallback } from "./deflect";
import { getCard } from "./index";

// A fake `block` attack, so "never lands" and "hits" can be checked, and a
// fake `toll` that refuses out players; every other card is its real file.
const { block, toll } = vi.hoisted(() => {
  const attack = (id: string): CardDefinition =>
    ({
      id,
      type: "attack",
      timing: "turn",
      needs: "target",
      canPlay: () => true,
      play: vi.fn((state: GameState) => state),
    }) as CardDefinition;
  return {
    block: attack("block"),
    toll: {
      ...attack("toll"),
      canTarget: (state: GameState, _from: PlayerId, target: PlayerId) =>
        !state.players.find((p) => p.id === target)?.out,
    } as CardDefinition,
  };
});
// No `importOriginal`: loading the real list inside the factory would give
// `redirect.ts` (reached through deflect.ts) the unmocked `getCard`. The real
// cards load once the mock is in place.
const real = vi.hoisted(() => ({
  cards: undefined as typeof import("./index") | undefined,
}));
vi.mock("./index", () => ({
  getCard: (id: CardId) =>
    id === "block" ? block : id === "toll" ? toll : real.cards!.getCard(id),
  allCards: () => real.cards!.allCards(),
}));
beforeAll(async () => {
  real.cards = await vi.importActual<typeof import("./index")>("./index");
});

const blockAttack: Attack = {
  card: "block",
  from: "ana",
  target: "bruno",
  chain: [],
};
const tollAttack: Attack = { ...blockAttack, card: "toll" };

/** Ana to play, the turn timer started at 0; the attack opens at 1000. */
function open(
  options: {
    attack?: Attack;
    players?: string[];
    hands?: Partial<Record<string, HeldCard[]>>;
    out?: string[];
  } = {},
): GameState {
  const hands = options.hands ?? { bruno: [toHeldCard("deflect")] };
  const state = makeState({
    players: (options.players ?? ["ana", "bruno", "carla", "dora"]).map((id) =>
      makePlayer(id, {
        hand: hands[id] ?? [],
        out: options.out?.includes(id) ?? false,
      }),
    ),
  });
  const timed = startTimer(
    state,
    "turnTimer",
    { kind: "turn", owner: "ana", durationMs: 60000 },
    0,
  );
  return startAttack(timed, options.attack ?? blockAttack, {
    now: 1000,
    seed: 1,
  });
}

const deflect: Action = {
  type: "playDefense",
  card: "deflect",
  now: 2000,
  seed: 7,
};
const choose = (target: PlayerId): Action => ({
  type: "chooseRedirectTarget",
  target,
  now: 2000,
  seed: 7,
});
const hand = (state: GameState, id: string) =>
  state.players.find((p) => p.id === id)!.hand;

/** The same game with these players away. */
const away = (state: GameState, ...ids: string[]): GameState => ({
  ...state,
  players: state.players.map((p) =>
    ids.includes(p.id) ? { ...p, away: true } : p,
  ),
});

describe("deflect", () => {
  it("is registered as a defense reaction that needs nothing", () => {
    expect(getCard("deflect")).toMatchObject({
      type: "reaction",
      timing: "defense",
      needs: "nothing",
    });
  });

  it("opens the redirect step", () => {
    vi.mocked(block.play).mockClear();
    const next = reduce(open(), deflect);
    expect(next.phase).toEqual({
      kind: "choosingRedirectTarget",
      attack: blockAttack,
    });
    expect(hand(next, "bruno")).toEqual([]);
    expect(next.events).toEqual([
      {
        id: expect.any(Number),
        kind: "attackRedirected",
        attack: blockAttack,
        defense: "deflect",
        index: 0,
      },
    ]);
    expect(next.pauseReasons).toContain("reaction");
    expect(block.play).not.toHaveBeenCalled();
  });

  it("can send the attack back to the attacker, with three players", () => {
    const state = reduce(
      open({
        players: ["ana", "bruno", "carla"],
        hands: { ana: [toHeldCard("shield")], bruno: [toHeldCard("deflect")] },
      }),
      deflect,
    );
    expect(hostView(state).targets).toEqual(["ana", "carla"]);
    const next = reduce(state, choose("ana"));
    expect(next.phase).toEqual({
      kind: "reaction",
      attack: {
        card: "block",
        from: "bruno",
        target: "ana",
        chain: [{ by: "bruno", defense: "deflect", to: "ana" }],
      },
      revealed: [0],
    });
    expect(next.countdown?.owner).toBe("ana");
    expect(hand(next, "ana")).toEqual([
      { ...toHeldCard("shield"), faceUp: true },
    ]);
  });

  it("can't send the attack back to an attacker the attack card refuses", () => {
    const state = reduce(open({ attack: tollAttack, out: ["ana"] }), deflect);
    expect(hostView(state).targets).toEqual(["carla", "dora"]);
    expect(reduce(state, choose("ana"))).toBe(state);
  });

  it("the host view lists everyone but the deflector", () => {
    expect(hostView(reduce(open(), deflect)).targets).toEqual([
      "ana",
      "carla",
      "dora",
    ]);
  });

  it("the new target can defend", () => {
    const state = reduce(
      open({
        hands: {
          bruno: [toHeldCard("deflect")],
          carla: [toHeldCard("shield")],
        },
      }),
      deflect,
    );
    const next = reduce(state, choose("carla"));
    expect(next.phase).toEqual({
      kind: "reaction",
      attack: {
        card: "block",
        from: "bruno",
        target: "carla",
        chain: [{ by: "bruno", defense: "deflect", to: "carla" }],
      },
      revealed: [0],
    });
    expect(hand(next, "carla")).toEqual([
      { ...toHeldCard("shield"), faceUp: true },
    ]);
    expect(next.countdown?.owner).toBe("carla");
  });

  it("the new target with no defense is hit", () => {
    const state = reduce(open(), deflect);
    vi.mocked(block.play).mockClear();
    const next = reduce(state, choose("dora"));
    expect(block.play).toHaveBeenCalledTimes(1);
    const [, play, , choice] = vi.mocked(block.play).mock.calls[0]!;
    expect(play).toEqual({ player: "bruno", card: "block" });
    expect(choice).toEqual({ kind: "target", target: "dora" });
    expect(next.phase).toEqual({ kind: "turn" });
    expect(next.pauseReasons).not.toContain("reaction");
  });

  it("can't send the attack to a player the attack card refuses", () => {
    const state = reduce(open({ attack: tollAttack, out: ["carla"] }), deflect);
    expect(reduce(state, choose("carla"))).toBe(state);
    expect(reduce(state, choose("dora")).phase.kind).toBe("turn");
  });

  it("falls back on the attacker when nobody else can take a Toll", () => {
    const state = open({
      attack: tollAttack,
      players: ["ana", "bruno", "carla"],
      out: ["carla"],
    });
    const next = reduce(state, deflect);
    expect(next.phase).toEqual({ kind: "turn" });
    expect(next.events.find((e) => e.kind === "attackHit")).toMatchObject({
      attack: {
        card: "toll",
        from: "bruno",
        target: "ana",
        chain: [{ by: "bruno", defense: "deflect", to: "ana" }],
      },
    });
  });

  it("is refused when nobody can take the attack, the attacker included", () => {
    const state = open({
      attack: tollAttack,
      players: ["ana", "bruno", "carla"],
      out: ["ana", "carla"],
    });
    expect(getCard("deflect")!.canPlay(state, "bruno")).toBe(false);
    expect(reduce(state, deflect)).toBe(state);
    expect(hostView(state).playable).not.toContain("deflect");
  });

  it("falls back on the attacker when everyone else is away", () => {
    const next = reduce(away(open(), "carla", "dora"), deflect);
    expect(next.phase).toEqual({ kind: "turn" });
    expect(next.events.find((e) => e.kind === "attackHit")).toMatchObject({
      attack: { card: "block", from: "bruno", target: "ana" },
    });
  });

  it("an open pick has the attacker to fall back on once everyone else is away", () => {
    const picking = reduce(open(), deflect);
    expect(deflectFallback(picking, blockAttack)).toBeNull();
    expect(
      deflectFallback(away(picking, "carla", "dora"), blockAttack),
    ).toMatchObject({ from: "bruno", target: "ana" });
  });

  it("still opens the pick with one other player present", () => {
    const next = reduce(away(open(), "carla"), deflect);
    expect(next.phase.kind).toBe("choosingRedirectTarget");
    expect(hostView(next).targets).toEqual(["ana", "dora"]);
  });

  it("is refused when the attacker can't take the attack and everyone else is away", () => {
    const state = away(
      open({ attack: tollAttack, out: ["ana"] }),
      "carla",
      "dora",
    );
    expect(getCard("deflect")!.canPlay(state, "bruno")).toBe(false);
    expect(reduce(state, deflect)).toBe(state);
  });

  it("with two players sends the attack straight back to the attacker", () => {
    const state = open({ players: ["ana", "bruno"] });
    expect(getCard("deflect")!.canPlay(state, "bruno")).toBe(true);
    expect(hostView(state).playable).toContain("deflect");
    vi.mocked(block.play).mockClear();
    const next = reduce(state, deflect);
    const back: Attack = {
      card: "block",
      from: "bruno",
      target: "ana",
      chain: [{ by: "bruno", defense: "deflect", to: "ana" }],
    };
    expect(next.events).toEqual([
      {
        id: expect.any(Number),
        kind: "attackRedirected",
        attack: blockAttack,
        defense: "deflect",
        index: 0,
      },
      { id: expect.any(Number), kind: "attackHit", attack: back },
    ]);
    expect(block.play).toHaveBeenCalledTimes(1);
    const [, play, , choice] = vi.mocked(block.play).mock.calls[0]!;
    expect(play).toEqual({ player: "bruno", card: "block" });
    expect(choice).toEqual({ kind: "target", target: "ana" });
    expect(next.phase).toEqual({ kind: "turn" });
    expect(next.pauseReasons).not.toContain("reaction");
    expect(hand(next, "bruno")).toEqual([]);
  });

  it("with two players the attacker with a defense gets a countdown", () => {
    vi.mocked(block.play).mockClear();
    const next = reduce(
      open({
        players: ["ana", "bruno"],
        hands: { ana: [toHeldCard("shield")], bruno: [toHeldCard("deflect")] },
      }),
      deflect,
    );
    expect(next.phase).toEqual({
      kind: "reaction",
      attack: {
        card: "block",
        from: "bruno",
        target: "ana",
        chain: [{ by: "bruno", defense: "deflect", to: "ana" }],
      },
      revealed: [0],
    });
    expect(next.countdown?.owner).toBe("ana");
    expect(hand(next, "ana")).toEqual([
      { ...toHeldCard("shield"), faceUp: true },
    ]);
    expect(block.play).not.toHaveBeenCalled();
  });

  it("with two players after a Reverse, sends the attack back to whoever sent it last", () => {
    const reversed = redirectAttack(blockAttack, "reverse", "ana");
    const next = reduce(
      open({
        attack: reversed,
        players: ["ana", "bruno"],
        hands: { ana: [toHeldCard("deflect")], bruno: [toHeldCard("shield")] },
      }),
      deflect,
    );
    expect(next.phase).toEqual({
      kind: "reaction",
      attack: {
        card: "block",
        from: "ana",
        target: "bruno",
        chain: [
          ...reversed.chain,
          { by: "ana", defense: "deflect", to: "bruno" },
        ],
      },
      revealed: [0],
    });
    expect(next.countdown?.owner).toBe("bruno");
  });

  it("with two players is refused where Reverse would be: a Toll sent back to an attacker who is out", () => {
    const state = open({
      attack: tollAttack,
      players: ["ana", "bruno"],
      out: ["ana"],
    });
    expect(getCard("deflect")!.canPlay(state, "bruno")).toBe(false);
    expect(reduce(state, deflect)).toBe(state);
    expect(hostView(state).playable).not.toContain("deflect");
  });

  it("with three players still opens the target pick", () => {
    const next = reduce(open({ players: ["ana", "bruno", "carla"] }), deflect);
    expect(next.phase).toEqual({
      kind: "choosingRedirectTarget",
      attack: blockAttack,
    });
  });

  it("after a Reverse, can go back to whoever sent the attack last", () => {
    const reversed = redirectAttack(blockAttack, "reverse", "ana");
    const state = reduce(
      open({ attack: reversed, hands: { ana: [toHeldCard("deflect")] } }),
      deflect,
    );
    expect(hostView(state).targets).toEqual(["bruno", "carla", "dora"]);
  });

  it("can be played by an out player", () => {
    const next = reduce(open({ out: ["bruno"] }), deflect);
    expect(next.phase.kind).toBe("choosingRedirectTarget");
  });

  it("can't be played outside an attack on its holder", () => {
    const card = getCard("deflect")!;
    expect(card.canPlay(makeState(), "bruno")).toBe(false);
    const state = open({
      hands: {
        bruno: [toHeldCard("deflect")],
        carla: [toHeldCard("deflect")],
      },
    });
    expect(card.canPlay(state, "carla")).toBe(false);
    expect(card.canPlay(state, "bruno")).toBe(true);
  });

  it("each defense in a Deflect, Reverse, Shield chain names its own hand's slot at the time it was played", () => {
    const defend = (card: DefenseCardId, now: number): Action => ({
      type: "playDefense",
      card,
      now,
      seed: 7,
    });
    // Bruno deflects to carla, carla reverses to the deflector, and bruno
    // shields with the card left in front of his played Deflect.
    let s = open({
      hands: {
        bruno: [toHeldCard("shield"), toHeldCard("deflect")],
        carla: [
          toHeldCard("double"),
          toHeldCard("x-ray"),
          toHeldCard("reverse"),
        ],
      },
    });
    // Events are kept per action, so collect them after each step.
    const defenses: unknown[] = [];
    for (const action of [
      deflect,
      choose("carla"),
      defend("reverse", 3000),
      defend("shield", 4000),
    ]) {
      s = reduce(s, action);
      for (const e of s.events)
        if (e.kind === "attackDefended" || e.kind === "attackRedirected")
          defenses.push([e.kind, e.defense, e.attack.target, e.index]);
    }
    expect(defenses).toEqual([
      ["attackRedirected", "deflect", "bruno", 1],
      ["attackRedirected", "reverse", "carla", 2],
      ["attackDefended", "shield", "bruno", 0],
    ]);
  });
});
