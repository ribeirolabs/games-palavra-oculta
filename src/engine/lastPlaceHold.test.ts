import { describe, expect, it } from "vitest";
import { makePlayer, makeState, sampleSettings } from "../fixtures";
import { config } from "./config";
import { defenses } from "./deck";
import { toHeldCard } from "./hand";
import { reduce } from "./reduce";
import type {
  ActionInput,
  CardId,
  GameState,
  PlayerId,
  Settings,
} from "./types";
import { hostView, publicView } from "./view";

// getting-cards.md, Last place (owner decision 173): the cards stay on screen
// until the host presses Continuar, which is `closeLastPlaceCards`.

const act = (state: GameState, input: ActionInput, now = 1000) =>
  reduce(state, { ...input, now, seed: 1 });

const next = (state: GameState, now?: number) =>
  act(state, { type: "nextRound" }, now);
/** Continuar. */
const goOn = (state: GameState, now?: number) =>
  act(state, { type: "closeLastPlaceCards" }, now);
const leave = (state: GameState, player: PlayerId, now?: number) =>
  act(state, { type: "playerLeaves", player }, now);
const refuse = (state: GameState, player: PlayerId, now?: number) =>
  act(
    state,
    {
      type: "resolveIncomingCard",
      pending: state.pendingCards.find((p) => p.player === player)!.id,
      discard: "new",
    },
    now,
  );
const pause = (state: GameState, paused: boolean, now?: number) =>
  act(state, { type: "setPause", reason: "manual", paused }, now);

const full: CardId[] = ["block", "curse", "pressure"];
const turnMs = sampleSettings.turnSeconds * 1000;
const withShop: Partial<Settings> = { shop: true };

/** Round 1 is over and dora leads with 9. `last` are tied at 0, with these hands. */
function roundEnd(
  last: Partial<Record<PlayerId, CardId[]>>,
  settings: Partial<Settings> = {},
): GameState {
  return makeState({
    phase: { kind: "roundEnd", end: { kind: "completed" } },
    turn: null,
    settings: { ...sampleSettings, ...settings },
    players: [
      ...Object.entries(last).map(([id, hand = []]) =>
        makePlayer(id, { hand: hand.map(toHeldCard) }),
      ),
      makePlayer("carla", { score: 5 }),
      makePlayer("dora", { score: 9, hand: [toHeldCard("toll")] }),
    ],
  });
}

const handOf = (state: GameState, id: PlayerId) =>
  state.players.find((p) => p.id === id)!.hand;
const shown = (state: GameState) =>
  publicView(state).lastPlaceCards?.map((c) => c.player);
const kinds = (state: GameState) => state.events.map((e) => e.kind);

describe("the last-place cards wait for the host", () => {
  it("the round doesn't start until Continuar after a last-place card", () => {
    const held = next(roundEnd({ ana: [] }));
    expect(held.phase.kind).toBe("roundEnd");
    expect(held.roundNumber).toBe(1);
    expect(held.turnTimer).toBeNull();
    expect(kinds(held)).toEqual(["cardEarned", "lastPlaceShown"]);
    expect(shown(held)).toEqual(["ana"]);
    expect(handOf(held, "ana")).toHaveLength(1);
    expect(act(held, { type: "callLetter", letter: "A" })).toBe(held);
    expect(act(held, { type: "playCard", player: "dora", card: "toll" })).toBe(
      held,
    );

    const started = goOn(held, 90_000);
    expect(started.phase.kind).toBe("turn");
    expect(started.roundNumber).toBe(2);
    expect(started.turnTimer?.endsAt).toBe(90_000 + turnMs);
    expect(kinds(started)).toEqual(["lastPlaceClosed"]);
    expect(publicView(started).lastPlaceCards).toBeNull();
    expect(started.heldBack).toEqual([]);
    expect(handOf(started, "ana")).toEqual(handOf(held, "ana"));
  });

  it("a second press on the next round doesn't skip the last-place cards", () => {
    for (const hands of [{ ana: [] }, { ana: full, bruno: [] }]) {
      const held = next(roundEnd(hands));
      expect(next(held)).toBe(held);
    }
  });

  it("Continuar does nothing when no last-place card is shown", () => {
    const over = roundEnd({ ana: [] });
    expect(goOn(over)).toBe(over);
    const started = goOn(next(over));
    expect(goOn(started)).toBe(started);
  });

  it("tied players' cards wait for one Continuar", () => {
    const held = next(roundEnd({ ana: [], bruno: ["double"] }));
    expect(shown(held)).toEqual(["ana", "bruno"]);
    expect(publicView(held).lastPlaceCards?.map((c) => c.at)).toEqual([
      { kind: "hand", owner: "ana", index: 0 },
      { kind: "hand", owner: "bruno", index: 1 },
    ]);
    expect(kinds(held)).toEqual(["cardEarned", "cardEarned", "lastPlaceShown"]);
    expect(goOn(held).phase.kind).toBe("turn");
  });

  it("the shop opens only after Continuar", () => {
    const held = next(roundEnd({ ana: [] }, withShop));
    expect(held.phase.kind).toBe("roundEnd");
    expect(held.countdown).toBeNull();

    const shop = goOn(
      { ...held, players: held.players.map((p) => ({ ...p, score: 10 })) },
      90_000,
    );
    expect(shop.phase.kind).toBe("shop");
    expect(shop.countdown?.endsAt).toBe(90_000 + config.shopSeconds * 1000);
  });

  it("nobody in last place: the round starts at once", () => {
    const state = roundEnd({});
    const tied = {
      ...state,
      players: state.players.map((p) => ({ ...p, score: 5 })),
    };
    const started = next(tied);
    expect(started.phase.kind).toBe("turn");
    expect(started.events).toEqual([]);
  });
});

describe("full hands", () => {
  it("a lone full hand gets the discard choice and no Continuar", () => {
    const held = next(roundEnd({ ana: full }));
    expect(kinds(held)).toEqual(["cardEarned"]);
    expect(publicView(held).lastPlaceCards).toBeNull();
    expect(publicView(held).pendingCards).toMatchObject([{ player: "ana" }]);
    expect(next(held)).toBe(held);
    expect(goOn(held)).toBe(held);
    expect(refuse(held, "ana").phase.kind).toBe("turn");
  });

  it("in a tie, a full hand chooses after Continuar", () => {
    const held = next(roundEnd({ ana: full, bruno: [] }));
    const [pending] = held.pendingCards;
    expect(shown(held)).toEqual(["ana", "bruno"]);
    expect(publicView(held).lastPlaceCards?.[0]?.at).toEqual({
      kind: "pending",
      id: pending!.id,
    });
    expect(publicView(held).pendingCards).toEqual([]);
    expect(refuse(held, "ana")).toBe(held);

    const choosing = goOn(held);
    expect(choosing.phase.kind).toBe("roundEnd");
    expect(publicView(choosing).lastPlaceCards).toBeNull();
    expect(publicView(choosing).pendingCards).toMatchObject([
      { player: "ana" },
    ]);
    // Nothing to reveal again.
    expect(kinds(choosing)).toEqual(["lastPlaceClosed"]);
    expect(next(choosing)).toBe(choosing);

    const started = refuse(choosing, "ana", 90_000);
    expect(started.phase.kind).toBe("turn");
    expect(started.turnTimer?.endsAt).toBe(
      90_000 + turnMs + config.choiceWaitSeconds.refuse * 1000,
    );
  });

  it("two full hands in a tie choose one after the other, then the round starts once", () => {
    const choosing = goOn(next(roundEnd({ ana: full, bruno: full })));
    const one = refuse(choosing, "ana");
    expect(one.phase.kind).toBe("roundEnd");
    const started = refuse(one, "bruno");
    expect(started.phase.kind).toBe("turn");
    expect(started.roundNumber).toBe(2);
    expect(started.pauseReasons).toEqual([]);
  });
});

it("rare cards count down once across the hold", () => {
  const started = refuse(goOn(next(roundEnd({ ana: full, bruno: [] }))), "ana");
  expect(started.phase.kind).toBe("turn");
  expect(handOf(started, "dora")[0]?.roundsLeft).toBe(
    config.rareExpiryRounds - 1,
  );
});

describe("players who leave or join during the hold", () => {
  it("a shown player who leaves drops off, and the last one leaving starts the round", () => {
    const held = next(roundEnd({ ana: [], bruno: [] }));
    const one = leave(held, "ana");
    expect(one.phase.kind).toBe("roundEnd");
    expect(shown(one)).toEqual(["bruno"]);
    const none = leave(one, "bruno", 90_000);
    expect(none.phase.kind).toBe("turn");
    expect(none.roundNumber).toBe(2);
    expect(none.turnTimer?.endsAt).toBe(90_000 + turnMs);
    expect(none.heldBack).toEqual([]);
  });

  it("the last shown player leaving opens the shop", () => {
    const held = next(roundEnd({ ana: [] }, withShop));
    expect(leave(held, "ana").phase.kind).toBe("shop");
  });

  it("a player with no card shown leaving changes nothing", () => {
    const held = next(roundEnd({ ana: [] }));
    const after = leave(held, "carla");
    expect(after.phase.kind).toBe("roundEnd");
    expect(shown(after)).toEqual(["ana"]);
  });

  it("a tied full hand leaving during the hold doesn't start the round", () => {
    const held = next(roundEnd({ ana: full, bruno: [] }));
    const after = leave(held, "ana");
    expect(after.phase.kind).toBe("roundEnd");
    expect(shown(after)).toEqual(["bruno"]);
    expect(after.pauseReasons).toEqual([]);
    expect(goOn(after).phase.kind).toBe("turn");
  });

  it("a tied player with room leaving keeps the full hand's card shown", () => {
    const held = leave(next(roundEnd({ ana: full, bruno: [] })), "bruno");
    expect(shown(held)).toEqual(["ana"]);
    expect(publicView(held).pendingCards).toEqual([]);
    const choosing = goOn(held);
    expect(publicView(choosing).pendingCards).toHaveLength(1);
  });

  it("a player who joins during the hold plays the next round", () => {
    const held = next(roundEnd({ ana: [] }));
    const joined = act(held, { type: "playerJoins", name: "Eva" });
    expect(shown(joined)).toEqual(["ana"]);
    const started = goOn(joined);
    expect(started.phase.kind).toBe("turn");
    expect(started.players.at(-1)).toMatchObject({ name: "Eva", hand: [] });
  });
});

describe("pauses, card details and the end of the game", () => {
  it("Continuar works under the host's pause, and the round starts paused", () => {
    const started = goOn(pause(next(roundEnd({ ana: [] })), true));
    expect(started.phase.kind).toBe("turn");
    expect(started.pauseReasons).toEqual(["manual"]);
    expect(started.turnTimer).toMatchObject({
      endsAt: null,
      remainingMs: turnMs,
    });
  });

  it("under the host's pause, a tied full hand's choice waits for the resume", () => {
    const held = pause(next(roundEnd({ ana: full, bruno: [] })), true);
    const choosing = goOn(held);
    expect(publicView(choosing).lastPlaceCards).toBeNull();
    expect(refuse(choosing, "ana")).toBe(choosing);
    expect(refuse(pause(choosing, false), "ana").phase.kind).toBe("turn");
  });

  it("Continuar is refused while card details are open", () => {
    for (const hands of [{ ana: [] }, { ana: full, bruno: [] }]) {
      const held = next(roundEnd(hands));
      const { at, card } = publicView(held).lastPlaceCards![0]!;
      const open = act(held, { type: "openCardDetails", details: at });
      expect(publicView(open).cardDetails).toEqual({ at, owner: "ana", card });
      expect(goOn(open)).toBe(open);
      const closed = act(open, { type: "closeCardDetails" });
      expect(publicView(goOn(closed)).lastPlaceCards).toBeNull();
    }
  });

  it("ending the game during the hold clears it", () => {
    const held = next(roundEnd({ ana: full, bruno: [] }));
    const ended = act(held, { type: "endGame" });
    expect(ended.phase.kind).toBe("podium");
    expect(publicView(ended).lastPlaceCards).toBeNull();
    expect(ended.heldBack).toEqual([]);
    expect(ended.pauseReasons).toEqual([]);
  });

  it("the held cards don't tell which defense came", () => {
    // No defense in hand, so a tied player's card is always one.
    const held = next(roundEnd({ ana: full, bruno: [] }));
    for (const view of [publicView(held), hostView(held)]) {
      expect(view.lastPlaceCards?.map((c) => c.card)).toEqual([
        { faceDown: true },
        { faceDown: true },
      ]);
      const json = JSON.stringify(view);
      for (const id of defenses) expect(json).not.toContain(`"${id}"`);
    }
  });
});
