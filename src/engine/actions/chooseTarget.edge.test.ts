import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cardWait, makePlayer, makeState, revealWait } from "../../fixtures";
import { toHeldCard } from "../hand";
import { reduce } from "../reduce";
import { startTimer } from "../timer";
import type {
  ActionInput,
  CardDefinition,
  CardId,
  CardPlay,
  GameState,
  HeldCard,
  PauseReason,
} from "../types";

// Edge cases of choosing a target (cards.md, Hidden defense cards). Fake attack
// cards stand in for the ones not built yet; real cards (Shield) are kept.
const { fakes } = vi.hoisted(() => ({
  fakes: {} as Partial<Record<string, CardDefinition>>,
}));
// Loaded in `beforeAll`, not in the factory: loading the cards there runs
// Pressure's `../reaction` import before this mock exists, so `reaction.ts`
// would keep the real `getCard` and never see the fakes.
let actual: typeof import("../cards") | undefined;
vi.mock("../cards", () => ({
  getCard: (id: CardId) => fakes[id] ?? actual!.getCard(id),
  allCards: () => actual!.allCards(),
}));

beforeAll(async () => {
  actual = await vi.importActual<typeof import("../cards")>("../cards");
});

function attackCard(
  id: CardId,
  canTarget?: CardDefinition["canTarget"],
): CardDefinition {
  return {
    id,
    type: "attack",
    timing: "turn",
    needs: "target",
    canPlay: () => true,
    play: vi.fn((state: GameState) => state),
    ...(canTarget && { canTarget: vi.fn(canTarget) }),
  };
}

beforeEach(() => {
  // Block's limit: not twice in a row on one player.
  fakes.block = attackCard(
    "block",
    (state, _from, target) =>
      !state.effects.some((e) => e.card === "block" && e.on === target),
  );
  // Toll's limit: the target must still be in the round.
  fakes.toll = attackCard(
    "toll",
    (state, _from, target) => !state.players.find((p) => p.id === target)?.out,
  );
  fakes.curse = attackCard("curse");
});

const meta = { now: 1000, seed: 4 };

/** Ana aiming `play`, the turn timer (60 s) started at 0. */
function game(
  options: {
    hands?: Partial<Record<string, HeldCard[]>>;
    out?: string[];
    play?: CardPlay;
    ids?: string[];
  } = {},
): GameState {
  const {
    hands = {},
    out = [],
    play = { player: "ana", card: "curse" },
    ids = ["ana", "bruno", "carla"],
  } = options;
  const state = makeState({
    players: ids.map((id) =>
      makePlayer(id, { hand: hands[id] ?? [], out: out.includes(id) }),
    ),
    phase: { kind: "choosingTarget", play },
  });
  return startTimer(
    state,
    "turnTimer",
    { kind: "turn", owner: "ana", durationMs: 60000 },
    0,
  );
}

const choose = (state: GameState, target: string) =>
  reduce(state, { type: "chooseTarget", target, ...meta });

const facedown = (card: CardId): HeldCard => toHeldCard(card);

function deepFreeze<T>(value: T): T {
  if (value && typeof value === "object") {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
}

describe("chooseTarget, who can be picked", () => {
  it("an out player with no defense is hit at once by a card with no limit", () => {
    const next = choose(game({ out: ["bruno"] }), "bruno");
    expect(next.phase).toEqual({ kind: "turn" });
    expect(fakes.curse!.play).toHaveBeenCalledTimes(1);
    expect(next.events).toMatchObject([
      { kind: "attackHit", attack: { target: "bruno", from: "ana" } },
    ]);
  });

  it("an out player holding a face-down defense gets the countdown", () => {
    const next = choose(
      game({ out: ["bruno"], hands: { bruno: [facedown("shield")] } }),
      "bruno",
    );
    expect(next.phase.kind).toBe("reaction");
    expect(next.countdown).toMatchObject({ kind: "reaction", owner: "bruno" });
  });

  it("Toll refuses an out player even when that player holds a defense", () => {
    const state = game({
      play: { player: "ana", card: "toll", roundsLeft: 2 },
      out: ["bruno"],
      hands: { bruno: [facedown("shield")] },
    });
    expect(choose(state, "bruno")).toBe(state);
  });

  it("Toll refusing everyone else out leaves the phase waiting untouched", () => {
    const state = game({
      play: { player: "ana", card: "toll" },
      out: ["bruno", "carla"],
    });
    expect(choose(state, "bruno")).toBe(state);
    expect(choose(state, "carla")).toBe(state);
  });

  it("Block refuses a player already blocked, but takes the other one", () => {
    const state = {
      ...game({ play: { player: "ana", card: "block" } }),
      effects: [
        {
          id: 90,
          card: "block" as const,
          from: "carla",
          on: "bruno",
          sinceRound: 1,
          spent: false,
        },
      ],
    };
    expect(choose(state, "bruno")).toBe(state);
    expect(choose(state, "carla").phase).toEqual({ kind: "turn" });
  });

  it("a player already cursed can be cursed again when the card has no limit", () => {
    const state = {
      ...game(),
      effects: [
        {
          id: 90,
          card: "curse" as const,
          from: "carla",
          on: "bruno",
          sinceRound: 1,
          spent: false,
        },
      ],
    };
    const next = choose(state, "bruno");
    expect(next.phase).toEqual({ kind: "turn" });
    expect(fakes.curse!.play).toHaveBeenCalledWith(
      expect.anything(),
      { player: "ana", card: "curse" },
      meta,
      { kind: "target", target: "bruno" },
    );
  });

  it("in a two-player game the only other player can be picked and oneself can't", () => {
    const state = game({ ids: ["ana", "bruno"] });
    expect(choose(state, "ana")).toBe(state);
    expect(choose(state, "bruno").phase).toEqual({ kind: "turn" });
  });

  it("an attacker can't aim at themselves even if the card's limit would allow it", () => {
    const state = game({ hands: { ana: [facedown("shield")] } });
    expect(choose(state, "ana")).toBe(state);
    expect(fakes.curse!.play).not.toHaveBeenCalled();
  });

  it("an empty target id is refused", () => {
    const state = game();
    expect(choose(state, "")).toBe(state);
  });
});

describe("chooseTarget, when it is refused", () => {
  it("choosing twice after the attack landed is refused the second time", () => {
    const first = choose(game(), "bruno");
    expect(choose(first, "carla")).toBe(first);
    expect(fakes.curse!.play).toHaveBeenCalledTimes(1);
  });

  it("choosing again during the countdown neither moves the attack nor restarts the countdown", () => {
    const first = choose(
      game({ hands: { bruno: [facedown("shield")] } }),
      "bruno",
    );
    const again = reduce(first, {
      type: "chooseTarget",
      target: "carla",
      now: 3000,
      seed: 9,
    });
    expect(again).toBe(first);
  });

  it.each<PauseReason>(["manual", "menu", "peek"])(
    "is refused under the host's %s pause and accepted once it is lifted",
    (reason) => {
      const held = reduce(game(), {
        type: "setPause",
        reason,
        paused: true,
        now: 500,
        seed: 1,
      });
      expect(choose(held, "bruno")).toBe(held);
      const resumed = reduce(held, {
        type: "setPause",
        reason,
        paused: false,
        now: 900,
        seed: 1,
      });
      expect(choose(resumed, "bruno").phase).toEqual({ kind: "turn" });
    },
  );

  it("is refused while card details are open and accepted once they close", () => {
    const open = reduce(game(), {
      type: "openCardDetails",
      details: { kind: "attack" },
      now: 500,
      seed: 1,
    });
    expect(open.cardDetails).not.toBeNull();
    expect(choose(open, "bruno")).toBe(open);
    const closed = reduce(open, {
      type: "closeCardDetails",
      now: 900,
      seed: 1,
    });
    expect(choose(closed, "bruno").phase).toEqual({ kind: "turn" });
  });

  it("is refused while a full-hand choice waits (nothing else happens until it is made)", () => {
    const state: GameState = {
      ...game({
        hands: {
          bruno: [
            toHeldCard("double"),
            toHeldCard("x-ray"),
            toHeldCard("curse"),
          ],
        },
      }),
      pendingCards: [
        { id: 50, player: "bruno", card: "block", source: "streak" },
      ],
    };
    expect(choose(state, "carla")).toBe(state);
  });
});

describe("chooseTarget, the countdown or the immediate hit", () => {
  it("a defense opens a 5 second countdown and pauses the turn timer where it was", () => {
    const next = choose(
      game({ hands: { bruno: [facedown("shield")] } }),
      "bruno",
    );
    expect(next.countdown).toMatchObject({
      kind: "reaction",
      owner: "bruno",
      endsAt: 6000 + revealWait(),
      remainingMs: 5000,
    });
    expect(next.pauseReasons).toContain("reaction");
    expect(next.turnTimer).toMatchObject({ endsAt: null, remainingMs: 59000 });
    expect(next.events.map((e) => e.kind)).toEqual(["defensesRevealed"]);
  });

  it("a hit at once leaves the turn timer running and no pause behind", () => {
    const next = choose(game(), "bruno");
    expect(next.countdown).toBeNull();
    expect(next.pauseReasons).toEqual([]);
    expect(next.turnTimer).toMatchObject({ endsAt: 60000 + cardWait("hit") });
  });

  it("only the target's defenses turn face up, not the attacker's or a bystander's", () => {
    const next = choose(
      game({
        hands: {
          ana: [facedown("deflect")],
          bruno: [
            toHeldCard("double"),
            facedown("shield"),
            facedown("reverse"),
          ],
          carla: [facedown("capture")],
        },
      }),
      "bruno",
    );
    const hand = (id: string) => next.players.find((p) => p.id === id)!.hand;
    expect(hand("ana")).toEqual([facedown("deflect")]);
    expect(hand("carla")).toEqual([facedown("capture")]);
    expect(hand("bruno").map((h) => h.faceUp)).toEqual([true, true, true]);
    expect(hand("bruno").map((h) => h.card)).toEqual([
      "double",
      "shield",
      "reverse",
    ]);
  });

  it("a defense revealed by an earlier attack still opens the countdown", () => {
    const next = choose(
      game({ hands: { bruno: [{ ...facedown("shield"), faceUp: true }] } }),
      "bruno",
    );
    expect(next.phase.kind).toBe("reaction");
  });

  it("a defense waiting in the full-hand choice is not in the hand, so it can't answer", () => {
    // Only reachable if the pending guard above is missing; kept so the two
    // rules don't drift: whichever wins, the card can't defend from pendingCards.
    const state: GameState = {
      ...game(),
      pendingCards: [
        { id: 50, player: "bruno", card: "shield", source: "streak" },
      ],
    };
    const next = choose(state, "bruno");
    expect(next === state || next.phase.kind !== "reaction").toBe(true);
  });

  it("the real Shield cancels the attack and the turn timer resumes where it paused", () => {
    const aimed = choose(
      game({ hands: { bruno: [facedown("shield")] } }),
      "bruno",
    );
    const shielded = reduce(aimed, {
      type: "playDefense",
      card: "shield",
      now: 3000,
      seed: 5,
    });
    expect(shielded.phase).toEqual({ kind: "turn" });
    expect(shielded.countdown).toBeNull();
    expect(shielded.pauseReasons).toEqual([]);
    expect(shielded.turnTimer).toMatchObject({
      endsAt: 3000 + 59000 + cardWait("shield"),
    });
    expect(fakes.curse!.play).not.toHaveBeenCalled();
  });
});

describe("chooseTarget, rounds left and replay", () => {
  it("the attack that lands at once reports the rare card's rounds left", () => {
    const next = choose(
      game({ play: { player: "ana", card: "toll", roundsLeft: 1 } }),
      "carla",
    );
    expect(next.events).toMatchObject([
      { kind: "attackHit", attack: { card: "toll", roundsLeft: 1 } },
    ]);
  });

  it("a rare card's last round stays 1 through the countdown and a real Shield", () => {
    const aimed = choose(
      game({
        play: { player: "ana", card: "toll", roundsLeft: 1 },
        hands: { carla: [facedown("shield")] },
      }),
      "carla",
    );
    expect(aimed.phase).toMatchObject({ attack: { roundsLeft: 1 } });
    const shielded = reduce(aimed, {
      type: "playDefense",
      card: "shield",
      now: 2000,
      seed: 5,
    });
    expect(shielded.events).toMatchObject([
      { kind: "attackDefended", attack: { roundsLeft: 1 } },
    ]);
  });

  it("the same state and action give the same game, without touching the input", () => {
    const build = () =>
      deepFreeze(
        game({
          hands: { bruno: [facedown("shield")], carla: [facedown("capture")] },
        }),
      );
    const a = choose(build(), "bruno");
    const b = choose(build(), "bruno");
    expect(a).toEqual(b);
    expect(a.lastAction).toEqual({
      type: "chooseTarget",
      target: "bruno",
      ...meta,
    });
  });

  it("a refused choice leaves lastAction as it was", () => {
    const state = {
      ...game(),
      lastAction: {
        type: "playCard",
        player: "ana",
        card: "curse",
      } as ActionInput,
    };
    expect(choose(state, "ana").lastAction).toEqual({
      type: "playCard",
      player: "ana",
      card: "curse",
    });
  });
});
