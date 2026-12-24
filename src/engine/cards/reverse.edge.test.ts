import { beforeEach, describe, expect, it, vi } from "vitest";
import { cardWait, makePlayer, makeState, revealWait } from "../../fixtures";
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
  GameEvent,
  GameState,
  HeldCard,
} from "../types";
import captureCard from "./capture";
import cardStealCard from "./card-steal";
import reverseCard from "./reverse";
import shieldCard from "./shield";

// Reverse against the rest of the engine. No attack card exists yet, so the
// registry holds fakes for them (Toll refuses out targets, as cards.md says)
// and a fake Deflect that opens the redirect step, with the real Reverse,
// Shield and Capture.
const { cards, attacks } = vi.hoisted(() => {
  const attack = (id: string, canTarget?: CardDefinition["canTarget"]) =>
    ({
      id,
      type: "attack",
      timing: "turn",
      needs: "target",
      canPlay: () => true,
      canTarget,
      play: vi.fn((state: GameState) => state),
    }) as CardDefinition;
  const attacks = {
    block: attack("block"),
    curse: attack("curse"),
    pressure: attack("pressure"),
    toll: attack(
      "toll",
      (state, _from, target) =>
        !state.players.find((p) => p.id === target)?.out,
    ),
  };
  const deflect = {
    id: "deflect",
    type: "reaction",
    timing: "defense",
    needs: "nothing",
    canPlay: (state: GameState, player: string) =>
      state.phase.kind === "reaction" && state.phase.attack.target === player,
    play: (state: GameState) =>
      state.phase.kind === "reaction"
        ? {
            ...state,
            phase: {
              kind: "choosingRedirectTarget",
              attack: state.phase.attack,
            },
          }
        : state,
  } as CardDefinition;
  const cards: Partial<Record<CardId, CardDefinition>> = {
    ...attacks,
    deflect,
  };
  return { cards, attacks };
});
vi.mock("./index", () => ({
  getCard: (id: CardId) => cards[id],
  allCards: () => Object.values(cards),
}));
cards.reverse = reverseCard;
cards.shield = shieldCard;
cards.capture = captureCard;
cards["card-steal"] = cardStealCard;

beforeEach(() => {
  for (const card of Object.values(attacks)) vi.mocked(card.play).mockClear();
});

const block: Attack = {
  card: "block",
  from: "ana",
  target: "bruno",
  chain: [],
};

/** Ana to play, her 60 second turn timer from 0; the attack opens at 1000. A defense countdown lasts 5 seconds. */
function open(
  hands: Partial<Record<string, HeldCard[]>>,
  options: { attack?: Attack; out?: string[] } = {},
): GameState {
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
  return startAttack(timed, options.attack ?? block, { now: 1000, seed: 1 });
}

const defend = (card: DefenseCardId, now = 2000): Action => ({
  type: "playDefense",
  card,
  now,
  seed: 7,
});
const run = (state: GameState, actions: Action[]) =>
  actions.reduce(reduce, state);
const hand = (state: GameState, id: string) =>
  state.players.find((p) => p.id === id)!.hand;
const landed = (card: keyof typeof attacks) =>
  vi.mocked(attacks[card].play).mock.calls.map((call) => ({
    player: call[1].player,
    choice: call[3],
  }));
const nobodyHolds = (state: GameState, card: CardId) =>
  state.players.every((p) => p.hand.every((h) => h.card !== card));

describe("reverse edge cases", () => {
  it.each(["block", "toll", "curse", "pressure"] as const)(
    "a reversed %s lands on the attacker, sent by the player who reversed it",
    (card) => {
      const state = open(
        { bruno: [toHeldCard("reverse")] },
        { attack: { ...block, card } },
      );
      reduce(state, defend("reverse"));
      expect(landed(card)).toEqual([
        { player: "bruno", choice: { kind: "target", target: "ana" } },
      ]);
    },
  );

  it("a Card Steal can be reversed to take the attacker's revealed Reverse, since the reverser's own Reverse has left his hand", () => {
    const state = open(
      {
        ana: [{ ...toHeldCard("reverse"), faceUp: true }],
        bruno: [toHeldCard("reverse")],
      },
      { attack: { ...block, card: "card-steal" } },
    );
    expect(reverseCard.canPlay(state, "bruno")).toBe(true);
    const back = reduce(state, defend("reverse"));
    expect(back.phase).toMatchObject({
      kind: "reaction",
      attack: { from: "bruno", target: "ana" },
    });
    const taken = run(back, [{ type: "letAttackThrough", now: 3000, seed: 7 }]);
    expect(hand(taken, "bruno").map((h) => h.card)).toEqual(["reverse"]);
    expect(hand(taken, "ana")).toEqual([]);
  });

  it("a reversed Pressure goes to the attacker, not to the next player", () => {
    const state = open(
      { bruno: [toHeldCard("reverse")] },
      { attack: { ...block, card: "pressure" } },
    );
    const next = reduce(state, defend("reverse"));
    expect(landed("pressure")[0]!.choice).toEqual({
      kind: "target",
      target: "ana",
    });
    expect(next.turn?.player).toBe("ana");
  });

  describe("ping-pong", () => {
    const pingPong = () =>
      open({
        ana: [toHeldCard("reverse")],
        bruno: [toHeldCard("reverse"), toHeldCard("shield")],
      });

    it("the attacker reverses it back and the first target's Shield ends it", () => {
      const actions = [defend("reverse", 2000), defend("reverse", 3000)];
      const back = run(pingPong(), actions);
      expect(back.phase).toMatchObject({
        kind: "reaction",
        attack: {
          from: "ana",
          target: "bruno",
          chain: [
            { by: "bruno", defense: "reverse", to: "ana" },
            { by: "ana", defense: "reverse", to: "bruno" },
          ],
        },
      });
      expect(back.countdown).toMatchObject({
        owner: "bruno",
        endsAt: 8000 + cardWait("reversed"),
      });

      const done = reduce(back, defend("shield", 4000));
      expect(done.phase).toEqual({ kind: "turn" });
      expect(landed("block")).toEqual([]);
      expect(done.events.map((e) => e.kind)).toEqual(["attackDefended"]);
      expect(hand(done, "ana")).toEqual([]);
      expect(hand(done, "bruno")).toEqual([]);
    });

    it("the attacker's turn comes back with the time it had when the attack started", () => {
      const done = run(pingPong(), [
        defend("reverse", 2000),
        defend("reverse", 3000),
        defend("shield", 4000),
      ]);
      expect(done.turn?.player).toBe("ana");
      expect(done.pauseReasons).not.toContain("reaction");
      expect(done.countdown).toBeNull();
      expect(done.turnTimer).toMatchObject({
        endsAt: 63000 + cardWait("shield"),
      });
    });

    it("each redirect reports one attackRedirected with the attack it answered", () => {
      const first = reduce(pingPong(), defend("reverse", 2000));
      const second = reduce(first, defend("reverse", 3000));
      const redirected = (s: GameState) =>
        s.events.filter((e) => e.kind === "attackRedirected");
      expect(redirected(first)).toEqual([
        expect.objectContaining({ attack: block, defense: "reverse" }),
      ]);
      expect(redirected(second)).toEqual([
        expect.objectContaining({
          attack: expect.objectContaining({ from: "bruno", target: "ana" }),
          defense: "reverse",
        }),
      ]);
    });
  });

  describe("after a Deflect", () => {
    /** Bruno deflects ana's Block to carla at 2000. */
    const deflectedTo = (
      target: string,
      hands: Partial<Record<string, HeldCard[]>>,
      out: string[] = [],
    ) =>
      run(
        open(
          { ...hands, bruno: [toHeldCard("deflect"), ...(hands.bruno ?? [])] },
          { out },
        ),
        [
          defend("deflect", 2000),
          { type: "chooseRedirectTarget", target, now: 2500, seed: 7 },
        ],
      );

    it("a Reverse after a played Deflect lands on the deflector, sent by the reverser", () => {
      const state = deflectedTo("carla", { carla: [toHeldCard("reverse")] });
      reduce(state, defend("reverse", 3000));
      expect(landed("block")).toEqual([
        { player: "carla", choice: { kind: "target", target: "bruno" } },
      ]);
    });

    it("an out player picked by a Deflect can reverse it to the deflector", () => {
      const state = deflectedTo("carla", { carla: [toHeldCard("reverse")] }, [
        "carla",
      ]);
      reduce(state, defend("reverse", 3000));
      expect(landed("block")).toEqual([
        { player: "carla", choice: { kind: "target", target: "bruno" } },
      ]);
    });

    it("a Block can be reversed onto an out deflector, since Block has no limit on out players", () => {
      const state = deflectedTo("carla", { carla: [toHeldCard("reverse")] }, [
        "bruno",
      ]);
      const next = reduce(state, defend("reverse", 3000));
      expect(next.events.map((e) => e.kind)).toEqual([
        "attackRedirected",
        "attackHit",
      ]);
      expect(landed("block")).toEqual([
        { player: "carla", choice: { kind: "target", target: "bruno" } },
      ]);
    });

    it("Reverse can't be played while the deflector is still choosing where to send it", () => {
      const state = reduce(
        open({ bruno: [toHeldCard("deflect"), toHeldCard("reverse")] }),
        defend("deflect", 2000),
      );
      expect(state.phase.kind).toBe("choosingRedirectTarget");
      expect(reduce(state, defend("reverse", 2500))).toBe(state);
    });

    it("a deflector who is the target of a Reverse leaves and the card goes back to the attacker", () => {
      const state = deflectedTo("carla", {
        bruno: [toHeldCard("shield")],
        carla: [toHeldCard("reverse")],
      });
      const reversed = reduce(state, defend("reverse", 3000));
      expect(reversed.countdown).toMatchObject({ owner: "bruno" });
      const left = reduce(reversed, {
        type: "playerLeaves",
        player: "bruno",
        now: 3500,
        seed: 7,
      });
      expect(left.phase).toEqual({ kind: "turn" });
      expect(hand(left, "ana")).toEqual([
        { card: "block", faceUp: true, roundsLeft: null },
      ]);
      expect(landed("block")).toEqual([]);
    });
  });

  describe("Toll back to an out sender", () => {
    const tolled = () =>
      open(
        { carla: [toHeldCard("reverse"), toHeldCard("shield")] },
        {
          attack: redirectAttack(
            { ...block, card: "toll" },
            "deflect",
            "carla",
          ),
          out: ["bruno"],
        },
      );

    it("is refused, and the Reverse stays in the hand face up", () => {
      const state = tolled();
      expect(reduce(state, defend("reverse"))).toBe(state);
      expect(hand(state, "carla")[0]).toMatchObject({
        card: "reverse",
        faceUp: true,
      });
    });

    it("leaves the target free to shield it or let it through", () => {
      expect(reduce(tolled(), defend("shield")).phase).toEqual({
        kind: "turn",
      });
      reduce(tolled(), { type: "letAttackThrough", now: 2000, seed: 7 });
      expect(landed("toll")).toEqual([
        { player: "bruno", choice: { kind: "target", target: "carla" } },
      ]);
    });
  });

  describe("an attacker with their own defenses", () => {
    it("a reversed rare card captured by the attacker comes back with its rounds left", () => {
      const state = open(
        { ana: [toHeldCard("capture")], bruno: [toHeldCard("reverse")] },
        { attack: { ...block, card: "toll", roundsLeft: 2 } },
      );
      const next = run(state, [
        defend("reverse", 2000),
        defend("capture", 3000),
      ]);
      expect(hand(next, "ana")).toEqual([
        { card: "toll", faceUp: true, roundsLeft: 2 },
      ]);
      expect(landed("toll")).toEqual([]);
      expect(next.phase).toEqual({ kind: "turn" });
    });

    it("a reversed attack reveals every defense of the attacker, and unused ones stay face up after it lands", () => {
      const state = open({
        ana: [toHeldCard("shield"), toHeldCard("capture")],
        bruno: [toHeldCard("reverse")],
      });
      const reversed = reduce(state, defend("reverse"));
      expect(hand(reversed, "ana").every((h) => h.faceUp)).toBe(true);
      const hit = reduce(reversed, {
        type: "letAttackThrough",
        now: 3000,
        seed: 7,
      });
      expect(landed("block")).toEqual([
        { player: "bruno", choice: { kind: "target", target: "ana" } },
      ]);
      expect(hand(hit, "ana")).toEqual([
        { ...toHeldCard("shield"), faceUp: true },
        { ...toHeldCard("capture"), faceUp: true },
      ]);
    });
  });

  describe("timing", () => {
    const withShield = () =>
      open({ ana: [toHeldCard("shield")], bruno: [toHeldCard("reverse")] });

    it("a Reverse after the countdown's zero still works and gives the attacker a full countdown", () => {
      const state = withShield();
      const expired = reduce(state, {
        type: "timerExpired",
        timerId: state.countdown!.id,
        now: 7000,
        seed: 7,
      });
      expect(expired).toBe(state);
      const next = reduce(state, defend("reverse", 9000));
      expect(next.countdown).toMatchObject({
        owner: "ana",
        endsAt: 14000 + revealWait(1, "reversed"),
      });
      const stale = reduce(next, {
        type: "timerExpired",
        timerId: state.countdown!.id,
        now: 16000,
        seed: 7,
      });
      expect(stale).toBe(next);
    });

    it("a host pause refuses the Reverse, and after the resume the attacker's countdown is full and the turn stays stopped", () => {
      const paused = reduce(withShield(), {
        type: "setPause",
        reason: "manual",
        paused: true,
        now: 1500,
        seed: 7,
      });
      expect(reduce(paused, defend("reverse", 2000))).toBe(paused);
      const resumed = reduce(paused, {
        type: "setPause",
        reason: "manual",
        paused: false,
        now: 3000,
        seed: 7,
      });
      const next = reduce(resumed, defend("reverse", 3000));
      expect(next.countdown).toMatchObject({
        owner: "ana",
        endsAt: 8000 + revealWait(1, "reversed"),
      });
      expect(next.turnTimer).toMatchObject({
        endsAt: null,
        remainingMs: 59000,
      });
    });

    it("open card details refuse the Reverse until they close", () => {
      const opened = reduce(withShield(), {
        type: "openCardDetails",
        details: { kind: "attack" },
        now: 1500,
        seed: 7,
      });
      expect(reduce(opened, defend("reverse", 2000))).toBe(opened);
      const closed = reduce(opened, {
        type: "closeCardDetails",
        now: 3000,
        seed: 7,
      });
      expect(reduce(closed, defend("reverse", 3000)).phase).toMatchObject({
        kind: "reaction",
        attack: { target: "ana" },
      });
    });

    it("a pending full-hand choice refuses the Reverse until it is made", () => {
      const waiting: GameState = {
        ...withShield(),
        pendingCards: [
          { id: 50, player: "carla", card: "x-ray", source: "shop" },
        ],
      };
      expect(reduce(waiting, defend("reverse"))).toBe(waiting);
      const chosen = reduce(waiting, {
        type: "resolveIncomingCard",
        pending: 50,
        discard: "new",
        now: 2500,
        seed: 7,
      });
      expect(reduce(chosen, defend("reverse", 3000)).countdown).toMatchObject({
        owner: "ana",
      });
    });
  });

  describe("leaving mid-chain", () => {
    const reversed = () =>
      reduce(
        open({ ana: [toHeldCard("shield")], bruno: [toHeldCard("reverse")] }),
        defend("reverse"),
      );
    const leave = (player: string): Action => ({
      type: "playerLeaves",
      player,
      now: 3000,
      seed: 7,
    });

    it("the reverser leaving during the attacker's countdown ends the attack and discards its card", () => {
      const next = reduce(reversed(), leave("bruno"));
      expect(next.phase).toEqual({ kind: "turn" });
      expect(next.countdown).toBeNull();
      expect(next.pauseReasons).not.toContain("reaction");
      expect(nobodyHolds(next, "block")).toBe(true);
      expect(landed("block")).toEqual([]);
      expect(next.turn?.player).toBe("ana");
      expect(hand(next, "ana")).toEqual([
        { ...toHeldCard("shield"), faceUp: true },
      ]);
    });

    it("the attacker leaving while their own attack is reversed onto them discards it and passes the turn", () => {
      const next = reduce(reversed(), leave("ana"));
      expect(next.phase).toEqual({ kind: "turn" });
      expect(nobodyHolds(next, "block")).toBe(true);
      expect(landed("block")).toEqual([]);
      expect(next.turn?.player).toBe("bruno");
    });
  });

  it("replays to the same game from the same actions", () => {
    const actions: Action[] = [
      defend("reverse", 2000),
      { type: "setPause", reason: "manual", paused: true, now: 2500, seed: 3 },
      { type: "setPause", reason: "manual", paused: false, now: 4000, seed: 3 },
      defend("reverse", 4500),
      { type: "letAttackThrough", now: 12000, seed: 9 },
    ];
    const start = () =>
      open({ ana: [toHeldCard("reverse")], bruno: [toHeldCard("reverse")] });
    const a = run(start(), actions);
    const b = run(start(), actions);
    expect(a).toEqual(b);
    const hits = (s: GameState): GameEvent[] =>
      s.events.filter((e) => e.kind === "attackHit");
    expect(hits(a)).toHaveLength(1);
    expect(a.players.every((p) => p.hand.length === 0)).toBe(true);
  });
});
