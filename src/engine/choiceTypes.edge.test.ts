import { afterEach, describe, expect, it, vi } from "vitest";
import { makePlayer, makeState, revealWait } from "../fixtures";
import { toHeldCard } from "./hand";
import { startAttack } from "./reaction";
import { reduce } from "./reduce";
import { setPauseReason, startTimer } from "./timer";
import type {
  ActionInput,
  Attack,
  CardDefinition,
  CardDetails,
  CardId,
  CardPlay,
  GameState,
  HeldCard,
} from "./types";
import { hostView, publicView, singleView } from "./view";

// The registered cards, replaced per test with fakes.
const { cards } = vi.hoisted(() => ({
  cards: {} as Partial<Record<string, CardDefinition>>,
}));

vi.mock("./cards", () => ({
  getCard: (id: string) => cards[id],
  allCards: () => Object.values(cards),
}));

afterEach(() => {
  for (const id of Object.keys(cards)) delete cards[id];
});

function fake(id: CardId, hooks: Partial<CardDefinition> = {}): void {
  cards[id] = {
    id,
    type: "advantage",
    timing: "turn",
    needs: "nothing",
    canPlay: () => true,
    play: (state) => state,
    ...hooks,
  };
}

/** Toll and Block aim at a player; Shield cancels, Reverse sends back, Deflect asks for a new target. */
function registerCards(): void {
  fake("toll", { type: "attack", needs: "target" });
  fake("block", { type: "attack", needs: "target" });
  fake("shield", {
    type: "reaction",
    timing: "defense",
    play: (state) => ({ ...state, phase: { kind: "turn" } }),
  });
  fake("reverse", {
    type: "reaction",
    timing: "defense",
    play: (state) => {
      if (state.phase.kind !== "reaction") return state;
      const { attack } = state.phase;
      return {
        ...state,
        phase: {
          kind: "reaction",
          attack: {
            ...attack,
            from: attack.target,
            target: attack.from,
            chain: [
              ...attack.chain,
              { by: attack.target, defense: "reverse", to: attack.from },
            ],
          },
        },
      };
    },
  });
  fake("deflect", {
    type: "reaction",
    timing: "defense",
    play: (state) =>
      state.phase.kind === "reaction"
        ? {
            ...state,
            phase: {
              kind: "choosingRedirectTarget",
              attack: state.phase.attack,
            },
          }
        : state,
  });
}

const act = (state: GameState, input: ActionInput, now = 0): GameState =>
  reduce(state, { ...input, now, seed: 7 } as Parameters<typeof reduce>[1]);

const openAt = (state: GameState, details: CardDetails, now = 0) =>
  act(state, { type: "openCardDetails", details }, now);

const close = (state: GameState, now = 0) =>
  act(state, { type: "closeCardDetails" }, now);

const held = (card: CardId, overrides?: Partial<HeldCard>): HeldCard => ({
  ...toHeldCard(card),
  ...overrides,
});

const tollOnBruno: Attack = {
  card: "toll",
  from: "ana",
  target: "bruno",
  chain: [],
  roundsLeft: 2,
};

const views = (state: GameState) =>
  [publicView(state), hostView(state), singleView(state)].map((v) =>
    JSON.stringify(v),
  );

/** ana holds a Toll down to its last round, bruno a face-down defense, carla a face-down Capture. */
function game(bruno: CardId = "shield"): GameState {
  registerCards();
  const state = makeState({
    players: [
      makePlayer("ana", { hand: [held("toll", { roundsLeft: 1 })] }),
      makePlayer("bruno", { hand: [toHeldCard(bruno)] }),
      makePlayer("carla", { hand: [toHeldCard("capture")] }),
    ],
  });
  return startTimer(
    state,
    "turnTimer",
    { kind: "turn", owner: "ana", durationMs: 60000 },
    0,
  );
}

/** ana's Toll (2 rounds left) on bruno, in its countdown from time 0. */
const countdown = (bruno: CardId = "shield") =>
  startAttack(game(bruno), tollOnBruno, { now: 0, seed: 7 });

describe("the attack card's details in every phase", () => {
  it("a Toll on its last round opens as the attack card with one round left while its target is chosen", () => {
    const aiming = act(game(), {
      type: "playCard",
      player: "ana",
      card: "toll",
    });
    expect(aiming.phase).toMatchObject({
      kind: "choosingTarget",
      play: { player: "ana", card: "toll", roundsLeft: 1 },
    });
    const opened = openAt(aiming, { kind: "attack" });
    expect(publicView(opened).cardDetails).toEqual({
      at: { kind: "attack" },
      owner: "ana",
      card: { faceDown: false, card: "toll", roundsLeft: 1 },
    });
  });

  it("during the countdown the attack card shows its attacker and count, not the target's revealed defense", () => {
    const state = countdown();
    expect(state.phase.kind).toBe("reaction");
    const opened = openAt(state, { kind: "attack" }, 1000);
    expect(publicView(opened).cardDetails).toEqual({
      at: { kind: "attack" },
      owner: "ana",
      card: { faceDown: false, card: "toll", roundsLeft: 2 },
    });
  });

  it("a deflected attack waiting for its new target still opens as the attack card", () => {
    const deflected = act(countdown("deflect"), {
      type: "playDefense",
      card: "deflect",
    });
    expect(deflected.phase.kind).toBe("choosingRedirectTarget");
    const opened = openAt(deflected, { kind: "attack" });
    expect(publicView(opened).cardDetails?.card).toEqual({
      faceDown: false,
      card: "toll",
      roundsLeft: 2,
    });
  });

  it("a reversed attack in its new countdown opens as the same Toll", () => {
    const state = countdown("reverse");
    const withShield: GameState = {
      ...state,
      players: state.players.map((p) =>
        p.id === "ana" ? { ...p, hand: [toHeldCard("shield")] } : p,
      ),
    };
    const reversed = act(withShield, { type: "playDefense", card: "reverse" });
    expect(reversed.phase).toMatchObject({
      kind: "reaction",
      attack: { from: "bruno", target: "ana" },
    });
    const opened = openAt(reversed, { kind: "attack" });
    expect(publicView(opened).cardDetails?.card).toEqual({
      faceDown: false,
      card: "toll",
      roundsLeft: 2,
    });
  });

  it("there is no attack card to open during a turn or after a miss", () => {
    const turn = game();
    expect(openAt(turn, { kind: "attack" })).toBe(turn);
    const afterMiss: GameState = {
      ...turn,
      phase: { kind: "afterMiss", player: "ana", cards: [] },
    };
    expect(openAt(afterMiss, { kind: "attack" })).toBe(afterMiss);
  });

  it("a hand card still opens during a turn and after a miss", () => {
    const turn = game();
    expect(
      publicView(openAt(turn, { owner: "ana", index: 0 })).cardDetails,
    ).toMatchObject({ owner: "ana", card: { card: "toll", roundsLeft: 1 } });
    const afterMiss: GameState = {
      ...turn,
      phase: { kind: "afterMiss", player: "ana", cards: [] },
    };
    expect(
      publicView(openAt(afterMiss, { kind: "hand", owner: "ana", index: 0 }))
        .cardDetails?.owner,
    ).toBe("ana");
  });

  it("while the attack card's details are open nobody answers and the host can't let it through", () => {
    const opened = openAt(countdown(), { kind: "attack" }, 1000);
    expect(act(opened, { type: "playDefense", card: "shield" }, 2000)).toBe(
      opened,
    );
    expect(act(opened, { type: "letAttackThrough" }, 2000)).toBe(opened);
    const closed = close(opened, 3000);
    expect(
      act(closed, { type: "playDefense", card: "shield" }, 3000).phase.kind,
    ).toBe("turn");
  });
});

describe("countdowns while the details are open", () => {
  it("closing the attack card's details resumes the countdown where it stopped, and the turn stays paused for the attack", () => {
    const state = countdown();
    const opened = openAt(state, { kind: "attack" }, revealWait() + 1000);
    expect(opened.countdown).toMatchObject({ endsAt: null, remainingMs: 4000 });
    const closed = close(opened, 5000);
    expect(closed.countdown?.endsAt).toBe(9000);
    expect(closed.turnTimer?.endsAt).toBeNull();
    expect(closed.pauseReasons).toEqual(["reaction"]);
  });

  it("closing a hand card's details after a miss resumes the pause's countdown and keeps the turn stopped", () => {
    const missed = setPauseReason(
      { ...game(), phase: { kind: "afterMiss", player: "ana", cards: [] } },
      "afterMiss",
      true,
      0,
    );
    const state = startTimer(
      missed,
      "countdown",
      { kind: "afterMiss", owner: "ana", durationMs: 10000 },
      0,
    );
    const opened = openAt(state, { owner: "ana", index: 0 }, 4000);
    expect(opened.countdown).toMatchObject({ endsAt: null, remainingMs: 6000 });
    const closed = close(opened, 7000);
    expect(closed.countdown?.endsAt).toBe(13000);
    expect(closed.turnTimer?.endsAt).toBeNull();
  });

  it("switching from a waiting card to the attack card keeps the time left", () => {
    const state: GameState = {
      ...countdown(),
      pendingCards: [
        { id: 50, player: "carla", card: "deflect", source: "streak" },
      ],
    };
    const first = openAt(state, { kind: "pending", id: 50 }, 1000);
    const second = openAt(first, { kind: "attack" }, 4000);
    expect(second.cardDetails).toEqual({ kind: "attack" });
    expect(second.countdown).toEqual(first.countdown);
    expect(second.turnTimer).toEqual(first.turnTimer);
  });

  it("opening a details modal at zero leaves the countdown at zero after closing", () => {
    const opened = openAt(countdown(), { kind: "attack" }, 9000);
    expect(opened.countdown).toMatchObject({ endsAt: null, remainingMs: 0 });
    expect(close(opened, 12000).countdown?.endsAt).toBe(12000);
  });
});

describe("what the TV and the admin show", () => {
  it("during a countdown a face-down defense in another hand opens as a defense, in every view", () => {
    const opened = openAt(countdown(), { owner: "carla", index: 0 });
    expect(publicView(opened).cardDetails).toEqual({
      at: { kind: "hand", owner: "carla", index: 0 },
      owner: "carla",
      card: { faceDown: true },
    });
    for (const view of views(opened)) expect(view).not.toContain("capture");
  });

  it("the target's defense revealed by the attack opens with its name", () => {
    const opened = openAt(countdown(), { owner: "bruno", index: 0 });
    expect(publicView(opened).cardDetails?.card).toEqual({
      faceDown: false,
      card: "shield",
      roundsLeft: null,
    });
  });

  it("a waiting defense opened during a countdown stays a defense, in every view", () => {
    const state: GameState = {
      ...countdown(),
      pendingCards: [
        { id: 50, player: "carla", card: "deflect", source: "streak" },
      ],
    };
    const opened = openAt(state, { kind: "pending", id: 50 });
    expect(publicView(opened).cardDetails).toEqual({
      at: { kind: "pending", id: 50 },
      owner: "carla",
      card: { faceDown: true },
    });
    for (const view of views(opened)) expect(view).not.toContain("deflect");
  });

  it("the target's waiting defense stays face down while the defenses in their hand are revealed", () => {
    const state: GameState = {
      ...countdown(),
      pendingCards: [
        { id: 50, player: "bruno", card: "reverse", source: "streak" },
      ],
    };
    const opened = openAt(state, { kind: "pending", id: 50 });
    expect(publicView(opened).cardDetails?.card).toEqual({ faceDown: true });
    for (const view of views(opened)) expect(view).not.toContain("reverse");
  });
});

describe("a played card's rounds left", () => {
  it("a rare card with nothing to choose acts with the count it had in the hand, not a fresh one", () => {
    const plays: CardPlay[] = [];
    registerCards();
    fake("remove-3-letters", {
      play: (state, play) => {
        plays.push(play);
        return { ...state, nextId: state.nextId + 1 };
      },
    });
    const state = makeState({
      players: [
        makePlayer("ana", {
          hand: [held("remove-3-letters", { roundsLeft: 2 })],
        }),
        makePlayer("bruno"),
      ],
    });
    act(state, { type: "playCard", player: "ana", card: "remove-3-letters" });
    expect(plays).toEqual([
      { player: "ana", card: "remove-3-letters", roundsLeft: 2, index: 0 },
    ]);
  });

  it("a card that doesn't expire is aimed with no count", () => {
    registerCards();
    const state = makeState({
      players: [
        makePlayer("ana", { hand: [toHeldCard("block")] }),
        makePlayer("bruno"),
      ],
    });
    const aiming = act(state, {
      type: "playCard",
      player: "ana",
      card: "block",
    });
    expect(aiming.phase).toMatchObject({ play: { roundsLeft: null } });
    expect(
      publicView(openAt(aiming, { kind: "attack" })).cardDetails?.card,
    ).toEqual({ faceDown: false, card: "block", roundsLeft: null });
  });

  it("a rare card waiting for a full-hand choice shows the full count", () => {
    const state: GameState = {
      ...game(),
      pendingCards: [{ id: 50, player: "ana", card: "toll", source: "prize" }],
    };
    const opened = openAt(state, { kind: "pending", id: 50 });
    expect(publicView(opened).cardDetails?.card).toEqual({
      faceDown: false,
      card: "toll",
      roundsLeft: 3,
    });
  });
});

describe("the full-hand pause reason", () => {
  it("the host can't turn the full-hand pause on or off", () => {
    const state = game();
    expect(
      act(state, { type: "setPause", reason: "incomingCard", paused: true }),
    ).toBe(state);
    const waiting = { ...state, pauseReasons: ["incomingCard" as const] };
    expect(
      act(waiting, { type: "setPause", reason: "incomingCard", paused: false }),
    ).toBe(waiting);
  });

  it("closing card details leaves the full-hand pause on", () => {
    const state: GameState = {
      ...game(),
      pauseReasons: ["incomingCard"],
      pendingCards: [
        { id: 50, player: "ana", card: "block", source: "streak" },
      ],
    };
    const closed = close(
      openAt(state, { kind: "pending", id: 50 }, 1000),
      2000,
    );
    expect(closed.pauseReasons).toEqual(["incomingCard"]);
  });

  it("turning the full-hand pause on and off at the same moment leaves every timer as it was", () => {
    const state = countdown();
    const now = revealWait() + 1000;
    const on = setPauseReason(state, "incomingCard", true, now);
    const off = setPauseReason(on, "incomingCard", false, now);
    expect(off.turnTimer).toEqual(state.turnTimer);
    // A running timer's `remainingMs` is only read once it pauses again.
    expect(off.countdown).toEqual({
      ...state.countdown,
      heldUntil: undefined,
      remainingMs: on.countdown?.remainingMs,
    });
  });

  it("a full-hand choice pauses the turn and every countdown, and they resume with their time left once it is made", () => {
    const turn = setPauseReason(game(), "incomingCard", true, 4000);
    expect(turn.turnTimer).toMatchObject({ endsAt: null, remainingMs: 56000 });
    expect(
      setPauseReason(turn, "incomingCard", false, 9000).turnTimer?.endsAt,
    ).toBe(65000);

    const defense = setPauseReason(countdown(), "incomingCard", true, 1000);
    const left = defense.countdown?.remainingMs ?? 0;
    expect(defense.countdown?.endsAt).toBeNull();
    expect(
      setPauseReason(defense, "incomingCard", false, 3000).countdown?.endsAt,
    ).toBe(3000 + left);
  });
});

describe("the cursed and blocked marks", () => {
  it("with no card hook a player with a Curse or Block effect on them shows neither mark, in every view", () => {
    registerCards();
    const state = makeState({
      effects: [
        {
          id: 1,
          card: "curse",
          from: "ana",
          on: "bruno",
          sinceRound: 1,
          spent: false,
        },
        {
          id: 2,
          card: "block",
          from: "ana",
          on: "carla",
          sinceRound: 1,
          spent: false,
        },
      ],
      players: [
        makePlayer("ana"),
        makePlayer("bruno"),
        makePlayer("carla", { out: true }),
      ],
    });
    for (const view of [
      publicView(state),
      hostView(state),
      singleView(state),
    ]) {
      for (const p of view.players) {
        expect(p).toMatchObject({ cursed: false, blocked: false });
      }
    }
  });

  it("a hook's marks reach the admin and single views too", () => {
    registerCards();
    fake("curse", {
      mark: (_, player) => (player === "bruno" ? "cursed" : null),
    });
    const state = makeState();
    for (const view of [hostView(state), singleView(state)]) {
      expect(view.players.map((p) => [p.id, p.cursed, p.blocked])).toEqual([
        ["ana", false, false],
        ["bruno", true, false],
        ["carla", false, false],
      ]);
    }
  });
});

describe("replays", () => {
  it("the same details actions at the same times give the same game", () => {
    const run = () => {
      let state = countdown();
      state = openAt(state, { kind: "attack" }, 1000);
      state = openAt(state, { owner: "carla", index: 0 }, 2000);
      state = close(state, 3000);
      return act(state, { type: "playDefense", card: "shield" }, 4000);
    };
    expect(run()).toEqual(run());
  });
});
