import { describe, expect, it } from "vitest";
import { makePlayer, makeState, sampleSettings } from "../fixtures";
import { canPlayCard } from "./actions/playCard";
import { defenses } from "./deck";
import { giveCard, toHeldCard } from "./hand";
import { reduce } from "./reduce";
import { startTimer } from "./timer";
import type {
  Action,
  ActionInput,
  CardId,
  DefenseCardId,
  GameState,
  HeldCard,
} from "./types";
import { hostView, publicView } from "./view";

// Hands that mix face-up and face-down copies, steals onto a copy and chains
// between two holders of copies (owner decision 119), with the real cards.

const meta = { now: 1000, seed: 1 };
const down = (card: DefenseCardId): HeldCard => toHeldCard(card);
const up = (card: CardId): HeldCard => ({
  card,
  faceUp: true,
  roundsLeft: null,
});

/** The players in `hands`, in order, ana to play with the turn timer running. */
function game(hands: Record<string, HeldCard[]>): GameState {
  return startTimer(
    makeState({
      players: Object.entries(hands).map(([id, hand]) =>
        makePlayer(id, { hand }),
      ),
    }),
    "turnTimer",
    { kind: "turn", owner: "ana", durationMs: 60000 },
    0,
  );
}

const act = (state: GameState, ...inputs: ActionInput[]) =>
  inputs.reduce(
    (s, input) => reduce(s, { ...input, ...meta } as Action),
    state,
  );
const attack = (
  card: CardId,
  target: string,
  player = "ana",
): ActionInput[] => [
  { type: "playCard", player, card },
  { type: "chooseTarget", target },
];
const defend = (card: DefenseCardId): ActionInput => ({
  type: "playDefense",
  card,
});
const steal = (from: string, card: CardId): ActionInput => ({
  type: "chooseSteal",
  from,
  card,
});
const through: ActionInput = { type: "letAttackThrough" };
const leaves = (player: string): ActionInput => ({
  type: "playerLeaves",
  player,
});

const hand = (state: GameState, id: string) =>
  state.players.find((p) => p.id === id)!.hand;
const blocked = (state: GameState) =>
  state.effects.filter((e) => e.card === "block").map((e) => e.on);
const chains = (state: GameState) =>
  state.events.flatMap((e) =>
    e.kind === "attackHit" ? [e.attack.chain.map((link) => link.to)] : [],
  );

describe("one copy face up and one face down", () => {
  it("a copy earned after the first was revealed stays hidden until its owner is attacked", () => {
    const start = game({
      ana: [up("block"), up("curse")],
      bruno: [up("shield")],
      carla: [down("shield")],
    });
    const earned = giveCard(start, "bruno", "shield", "lastPlace");
    expect(hand(earned, "bruno")).toEqual([up("shield"), down("shield")]);
    expect(publicView(earned).players[1]!.hand).toEqual([
      { faceDown: false, card: "shield", roundsLeft: null },
      { faceDown: true },
    ]);

    // Carla answering with her own Shield says nothing about Bruno's copy.
    const other = act(earned, ...attack("block", "carla"), defend("shield"));
    expect(hand(other, "bruno")).toEqual([up("shield"), down("shield")]);

    const attacked = act(other, ...attack("curse", "bruno"));
    expect(hand(attacked, "bruno")).toEqual([up("shield"), up("shield")]);
    const next = act(attacked, defend("shield"));
    expect(hand(next, "bruno")).toEqual([up("shield")]);
    expect(next.effects).toEqual([]);
  });

  it.each([
    [0, [down("shield"), down("shield"), up("double")]],
    [1, [up("shield"), down("shield"), up("double")]],
    [2, [up("shield"), down("shield"), down("shield")]],
  ])(
    "the full-hand choice discards the copy picked, not another one (slot %i)",
    (discard, expected) => {
      const state: GameState = {
        ...game({
          ana: [up("shield"), down("shield"), up("double")],
          bruno: [],
        }),
        pendingCards: [
          { id: 99, player: "ana", card: "shield", source: "lastPlace" },
        ],
      };
      const next = act(state, {
        type: "resolveIncomingCard",
        pending: 99,
        discard,
      });
      expect(hand(next, "ana")).toEqual(expected);
      expect(next.pendingCards).toEqual([]);
    },
  );

  it.each([
    [0, down("shield")],
    [1, up("shield")],
  ])(
    "a shop purchase discards the copy picked, not the other one (slot %i)",
    (discard, kept) => {
      const players = [
        makePlayer("ana", {
          score: 10,
          hand: [up("shield"), down("shield"), up("double")],
        }),
        makePlayer("bruno", { score: 10 }),
      ];
      const state = makeState({
        players,
        settings: { ...sampleSettings, shop: true },
        phase: {
          kind: "shop",
          order: ["ana", "bruno"],
          index: 0,
          option: "common",
        },
      });
      const next = act(state, { type: "shopBuy", discard });
      expect(hand(next, "ana").slice(0, 2)).toEqual([kept, up("double")]);
      expect(hand(next, "ana")).toHaveLength(3);
    },
  );
});

describe("Card Steal onto a copy", () => {
  it("a thief holding two hidden copies takes a third, and only the stolen one is face up", () => {
    const next = act(
      game({
        ana: [up("card-steal"), down("shield"), down("shield")],
        bruno: [down("shield"), up("double"), down("shield")],
      }),
      ...attack("card-steal", "bruno"),
      through,
      steal("bruno", "shield"),
    );
    expect(hand(next, "ana")).toEqual([
      down("shield"),
      down("shield"),
      up("shield"),
    ]);
    expect(hand(next, "bruno")).toEqual([up("double"), up("shield")]);
    expect(next.pendingCards).toEqual([]);
    expect(publicView(next).players[0]!.hand.slice(0, 2)).toEqual([
      { faceDown: true },
      { faceDown: true },
    ]);
  });

  it("a reverser with a full hand of copies robs the attacker and ends with three cards", () => {
    const next = act(
      game({
        ana: [up("card-steal"), down("shield"), up("double")],
        bruno: [down("reverse"), down("reverse"), down("shield")],
        carla: [],
      }),
      ...attack("card-steal", "bruno"),
      defend("reverse"),
      through,
      steal("ana", "shield"),
    );
    expect(hand(next, "bruno")).toEqual([
      up("reverse"),
      up("shield"),
      up("shield"),
    ]);
    expect(hand(next, "ana")).toEqual([up("double")]);
    expect(next.pendingCards).toEqual([]);
    expect(next.turn?.player).toBe("ana");
  });

  it("a second Reverse can't send Card Steal back to a hand the chain has emptied", () => {
    const back = act(
      game({
        ana: [up("card-steal"), down("reverse")],
        bruno: [down("reverse"), down("reverse")],
        carla: [],
      }),
      ...attack("card-steal", "bruno"),
      defend("reverse"),
      defend("reverse"),
    );
    expect(hand(back, "ana")).toEqual([]);
    expect(hostView(back).playable).toEqual([]);
    expect(act(back, defend("reverse"))).toBe(back);
    const next = act(back, through, steal("bruno", "reverse"));
    expect(hand(next, "ana")).toEqual([up("reverse")]);
    expect(hand(next, "bruno")).toEqual([]);
  });

  it("which defenses the thief holds face down never shows during a steal", () => {
    const steps = (mine: DefenseCardId) => {
      const start = game({
        ana: [up("card-steal"), down(mine), down(mine)],
        bruno: [up("shield"), up("reverse")],
        carla: [up("deflect"), up("capture")],
      });
      const aiming = act(start, attack("card-steal", "bruno")[0]!);
      const open = act(aiming, attack("card-steal", "bruno")[1]!, through);
      const done = act(open, steal("bruno", "shield"));
      return {
        playable: canPlayCard(start, "ana", "card-steal"),
        views: [start, aiming, open, done].map(hostView),
      };
    };
    const first = steps(defenses[0]!);
    expect(first.playable).toBe(true);
    expect(first.views[3]!.players[0]!.hand).toHaveLength(3);
    for (const mine of defenses.slice(1)) expect(steps(mine)).toEqual(first);
  });

  it("the robbed holder of two copies leaving gives Card Steal back and reveals nothing of the thief's", () => {
    const open = act(
      game({
        ana: [up("card-steal"), down("shield"), down("shield")],
        bruno: [down("shield"), down("shield")],
        carla: [down("shield")],
      }),
      ...attack("card-steal", "bruno"),
      through,
    );
    const next = act(open, leaves("bruno"));
    expect(next.phase).toEqual({ kind: "turn" });
    expect(next.turn?.player).toBe("ana");
    expect(hand(next, "ana")).toEqual([
      down("shield"),
      down("shield"),
      up("card-steal"),
    ]);
    expect(hand(next, "carla")).toEqual([down("shield")]);
  });

  it("a bystander leaving keeps the steal open, and one copy is still taken", () => {
    const next = act(
      game({
        ana: [up("card-steal"), down("shield")],
        bruno: [down("shield"), down("shield")],
        carla: [],
      }),
      ...attack("card-steal", "bruno"),
      through,
      leaves("carla"),
      steal("bruno", "shield"),
    );
    expect(hand(next, "ana")).toEqual([down("shield"), up("shield")]);
    expect(hand(next, "bruno")).toEqual([up("shield")]);
  });

  it("going back to before a steal of a copy and choosing again takes exactly one", () => {
    const open = act(
      game({
        ana: [up("card-steal"), down("shield")],
        bruno: [down("shield"), down("shield"), up("double")],
      }),
      ...attack("card-steal", "bruno"),
      through,
    );
    const saved = structuredClone(open);
    const first = act(open, steal("bruno", "shield"));
    // Undo puts the saved state back, so the steal can't have touched it.
    expect(open).toEqual(saved);
    expect(act(saved, steal("bruno", "shield"))).toEqual(first);
    const other = act(saved, steal("bruno", "double"));
    expect(hand(other, "ana")).toEqual([down("shield"), up("double")]);
    expect(hand(other, "bruno")).toEqual([up("shield"), up("shield")]);
  });
});

describe("chains between two holders of copies", () => {
  it("a reversed attack after a deflect goes to the deflector, whose second Deflect sends it on", () => {
    const next = act(
      game({
        ana: [up("block")],
        bruno: [down("deflect"), down("deflect")],
        carla: [down("reverse"), down("reverse")],
        dani: [down("shield")],
      }),
      ...attack("block", "bruno"),
      defend("deflect"),
      { type: "chooseRedirectTarget", target: "carla" },
      defend("reverse"),
      defend("deflect"),
      { type: "chooseRedirectTarget", target: "ana" },
    );
    expect(chains(next)).toEqual([["carla", "bruno", "ana"]]);
    expect(blocked(next)).toEqual(["ana"]);
    expect(hand(next, "bruno")).toEqual([]);
    expect(hand(next, "carla")).toEqual([up("reverse")]);
    expect(hand(next, "dani")).toEqual([down("shield")]);
  });

  it("a Deflect that falls back when a player leaves can still be answered with the second copy", () => {
    const back = act(
      game({
        ana: [up("block"), down("deflect")],
        bruno: [down("deflect"), down("deflect")],
        carla: [],
      }),
      ...attack("block", "bruno"),
      defend("deflect"),
      leaves("carla"),
    );
    expect(back.phase).toMatchObject({
      kind: "reaction",
      attack: { from: "bruno", target: "ana" },
    });
    expect(hand(back, "bruno")).toEqual([up("deflect")]);
    const next = act(back, defend("deflect"), defend("deflect"));
    expect(blocked(next)).toEqual(["ana"]);
    expect(hand(next, "ana")).toEqual([]);
    expect(hand(next, "bruno")).toEqual([]);
  });

  it("a second Capture cancels another copy of the attack card it already kept, and that card is discarded", () => {
    const once = act(
      game({
        ana: [up("curse")],
        bruno: [down("capture"), down("capture")],
        carla: [up("curse")],
      }),
      ...attack("curse", "bruno"),
      defend("capture"),
    );
    expect(hand(once, "bruno")).toEqual([up("capture"), up("curse")]);
    const carlas: GameState = {
      ...once,
      turn: { ...once.turn!, player: "carla", cardsPlayed: 0 },
    };
    const next = act(
      carlas,
      ...attack("curse", "bruno", "carla"),
      defend("capture"),
    );
    expect(hand(next, "bruno")).toEqual([up("curse")]);
    expect(hand(next, "carla")).toEqual([]);
    expect(next.effects).toEqual([]);
  });
});
