import { describe, expect, it } from "vitest";
import {
  cardWait,
  makePlayer,
  makeRound,
  makeState,
  sampleSettings,
} from "../fixtures";
// The real undo, so a card taken back and played again is what the host gets.
import { followUp, noHistory, restore } from "../storage/history";
import { toHeldCard } from "./hand";
import { reduce } from "./reduce";
import { createRng, pick, type Rng } from "./rng";
import { startTimer, timeLeft } from "./timer";
import type {
  ActionInput,
  CardId,
  DefenseCardId,
  GameState,
  HeldCard,
  Letter,
  PauseReason,
  PlayerId,
} from "./types";
import { hostView, publicView } from "./view";

// cards.md, Choosing a target: Cancelar works for 5 seconds of the turn timer
// after the play, or after a Card Steal's defense countdown. Unusual sequences,
// through `reduce` only.

const up = (card: CardId): HeldCard => ({ ...toHeldCard(card), faceUp: true });

/** Ana's turn, 60 seconds long, started at 0. */
function game(
  hands: Partial<Record<PlayerId, CardId[]>> = {},
  extra: Partial<GameState> = {},
): GameState {
  const all: Partial<Record<PlayerId, CardId[]>> = {
    bruno: ["double", "x-ray"],
    carla: ["curse", "x-ray"],
    ...hands,
  };
  const ids = ["ana", "bruno", "carla", ...("dora" in hands ? ["dora"] : [])];
  return startTimer(
    makeState({
      players: ids.map((id) =>
        makePlayer(id, { hand: (all[id] ?? []).map(up) }),
      ),
      ...extra,
    }),
    "turnTimer",
    { kind: "turn", owner: "ana", durationMs: 60000 },
    0,
  );
}

/** Runs each action at its own time, and fails when the game refuses one. */
const run = (state: GameState, ...steps: [number, ActionInput][]) =>
  steps.reduce((s, [now, a]) => {
    const next = reduce(s, { ...a, now, seed: 1 });
    expect(next, `${JSON.stringify(a)} at ${now} was refused`).not.toBe(s);
    return next;
  }, state);
/** The state after an action the game must refuse. */
const refused = (state: GameState, now: number, a: ActionInput) => {
  expect(reduce(state, { ...a, now, seed: 1 })).toBe(state);
};

const play = (card: CardId, player: PlayerId = "ana"): ActionInput => ({
  type: "playCard",
  player,
  card,
});
const target = (id: PlayerId): ActionInput => ({
  type: "chooseTarget",
  target: id,
});
const defend = (card: DefenseCardId): ActionInput => ({
  type: "playDefense",
  card,
});
const redirect = (id: PlayerId): ActionInput => ({
  type: "chooseRedirectTarget",
  target: id,
});
const steal = (from: PlayerId, card: CardId): ActionInput => ({
  type: "chooseSteal",
  from,
  card,
});
const position = (at: number): ActionInput => ({
  type: "choosePosition",
  position: at,
});
const call = (letter: Letter): ActionInput => ({ type: "callLetter", letter });
const leave = (player: PlayerId): ActionInput => ({
  type: "playerLeaves",
  player,
});
const hold = (reason: PauseReason): ActionInput => ({
  type: "setPause",
  reason,
  paused: true,
});
const free = (reason: PauseReason): ActionInput => ({
  type: "setPause",
  reason,
  paused: false,
});
const through: ActionInput = { type: "letAttackThrough" };
const details: ActionInput = {
  type: "openCardDetails",
  details: { kind: "attack" },
};
const closeDetails: ActionInput = { type: "closeCardDetails" };

const shown = (state: GameState) => publicView(state).cancelWindow;
/** Milliseconds Cancelar still works for at `now`, or `null` with no window. */
const left = (state: GameState, now: number) => {
  const timer = shown(state);
  return timer && timeLeft(timer, now);
};
const turnLeft = (state: GameState, now: number) =>
  timeLeft(state.turnTimer!, now);
const thief = (state: GameState) =>
  state.phase.kind === "choosingSteal" ? state.phase.play.player : null;

describe("the cancel window of a chained Card Steal", () => {
  it("a Reverse after a Deflect gives the new thief a fresh 5 seconds, however long the chain took", () => {
    const state = run(
      game({
        ana: ["card-steal"],
        bruno: ["deflect", "double", "x-ray"],
        carla: ["reverse"],
      }),
      [1000, play("card-steal")],
      // 4 of the first 5 seconds are gone.
      [5000, target("bruno")],
      [15000, defend("deflect")],
      [40000, redirect("carla")],
      [48000, defend("reverse")],
    );
    expect(thief(state)).toBe("carla");
    expect(left(state, 48000)).toBe(5000);
    expect(left(state, 52000 + cardWait("reversed", "hit"))).toBe(1000);
    expect(left(state, 53000 + cardWait("reversed", "hit"))).toBe(0);
    // The chain cost Ana nothing but the 5 seconds before it.
    expect(turnLeft(state, 48000)).toBe(55000);
  });

  it("a second Deflect on the same Card Steal starts the 5 seconds only when it lands", () => {
    const once = run(
      game({
        ana: ["card-steal", "toll", "x-ray"],
        bruno: ["deflect", "double"],
        carla: ["deflect"],
      }),
      [1000, play("card-steal")],
      [2000, target("bruno")],
      [3000, defend("deflect")],
      [4000, redirect("carla")],
    );
    expect(shown(once)).toBeNull();
    const twice = run(once, [6000, defend("deflect")]);
    expect(shown(twice)).toBeNull();
    const landed = run(twice, [30000, redirect("ana")]);
    expect(thief(landed)).toBe("carla");
    expect(left(landed, 30000)).toBe(5000);
  });

  it("a leave that sends a Deflect back to the attacker opens a fresh window, stopped while the menu is open", () => {
    const open = run(
      game({ ana: ["card-steal", "toll", "x-ray"], bruno: ["deflect"] }),
      [1000, play("card-steal")],
      [5000, target("bruno")],
      [6000, defend("deflect")],
      [7000, hold("menu")],
      [9000, leave("carla")],
    );
    expect(thief(open)).toBe("bruno");
    expect(shown(open)).toMatchObject({ endsAt: null, remainingMs: 5000 });
    const back = run(open, [30000, free("menu")]);
    expect(left(back, 30000)).toBe(5000);
    expect(left(back, 33000)).toBe(2000);
  });

  it("a target picked after the window closed doesn't open it again when nobody can defend", () => {
    const state = run(
      game({ ana: ["card-steal"] }),
      [1000, play("card-steal")],
      [9000, target("bruno")],
    );
    expect(thief(state)).toBe("ana");
    expect(left(state, 9000)).toBe(0);
    // The pick must still be finished.
    expect(run(state, [12000, steal("bruno", "double")]).phase.kind).toBe(
      "turn",
    );
  });

  it("a target picked after the window closed gets a new one when they could defend", () => {
    const state = run(
      game({ ana: ["card-steal"], bruno: ["shield", "double"] }),
      [1000, play("card-steal")],
      [9000, target("bruno")],
      [30000, through],
    );
    expect(left(state, 30000)).toBe(5000);
    expect(left(state, 34000 + cardWait("letThrough"))).toBe(1000);
  });

  it("the fresh window ends with the turn timer when less than 5 seconds are left", () => {
    const state = run(
      game({ ana: ["card-steal"], bruno: ["shield", "double"] }),
      [56000, play("card-steal")],
      [58000, target("bruno")],
      [70000, through],
    );
    expect(left(state, 70000)).toBe(2000);
    expect(left(state, 72000 + cardWait("letThrough"))).toBe(0);
    expect(shown(state)?.endsAt).toBe(state.turnTimer?.endsAt);
  });

  it("a steal pick that opens with the turn timer at zero has a closed window", () => {
    const state = run(
      game({ ana: ["card-steal"], bruno: ["shield", "double"] }),
      [57000, play("card-steal")],
      [63000, target("bruno")],
      [70000, through],
    );
    expect(left(state, 70000)).toBe(0);
    expect(run(state, [71000, steal("bruno", "shield")]).phase.kind).toBe(
      "turn",
    );
  });

  it("a refused steal doesn't restart the window", () => {
    const state = run(
      game({ ana: ["card-steal"], bruno: ["shield", "double"] }),
      [1000, play("card-steal")],
      [2000, target("bruno")],
      [3000, through],
    );
    refused(state, 5000, steal("carla", "curse"));
    expect(left(state, 5000)).toBe(5000);
  });

  it("a stolen Card Steal played at once gets its own 5 seconds", () => {
    const state = run(
      game({ ana: ["card-steal"], bruno: ["card-steal", "double"] }),
      [1000, play("card-steal")],
      [5000, target("bruno")],
      [7000, steal("bruno", "card-steal")],
      [8000, play("card-steal")],
    );
    expect(state.phase.kind).toBe("choosingTarget");
    expect(left(state, 8000)).toBe(5000);
    const next = run(state, [10000, target("carla")]);
    expect(left(next, 10000)).toBe(3000);
  });
});

describe("the cancel window when a player leaves", () => {
  /** Ana's Card Steal, deflected by Bruno to Carla: Bruno picks from 5000 on. */
  const brunoPicks = () =>
    run(
      game({
        ana: ["card-steal"],
        bruno: ["deflect", "block"],
        dora: ["toll"],
      }),
      [1000, play("card-steal")],
      [2000, target("bruno")],
      [3000, defend("deflect")],
      [5000, redirect("carla")],
    );

  it("goes on for the new thief when someone outside the steal leaves", () => {
    const state = run(brunoPicks(), [7000, leave("dora")]);
    expect(thief(state)).toBe("bruno");
    expect(left(state, 7000)).toBe(3000 + cardWait("hit"));
  });

  it.each(["ana", "bruno", "carla"])(
    "is gone when %s, part of the steal, leaves",
    (id) => {
      const state = run(brunoPicks(), [7000, leave(id)]);
      expect(state.phase.kind).toBe("turn");
      expect(shown(state)).toBeNull();
    },
  );

  it("starts from the next player's own time when the turn player leaves mid-steal", () => {
    const state = run(
      brunoPicks(),
      [7000, leave("ana")],
      [10000, play("block", "bruno")],
    );
    expect(state.turn?.player).toBe("bruno");
    expect(turnLeft(state, 10000)).toBe(57000);
    expect(left(state, 10000)).toBe(5000);
    expect(left(state, 14000)).toBe(1000);
  });
});

describe("the cancel window and turn time that changes", () => {
  it("a Pressure on the turn player between two cards ends the next window with their 5 seconds", () => {
    const state = run(
      game({ ana: ["x-ray", "block"], bruno: ["pressure"] }),
      [1000, play("x-ray")],
      [2000, position(0)],
      [3000, play("pressure", "bruno")],
      [20000, target("ana")],
      [22000, play("block")],
    );
    expect(left(state, 22000)).toBe(3000 + cardWait("hit"));
    expect(left(state, 25000 + cardWait("hit"))).toBe(0);
    expect(turnLeft(state, 25000 + cardWait("hit"))).toBe(0);
  });

  it("a card played while Pressure's scene still covers the word waits with the turn timer", () => {
    const state = run(
      game({ ana: ["block", "shield"], bruno: ["pressure"] }),
      [1000, play("pressure", "bruno")],
      [2000, target("ana")],
      // The scene plays until 13790, and the new card ends its wait.
      [10000, through],
      [11000, play("block")],
    );
    expect(left(state, 11000)).toBe(5000);
    expect(left(state, 12900)).toBe(3100);
    expect(left(state, 14900)).toBe(1100);
    expect(left(state, 16000)).toBe(0);
    for (const now of [11000, 12900, 14900, 16000])
      expect(left(state, now)).toBe(turnLeft(state, now));
  });

  it("a player who starts the turn under Pressure can cancel for the time they have", () => {
    const state = run(
      game({ ana: ["pressure"], bruno: ["block"] }),
      [1000, play("pressure")],
      [2000, target("bruno")],
      [61000 + cardWait("hit"), { type: "passTurn" }],
      [62000 + cardWait("hit"), play("block", "bruno")],
    );
    expect(left(state, 62000 + cardWait("hit"))).toBe(4000);
    expect(left(state, 66000 + cardWait("hit"))).toBe(0);
  });

  it("Pressure can't cut a window short, nor a letter stretch it: both wait for the pick", () => {
    const state = run(game({ ana: ["block"], bruno: ["pressure"] }), [
      1000,
      play("block"),
    ]);
    refused(state, 2000, play("pressure", "bruno"));
    refused(state, 2000, call("A"));
    expect(left(state, 2000)).toBe(4000);
  });

  it("the card after a Pressure of your own has a window again", () => {
    const state = run(
      game({ ana: ["pressure", "block"] }),
      [1000, play("pressure")],
      [30000, target("bruno")],
      [31000, play("block")],
    );
    expect(turnLeft(state, 31000)).toBe(58000 + cardWait("hit"));
    expect(left(state, 31000)).toBe(5000);
  });

  it("the seconds a letter gives back between two cards don't change the second window", () => {
    const state = run(
      game({ ana: ["x-ray", "block"] }),
      [20000, play("x-ray")],
      [27000, position(0)],
      // 33 seconds left, plus 10.
      [27000, call("A")],
      [28000, play("block")],
    );
    expect(turnLeft(state, 28000)).toBe(42000);
    expect(left(state, 28000)).toBe(5000);
    expect(left(state, 32000)).toBe(1000);
  });

  it("a card played with the turn timer already at zero has a closed window, also after a pause", () => {
    const state = run(game({ ana: ["block"] }), [70000, play("block")]);
    expect(left(state, 70000)).toBe(0);
    const resumed = run(
      state,
      [71000, hold("manual")],
      [90000, free("manual")],
    );
    expect(left(resumed, 90000)).toBe(0);
    // Pick finished, then the host passes the turn.
    const next = run(
      resumed,
      [91000, target("carla")],
      [92000, { type: "passTurn" }],
    );
    expect(next.turn).toEqual({ player: "bruno" });
  });
});

describe("the cancel window under overlapping pauses", () => {
  const played = () => run(game({ ana: ["block"] }), [1000, play("block")]);

  it("runs again only when the last of the pause, the menu and the peek ends", () => {
    let state = run(played(), [2000, hold("manual")]);
    const steps: [number, ActionInput][] = [
      [3000, hold("menu")],
      [4000, free("manual")],
      [5000, hold("peek")],
      [6000, free("menu")],
    ];
    for (const step of steps) {
      state = run(state, step);
      expect(shown(state)).toMatchObject({ endsAt: null, remainingMs: 4000 });
    }
    state = run(state, [10000, free("peek")]);
    expect(left(state, 10000)).toBe(4000);
    expect(left(state, 14000)).toBe(0);
  });

  it("stays stopped when the card's details close under the menu", () => {
    const state = run(
      played(),
      [2000, details],
      [3000, hold("menu")],
      [8000, closeDetails],
    );
    expect(left(state, 9000)).toBe(4000);
    expect(left(run(state, [10000, free("menu")]), 11000)).toBe(3000);
  });

  it("adds up the time between many short pauses", () => {
    // One second runs before each pause, which lasts ten.
    let state = played();
    for (let i = 0; i < 4; i++) {
      const at = 2000 + i * 11000;
      state = run(state, [at, hold("manual")], [at + 10000, free("manual")]);
    }
    expect(left(state, 45000)).toBe(1000);
    expect(left(state, 46000)).toBe(0);
  });

  it("a card kept waiting by a full-hand choice gets its whole window once the choice is made", () => {
    const base = game({ ana: ["block", "x-ray", "toll"] });
    const waiting = run(
      {
        ...base,
        players: base.players.map((p) =>
          p.id === "ana" ? { ...p, streak: 2 } : p,
        ),
      },
      [10000, call("A")],
    );
    expect(waiting.pendingCards).toHaveLength(1);
    refused(waiting, 20000, play("block"));
    const state = run(
      waiting,
      [
        30000,
        {
          type: "resolveIncomingCard",
          pending: waiting.pendingCards[0]!.id,
          discard: "new",
        },
      ],
      [31000, play("block")],
    );
    expect(left(state, 31000)).toBe(5000);
  });
});

describe("the cancel window after an undo", () => {
  it.each([
    ["within the window", 4000],
    ["after it closed", 20000],
  ])("a card taken back %s and played again has 5 new seconds", (_, at) => {
    const before = game({ ana: ["block"] });
    const picking = run(before, [1000, play("block")]);
    const undone = restore({ state: before, at: 1000 }, picking, at);
    expect(shown(undone)).toBeNull();
    // "The turn timer gets back the seconds spent picking."
    expect(turnLeft(undone, at)).toBe(59000);
    const again = run(undone, [at + 2000, play("block")]);
    expect(turnLeft(again, at + 2000)).toBe(57000);
    expect(left(again, at + 2000)).toBe(5000);
  });

  it("an undo under the host's pause keeps the game paused, and the next play starts at 5 seconds", () => {
    const before = game({ ana: ["block"] });
    const paused = run(before, [1000, play("block")], [3000, hold("manual")]);
    const undone = restore({ state: before, at: 1000 }, paused, 9000);
    refused(undone, 10000, play("block"));
    const again = run(undone, [20000, free("manual")], [20000, play("block")]);
    expect(left(again, 20000)).toBe(5000);
    expect(left(again, 22000)).toBe(3000);
  });

  it("cancelling a steal pick goes back to the countdown, and letting it through again starts 5 new seconds", () => {
    const countdown = run(
      game({ ana: ["card-steal"], bruno: ["shield", "double"] }),
      [1000, play("card-steal")],
      [4000, target("bruno")],
    );
    const picking = run(countdown, [6000, through]);
    const undone = restore({ state: countdown, at: 6000 }, picking, 10000);
    expect(undone.phase.kind).toBe("reaction");
    expect(shown(undone)).toBeNull();
    const again = run(undone, [12000, through]);
    expect(left(again, 12000)).toBe(5000);
    expect(turnLeft(again, 12000)).toBe(56000);
  });

  it("undoing a leave during the pick brings back the window with the time it had", () => {
    const picking = run(game({ ana: ["block"] }), [1000, play("block")]);
    const gone = run(picking, [3000, leave("ana")]);
    expect(shown(gone)).toBeNull();
    const undone = restore({ state: picking, at: 3000 }, gone, 30000);
    expect(left(undone, 30000)).toBe(3000);
    expect(left(undone, 32000)).toBe(1000);
  });
});

describe("the cancel window when the round or the game ends", () => {
  it("is gone when the X-Ray it belongs to completes the word", () => {
    const round = makeRound({ revealed: [1, 2, 4, 5, 7, 8, 9, 10, 11, 12] });
    const picking = run(game({ ana: ["x-ray"] }, { round }), [
      1000,
      play("x-ray"),
    ]);
    expect(left(picking, 1000)).toBe(5000);
    const ended = run(picking, [2000, position(0)]);
    expect(ended.phase.kind).toBe("roundEnd");
    expect(shown(ended)).toBeNull();
  });

  it("is gone when the host ends the game during a pick, and Play Again starts without one", () => {
    const over = run(
      game({ ana: ["block"] }),
      [1000, play("block")],
      [2000, { type: "endGame" }],
    );
    expect(shown(over)).toBeNull();
    const again = run(over, [3000, { type: "playAgain" }]);
    expect(shown(again)).toBeNull();
    expect(again.turn?.cancelFromMs ?? null).toBeNull();
  });
});

// Random games against a second count of the window: every interval's turn time
// is added up while a pick is open, never read from `cancelFromMs`.
describe("random games of picks, chains, pauses and undo", () => {
  const cards: CardId[] = [
    "card-steal",
    "card-steal",
    "block",
    "x-ray",
    "banned-letter",
    "pressure",
    "shield",
    "reverse",
    "deflect",
    "capture",
    "double",
    "curse",
    "second-chance",
  ];
  const letters = [..."ABCDEGIJOPQRSTUV"] as Letter[];
  const holds: PauseReason[] = ["manual", "menu", "peek"];

  function move(s: GameState, rng: Rng): ActionInput {
    const view = hostView(s);
    const roll = rng();
    const held = s.pauseReasons.find((r) => holds.includes(r));
    if (held && roll < 0.6) return free(held);
    if (s.cardDetails && roll < 0.6) return closeDetails;
    if (roll < 0.12) return hold(pick(rng, holds));
    if (roll < 0.17) return details;
    if (roll < 0.19) return leave(pick(rng, s.players).id);
    const { phase } = s;
    switch (phase.kind) {
      case "choosingTarget":
        return target(pick(rng, view.targets));
      case "choosingRedirectTarget":
        return redirect(pick(rng, view.targets));
      case "choosingPosition":
        return position(Math.floor(rng() * 13));
      case "choosingLetter":
        return { type: "chooseLetter", letter: pick(rng, letters) };
      case "choosingSteal": {
        const from = pick(rng, s.players);
        return steal(
          from.id,
          from.hand.length ? pick(rng, from.hand).card : "double",
        );
      }
      case "reaction":
        return view.playable.length > 0 && rng() < 0.7
          ? defend(pick(rng, view.playable) as DefenseCardId)
          : through;
      case "afterMiss":
        return play("second-chance", phase.player);
      case "roundEnd":
        return view.lastPlaceCards
          ? { type: "closeLastPlaceCards" }
          : { type: "nextRound" };
    }
    const waiting = s.pendingCards[0];
    if (waiting)
      return {
        type: "resolveIncomingCard",
        pending: waiting.id,
        discard: "new",
      };
    if (view.pressure[0] && rng() < 0.2)
      return play("pressure", view.pressure[0]);
    if (view.playable.length > 0 && rng() < 0.75)
      return play(pick(rng, view.playable), s.turn!.player);
    if (rng() < 0.3) return { type: "passTurn" };
    return call(pick(rng, letters));
  }

  const picks = [
    "choosingTarget",
    "choosingPosition",
    "choosingLetter",
    "choosingSteal",
  ];

  function randomGame(seed: number) {
    const rng = createRng(seed, "cancel-window");
    const deal = (s: GameState): GameState => ({
      ...s,
      players: s.players.map((p) => ({
        ...p,
        hand: [...new Set([0, 1, 2].map(() => pick(rng, cards)))].map(up),
      })),
    });
    const start = deal(
      game(
        { dora: [] },
        { settings: { ...sampleSettings, gameEnd: { kind: "endless" } } },
      ),
    );
    let state = start;
    let now = 0;
    /** Turn time used since the window opened; `null` with no window. */
    let used: number | null = null;
    const undoable: { state: GameState; at: number; used: number | null }[] =
      [];
    const seen = { fresh: 0, carried: 0, closed: 0, zero: 0, undone: 0 };
    const steps: { undo: boolean; action?: ActionInput; now: number }[] = [];

    for (let i = 0; i < 120; i++) {
      const before = state;
      const gap = Math.floor(rng() * (rng() < 0.1 ? 30000 : 2500));
      const usedNow: number | null =
        used === null || !before.turnTimer
          ? used
          : used + turnLeft(before, now) - turnLeft(before, now + gap);
      now += gap;
      used = usedNow;

      const last = undoable.at(-1);
      let story: string;
      if (last && !before.cardDetails && rng() < 0.06) {
        undoable.pop();
        state = restore(last, before, now);
        used = last.used;
        steps.push({ undo: true, now });
        seen.undone++;
        story = `game ${seed}, step ${i}: undo`;
      } else {
        const action = move(before, rng);
        story = `game ${seed}, step ${i}: ${JSON.stringify(action)} in ${before.phase.kind}`;
        state = reduce(before, { ...action, now, seed: i });
        steps.push({ undo: false, action, now });
        if (state !== before) {
          if (!noHistory.has(action.type) && !followUp.has(action.type))
            undoable.push({ state: before, at: now, used: usedNow });
          const kind = state.phase.kind;
          const was = before.phase.kind;
          if (!picks.includes(kind)) used = null;
          else if (action.type === "playCard")
            used = action.card === "pressure" ? null : 0;
          else if (
            kind === "choosingSteal" &&
            (was === "reaction" || was === "choosingRedirectTarget")
          ) {
            used = 0;
            seen.fresh++;
          } else if (kind === "choosingSteal" && was === "choosingTarget")
            seen.carried++;
        }
      }

      const window = shown(state);
      expect(window === null, story).toBe(used === null);
      if (window && used !== null) {
        for (const later of [0, 700, 3100, 90000]) {
          const at = now + later;
          const spent: number =
            used + turnLeft(state, now) - turnLeft(state, at);
          expect(timeLeft(window, at), `${story}, ${later} later`).toBe(
            Math.min(Math.max(0, 5000 - spent), turnLeft(state, at)),
          );
        }
        // It stops and runs with the turn timer.
        expect(window.endsAt === null, story).toBe(
          state.turnTimer!.endsAt === null,
        );
        if (timeLeft(window, now) === 0) seen.closed++;
        if (turnLeft(state, now) === 0) seen.zero++;
      }
      // The same for every screen, and after a reload.
      expect(hostView(state).cancelWindow, story).toEqual(window);
      expect(
        shown(JSON.parse(JSON.stringify(state)) as GameState),
        story,
      ).toEqual(window);
      for (const p of state.players)
        expect(p.hand.length, story).toBeLessThanOrEqual(3);
    }
    return { start, steps, state, seen };
  }

  it("the window is always 5 seconds of turn time, less what the pick used", () => {
    const total = { fresh: 0, carried: 0, closed: 0, zero: 0, undone: 0 };
    // Enough games for picks after a countdown: a lone card opens none.
    for (let seed = 1; seed <= 120; seed++) {
      const { seen } = randomGame(seed);
      for (const key of Object.keys(total) as (keyof typeof total)[])
        total[key] += seen[key];
    }
    // The games reach what they are here for.
    for (const [name, count] of Object.entries(total))
      expect(count, name).toBeGreaterThan(20);
  }, 30_000);

  it("the same actions at the same times give the same windows", () => {
    for (const seed of [7, 8, 9, 10]) {
      const { start, steps, state } = randomGame(seed);
      const undoable: { state: GameState; at: number }[] = [];
      const replayed = steps.reduce((s, step, i) => {
        if (step.undo) return restore(undoable.pop()!, s, step.now);
        const action = step.action!;
        const next = reduce(s, { ...action, now: step.now, seed: i });
        if (
          next !== s &&
          !noHistory.has(action.type) &&
          !followUp.has(action.type)
        )
          undoable.push({ state: s, at: step.now });
        return next;
      }, start);
      expect(replayed).toEqual(state);
      expect(shown(replayed)).toEqual(shown(state));
    }
  });
});
