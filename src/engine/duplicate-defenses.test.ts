import { describe, expect, it } from "vitest";
import { makePlayer, makeState } from "../fixtures";
import { toHeldCard } from "./hand";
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
import { publicView } from "./view";

// Two copies of one defense in play (owner decision 119), with the real cards.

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
const blockBruno: ActionInput[] = [
  { type: "playCard", player: "ana", card: "block" },
  { type: "chooseTarget", target: "bruno" },
];
const defend = (card: DefenseCardId): ActionInput => ({
  type: "playDefense",
  card,
});

const hand = (state: GameState, id: string) =>
  state.players.find((p) => p.id === id)!.hand;
const blocked = (state: GameState) =>
  state.effects.filter((e) => e.card === "block").map((e) => e.on);
const hits = (state: GameState) =>
  state.events.flatMap((e) => (e.kind === "attackHit" ? [e.attack] : []));

const pingPong = () =>
  act(
    game({
      ana: [up("block"), down("reverse")],
      bruno: [down("reverse"), down("reverse")],
      carla: [],
    }),
    ...blockBruno,
    defend("reverse"),
    defend("reverse"),
    defend("reverse"),
  );

describe("two copies of a defense", () => {
  it("Reverse with two copies held spends one and keeps the other", () => {
    const next = act(
      game({
        ana: [up("block")],
        bruno: [down("reverse"), down("reverse")],
        carla: [],
      }),
      ...blockBruno,
      defend("reverse"),
    );
    expect(hand(next, "bruno")).toEqual([up("reverse")]);
    expect(next.events.filter((e) => e.kind === "attackRedirected")).toEqual([
      expect.objectContaining({ defense: "reverse", index: 0 }),
    ]);
    expect(blocked(next)).toEqual(["ana"]);
  });

  it("a second copy answers the same attack when it comes back", () => {
    const next = pingPong();
    expect(blocked(next)).toEqual(["ana"]);
    expect(hand(next, "ana")).toEqual([]);
    expect(hand(next, "bruno")).toEqual([]);
    expect(hits(next).map((attack) => attack.chain.length)).toEqual([3]);
  });

  it("Deflect with two copies held spends one", () => {
    const choosing = act(
      game({
        ana: [up("block")],
        bruno: [down("deflect"), down("deflect")],
        carla: [],
      }),
      ...blockBruno,
      defend("deflect"),
    );
    expect(choosing.phase.kind).toBe("choosingRedirectTarget");
    expect(hand(choosing, "bruno")).toEqual([up("deflect")]);
    const next = act(choosing, {
      type: "chooseRedirectTarget",
      target: "carla",
    });
    expect(blocked(next)).toEqual(["carla"]);
  });

  it("a two-player Deflect falls back and the second copy answers it again", () => {
    const next = act(
      game({
        ana: [up("block"), down("deflect")],
        bruno: [down("deflect"), down("deflect")],
      }),
      ...blockBruno,
      defend("deflect"),
      defend("deflect"),
      defend("deflect"),
    );
    expect(blocked(next)).toEqual(["ana"]);
    expect(next.phase).toEqual({ kind: "turn" });
    expect(next.countdown).toBeNull();
    expect(hand(next, "bruno")).toEqual([]);
  });

  it("Capture with two copies keeps the attack card and one Capture", () => {
    const next = act(
      game({
        ana: [up("block")],
        bruno: [down("capture"), down("capture")],
        carla: [],
      }),
      ...blockBruno,
      defend("capture"),
    );
    expect(hand(next, "bruno")).toEqual([up("capture"), up("block")]);
    expect(blocked(next)).toEqual([]);
  });

  it("two face-down copies of a defense look the same as any two defenses on the TV", () => {
    const view = publicView(
      game({ ana: [], bruno: [down("shield"), down("shield")] }),
    );
    expect(view.players[1]!.hand).toEqual([
      { faceDown: true },
      { faceDown: true },
    ]);
    expect(JSON.stringify(view)).not.toContain("shield");
  });

  it("a full-hand player earning a copy of a defense they hold is offered every slot", () => {
    const state: GameState = {
      ...game({ ana: [down("shield"), up("double"), up("x-ray")], bruno: [] }),
      pendingCards: [
        { id: 99, player: "ana", card: "shield", source: "streak" },
      ],
    };
    expect(publicView(state).pendingCards[0]!.card).toEqual({ faceDown: true });
    for (const discard of [0, 1, 2]) {
      const next = act(state, {
        type: "resolveIncomingCard",
        pending: 99,
        discard,
      });
      expect(next.pendingCards).toEqual([]);
      expect(hand(next, "ana")[discard]).toEqual(down("shield"));
    }
  });

  it("the same duplicate-defense chain replays to the same game", () => {
    expect(pingPong()).toEqual(pingPong());
  });
});
