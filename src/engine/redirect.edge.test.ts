import { beforeEach, describe, expect, it, vi } from "vitest";
import { cardWait, makePlayer, makeState, revealWait } from "../fixtures";
import { toHeldCard } from "./hand";
import { startAttack } from "./reaction";
import { redirectAttack } from "./redirect";
import { reduce } from "./reduce";
import { startTimer } from "./timer";
import type {
  Action,
  Attack,
  CardDefinition,
  CardId,
  DefenseCardId,
  GameState,
  HeldCard,
  Phase,
} from "./types";

// Redirects across several actions, with fake cards following the defense
// contract in playDefense.ts.
const { fakes } = vi.hoisted(() => ({
  fakes: {} as Partial<Record<string, CardDefinition>>,
}));
vi.mock("./cards", () => ({ getCard: (id: string) => fakes[id] }));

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

beforeEach(() => {
  fakes.block = {
    id: "block",
    type: "attack",
    timing: "turn",
    needs: "target",
    canPlay: () => true,
    play: vi.fn((state: GameState) => state),
  };
  fakes.double = {
    id: "double",
    type: "advantage",
    timing: "turn",
    needs: "nothing",
    canPlay: () => true,
    play: (state) => state,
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

/** Ana to play; her 60 second turn timer started at 0. */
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

const open = (state: GameState, now = 0) =>
  startAttack(state, base, { now, seed: 1 });
const defend = (card: DefenseCardId, now: number): Action => ({
  type: "playDefense",
  card,
  now,
  seed: 7,
});
const choose = (target: string, now: number): Action => ({
  type: "chooseRedirectTarget",
  target,
  now,
  seed: 7,
});
const pause = (paused: boolean, now: number): Action => ({
  type: "setPause",
  reason: "manual",
  paused,
  now,
  seed: 7,
});
const play = (state: GameState, actions: Action[]) =>
  actions.reduce(reduce, state);
const hand = (state: GameState, id: string) =>
  state.players.find((p) => p.id === id)!.hand;

/** Bruno has just deflected ana's Block at 1000. */
const deflected = (hands: Partial<Record<string, HeldCard[]>> = {}) =>
  reduce(
    open(game({ ...hands, bruno: [toHeldCard("deflect")] })),
    defend("deflect", 1000),
  );

describe("redirect edge cases", () => {
  describe("a long chain bouncing between players", () => {
    // ana: Reverse; bruno: Reverse and Deflect; carla: Deflect.
    const start = () =>
      open(
        game({
          ana: [toHeldCard("reverse")],
          bruno: [toHeldCard("reverse"), toHeldCard("deflect")],
          carla: [toHeldCard("deflect")],
        }),
        10000,
      );
    const actions: Action[] = [
      defend("reverse", 11000), // bruno → ana
      defend("reverse", 12000), // ana → bruno
      defend("deflect", 13000), // bruno deflects…
      choose("carla", 14000), // …to carla
      defend("deflect", 15000), // carla deflects…
      choose("ana", 16000), // …to ana, who has nothing left
    ];

    it("gives each new target their own countdown from the moment it reaches them and their defenses are up", () => {
      let state = start();
      const owners: (string | null)[] = [];
      const ends: (number | null)[] = [];
      for (const action of actions) {
        state = reduce(state, action);
        owners.push(state.countdown?.owner ?? null);
        ends.push(state.countdown?.endsAt ?? null);
      }
      expect(owners).toEqual(["ana", "bruno", null, "carla", null, null]);
      expect(ends).toEqual([
        16000 + revealWait(1, "reversed"),
        17000 + cardWait("reversed"),
        null,
        19000 + revealWait(),
        null,
        null,
      ]);
    });

    it("lands on the last target, sent by the last deflector, with every link", () => {
      const next = play(start(), actions);
      const attack: Attack = {
        card: "block",
        from: "carla",
        target: "ana",
        chain: [
          { by: "bruno", defense: "reverse", to: "ana" },
          { by: "ana", defense: "reverse", to: "bruno" },
          { by: "bruno", defense: "deflect", to: "carla" },
          { by: "carla", defense: "deflect", to: "ana" },
        ],
      };
      expect(fakes.block!.play).toHaveBeenCalledTimes(1);
      expect(fakes.block!.play).toHaveBeenCalledWith(
        expect.anything(),
        { player: "carla", card: "block" },
        { now: 16000, seed: 7 },
        { kind: "target", target: "ana" },
      );
      expect(next.events).toContainEqual(
        expect.objectContaining({ kind: "attackHit", attack }),
      );
      expect(next.phase).toEqual({ kind: "turn" });
      expect(next.countdown).toBeNull();
      expect(next.pauseReasons).not.toContain("reaction");
    });

    it("gives back the attacker's turn with the time it had when the attack started", () => {
      const next = play(start(), actions);
      expect(next.turnTimer).toMatchObject({
        endsAt: 66000 + cardWait("hit"),
      });
    });

    it("uses each defense once and leaves the hands empty", () => {
      const next = play(start(), actions);
      expect(next.players.map((p) => p.hand.length)).toEqual([0, 0, 0, 0]);
    });

    it("replays to the same game from the same actions", () => {
      expect(play(start(), actions)).toEqual(play(start(), actions));
    });
  });

  it("a Reverse after a Deflect reaches the deflector, who can answer with their other defense", () => {
    const opened = open(
      game({
        bruno: [toHeldCard("deflect"), toHeldCard("reverse")],
        carla: [toHeldCard("reverse")],
      }),
    );
    const toCarla = play(opened, [
      defend("deflect", 1000),
      choose("carla", 2000),
    ]);
    const back = reduce(toCarla, defend("reverse", 3000));
    expect(back.phase).toMatchObject({
      kind: "reaction",
      attack: { from: "carla", target: "bruno" },
    });
    expect(back.countdown).toMatchObject({
      owner: "bruno",
      endsAt: 8000 + cardWait("reversed"),
    });

    const next = reduce(back, defend("reverse", 4000));
    expect(fakes.block!.play).toHaveBeenCalledWith(
      expect.anything(),
      { player: "bruno", card: "block" },
      expect.anything(),
      { kind: "target", target: "carla" },
    );
    expect(next.phase).toEqual({ kind: "turn" });
  });

  it("a deflector's unused defense stays face up after the attack moves on", () => {
    const opened = open(
      game({ bruno: [toHeldCard("deflect"), toHeldCard("shield")] }),
    );
    const next = play(opened, [defend("deflect", 1000), choose("carla", 2000)]);
    expect(hand(next, "bruno")).toEqual([
      { ...toHeldCard("shield"), faceUp: true },
    ]);
  });

  it("a player out of the round still gets a countdown for a deflected attack and can answer it", () => {
    const state = reduce(
      open(
        game(
          { bruno: [toHeldCard("deflect")], carla: [toHeldCard("shield")] },
          ["carla"],
        ),
      ),
      defend("deflect", 1000),
    );
    const chosen = reduce(state, choose("carla", 2000));
    expect(chosen.countdown).toMatchObject({
      owner: "carla",
      endsAt: 7000 + revealWait(),
    });
    const next = reduce(chosen, defend("shield", 3000));
    expect(next.phase).toEqual({ kind: "turn" });
    expect(fakes.block!.play).not.toHaveBeenCalled();
  });

  it("a deflected attack on a player whose defense is already face up opens a countdown", () => {
    const next = reduce(
      deflected({ carla: [{ ...toHeldCard("shield"), faceUp: true }] }),
      choose("carla", 2000),
    );
    expect(next.phase).toMatchObject({ kind: "reaction" });
    expect(next.countdown).toMatchObject({ owner: "carla" });
  });

  it("a deflected attack on a player with only face-up non-defense cards lands at once", () => {
    const next = reduce(
      deflected({ carla: [{ ...toHeldCard("double"), faceUp: true }] }),
      choose("carla", 2000),
    );
    expect(next.phase).toEqual({ kind: "turn" });
    expect(fakes.block!.play).toHaveBeenCalledTimes(1);
  });

  it("a deflected attack can't go to a player who isn't in the game", () => {
    const state = deflected();
    expect(reduce(state, choose("zoe", 2000))).toBe(state);
  });

  it("choosing a second target after the first one sends nothing more", () => {
    const opened = reduce(
      deflected({ carla: [toHeldCard("shield")] }),
      choose("carla", 2000),
    );
    expect(reduce(opened, choose("dani", 2500))).toBe(opened);

    const landed = reduce(deflected(), choose("carla", 2000));
    expect(reduce(landed, choose("dani", 2500))).toBe(landed);
    expect(fakes.block!.play).toHaveBeenCalledTimes(1);
  });

  describe("timers", () => {
    it("the first countdown's expiry after a redirect changes nothing", () => {
      const opened = open(
        game({ bruno: [toHeldCard("deflect")], carla: [toHeldCard("shield")] }),
      );
      const oldId = opened.countdown!.id;
      const chosen = play(opened, [
        defend("deflect", 1000),
        choose("carla", 2000),
      ]);
      expect(
        reduce(chosen, {
          type: "timerExpired",
          timerId: oldId,
          now: 100000,
          seed: 7,
        }),
      ).toBe(chosen);
    });

    it("the new countdown at zero waits for the host, who can still let the defense in", () => {
      const chosen = reduce(
        deflected({ carla: [toHeldCard("shield")] }),
        choose("carla", 2000),
      );
      const zero = reduce(chosen, {
        type: "timerExpired",
        timerId: chosen.countdown!.id,
        now: 7000,
        seed: 7,
      });
      expect(zero).toBe(chosen);
      const next = reduce(zero, defend("shield", 7500));
      expect(next.phase).toEqual({ kind: "turn" });
      expect(fakes.block!.play).not.toHaveBeenCalled();
    });

    it("no countdown runs and the turn stays stopped while the host chooses where to send it", () => {
      const state = deflected();
      expect(state.countdown).toBeNull();
      const resumed = play(state, [pause(true, 2000), pause(false, 3000)]);
      expect(resumed.turnTimer?.endsAt).toBeNull();
      expect(resumed.turnTimer?.remainingMs).toBe(60000);
    });

    it("a host pause during the new countdown keeps its remaining time", () => {
      const chosen = reduce(
        deflected({ carla: [toHeldCard("shield")] }),
        choose("carla", 2000),
      );
      const paused = reduce(chosen, pause(true, 4000 + revealWait()));
      expect(paused.countdown).toMatchObject({
        endsAt: null,
        remainingMs: 3000,
      });
      const resumed = reduce(paused, pause(false, 10000));
      expect(resumed.countdown).toMatchObject({ endsAt: 13000 });
      expect(resumed.turnTimer?.endsAt).toBeNull();
    });
  });
});
