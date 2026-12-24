import { beforeEach, describe, expect, it, vi } from "vitest";
import { makePlayer, makeState, revealWait } from "../../fixtures";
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
  GameState,
  HeldCard,
  Phase,
} from "../types";

// Fake card rules following the defense contract: the phase a defense's
// `play` returns says what it did.
const { fakes } = vi.hoisted(() => ({
  fakes: {} as Partial<Record<string, CardDefinition>>,
}));
vi.mock("../cards", () => ({ getCard: (id: string) => fakes[id] }));

function defense(id: CardId, phase: (attack: Attack) => Phase): CardDefinition {
  return {
    id,
    type: "reaction",
    timing: "defense",
    needs: "nothing",
    canPlay: () => true,
    play: vi.fn((state: GameState) =>
      state.phase.kind === "reaction"
        ? { ...state, phase: phase(state.phase.attack) }
        : state,
    ),
  };
}

function attackCard(id: CardId): CardDefinition {
  return {
    id,
    type: "attack",
    timing: "turn",
    needs: "target",
    canPlay: () => true,
    play: vi.fn((state: GameState) => state),
  };
}

beforeEach(() => {
  fakes.block = attackCard("block");
  fakes.toll = {
    ...attackCard("toll"),
    canTarget: (state, _from, target) =>
      !state.players.find((p) => p.id === target)?.out,
  };
  fakes.shield = defense("shield", () => ({ kind: "turn" }));
  fakes.reverse = defense("reverse", (attack) => ({
    kind: "reaction",
    attack: redirectAttack(attack, "reverse", attack.from),
  }));
  fakes.deflect = defense("deflect", (attack) => ({
    kind: "choosingRedirectTarget",
    attack,
  }));
});

const base: Attack = { card: "block", from: "ana", target: "bruno", chain: [] };
const meta = { now: 0, seed: 1 };

/** Ana to play, the turn timer started at 0 with 60 seconds. */
function game(
  hands: Partial<Record<string, HeldCard[]>> = {},
  out: string[] = [],
): GameState {
  const state = makeState({
    players: ["ana", "bruno", "carla", "dani"].map((id) =>
      makePlayer(id, { hand: hands[id] ?? [], out: out.includes(id) }),
    ),
  });
  return startTimer(
    state,
    "turnTimer",
    { kind: "turn", owner: "ana", durationMs: 60000 },
    0,
  );
}

/** Bruno has just deflected `attack`; the turn stays stopped. */
function deflected(
  hands: Partial<Record<string, HeldCard[]>> = {},
  attack: Attack = base,
  out: string[] = [],
): GameState {
  const opened = startAttack(
    game({ ...hands, bruno: [toHeldCard("deflect")] }, out),
    attack,
    meta,
  );
  return reduce(opened, { type: "playDefense", card: "deflect", ...meta });
}

const choose = (target: string, now = 2000): Action => ({
  type: "chooseRedirectTarget",
  target,
  now,
  seed: 7,
});
const defend = (
  card: "shield" | "reverse" | "deflect",
  now = 1000,
): Action => ({
  type: "playDefense",
  card,
  now,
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

describe("chooseRedirectTarget", () => {
  it("reveals the new target's defenses", () => {
    const state = deflected({ carla: [toHeldCard("shield")] });
    const next = reduce(state, choose("carla"));
    expect(next.phase).toEqual({
      kind: "reaction",
      attack: {
        ...base,
        from: "bruno",
        target: "carla",
        chain: [{ by: "bruno", defense: "deflect", to: "carla" }],
      },
      revealed: [0],
    });
    expect(hand(next, "carla")).toEqual([
      { ...toHeldCard("shield"), faceUp: true },
    ]);
    expect(next.countdown).toMatchObject({
      kind: "reaction",
      owner: "carla",
      endsAt: 7000 + revealWait(),
    });
    expect(next.pauseReasons).toContain("reaction");
    expect(next.turnTimer?.endsAt).toBeNull();
  });

  it("lands at once on a player with no defense", () => {
    const next = reduce(deflected(), choose("carla"));
    expect(fakes.block!.play).toHaveBeenCalledWith(
      expect.anything(),
      { player: "bruno", card: "block" },
      { now: 2000, seed: 7 },
      { kind: "target", target: "carla" },
    );
    expect(next.events.map((e) => e.kind)).toEqual(["attackHit"]);
    expect(next.phase).toEqual({ kind: "turn" });
    expect(next.pauseReasons).not.toContain("reaction");
    expect(next.turnTimer?.endsAt).not.toBeNull();
  });

  it("sends the attack back to the attacker", () => {
    const next = reduce(deflected(), choose("ana"));
    expect(next.events).toEqual([
      {
        id: expect.any(Number),
        kind: "attackHit",
        attack: {
          card: "block",
          from: "bruno",
          target: "ana",
          chain: [{ by: "bruno", defense: "deflect", to: "ana" }],
        },
      },
    ]);
  });

  it("refuses the deflector", () => {
    const state = deflected();
    expect(reduce(state, choose("bruno"))).toBe(state);
  });

  it("keeps the attack card's limit", () => {
    const state = deflected({}, { ...base, card: "toll" }, ["carla"]);
    expect(reduce(state, choose("carla"))).toBe(state);
    expect(reduce(state, choose("dani"))).not.toBe(state);
  });

  it("refuses an away player until they are back", () => {
    const state = deflected();
    const gone = away(state, "carla");
    expect(reduce(gone, choose("carla"))).toBe(gone);
    expect(reduce(state, choose("carla")).phase).toEqual({ kind: "turn" });
  });

  it("is refused outside the redirect step", () => {
    const reaction = startAttack(
      game({ bruno: [toHeldCard("deflect")] }),
      base,
      meta,
    );
    expect(reduce(reaction, choose("carla"))).toBe(reaction);
    const turn = game();
    expect(reduce(turn, choose("carla"))).toBe(turn);
  });

  it("is refused while card details are open", () => {
    const state: GameState = {
      ...deflected(),
      cardDetails: { owner: "bruno", index: 0 },
    };
    expect(reduce(state, choose("carla"))).toBe(state);
  });

  it("is refused while a full-hand choice waits", () => {
    const state: GameState = {
      ...deflected(),
      pendingCards: [
        { id: 50, player: "carla", card: "block", source: "streak" },
      ],
    };
    expect(reduce(state, choose("carla"))).toBe(state);
  });

  describe("a chain of three", () => {
    const hands = () => ({
      ana: [toHeldCard("deflect")],
      bruno: [toHeldCard("reverse")],
      carla: [toHeldCard("shield")],
      dani: [toHeldCard("shield")],
    });
    const faceUp = (state: GameState) =>
      Object.fromEntries(
        state.players.map((p) => [p.id, p.hand.map((h) => h.faceUp)]),
      );

    function toCarla() {
      const opened = startAttack(game(hands()), base, meta);
      const reversed = reduce(opened, defend("reverse"));
      const deflecting = reduce(reversed, defend("deflect", 2000));
      const chosen = reduce(deflecting, choose("carla", 3000));
      return { opened, reversed, deflecting, chosen };
    }

    it("ends when nobody answers", () => {
      const { reversed, chosen } = toCarla();
      expect(reversed.phase).toMatchObject({
        kind: "reaction",
        attack: { from: "bruno", target: "ana" },
      });
      expect(reversed.countdown).toMatchObject({
        owner: "ana",
        endsAt: 6000 + revealWait(1, "reversed"),
      });
      expect(chosen.countdown).toMatchObject({
        owner: "carla",
        endsAt: 8000 + revealWait(),
      });

      const next = reduce(chosen, defend("shield", 4000));
      expect(next.phase).toEqual({ kind: "turn" });
      expect(next.countdown).toBeNull();
      expect(next.pauseReasons).not.toContain("reaction");
      expect(fakes.block!.play).not.toHaveBeenCalled();
      expect(
        chosen.phase.kind === "reaction" && chosen.phase.attack.chain,
      ).toEqual([
        { by: "bruno", defense: "reverse", to: "ana" },
        { by: "ana", defense: "deflect", to: "carla" },
      ]);
    });

    it("reveals only the new target's defenses at each link", () => {
      const { opened, reversed, deflecting, chosen } = toCarla();
      expect(faceUp(opened)).toEqual({
        ana: [false],
        bruno: [true],
        carla: [false],
        dani: [false],
      });
      expect(faceUp(reversed)).toEqual({
        ana: [true],
        bruno: [],
        carla: [false],
        dani: [false],
      });
      expect(faceUp(deflecting)).toEqual({
        ana: [],
        bruno: [],
        carla: [false],
        dani: [false],
      });
      expect(faceUp(chosen)).toEqual({
        ana: [],
        bruno: [],
        carla: [true],
        dani: [false],
      });
    });

    it("ends with a hit when the last target lets it through", () => {
      const { chosen } = toCarla();
      reduce(chosen, { type: "letAttackThrough", now: 4000, seed: 7 });
      expect(fakes.block!.play).toHaveBeenCalledWith(
        expect.anything(),
        { player: "ana", card: "block" },
        { now: 4000, seed: 7 },
        { kind: "target", target: "carla" },
      );
    });
  });
});
