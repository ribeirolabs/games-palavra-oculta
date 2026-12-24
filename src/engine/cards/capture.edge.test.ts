import { beforeEach, describe, expect, it, vi } from "vitest";
import { cardWait, makePlayer, makeState } from "../../fixtures";
import { countDownRareCards } from "../expiry";
import { toHeldCard } from "../hand";
import { startAttack } from "../reaction";
import { reduce } from "../reduce";
import { redirectAttack } from "../redirect";
import { setPauseReason, startTimer } from "../timer";
import type {
  Action,
  Attack,
  CardDefinition,
  CardId,
  DefenseCardId,
  GameState,
  HeldCard,
} from "../types";

// Edge cases of Capture with other rules. The attacks, Reverse and Deflect
// are fakes (their files don't exist yet); Capture is the real file.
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

const attacks = ["block", "pressure", "curse", "card-steal", "toll"] as const;

beforeEach(() => {
  for (const id of attacks) {
    fakes[id] = {
      id,
      type: "attack",
      timing: "turn",
      needs: "target",
      canPlay: () => true,
      play: vi.fn((state: GameState) => state),
    };
  }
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

const block: Attack = {
  card: "block",
  from: "ana",
  target: "bruno",
  chain: [],
};
const toll = (roundsLeft: number): Attack => ({
  ...block,
  card: "toll",
  roundsLeft,
});

/** Ana's turn timer: 60 s from 0. The attack opens its window at 1000. */
function open(
  hands: Record<string, HeldCard[]>,
  attack: Attack = block,
  out: string[] = [],
): GameState {
  const state = makeState({
    players: ["ana", "bruno", "carla"].map((id) =>
      makePlayer(id, { hand: hands[id] ?? [], out: out.includes(id) }),
    ),
  });
  const timed = startTimer(
    state,
    "turnTimer",
    { kind: "turn", owner: "ana", durationMs: 60000 },
    0,
  );
  return startAttack(timed, attack, { now: 1000, seed: 1 });
}

const defend = (card: DefenseCardId, now = 2000): Action => ({
  type: "playDefense",
  card,
  now,
  seed: 7,
});
const hand = (state: GameState, id: string) =>
  state.players.find((p) => p.id === id)!.hand;
const cards = (state: GameState, id: string) =>
  hand(state, id).map((h) => h.card);
const up = (card: CardId, roundsLeft: number | null = null): HeldCard => ({
  card,
  faceUp: true,
  roundsLeft,
});

describe("capture edge cases", () => {
  it.each(attacks)(
    "a captured %s never lands and goes face up into the target's hand, not back to the attacker",
    (card) => {
      const next = reduce(
        open(
          { bruno: [toHeldCard("capture")] },
          card === "toll" ? toll(2) : { ...block, card },
        ),
        defend("capture"),
      );
      expect(fakes[card]!.play).not.toHaveBeenCalled();
      expect(next.events.map((e) => e.kind)).toEqual(["attackDefended"]);
      expect(next.phase).toEqual({ kind: "turn" });
      expect(hand(next, "bruno")).toEqual([
        up(card, card === "toll" ? 2 : null),
      ]);
      expect(hand(next, "ana")).toEqual([]);
    },
  );

  it("a captured Toll with 1 round left disappears at the end of this round", () => {
    const next = reduce(
      open({ bruno: [toHeldCard("capture")] }, toll(1)),
      defend("capture"),
    );
    expect(hand(next, "bruno")).toEqual([up("toll", 1)]);
    expect(hand(countDownRareCards(next), "bruno")).toEqual([]);
  });

  it("a captured Toll already held is discarded and the held one keeps its own count", () => {
    const next = reduce(
      open({ bruno: [toHeldCard("capture"), up("toll", 3)] }, toll(1)),
      defend("capture"),
    );
    expect(fakes.toll!.play).not.toHaveBeenCalled();
    expect(hand(next, "bruno")).toEqual([up("toll", 3)]);
  });

  it("a full hand with Capture and another defense ends with three cards and no choice", () => {
    const next = reduce(
      open({
        bruno: [
          toHeldCard("capture"),
          toHeldCard("shield"),
          toHeldCard("double"),
        ],
      }),
      defend("capture"),
    );
    expect(hand(next, "bruno")).toEqual([
      up("shield"),
      toHeldCard("double"),
      up("block"),
    ]);
    expect(next.pendingCards).toEqual([]);
    expect(next.pauseReasons).toEqual([]);
  });

  it("a full hand already holding the attack card ends with two cards and one copy", () => {
    const next = reduce(
      open({
        bruno: [toHeldCard("capture"), up("block"), toHeldCard("double")],
      }),
      defend("capture"),
    );
    expect(cards(next, "bruno")).toEqual(["block", "double"]);
    expect(next.pendingCards).toEqual([]);
  });

  it("an out player captures and stays out", () => {
    const next = reduce(
      open({ bruno: [toHeldCard("capture")] }, block, ["bruno"]),
      defend("capture"),
    );
    expect(hand(next, "bruno")).toEqual([up("block")]);
    expect(next.players.find((p) => p.id === "bruno")!.out).toBe(true);
    expect(next.turn?.player).toBe("ana");
  });

  it("a reversed attack captured by the original attacker returns her own card", () => {
    const state = open({
      ana: [toHeldCard("capture")],
      bruno: [toHeldCard("reverse")],
    });
    const onAna = reduce(state, defend("reverse"));
    const next = reduce(onAna, defend("capture", 3000));
    expect(fakes.block!.play).not.toHaveBeenCalled();
    expect(hand(next, "ana")).toEqual([up("block")]);
    expect(hand(next, "bruno")).toEqual([]);
    expect(next.phase).toEqual({ kind: "turn" });
    expect(next.pauseReasons).toEqual([]);
  });

  it("a deflected Toll captured by the new target keeps its count and goes to her", () => {
    const state = open(
      { bruno: [toHeldCard("deflect")], carla: [toHeldCard("capture")] },
      toll(2),
    );
    const deflected = reduce(state, defend("deflect"));
    const onCarla = reduce(deflected, {
      type: "chooseRedirectTarget",
      target: "carla",
      now: 2500,
      seed: 3,
    });
    const next = reduce(onCarla, defend("capture", 3000));
    expect(hand(next, "carla")).toEqual([up("toll", 2)]);
    expect(hand(next, "bruno")).toEqual([]);
    expect(hand(next, "ana")).toEqual([]);
  });

  it("a reverse after a deflect goes to the deflector, who captures the card", () => {
    const state = open(
      {
        bruno: [toHeldCard("deflect"), toHeldCard("capture")],
        carla: [toHeldCard("reverse")],
      },
      toll(2),
    );
    const deflected = reduce(state, defend("deflect"));
    const onCarla = reduce(deflected, {
      type: "chooseRedirectTarget",
      target: "carla",
      now: 2500,
      seed: 3,
    });
    const back = reduce(onCarla, defend("reverse", 3000));
    expect(back.phase).toMatchObject({
      kind: "reaction",
      attack: { from: "carla", target: "bruno" },
    });
    const next = reduce(back, defend("capture", 4000));
    expect(hand(next, "bruno")).toEqual([up("toll", 2)]);
    expect(hand(next, "carla")).toEqual([]);
    expect(hand(next, "ana")).toEqual([]);
    expect(fakes.toll!.play).not.toHaveBeenCalled();
  });

  it("capture waits for the host's pause to end", () => {
    const state = setPauseReason(
      open({ bruno: [toHeldCard("capture")] }),
      "manual",
      true,
      1500,
    );
    expect(reduce(state, defend("capture"))).toBe(state);
    const resumed = setPauseReason(state, "manual", false, 3000);
    expect(hand(reduce(resumed, defend("capture", 4000)), "bruno")).toEqual([
      up("block"),
    ]);
  });

  it("capture waits while card details are open", () => {
    const state = reduce(open({ bruno: [toHeldCard("capture")] }), {
      type: "openCardDetails",
      details: { kind: "attack" },
      now: 1500,
      seed: 0,
    });
    expect(state.cardDetails).not.toBeNull();
    expect(reduce(state, defend("capture"))).toBe(state);
    const closed = reduce(state, {
      type: "closeCardDetails",
      now: 3000,
      seed: 0,
    });
    const next = reduce(closed, defend("capture", 4000));
    expect(hand(next, "bruno")).toEqual([up("block")]);
    expect(next.pauseReasons).toEqual([]);
  });

  it("capture after the countdown hit zero still cancels, and the turn timer resumes where it stopped", () => {
    const state = open({ bruno: [toHeldCard("capture")] });
    const atZero = reduce(state, {
      type: "timerExpired",
      timerId: state.countdown!.id,
      now: 6000,
      seed: 3,
    });
    expect(atZero).toBe(state);
    const next = reduce(atZero, defend("capture", 9000));
    expect(fakes.block!.play).not.toHaveBeenCalled();
    expect(hand(next, "bruno")).toEqual([up("block")]);
    expect(next.countdown).toBeNull();
    expect(next.turnTimer).toMatchObject({
      endsAt: 68000 + cardWait("capture"),
      remainingMs: 59000,
    });
  });

  it("capture is refused with no attack, and for a player who isn't the target", () => {
    const idle = makeState({
      players: [
        makePlayer("ana"),
        makePlayer("bruno", { hand: [toHeldCard("capture")] }),
      ],
    });
    expect(reduce(idle, defend("capture"))).toBe(idle);
    const onBruno = open({
      bruno: [toHeldCard("shield")],
      carla: [toHeldCard("capture")],
    });
    expect(reduce(onBruno, defend("capture"))).toBe(onBruno);
  });

  it("the same capture chain with the same values gives the same game", () => {
    const play = () => {
      const state = open(
        {
          ana: [toHeldCard("capture")],
          bruno: [toHeldCard("reverse")],
        },
        toll(2),
      );
      return reduce(reduce(state, defend("reverse")), defend("capture", 3000));
    };
    expect(play()).toEqual(play());
  });
});
