import { describe, expect, it } from "vitest";
import { cardWait, makePlayer, makeState, revealWait } from "../../fixtures";
import { restore } from "../../storage/history";
import { canPlayCard } from "../actions/playCard";
import { isDefense } from "../deck";
import { toHeldCard } from "../hand";
import { landAttack } from "../reaction";
import { redirectAttack } from "../redirect";
import { reduce } from "../reduce";
import { createRng, pick } from "../rng";
import { startTimer, timeLeft } from "../timer";
import type {
  Action,
  ActionInput,
  Attack,
  CardId,
  GameState,
  HeldCard,
  Player,
} from "../types";
import { hostView } from "../view";

const meta = { now: 1000, seed: 1 };
const up = (card: HeldCard["card"], roundsLeft: number | null = null) => ({
  card,
  faceUp: true,
  roundsLeft,
});

/** Ana, bruno and carla, ana to play. Ana holds Card Steal. */
function setup(
  hands: Partial<Record<string, HeldCard[]>> = {},
  extra: Partial<Record<string, Partial<Player>>> = {},
): GameState {
  const all: Record<string, HeldCard[]> = {
    ana: [up("card-steal")],
    bruno: [up("double"), up("x-ray")],
    carla: [up("curse"), up("block")],
    ...hands,
  };
  return startTimer(
    makeState({
      players: ["ana", "bruno", "carla"].map((id) =>
        makePlayer(id, { hand: all[id] ?? [], ...extra[id] }),
      ),
    }),
    "turnTimer",
    { kind: "turn", owner: "ana", durationMs: 60000 },
    0,
  );
}

const act = (state: GameState, ...actions: Action[]) =>
  actions.reduce((s, a) => reduce(s, { ...a, ...meta } as Action), state);
const a = (action: Record<string, unknown>) => action as unknown as Action;
const aim = (target: string) => [
  a({ type: "playCard", player: "ana", card: "card-steal" }),
  a({ type: "chooseTarget", target }),
];
const through = a({ type: "letAttackThrough" });
const steal = (from: string, card: HeldCard["card"]) =>
  a({ type: "chooseSteal", from, card });
const leaves = (player: string) => a({ type: "playerLeaves", player });

const hand = (state: GameState, id: string) =>
  state.players.find((p) => p.id === id)?.hand.map((h) => h.card);
const markers = (state: GameState) =>
  state.effects.filter((e) => e.card === "card-steal");
const holdsSteal = (state: GameState) =>
  state.players.filter((p) => p.hand.some((h) => h.card === "card-steal"));

const attack: Attack = {
  card: "card-steal",
  from: "ana",
  target: "bruno",
  chain: [],
};
const deflectedToCarla = redirectAttack(attack, "deflect", "carla");
const reversedToAna = redirectAttack(attack, "reverse", "ana");

describe("card-steal edge cases", () => {
  it("Card Steal can be played on a player whose only face-up card is another Card Steal", () => {
    // The played Card Steal leaves the hand, so the thief no longer has it.
    const state = setup({ bruno: [up("card-steal")], carla: [] });
    expect(canPlayCard(state, "ana", "card-steal")).toBe(true);
    const next = act(state, ...aim("bruno"));
    expect(hand(next, "ana")).toEqual(["card-steal"]);
    expect(hand(next, "bruno")).toEqual([]);
  });

  it("a revealed defense can be stolen even when the thief holds the same one face down", () => {
    const state = setup({
      ana: [up("card-steal"), toHeldCard("shield")],
      bruno: [up("shield"), up("double")],
    });
    const open = act(state, ...aim("bruno"), through);
    expect(open.phase.kind).toBe("choosingSteal");
    const next = act(open, steal("bruno", "shield"));
    expect(next.players[0]!.hand).toEqual([toHeldCard("shield"), up("shield")]);
  });

  it("a steal with nothing to take keeps the turn running", () => {
    const state = setup({ ana: [up("double")], bruno: [up("double")] });
    const next = landAttack(state, reversedToAna, meta);
    expect(next.phase).toEqual({ kind: "turn" });
    expect(next.turn?.player).toBe("ana");
    expect(next.pauseReasons).toEqual([]);
    expect(next.countdown).toBeNull();
    expect(markers(next)).toEqual([]);
    expect(next.players[0]!.hand).toEqual([up("double")]);
  });

  it("a hidden defense the thief doesn't hold is taken face up once let through", () => {
    const state = setup({ bruno: [toHeldCard("shield")] });
    const next = act(state, ...aim("bruno"), through);
    expect(next.players[0]!.hand).toEqual([up("shield")]);
    expect(hand(next, "bruno")).toEqual([]);
  });

  it("a stolen rare card keeps its rounds and arrives face up in a full hand", () => {
    const state = setup({
      ana: [up("card-steal"), up("double"), toHeldCard("shield")],
      bruno: [up("toll", 2), up("curse")],
    });
    const next = act(state, ...aim("bruno"), steal("bruno", "toll"));
    expect(next.players[0]!.hand).toEqual([
      up("double"),
      toHeldCard("shield"),
      up("toll", 2),
    ]);
    expect(next.pendingCards).toEqual([]);
  });

  it("Capture keeps the Card Steal and ends the steal", () => {
    const state = setup({ bruno: [up("double"), toHeldCard("capture")] });
    const next = act(
      state,
      ...aim("bruno"),
      a({ type: "playDefense", card: "capture" }),
    );
    expect(next.phase).toEqual({ kind: "turn" });
    expect(markers(next)).toEqual([]);
    expect(next.players[1]!.hand).toEqual([up("double"), up("card-steal")]);
    expect(hand(next, "ana")).toEqual([]);
  });

  it("Capture by a player already holding Card Steal discards it", () => {
    const state = setup({
      bruno: [up("card-steal"), toHeldCard("capture")],
    });
    const next = act(
      state,
      ...aim("bruno"),
      a({ type: "playDefense", card: "capture" }),
    );
    expect(next.phase).toEqual({ kind: "turn" });
    expect(hand(next, "bruno")).toEqual(["card-steal"]);
    expect(holdsSteal(next).map((p) => p.id)).toEqual(["bruno"]);
  });

  it("a deflected then reversed Card Steal lets the reverser rob the deflector", () => {
    const state = setup();
    const back = redirectAttack(deflectedToCarla, "reverse", "bruno");
    const open = landAttack(state, back, meta);
    expect(open.phase).toEqual({
      kind: "choosingSteal",
      play: { player: "carla", card: "card-steal" },
    });
    expect(markers(open)).toMatchObject([{ from: "carla", on: "bruno" }]);
    const next = act(open, steal("bruno", "double"));
    expect(hand(next, "carla")).toEqual(["curse", "block", "double"]);
    expect(next.turn?.player).toBe("ana");
  });

  it("a Card Steal reversed onto an empty-handed attacker is spent with nothing taken", () => {
    const next = landAttack(setup({ ana: [] }), reversedToAna, meta);
    expect(next.phase).toEqual({ kind: "turn" });
    expect(markers(next)).toEqual([]);
    expect(next.turn?.player).toBe("ana");
  });

  it("a deflect can't send Card Steal to a player the deflector can't rob", () => {
    const state = {
      ...setup({ carla: [up("double")] }),
      phase: { kind: "choosingRedirectTarget", attack },
    } as GameState;
    expect(
      act(state, a({ type: "chooseRedirectTarget", target: "carla" })),
    ).toBe(state);
  });

  it("an out player can be robbed", () => {
    const state = setup({}, { carla: { out: true } });
    const next = act(state, ...aim("carla"), steal("carla", "curse"));
    expect(hand(next, "ana")).toEqual(["curse"]);
  });

  it("the robbed player leaving after a deflect gives the Card Steal to the deflector", () => {
    const open = landAttack(setup({ ana: [] }), deflectedToCarla, meta);
    const next = act(open, leaves("carla"));
    expect(next.phase).toEqual({ kind: "turn" });
    expect(next.turn?.player).toBe("ana");
    expect(next.players.find((p) => p.id === "bruno")!.hand).toEqual([
      up("double"),
      up("x-ray"),
      up("card-steal"),
    ]);
    expect(markers(next)).toEqual([]);
  });

  it("the robbed turn player leaving after a reverse gives the Card Steal to the reverser", () => {
    // Owner decision 45: the steal ends and Card Steal goes back to the thief.
    const open = landAttack(
      setup({ ana: [up("extra-life"), up("curse")] }),
      reversedToAna,
      meta,
    );
    expect(open.phase.kind).toBe("choosingSteal");
    const next = act(open, leaves("ana"));
    expect(next.phase).toEqual({ kind: "turn" });
    expect(next.turn?.player).toBe("bruno");
    expect(hand(next, "bruno")).toEqual(["double", "x-ray", "card-steal"]);
  });

  it("the deflector leaving mid-choice discards the Card Steal and the turn goes on", () => {
    const open = landAttack(setup({ ana: [] }), deflectedToCarla, meta);
    const next = act(open, leaves("bruno"));
    expect(next.phase).toEqual({ kind: "turn" });
    expect(next.turn?.player).toBe("ana");
    expect(hand(next, "carla")).toEqual(["curse", "block"]);
    expect(holdsSteal(next)).toEqual([]);
    expect(markers(next)).toEqual([]);
  });

  it("the thief leaving mid-choice discards the Card Steal and passes the turn", () => {
    const open = act(setup(), ...aim("bruno"));
    const next = act(open, leaves("ana"));
    expect(next.phase).toEqual({ kind: "turn" });
    expect(next.turn?.player).toBe("bruno");
    expect(hand(next, "bruno")).toEqual(["double", "x-ray"]);
    expect(holdsSteal(next)).toEqual([]);
    expect(markers(next)).toEqual([]);
  });

  it("a host pause holds the card choice until it is lifted", () => {
    const open = act(
      act(setup(), ...aim("bruno")),
      a({ type: "setPause", reason: "manual", paused: true }),
    );
    expect(act(open, steal("bruno", "double"))).toBe(open);
    const resumed = act(
      open,
      a({ type: "setPause", reason: "manual", paused: false }),
      steal("bruno", "double"),
    );
    expect(hand(resumed, "ana")).toEqual(["double"]);
  });

  it("open card details hold the card choice until closed", () => {
    const open = act(
      act(setup(), ...aim("bruno")),
      a({ type: "openCardDetails", details: { owner: "bruno", index: 0 } }),
    );
    expect(open.cardDetails).not.toBeNull();
    expect(act(open, steal("bruno", "double"))).toBe(open);
    const closed = act(
      open,
      a({ type: "closeCardDetails" }),
      steal("bruno", "double"),
    );
    expect(hand(closed, "ana")).toEqual(["double"]);
    expect(closed.pauseReasons).toEqual([]);
  });

  it("the same steal replayed gives the same game", () => {
    const state = setup({ bruno: [up("double"), toHeldCard("capture")] });
    const run = () =>
      act(state, ...aim("bruno"), through, steal("bruno", "capture"));
    expect(run()).toEqual(run());
    expect(hand(run(), "ana")).toEqual(["capture"]);
  });
});

describe("card-steal with nothing to choose", () => {
  const down = toHeldCard;
  const at = (state: GameState, ...steps: [number, ActionInput][]) =>
    steps.reduce((s, [now, input]) => {
      const next = reduce(s, { ...input, now, seed: 1 });
      expect(next, `${input.type} at ${now} was refused`).not.toBe(s);
      return next;
    }, state);
  const play: ActionInput = {
    type: "playCard",
    player: "ana",
    card: "card-steal",
  };
  const target = (id: string): ActionInput => ({
    type: "chooseTarget",
    target: id,
  });
  const reverse: ActionInput = { type: "playDefense", card: "reverse" };
  const deflect: ActionInput = { type: "playDefense", card: "deflect" };
  const redirect = (id: string): ActionInput => ({
    type: "chooseRedirectTarget",
    target: id,
  });

  it("a reversed steal with no pick tells the Reverse, the hit and then the card, taken from the attacker", () => {
    const next = at(
      setup({
        ana: [up("card-steal"), up("toll", 2)],
        bruno: [down("reverse")],
      }),
      [1000, play],
      [2000, target("bruno")],
      [3000, reverse],
    );
    expect(next.events).toMatchObject([
      { kind: "attackRedirected", attack: { from: "ana", target: "bruno" } },
      { kind: "attackHit", attack: { from: "bruno", target: "ana" } },
      {
        kind: "cardEarned",
        player: "bruno",
        from: "ana",
        card: "toll",
        source: "steal",
      },
    ]);
    const ids = next.events.map((e) => e.id);
    expect(ids).toEqual([...new Set(ids)].sort((x, y) => x - y));
    expect(next.nextId).toBeGreaterThan(ids.at(-1)!);
  });

  it("a full hand takes the copy of a defense it holds with no pick when the other card is one it has", () => {
    const next = at(
      setup({
        ana: [down("shield"), up("card-steal"), up("double")],
        bruno: [up("double"), down("shield")],
      }),
      [1000, play],
      [2000, target("bruno")],
      [3000, { type: "letAttackThrough" }],
    );
    expect(next.phase).toEqual({ kind: "turn" });
    expect(next.players[0]!.hand).toEqual([
      down("shield"),
      up("double"),
      up("shield"),
    ]);
    expect(next.players[1]!.hand).toEqual([up("double")]);
    expect(next.pendingCards).toEqual([]);
  });

  it("a Reverse after a Deflect takes the deflector's only card, not the attacker's", () => {
    const next = at(
      setup({
        ana: [up("card-steal"), up("curse")],
        bruno: [down("deflect"), up("double")],
        carla: [down("reverse")],
      }),
      [1000, play],
      [2000, target("bruno")],
      [3000, deflect],
      [4000, redirect("carla")],
      [5000, reverse],
    );
    expect(next.phase).toEqual({ kind: "turn" });
    expect(["ana", "bruno", "carla"].map((id) => hand(next, id))).toEqual([
      ["curse"],
      [],
      ["double"],
    ]);
    // 2 s of ana's turn went by before the first countdown.
    expect(next.turnTimer).toMatchObject({
      owner: "ana",
      endsAt: 63000 + cardWait("reversed", "hit", "stolen"),
    });
  });

  it.each(["playerLeaves", "playerAway"] as const)(
    "a %s that leaves Deflect only the attacker takes her only card, and the turn waits for the menu",
    (type) => {
      const next = at(
        setup({
          ana: [up("card-steal"), up("x-ray")],
          bruno: [down("deflect")],
          carla: [up("curse")],
        }),
        [1000, play],
        [2000, target("bruno")],
        [3000, deflect],
        [4000, { type: "setPause", reason: "menu", paused: true }],
        [5000, { type, player: "carla" }],
      );
      expect(next.phase).toEqual({ kind: "turn" });
      expect(hand(next, "ana")).toEqual([]);
      expect(hand(next, "bruno")).toEqual(["x-ray"]);
      expect(next.pauseReasons).toEqual(["menu"]);
      expect(next.turnTimer).toMatchObject({
        endsAt: null,
        remainingMs: 58000,
      });
      const resumed = at(next, [
        9000,
        { type: "setPause", reason: "menu", paused: false },
      ]);
      expect(resumed.turnTimer?.endsAt).toBe(9000 + 58000);
    },
  );

  it("undoing a Reverse that took a card with no pick reopens its countdown with both cards back", () => {
    const countdown = at(
      setup({
        ana: [up("card-steal"), up("curse")],
        bruno: [down("reverse")],
      }),
      [1000, play],
      [2000, target("bruno")],
    );
    const answered = 4000 + revealWait();
    const taken = at(countdown, [answered, reverse]);
    expect(hand(taken, "bruno")).toEqual(["curse"]);
    const undone = restore({ state: countdown, at: answered }, taken, 10000);
    expect(undone.phase).toEqual(countdown.phase);
    expect(undone.players).toEqual(countdown.players);
    expect(undone.countdown?.endsAt).toBe(10000 + 3000);
    expect(undone.turnTimer?.endsAt).toBeNull();
    expect(at(undone, [11000, reverse]).players).toEqual(taken.players);
  });

  it("a reversed steal takes the one card held beside a waiting Double and All or Nothing, which both stay", () => {
    const waiting = at(
      setup(
        {
          ana: [up("double"), up("all-or-nothing", 2), up("curse")],
          bruno: [down("reverse")],
        },
        { ana: { score: 2, roundPoints: 2 } },
      ),
      [500, { type: "playCard", player: "ana", card: "double" }],
      [600, { type: "playCard", player: "ana", card: "all-or-nothing" }],
    );
    // Both played cards left room for a Card Steal earned later in the turn.
    waiting.players[0]!.hand.push(up("card-steal"));
    const next = at(
      waiting,
      [1000, play],
      [2000, target("bruno")],
      [3000, reverse],
    );
    expect(hand(next, "ana")).toEqual([]);
    expect(hand(next, "bruno")).toEqual(["curse"]);
    const [before, after] = [waiting, next].map((s) => hostView(s).players[0]!);
    expect(after!.waitingDouble).not.toBeNull();
    expect(after!.waitingAllOrNothing).not.toBeNull();
    expect(after).toMatchObject({
      waitingDouble: before!.waitingDouble,
      waitingAllOrNothing: before!.waitingAllOrNothing,
    });
  });

  it("in random chains the pick opens only between different cards, and a lone one moves at once with the turn's time kept", () => {
    const deck: CardId[] = [
      ...(["reverse", "reverse", "deflect", "deflect"] as const),
      ...(["shield", "capture", "double", "curse", "toll", "x-ray"] as const),
    ];
    const seen = { taken: 0, picked: 0, redirected: 0 };
    for (let seed = 1; seed <= 3000; seed++) {
      const rng = createRng(seed, "steal-chains");
      const ids = ["ana", "bruno", "carla", "dora"].slice(0, 2 + (seed % 3));
      const deal = (first: HeldCard[]) => {
        const cards = [...first];
        while (cards.length < 3 && rng() < 0.7) {
          const card = pick(rng, deck);
          if (isDefense(card) || !cards.some((h) => h.card === card))
            cards.push({
              ...down(card),
              faceUp: !isDefense(card) || rng() < 0.4,
            });
        }
        return cards;
      };
      let state = startTimer(
        makeState({
          players: ids.map((id) =>
            makePlayer(id, {
              hand: deal(id === "ana" ? [up("card-steal")] : []),
            }),
          ),
        }),
        "turnTimer",
        { kind: "turn", owner: "ana", durationMs: 60000 },
        0,
      );
      let now = 0;
      let input: ActionInput = play;
      for (let i = 0; i < 20; i++) {
        now += Math.floor(rng() * 3000);
        const before = state;
        state = reduce(before, { ...input, now, seed: 1 });
        const story = `game ${seed}, step ${i}: ${JSON.stringify(input)}`;
        for (const p of state.players) {
          const plain = p.hand.filter((h) => !isDefense(h.card));
          expect(p.hand.length, story).toBeLessThanOrEqual(3);
          expect(new Set(plain.map((h) => h.card)).size, story).toBe(
            plain.length,
          );
        }
        const hit = state.events.find((e) => e.kind === "attackHit");
        if (hit?.kind === "attackHit") {
          const { from, target: victim, chain } = hit.attack;
          const handIn = (s: GameState, id: string) =>
            s.players.find((p) => p.id === id)!.hand;
          // The scope's rule, worked out from the hands before the action.
          const own = [...handIn(before, from)];
          if (input.type === "playDefense") {
            const { card } = input;
            own.splice(
              own.findIndex((h) => h.card === card),
              1,
            );
          }
          const robbed = handIn(before, victim).map((h) => ({
            ...h,
            faceUp: true,
          }));
          const free = robbed.filter(
            (h) => isDefense(h.card) || !own.some((o) => o.card === h.card),
          );
          const kinds = new Set(free.map((h) => h.card)).size;
          const earned = state.events.filter((e) => e.kind === "cardEarned");
          if (kinds === 1) {
            seen.taken++;
            const stolen = free[0]!;
            expect(state.phase, story).toEqual({ kind: "turn" });
            expect(handIn(state, from), story).toEqual([...own, stolen]);
            expect(handIn(state, victim), story).toEqual(
              robbed.filter((_, j) => j !== robbed.indexOf(stolen)),
            );
            expect(earned, story).toMatchObject([
              { player: from, from: victim, card: stolen.card },
            ]);
            expect(state.events.at(-1), story).toBe(earned[0]);
            expect(state.events.at(-2), story).toBe(hit);
          } else {
            if (kinds > 1) seen.picked++;
            expect(state.phase.kind, story).toBe(
              kinds > 1 ? "choosingSteal" : "turn",
            );
            expect(handIn(state, from), story).toEqual(own);
            expect(handIn(state, victim), story).toEqual(robbed);
            expect(earned, story).toEqual([]);
          }
          expect(markers(state), story).toHaveLength(kinds > 1 ? 1 : 0);
          expect(hostView(state).cancelWindow === null, story).toBe(kinds < 2);
          expect(state.countdown, story).toBeNull();
          expect(state.pauseReasons, story).toEqual([]);
          expect(state.turn?.player, story).toBe("ana");
          expect(timeLeft(state.turnTimer!, now), story).toBe(
            timeLeft(before.turnTimer!, now),
          );
          if (chain.length > 0) seen.redirected++;
          break;
        }
        const { phase } = state;
        if (phase.kind === "turn") break;
        const { targets, playable } = hostView(state);
        if (phase.kind !== "choosingTarget" && rng() < 0.15)
          input = {
            type: rng() < 0.5 ? "playerLeaves" : "playerAway",
            player: pick(rng, state.players).id,
          };
        else if (phase.kind === "choosingTarget")
          input = target(pick(rng, targets));
        else if (phase.kind === "choosingRedirectTarget")
          input = redirect(pick(rng, targets));
        else
          input =
            playable.length > 0 && rng() < 0.7
              ? ({
                  type: "playDefense",
                  card: pick(rng, playable),
                } as ActionInput)
              : { type: "letAttackThrough" };
      }
    }
    // The games reach what they are here for.
    for (const [name, count] of Object.entries(seen))
      expect(count, name).toBeGreaterThan(100);
  }, 30_000);
});
