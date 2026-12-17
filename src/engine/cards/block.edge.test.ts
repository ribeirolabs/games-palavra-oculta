import { describe, expect, it, vi } from "vitest";
import { makePlayer, makeRound, makeState } from "../../fixtures";
import { toHeldCard } from "../hand";
import { landAttack } from "../reaction";
import { redirectAttack } from "../redirect";
import { reduce } from "../reduce";
import type {
  ActionInput,
  ActiveEffect,
  Attack,
  CardDefinition,
  CardId,
  GameState,
  HeldCard,
  PlayerId,
} from "../types";
import { hostView, publicView } from "../view";

// Pressure isn't built yet: a stand-in that only asks for 5 s while a
// Pressure effect waits on the player (owner decision 43).
vi.mock("./index", async (importOriginal) => {
  const real = await importOriginal<typeof import("./index")>();
  const pressure: CardDefinition = {
    id: "pressure",
    type: "attack",
    timing: "turn",
    needs: "target",
    canPlay: () => false,
    play: (s) => s,
    turnSeconds: (s, p) =>
      s.effects.some((e) => e.card === "pressure" && e.on === p) ? 5 : null,
  };
  return {
    ...real,
    allCards: () => [...real.allCards(), pressure],
    getCard: (id: CardId) => (id === "pressure" ? pressure : real.getCard(id)),
  };
});

const meta = { now: 1000, seed: 1 };

const act = (state: GameState, action: ActionInput, now = 1000) =>
  reduce(state, { ...action, now, seed: 1 } as Parameters<typeof reduce>[1]);

const pass = (s: GameState) =>
  act(s, { type: "passTurn" }, s.turnTimer?.endsAt ?? 1000);

const up = (card: CardId): HeldCard => ({ ...toHeldCard(card), faceUp: true });

/** Players in seat order, the first to play; `hands` lists face-up cards. */
function table(
  ids: PlayerId[],
  hands: Partial<Record<PlayerId, HeldCard[]>> = {},
  overrides: Partial<GameState> = {},
): GameState {
  return makeState({
    players: ids.map((id) => makePlayer(id, { hand: hands[id] ?? [] })),
    turn: { player: ids[0]!, lettersCalled: 0, guesses: 0, cardsPlayed: 0 },
    ...overrides,
  });
}

const block = (from: PlayerId, target: PlayerId) => (s: GameState) =>
  act(act(s, { type: "playCard", player: from, card: "block" }), {
    type: "chooseTarget",
    target,
  });

const effect = (
  card: CardId,
  from: PlayerId,
  on: PlayerId,
  spent = false,
): ActiveEffect => ({ id: 90, card, from, on, sinceRound: 1, spent });

const blocks = (s: GameState) => s.effects.filter((e) => e.card === "block");

const marked = (s: GameState) =>
  publicView(s)
    .players.filter((p) => p.blocked)
    .map((p) => p.id);

const handOf = (s: GameState, id: PlayerId) =>
  s.players.find((p) => p.id === id)!.hand.map((h) => h.card);

describe("block edge cases", () => {
  it("a Block on a later player skips only that player", () => {
    const s = block(
      "ana",
      "carla",
    )(table(["ana", "bruno", "carla", "dani"], { ana: [up("block")] }));
    const bruno = pass(s);
    expect(bruno.turn?.player).toBe("bruno");
    expect(publicView(bruno).nextPlayer).toBe("dani");
    expect(pass(bruno).turn?.player).toBe("dani");
  });

  it("an out player can be picked, keeps the mark while passed over, and loses the next round's turn", () => {
    const start = table(
      ["ana", "bruno", "carla"],
      { ana: [up("block")] },
      {
        players: ["ana", "bruno", "carla"].map((id) =>
          makePlayer(id, {
            hand: id === "ana" ? [up("block")] : [],
            out: id === "carla",
          }),
        ),
      },
    );
    const choosing = act(start, {
      type: "playCard",
      player: "ana",
      card: "block",
    });
    expect(hostView(choosing).targets).toEqual(["bruno", "carla"]);
    const s = act(choosing, { type: "chooseTarget", target: "carla" });
    expect(marked(pass(pass(s)))).toEqual(["carla"]);
  });

  it("a refused second Block leaves the choice open for another target", () => {
    const s = table(
      ["carla", "ana", "bruno"],
      { carla: [up("block")] },
      { effects: [effect("block", "ana", "bruno")] },
    );
    const choosing = act(s, {
      type: "playCard",
      player: "carla",
      card: "block",
    });
    expect(act(choosing, { type: "chooseTarget", target: "bruno" })).toBe(
      choosing,
    );
    const hit = act(choosing, { type: "chooseTarget", target: "ana" });
    expect(blocks(hit).map((e) => e.on)).toEqual(["bruno", "ana"]);
  });

  it("Block can't be played when every other player is waiting or has just lost a turn", () => {
    const s = table(
      ["ana", "bruno", "carla"],
      { ana: [up("block")] },
      {
        effects: [
          effect("block", "carla", "bruno"),
          { ...effect("block", "bruno", "carla", true), id: 91 },
        ],
      },
    );
    expect(hostView(s).playable).not.toContain("block");
    expect(act(s, { type: "playCard", player: "ana", card: "block" })).toBe(s);
  });

  it("a player who lost the last turn of a round can't be blocked before they play in the next one", () => {
    const s = block(
      "ana",
      "bruno",
    )(
      table(
        ["ana", "bruno", "carla"],
        { ana: [up("block")], carla: [up("block")] },
        { round: makeRound({ startingPlayer: "bruno" }) },
      ),
    );
    const carla = pass(s);
    expect(carla.turn?.player).toBe("carla");
    const ended = act(carla, { type: "judgeGuess", correct: true });
    const next = act(ended, { type: "nextRound" });
    expect(next.turn?.player).toBe("carla");
    const choosing = act(next, {
      type: "playCard",
      player: "carla",
      card: "block",
    });
    expect(act(choosing, { type: "chooseTarget", target: "bruno" })).toBe(
      choosing,
    );
    // And bruno's own turn in the new round is played.
    expect(pass(pass(next)).turn?.player).toBe("bruno");
  });

  it("a captured Block is discarded when the target already holds one, and blocks nobody", () => {
    const s = table(["ana", "bruno", "carla"], {
      ana: [up("block")],
      bruno: [up("block"), toHeldCard("capture")],
    });
    const attacked = block("ana", "bruno")(s);
    expect(attacked.phase.kind).toBe("reaction");
    const captured = act(attacked, { type: "playDefense", card: "capture" });
    expect(blocks(captured)).toEqual([]);
    expect(handOf(captured, "bruno")).toEqual(["block"]);
    expect(pass(captured).turn?.player).toBe("bruno");
  });

  it("a Block reversed after a deflect lands on the player who deflected", () => {
    const attack: Attack = {
      card: "block",
      from: "ana",
      target: "bruno",
      chain: [],
    };
    const chain = redirectAttack(
      redirectAttack(attack, "deflect", "carla"),
      "reverse",
      "bruno",
    );
    const landed = landAttack(table(["ana", "bruno", "carla"]), chain, meta);
    expect(blocks(landed)).toMatchObject([{ on: "bruno", spent: false }]);
    expect(landed.turn?.player).toBe("ana");
    expect(pass(landed).turn?.player).toBe("carla");
  });

  it("a deflected Block lands on the new target, who loses their turn", () => {
    const s = table(
      ["ana", "bruno", "carla", "dani"],
      {},
      {
        phase: {
          kind: "choosingRedirectTarget",
          attack: { card: "block", from: "ana", target: "bruno", chain: [] },
        },
      },
    );
    const hit = act(s, { type: "chooseRedirectTarget", target: "carla" });
    expect(blocks(hit)).toMatchObject([{ on: "carla", from: "bruno" }]);
    expect(pass(pass(hit)).turn?.player).toBe("dani");
  });

  it("the deflect target list leaves out a player who has just lost a turn", () => {
    const s = table(
      ["ana", "bruno", "carla", "dani"],
      {},
      {
        phase: {
          kind: "choosingRedirectTarget",
          attack: { card: "block", from: "ana", target: "bruno", chain: [] },
        },
        effects: [effect("block", "dani", "carla", true)],
      },
    );
    expect(act(s, { type: "chooseRedirectTarget", target: "carla" })).toBe(s);
    expect(hostView(s).targets).toEqual(["dani"]);
  });

  it("two players blocked at once both lose their turns, then both play", () => {
    const s = table(["ana", "bruno", "carla", "dani"], {
      ana: [up("block")],
      bruno: [up("block")],
    });
    const bruno = pass(block("ana", "carla")(s));
    expect(bruno.turn?.player).toBe("bruno");
    const both = block("bruno", "dani")(bruno);
    expect(marked(both)).toEqual(["carla", "dani"]);
    expect(publicView(both).nextPlayer).toBe("ana");

    const ana = pass(both);
    expect(ana.turn?.player).toBe("ana");
    expect(marked(ana)).toEqual([]);
    const carla = pass(pass(ana));
    expect(carla.turn?.player).toBe("carla");
    expect(pass(carla).turn?.player).toBe("dani");
    expect(blocks(pass(carla))).toEqual([]);
  });

  it("when everyone else is blocked, the turn comes back to the passer as a new turn", () => {
    const s = block(
      "ana",
      "bruno",
    )(
      table(
        ["ana", "bruno", "carla"],
        { ana: [up("block")] },
        { effects: [effect("block", "bruno", "carla")] },
      ),
    );
    expect(publicView(s).nextPlayer).toBe("ana");
    const back = pass(s);
    expect(back.turn).toEqual({
      player: "ana",
      lettersCalled: 0,
      guesses: 0,
      cardsPlayed: 0,
    });
    expect(back.turnTimer?.owner).toBe("ana");
    expect(blocks(back).every((e) => e.spent)).toBe(true);
    expect(pass(back).turn?.player).toBe("bruno");
  });

  it("with only two players, a blocked opponent hands the turn straight back", () => {
    const s = block(
      "ana",
      "bruno",
    )(table(["ana", "bruno"], { ana: [up("block")] }));
    const back = pass(s);
    expect(back.turn?.player).toBe("ana");
    expect(pass(back).turn?.player).toBe("bruno");
  });

  it("a blocked player who leaves takes the Block with them", () => {
    const s = block(
      "ana",
      "bruno",
    )(table(["ana", "bruno", "carla", "dani"], { ana: [up("block")] }));
    const left = act(s, { type: "playerLeaves", player: "bruno" });
    expect(blocks(left)).toEqual([]);
    expect(pass(left).turn?.player).toBe("carla");
  });

  it("when the player who cast a Block leaves on their turn, the target plays the turn passed to them", () => {
    const s = block(
      "ana",
      "bruno",
    )(table(["ana", "bruno", "carla", "dani"], { ana: [up("block")] }));
    const left = act(s, { type: "playerLeaves", player: "ana" });
    expect(left.turn?.player).toBe("bruno");
    expect(blocks(left)).toEqual([]);
    expect(marked(left)).toEqual([]);
  });

  it("a target who leaves during the defense countdown sends the Block back to the attacker", () => {
    const s = block(
      "ana",
      "bruno",
    )(
      table(["ana", "bruno", "carla"], {
        ana: [up("block")],
        bruno: [toHeldCard("shield")],
      }),
    );
    expect(s.phase.kind).toBe("reaction");
    const left = act(s, { type: "playerLeaves", player: "bruno" });
    expect(left.phase.kind).toBe("turn");
    expect(blocks(left)).toEqual([]);
    expect(handOf(left, "ana")).toEqual(["block"]);
    expect(left.pauseReasons).not.toContain("reaction");
  });

  // Skipped after Banned Letter landed: its ../turn import loads turn.ts
  // before this file's "./index" mock, so the fake Pressure is never seen.
  // card-pressure swaps the fake for the real card and unskips it.
  it.skip("a Pressure on a blocked player waits for the turn they actually play", () => {
    const s = block(
      "ana",
      "bruno",
    )(
      table(
        ["ana", "bruno", "carla"],
        { ana: [up("block")] },
        { effects: [{ ...effect("pressure", "carla", "bruno"), id: 80 }] },
      ),
    );
    const carla = pass(s);
    expect(carla.turn?.player).toBe("carla");
    expect(carla.turnTimer?.durationMs).toBe(60_000);
    const bruno = pass(pass(carla));
    expect(bruno.turn?.player).toBe("bruno");
    expect(bruno.turnTimer?.durationMs).toBe(5_000);
  });

  it("the host view shows the same blocked marks as the TV and hides no target rule", () => {
    const s = block(
      "ana",
      "bruno",
    )(
      table(["ana", "bruno", "carla"], {
        ana: [up("block")],
        carla: [up("block")],
      }),
    );
    expect(hostView(s).players.map((p) => p.blocked)).toEqual(
      publicView(s).players.map((p) => p.blocked),
    );
    expect(marked(s)).toEqual(["bruno"]);
    const choosing = act(pass(s), {
      type: "playCard",
      player: "carla",
      card: "block",
    });
    expect(hostView(choosing).targets).toEqual(["ana"]);
  });

  it("a Block changes no score", () => {
    const s = table(["ana", "bruno", "carla"], { ana: [up("block")] });
    const scores = (g: GameState) => g.players.map((p) => p.score);
    const after = pass(pass(pass(block("ana", "bruno")(s))));
    expect(scores(after)).toEqual(scores(s));
  });

  it("the same Block sequence replays to the same game", () => {
    const run = () =>
      pass(
        pass(
          block(
            "bruno",
            "ana",
          )(
            pass(
              block(
                "ana",
                "carla",
              )(
                table(["ana", "bruno", "carla"], {
                  ana: [up("block")],
                  bruno: [up("block")],
                }),
              ),
            ),
          ),
        ),
      );
    expect(run()).toEqual(run());
  });
});
