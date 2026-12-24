import { describe, expect, it } from "vitest";
import { cardWait, makePlayer, makeState, revealWait } from "../../fixtures";
import { toHeldCard } from "../hand";
import { startAttack } from "../reaction";
import { reduce } from "../reduce";
import { startTimer } from "../timer";
import type {
  Action,
  ActionInput,
  Attack,
  CardId,
  GameState,
  HeldCard,
  PauseReason,
} from "../types";
import { getCard } from "./index";

// Shield across actions, with the real engine and real card files. No attack
// card has a file yet, so a landed attack only adds `attackHit`.

const attack = (card: CardId = "block"): Attack => ({
  card,
  from: "ana",
  target: "bruno",
  chain: [],
});

/** Ana's turn timer: 60 s from 0. The attack opens at 1000. */
function open(
  hands: Record<string, HeldCard[]>,
  options: { attack?: Attack; out?: string } = {},
): GameState {
  const state = makeState({
    players: ["ana", "bruno", "carla"].map((id) =>
      makePlayer(id, {
        hand: hands[id] ?? [],
        out: id === options.out,
        score: 10,
      }),
    ),
  });
  const timed = startTimer(
    state,
    "turnTimer",
    { kind: "turn", owner: "ana", durationMs: 60000 },
    0,
  );
  return startAttack(timed, options.attack ?? attack(), { now: 1000, seed: 1 });
}

const act = (input: ActionInput, now: number): Action =>
  ({ ...input, now, seed: 7 }) as Action;
const shield = (now = 2000) =>
  act({ type: "playDefense", card: "shield" }, now);
const hand = (state: GameState, id: string) =>
  state.players.find((p) => p.id === id)!.hand;
const up = (card: CardId): HeldCard => ({ ...toHeldCard(card), faceUp: true });
const cancelled = (next: GameState, by: Attack = attack()) => {
  expect(next.phase).toEqual({ kind: "turn" });
  expect(next.countdown).toBeNull();
  expect(next.pauseReasons).not.toContain("reaction");
  expect(next.events).toEqual([
    {
      id: expect.any(Number),
      kind: "attackDefended",
      attack: by,
      defense: "shield",
      index: expect.any(Number),
    },
  ]);
};

describe("shield edge cases", () => {
  it.each(["block", "toll", "pressure", "card-steal", "curse"] as const)(
    "a Shield cancels %s with no effect on scores, effects, the round or other hands",
    (card) => {
      const state = open(
        { ana: [toHeldCard("double")], bruno: [toHeldCard("shield")] },
        { attack: attack(card) },
      );
      const next = reduce(state, shield());
      cancelled(next, attack(card));
      expect(next.players.map((p) => p.score)).toEqual([10, 10, 10]);
      expect(next.effects).toEqual(state.effects);
      expect(next.round).toBe(state.round);
      expect(next.turn).toEqual(state.turn);
      expect(hand(next, "ana")).toEqual(hand(state, "ana"));
      expect(hand(next, "bruno")).toEqual([]);
    },
  );

  it("a bystander's Shield can't answer an attack on someone else", () => {
    const state = open({
      bruno: [toHeldCard("reverse")],
      carla: [toHeldCard("shield")],
    });
    expect(reduce(state, shield())).toBe(state);
    expect(getCard("shield")!.canPlay(state, "carla")).toBe(false);
    expect(hand(state, "carla")).toEqual([toHeldCard("shield")]);
  });

  it("a Shield already face up from an earlier attack still cancels the next one", () => {
    cancelled(reduce(open({ bruno: [up("shield")] }), shield()));
  });

  it("after a Shield the target's other defenses stay face up and in order", () => {
    const state = open({
      bruno: [
        toHeldCard("capture"),
        toHeldCard("shield"),
        toHeldCard("double"),
      ],
    });
    const next = reduce(state, shield());
    expect(hand(next, "bruno")).toEqual([up("capture"), toHeldCard("double")]);
  });

  it("with two Shields at the table only the target's is used, the other stays face down", () => {
    const next = reduce(
      open({ bruno: [toHeldCard("shield")], carla: [toHeldCard("shield")] }),
      shield(),
    );
    cancelled(next);
    expect(hand(next, "bruno")).toEqual([]);
    expect(hand(next, "carla")).toEqual([toHeldCard("shield")]);
  });

  it("a reversed attack shielded by the original attacker lets their own turn go on", () => {
    const reversed: Attack = {
      card: "block",
      from: "bruno",
      target: "ana",
      chain: [{ by: "bruno", defense: "reverse", to: "ana" }],
    };
    const next = reduce(
      open({ ana: [toHeldCard("shield")] }, { attack: reversed }),
      shield(),
    );
    cancelled(next, reversed);
    expect(next.turn?.player).toBe("ana");
    expect(hand(next, "ana")).toEqual([]);
    expect(next.turnTimer?.endsAt).toBe(61000 + cardWait("shield"));
  });

  it("a Shield can't be played while a deflected attack waits for its new target", () => {
    const state: GameState = {
      ...open({ bruno: [toHeldCard("shield"), toHeldCard("reverse")] }),
      phase: { kind: "choosingRedirectTarget", attack: attack() },
    };
    expect(reduce(state, shield())).toBe(state);
    expect(getCard("shield")!.canPlay(state, "bruno")).toBe(false);
  });

  it("a Shield waits while card details are open, then cancels with the countdown's time kept", () => {
    const opened = reduce(
      open({ bruno: [toHeldCard("shield")] }),
      act(
        { type: "openCardDetails", details: { owner: "bruno", index: 0 } },
        2000 + revealWait(),
      ),
    );
    expect(reduce(opened, shield(4000))).toBe(opened);
    const closed = reduce(opened, act({ type: "closeCardDetails" }, 10000));
    expect(closed.countdown?.endsAt).toBe(14000);
    const next = reduce(closed, shield(11000));
    cancelled(next);
    // 1 s of turn time ran before the attack; the rest comes back.
    expect(next.turnTimer?.endsAt).toBe(70000 + cardWait("shield"));
  });

  it.each(["manual", "menu", "peek"] as const)(
    "a Shield is refused while the host's %s pause is on",
    (reason: PauseReason) => {
      const paused = reduce(
        open({ bruno: [toHeldCard("shield")] }),
        act({ type: "setPause", reason, paused: true }, 2000),
      );
      expect(reduce(paused, shield(3000))).toBe(paused);
    },
  );

  it("a Shield after the countdown ran out cancels, and the host can't let it through after", () => {
    const state = open({ bruno: [toHeldCard("shield")] });
    const expired = reduce(
      state,
      act({ type: "timerExpired", timerId: state.countdown!.id }, 6000),
    );
    expect(expired).toBe(state);
    const next = reduce(expired, shield(9000));
    cancelled(next);
    expect(next.turnTimer?.endsAt).toBe(68000 + cardWait("shield"));
    expect(reduce(next, act({ type: "letAttackThrough" }, 9500))).toBe(next);
  });

  it("an out player who shields stays out, keeps their other cards and gains nothing", () => {
    const next = reduce(
      open(
        { bruno: [toHeldCard("shield"), toHeldCard("double")] },
        { out: "bruno" },
      ),
      shield(),
    );
    cancelled(next);
    const bruno = next.players.find((p) => p.id === "bruno")!;
    expect(bruno).toMatchObject({ out: true, score: 10 });
    expect(bruno.hand).toEqual([toHeldCard("double")]);
  });

  it("the same Shield with the same values gives the same game", () => {
    const play = () =>
      reduce(open({ bruno: [toHeldCard("shield")] }), shield());
    expect(play()).toEqual(play());
  });
});
