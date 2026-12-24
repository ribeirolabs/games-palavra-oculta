import { describe, expect, it } from "vitest";
import { makePlayer, makeState } from "../fixtures";
import { isDefense } from "./deck";
import { toHeldCard } from "./hand";
import { reduce } from "./reduce";
import { createRng, pick, randomInt } from "./rng";
import { startTimer } from "./timer";
import type {
  Action,
  ActionInput,
  ActiveEffect,
  CardId,
  GameState,
  HeldCard,
  PlayerId,
} from "./types";
import { hostView } from "./view";

// screens.md, Player away: an away player is never targeted, stolen from or
// deflected to. Real cards, through `reduce`. `away` is set by hand here.

const act = (state: GameState, action: ActionInput) =>
  reduce(state, { ...action, now: 2000, seed: 1 } as Action);

const up = (card: CardId): HeldCard => ({ ...toHeldCard(card), faceUp: true });

const setAway = (state: GameState, id: PlayerId, away = true): GameState => ({
  ...state,
  players: state.players.map((p) => (p.id === id ? { ...p, away } : p)),
});

interface Seat {
  hand?: HeldCard[];
  out?: boolean;
  away?: boolean;
}

/** Ana to play, 60 seconds on her turn. */
const table = (
  seats: Record<PlayerId, Seat>,
  effects: ActiveEffect[] = [],
): GameState =>
  startTimer(
    makeState({
      players: Object.entries(seats).map(([id, seat]) => makePlayer(id, seat)),
      effects,
      nextId: 100,
    }),
    "turnTimer",
    { kind: "turn", owner: "ana", durationMs: 60000 },
    0,
  );

const effect = (
  card: CardId,
  on: PlayerId,
  id = 1,
  spent = false,
): ActiveEffect => ({ id, card, from: "ana", on, sinceRound: 1, spent });

const attack = (state: GameState, card: CardId, target: PlayerId) =>
  act(act(state, { type: "playCard", player: "ana", card }), {
    type: "chooseTarget",
    target,
  });
const defend = (state: GameState, card: CardId) =>
  act(state, { type: "playDefense", card } as ActionInput);
const redirect = (state: GameState, target: PlayerId) =>
  act(state, { type: "chooseRedirectTarget", target });

const hit = (state: GameState) => {
  const event = state.events.find((e) => e.kind === "attackHit");
  return event && { from: event.attack.from, target: event.attack.target };
};

describe("away players and targets, edge cases", () => {
  it("a Deflect chain past an away deflector falls back on whoever sent it last", () => {
    let s = table({
      ana: { hand: [up("block"), toHeldCard("deflect")] },
      bruno: { hand: [toHeldCard("deflect")] },
      carla: { hand: [toHeldCard("deflect")] },
    });
    s = redirect(defend(attack(s, "block", "bruno"), "deflect"), "carla");
    s = redirect(defend(s, "deflect"), "ana");
    expect(s.phase.kind).toBe("reaction");
    // Bruno has no further part, so his absence leaves ana only carla.
    s = defend(setAway(s, "bruno"), "deflect");
    expect(s.phase).toEqual({ kind: "turn" });
    expect(hit(s)).toEqual({ from: "ana", target: "carla" });
  });

  it("an earlier deflector who is away doesn't stop a Reverse to the last one", () => {
    let s = table({
      ana: { hand: [up("block")] },
      bruno: { hand: [toHeldCard("deflect")] },
      carla: { hand: [toHeldCard("deflect")] },
      dora: { hand: [toHeldCard("reverse")] },
    });
    s = redirect(defend(attack(s, "block", "bruno"), "deflect"), "carla");
    s = redirect(defend(s, "deflect"), "dora");
    s = defend(setAway(s, "bruno"), "reverse");
    expect(hit(s)).toEqual({ from: "dora", target: "carla" });
  });

  it("a deflected Toll falls back on the attacker when the others are one out and one away", () => {
    const s = attack(
      table({
        ana: { hand: [up("toll")] },
        bruno: { hand: [toHeldCard("deflect")] },
        carla: { out: true },
        dora: { away: true },
      }),
      "toll",
      "bruno",
    );
    const next = defend(s, "deflect");
    expect(next.phase).toEqual({ kind: "turn" });
    expect(hit(next)).toEqual({ from: "bruno", target: "ana" });
  });

  it("a player who comes back still out can be blocked but not tolled", () => {
    const s = table({
      ana: { hand: [up("toll"), up("block")] },
      bruno: {},
      carla: { out: true, away: true },
    });
    const targets = (state: GameState, card: CardId) =>
      hostView(act(state, { type: "playCard", player: "ana", card })).targets;
    expect(targets(s, "toll")).toEqual(["bruno"]);
    expect(targets(s, "block")).toEqual(["bruno"]);
    const back = setAway(s, "carla", false);
    expect(targets(back, "toll")).toEqual(["bruno"]);
    expect(targets(back, "block")).toEqual(["bruno", "carla"]);
  });

  it("a Block can only be shielded or let through when everyone present has one and the last is away", () => {
    const s = attack(
      table(
        {
          ana: { hand: [up("block")] },
          bruno: {
            hand: ["deflect", "reverse", "shield"].map((c) =>
              toHeldCard(c as CardId),
            ),
          },
          carla: {},
          dora: { away: true },
        },
        // Ana just lost a turn to one, carla's still waits.
        [effect("block", "ana", 1, true), effect("block", "carla", 2)],
      ),
      "block",
      "bruno",
    );
    expect(hostView(s).playable).toEqual(["shield"]);
    expect(defend(s, "deflect")).toBe(s);
    expect(defend(s, "reverse")).toBe(s);
    expect(
      hostView(defend(setAway(s, "dora", false), "deflect")).targets,
    ).toEqual(["dora"]);
  });

  it("Pressure off the turn is offered only while someone present isn't under it", () => {
    const s = table(
      { ana: {}, bruno: { hand: [up("pressure")] }, carla: { away: true } },
      [effect("pressure", "ana", 1, true)],
    );
    expect(hostView(s).pressure).toEqual([]);
    expect(hostView(setAway(s, "carla", false)).pressure).toEqual(["bruno"]);
  });

  it("a deflected Card Steal goes back to the attacker when only an away player has other cards", () => {
    const s = attack(
      table({
        ana: { hand: [up("card-steal"), up("double"), up("x-ray")] },
        bruno: { hand: [toHeldCard("deflect")] },
        carla: {},
        dora: { hand: [up("curse"), toHeldCard("shield")], away: true },
      }),
      "card-steal",
      "bruno",
    );
    const next = defend(s, "deflect");
    expect(hit(next)).toEqual({ from: "bruno", target: "ana" });
    expect(next.phase.kind).toBe("choosingSteal");
  });

  it("in random games the listed targets are exactly the accepted ones, never away and never none", () => {
    const attacks: CardId[] = [
      "block",
      "toll",
      "pressure",
      "card-steal",
      "curse",
    ];
    const cards: CardId[] = [
      ...attacks,
      "double",
      "shield",
      "reverse",
      "deflect",
      "deflect",
      "capture",
    ];
    // Picks seen with someone away, so the walk can't pass by reaching none.
    const seen = { choosingTarget: 0, choosingRedirectTarget: 0 };

    for (let seed = 0; seed < 1500; seed++) {
      const rng = createRng(seed, "away-targets");
      const chance = (p: number) => rng() < p;
      const ids = ["ana", "bruno", "carla", "dora", "eva"].slice(
        0,
        3 + randomInt(rng, 3),
      );
      const seats = Object.fromEntries(
        ids.map((id, i) => {
          const hand: HeldCard[] = [];
          for (let n = randomInt(rng, 4); n > 0; n--) {
            const card = pick(rng, cards);
            if (isDefense(card))
              hand.push({ ...toHeldCard(card), faceUp: chance(0.3) });
            else if (!hand.some((h) => h.card === card)) hand.push(up(card));
          }
          // Ana and bruno are present, so two always are.
          return [
            id,
            { hand, out: i > 0 && chance(0.3), away: i > 1 && chance(0.4) },
          ];
        }),
      );
      const effects = ids.flatMap((id, i) =>
        (["block", "pressure"] as const).flatMap((card, j) =>
          chance(0.3) ? [effect(card, id, i * 2 + j + 1, chance(0.5))] : [],
        ),
      );
      let s = table(seats, effects);

      for (let step = 0; step < 15; step++) {
        const at = `seed ${seed}, step ${step}, ${s.phase.kind}`;
        const { phase } = s;
        const isAway = (id: PlayerId) =>
          s.players.find((p) => p.id === id)?.away === true;
        const view = hostView(s);
        /** What the pick would list once `card` left `player`'s hand. */
        const listed = (
          player: PlayerId,
          card: CardId,
          next: GameState["phase"],
        ) => {
          let gone = false;
          return hostView({
            ...s,
            phase: next,
            players: s.players.map((p) =>
              p.id !== player
                ? p
                : {
                    ...p,
                    hand: p.hand.filter(
                      (h) => gone || h.card !== card || !(gone = true),
                    ),
                  },
            ),
          }).targets;
        };

        if (
          phase.kind === "choosingTarget" ||
          phase.kind === "choosingRedirectTarget"
        ) {
          const type =
            phase.kind === "choosingTarget"
              ? "chooseTarget"
              : "chooseRedirectTarget";
          const accepted = ids.filter(
            (id) => act(s, { type, target: id }) !== s,
          );
          expect(view.targets, at).toEqual(accepted);
          expect(accepted, at).not.toEqual([]);
          expect(accepted.filter(isAway), at).toEqual([]);
          if (ids.some(isAway)) seen[phase.kind]++;
          s = act(s, { type, target: pick(rng, accepted) });
        } else if (phase.kind === "reaction") {
          const { attack: now } = phase;
          expect(isAway(now.target), at).toBe(false);
          // Someone not in this step, an earlier deflector included, comes or goes.
          const others = ids.filter(
            (id) => ![now.target, now.caster, "ana", "bruno"].includes(id),
          );
          if (others.length > 0 && chance(0.4)) {
            const id = pick(rng, others);
            s = setAway(s, id, !isAway(id));
          }
          const { playable } = hostView(s);
          const hand = s.players.find((p) => p.id === now.target)!.hand;
          for (const { card } of hand.filter((h) => isDefense(h.card))) {
            expect(playable.includes(card), `${at}, ${card}`).toBe(
              defend(s, card) !== s,
            );
            if (card !== "deflect" && card !== "reverse") continue;
            const to = listed(now.target, card, {
              kind: "choosingRedirectTarget",
              attack: now,
            });
            expect(playable.includes(card), `${at}, ${card}`).toBe(
              card === "deflect" ? to.length > 0 : to.includes(now.from),
            );
          }
          s =
            playable.length > 0 && chance(0.85)
              ? defend(s, pick(rng, playable))
              : act(s, { type: "letAttackThrough" });
        } else if (phase.kind === "turn") {
          const ana = s.players.find((p) => p.id === "ana")!;
          for (const { card } of ana.hand) {
            if (!attacks.includes(card)) continue;
            const to = listed("ana", card, {
              kind: "choosingTarget",
              play: { player: "ana", card },
            });
            expect(view.playable.includes(card), `${at}, ${card}`).toBe(
              to.length > 0,
            );
          }
          const plays = [
            ...view.playable.map((card) => ({ player: "ana", card })),
            // An away holder is sit-out-engine's to refuse.
            ...view.pressure
              .filter((id) => !isAway(id))
              .map((player) => ({ player, card: "pressure" as const })),
          ];
          if (plays.length === 0) break;
          s = act(s, { type: "playCard", ...pick(rng, plays) });
        } else break; // A Card Steal's own pick.
      }
    }
    expect(seen.choosingTarget).toBeGreaterThan(200);
    expect(seen.choosingRedirectTarget).toBeGreaterThan(50);
  });
});
