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
  DefenseCardId,
  GameState,
  HeldCard,
} from "../types";
import { getCard } from "./index";
import reverseCard from "./reverse";
import shieldCard from "./shield";

// The registry is replaced, not wrapped: the real one loads reverse.ts, whose
// `redirect` import would then bind to the unmocked registry and miss the
// fakes. So it holds the real Reverse and Shield, a fake `block` attack (to
// see where it lands) and a fake `toll` whose limit refuses out players.
const { cards, block } = vi.hoisted(() => {
  const block = {
    id: "block",
    type: "attack",
    timing: "turn",
    needs: "target",
    canPlay: () => true,
    play: vi.fn((state: GameState) => state),
  } as CardDefinition;
  const toll = {
    id: "toll",
    type: "attack",
    timing: "turn",
    needs: "target",
    canPlay: () => true,
    canTarget: (state: GameState, _from: string, target: string) =>
      !state.players.find((p) => p.id === target)?.out,
    play: (state: GameState) => state,
  } as CardDefinition;
  const cards: Partial<Record<CardId, CardDefinition>> = { block, toll };
  return { cards, block };
});
vi.mock("./index", () => ({
  getCard: (id: CardId) => cards[id],
  allCards: () => Object.values(cards),
}));
cards.reverse = reverseCard;
cards.shield = shieldCard;

beforeEach(() => vi.mocked(block.play).mockClear());

const attack: Attack = {
  card: "block",
  from: "ana",
  target: "bruno",
  chain: [],
};

/** The attack opens at 1000; ana's turn timer started at 0. */
function open(
  options: {
    attack?: Attack;
    hands?: Partial<Record<string, HeldCard[]>>;
    out?: string[];
  } = {},
): GameState {
  const hands = options.hands ?? { bruno: [toHeldCard("reverse")] };
  const state = makeState({
    players: ["ana", "bruno", "carla"].map((id) =>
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
  return startAttack(timed, options.attack ?? attack, { now: 1000, seed: 1 });
}

const play = (card: DefenseCardId): Action => ({
  type: "playDefense",
  card,
  now: 2000,
  seed: 7,
});
const player = (state: GameState, id: string) =>
  state.players.find((p) => p.id === id)!;
const hitTarget = () => {
  const call = vi.mocked(block.play).mock.calls[0];
  return call?.[3];
};

/** The same game with these players away. */
const away = (state: GameState, ...ids: string[]): GameState => ({
  ...state,
  players: state.players.map((p) =>
    ids.includes(p.id) ? { ...p, away: true } : p,
  ),
});

describe("reverse", () => {
  it("is registered as a defense reaction that needs nothing", async () => {
    const registry = await vi.importActual<typeof import("./index")>("./index");
    expect(registry.getCard("reverse")).toMatchObject({
      type: "reaction",
      timing: "defense",
      needs: "nothing",
    });
  });

  it("sends the attack back to the attacker", () => {
    const next = reduce(open(), play("reverse"));
    expect(block.play).toHaveBeenCalledTimes(1);
    expect(vi.mocked(block.play).mock.calls[0]![1]).toEqual({
      player: "bruno",
      card: "block",
    });
    expect(hitTarget()).toEqual({ kind: "target", target: "ana" });
    const redirected = next.events.filter((e) => e.kind === "attackRedirected");
    expect(redirected).toEqual([
      expect.objectContaining({ defense: "reverse" }),
    ]);
    const hits = next.events.filter((e) => e.kind === "attackHit");
    expect(hits).toEqual([
      expect.objectContaining({
        attack: expect.objectContaining({
          chain: [{ by: "bruno", defense: "reverse", to: "ana" }],
        }),
      }),
    ]);
    expect(next.phase).toEqual({ kind: "turn" });
    expect(next.pauseReasons).not.toContain("reaction");
  });

  it("is used up", () => {
    const next = reduce(open(), play("reverse"));
    expect(player(next, "bruno").hand.map((h) => h.card)).not.toContain(
      "reverse",
    );
  });

  it("lets the attacker defend a reversed attack", () => {
    const state = open({
      hands: { ana: [toHeldCard("shield")], bruno: [toHeldCard("reverse")] },
    });
    const next = reduce(state, play("reverse"));
    expect(next.phase).toMatchObject({
      kind: "reaction",
      attack: { target: "ana", from: "bruno" },
    });
    expect(player(next, "ana").hand).toEqual([
      { ...toHeldCard("shield"), faceUp: true },
    ]);
    expect(next.countdown).toMatchObject({
      owner: "ana",
      endsAt: 7000 + revealWait(1, "reversed"),
    });

    const shielded = reduce(next, { ...play("shield"), now: 3000 });
    expect(shielded.phase).toEqual({ kind: "turn" });
    expect(block.play).not.toHaveBeenCalled();
  });

  it("sends a Reverse after Deflect to the deflector", () => {
    const state = open({
      attack: redirectAttack(attack, "deflect", "carla"),
      hands: {
        bruno: [toHeldCard("shield")],
        carla: [toHeldCard("reverse")],
      },
    });
    const next = reduce(state, play("reverse"));
    expect(next.phase).toMatchObject({
      kind: "reaction",
      attack: { target: "bruno", from: "carla" },
    });
    expect(next.countdown).toMatchObject({ owner: "bruno" });
    expect(player(next, "bruno").hand[0]!.faceUp).toBe(true);
  });

  it("ends a chain when nobody answers", () => {
    const state = open({
      hands: { ana: [toHeldCard("reverse")], bruno: [toHeldCard("reverse")] },
    });
    const next = reduce(reduce(state, play("reverse")), play("reverse"));
    expect(block.play).toHaveBeenCalledTimes(1);
    expect(hitTarget()).toEqual({ kind: "target", target: "bruno" });
    const hit = next.events.find((e) => e.kind === "attackHit");
    expect(hit).toMatchObject({
      attack: {
        chain: [
          { by: "bruno", defense: "reverse", to: "ana" },
          { by: "ana", defense: "reverse", to: "bruno" },
        ],
      },
    });
  });

  it("can't send an attack where its card refuses it", () => {
    const tolled: Attack = { ...attack, card: "toll" };
    const state = open({
      attack: redirectAttack(tolled, "deflect", "carla"),
      hands: { carla: [toHeldCard("reverse")] },
      out: ["bruno"],
    });
    expect(getCard("reverse")!.canPlay(state, "carla")).toBe(false);
    expect(reduce(state, play("reverse"))).toBe(state);
  });

  it("can be played by an out player", () => {
    reduce(open({ out: ["bruno"] }), play("reverse"));
    expect(hitTarget()).toEqual({ kind: "target", target: "ana" });
  });

  it("can't be played outside an attack on its holder", () => {
    const card = getCard("reverse")!;
    expect(card.canPlay(makeState(), "bruno")).toBe(false);
    const state = open({
      hands: { bruno: [toHeldCard("reverse")], carla: [toHeldCard("reverse")] },
    });
    expect(card.canPlay(state, "carla")).toBe(false);
    expect(card.canPlay(state, "bruno")).toBe(true);
  });

  it("can't send the attack back to a player who is away", () => {
    const state = away(open(), "ana");
    expect(reverseCard.canPlay(state, "bruno")).toBe(false);
    expect(reduce(state, play("reverse"))).toBe(state);
  });
});
