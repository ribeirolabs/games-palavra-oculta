import { describe, expect, it } from "vitest";
import {
  CAPTURE_LENGTH,
  DIRECT_LENGTH,
  HIT_LENGTH,
  HIT_PICK_LENGTH,
  SHIELD_LENGTH,
} from "../animations/anim-attack-defend.timing";
import {
  FALLBACK_LENGTH,
  REVERSE_LENGTH,
} from "../animations/anim-attack-redirect.timing";
import { BACKDROP_OUT, BAN_LENGTH } from "../animations/anim-ban-letter.timing";
import { letterSteps } from "../animations/anim-letter.timing";
import { PLAYED } from "../animations/anim-played-card.timing";
import { BRIGHT_HOLD, landsAt } from "../animations/anim-remove-letters.timing";
import { LENGTH as STEAL_LENGTH } from "../animations/anim-steal.timing";
import { LANDED_AT } from "../animations/card-details.timing";
import { SG, VD } from "../animations/self-play";
import { SLIDE } from "../animations/turn-slide.timing";
import { cardWait, makePlayer, makeRound, makeState } from "../fixtures";
import { pickCancel } from "../screens/pickCancel";
import { ticksFor } from "../sounds/cues";
import { restore } from "../storage/history";
import { config } from "./config";
import { reduce } from "./reduce";
import { isPaused, startTimer, timeLeft } from "./timer";
import type { ActionInput, CardId, GameState, PlayerId } from "./types";
import { hostView } from "./view";

// rules.md, Turns: once a card takes effect, the turn timer waits for its scene
// and then goes on with the time it had. Choosing and card details don't hold it.

const wait = config.cardWaitSeconds;

/** Ana's 60 s turn started at 0; plays at `T` have 4 seconds left. */
const T = 56000;

type Hands = Record<PlayerId, CardId[]>;
function table(hands: Hands, overrides: Partial<GameState> = {}): GameState {
  return startTimer(
    makeState({
      players: ["ana", "bruno", "carla"].map((id) =>
        makePlayer(id, {
          roundPoints: 1,
          hand: (hands[id] ?? []).map((card) => ({
            card,
            faceUp: true,
            roundsLeft: null,
          })),
        }),
      ),
      // P ão de queijo
      round: makeRound({ prizePosition: null }),
      ...overrides,
    }),
    "turnTimer",
    { kind: "turn", owner: "ana", durationMs: 60000 },
    0,
  );
}

const act = (s: GameState, action: ActionInput, now = T) => {
  const next = reduce(s, { ...action, now, seed: 1 });
  expect(next, `${action.type} was refused`).not.toBe(s);
  return next;
};
const run = (s: GameState, ...actions: ActionInput[]) =>
  actions.reduce((state, action) => act(state, action), s);
const left = (s: GameState, now: number) => timeLeft(s.turnTimer!, now);

const play = (card: CardId, player = "ana"): ActionInput => ({
  type: "playCard",
  player,
  card,
});
const target = (id: PlayerId): ActionInput => ({
  type: "chooseTarget",
  target: id,
});
const defend = (card: CardId) => ({ type: "playDefense", card }) as ActionInput;
const through: ActionInput = { type: "letAttackThrough" };
const pause = (paused: boolean): ActionInput => ({
  type: "setPause",
  reason: "manual",
  paused,
});

describe("the waits cover the scenes", () => {
  const removed = (count: number) =>
    landsAt(count - 1, count) + BRIGHT_HOLD + BACKDROP_OUT;
  it.each<[string, number, number]>([
    ["one letter removed", wait.removed, removed(1)],
    [
      "three letters removed",
      wait.removed + wait.removedSeveral + 2 * wait.removedNext,
      removed(3),
    ],
    ["Double, All or Nothing", wait.waiting, LANDED_AT + PLAYED],
    ["X-Ray", wait.revealed, letterSteps(1, false).length],
    [
      "X-Ray on three tiles",
      wait.revealed + 2 * wait.revealedNext,
      letterSteps(3, false).length,
    ],
    ["Banned Letter", wait.banned, BAN_LENGTH],
    [
      "Second Chance",
      wait.secondChance,
      SG.fly + SLIDE.hit.down + SLIDE.hit.back,
    ],
    ["Extra Life", wait.extraLife, VD.fly + VD.pop[1] + VD.pop[2]],
    ["a hit at once", wait.hit, DIRECT_LENGTH],
    [
      "an attack let through",
      wait.letThrough,
      Math.max(HIT_LENGTH, HIT_PICK_LENGTH),
    ],
    ["Shield", wait.shield, SHIELD_LENGTH],
    ["Capture", wait.capture, CAPTURE_LENGTH],
    ["Reverse", wait.reversed, REVERSE_LENGTH],
    ["a Deflect with nobody to pick", wait.deflected, FALLBACK_LENGTH],
    ["a stolen card", wait.stolen, STEAL_LENGTH],
  ])("%s", (_, seconds, scene) => {
    expect(seconds + 1e-9).toBeGreaterThanOrEqual(scene);
    expect(seconds).toBeLessThan(scene + 0.1);
  });
});

describe("a card that takes effect holds the turn timer for its scene", () => {
  it("with 4 seconds left, Remove 3 Letters leaves all 4 after its scene", () => {
    const s = act(
      table({ ana: ["remove-3-letters"] }),
      play("remove-3-letters"),
    );
    const end = T + 2800;
    expect([T, end - 1, end, end + 1000].map((now) => left(s, now))).toEqual([
      4000, 4000, 4000, 3000,
    ]);
    expect(isPaused(s.turnTimer!, end - 1)).toBe(true);
    expect(isPaused(s.turnTimer!, end)).toBe(false);
  });

  it.each<[string, Hands, ActionInput[], number]>([
    [
      "Remove 1 Letter",
      { ana: ["remove-1-letter"] },
      [play("remove-1-letter")],
      cardWait("removed"),
    ],
    ["Double", { ana: ["double"] }, [play("double")], cardWait("waiting")],
    [
      "All or Nothing",
      { ana: ["all-or-nothing"] },
      [play("all-or-nothing")],
      cardWait("waiting"),
    ],
    [
      "X-Ray",
      { ana: ["x-ray"] },
      [play("x-ray"), { type: "choosePosition", position: 0 }],
      cardWait("revealed"),
    ],
    [
      "Banned Letter",
      { ana: ["banned-letter"] },
      [play("banned-letter"), { type: "chooseLetter", letter: "B" }],
      cardWait("banned"),
    ],
    [
      "Second Chance",
      { ana: ["second-chance"] },
      [{ type: "callLetter", letter: "Z" }, play("second-chance")],
      cardWait("secondChance"),
    ],
    [
      "Extra Life",
      { ana: ["extra-life"] },
      [play("extra-life")],
      cardWait("extraLife"),
    ],
    [
      "an attack with no countdown",
      { ana: ["curse"] },
      [play("curse"), target("bruno")],
      cardWait("hit"),
    ],
    [
      "an attack let through",
      { ana: ["curse"], bruno: ["shield"] },
      [play("curse"), target("bruno"), through],
      cardWait("letThrough"),
    ],
    [
      "Shield",
      { ana: ["curse"], bruno: ["shield"] },
      [play("curse"), target("bruno"), defend("shield")],
      cardWait("shield"),
    ],
    [
      "Capture",
      { ana: ["curse"], bruno: ["capture"] },
      [play("curse"), target("bruno"), defend("capture")],
      cardWait("capture"),
    ],
    [
      "Reverse, then its hit",
      { ana: ["curse"], bruno: ["reverse"] },
      [play("curse"), target("bruno"), defend("reverse")],
      cardWait("reversed", "hit"),
    ],
    [
      "a Deflect sent on",
      { ana: ["curse"], bruno: ["deflect"] },
      [
        play("curse"),
        target("bruno"),
        defend("deflect"),
        { type: "chooseRedirectTarget", target: "carla" },
      ],
      cardWait("hit"),
    ],
    [
      "Card Steal with nothing to choose",
      { ana: ["card-steal"], bruno: ["double"] },
      [play("card-steal"), target("bruno")],
      cardWait("hit", "stolen"),
    ],
    [
      "Card Steal's pick",
      { ana: ["card-steal"], bruno: ["double", "x-ray"] },
      [
        play("card-steal"),
        target("bruno"),
        { type: "chooseSteal", from: "bruno", card: "x-ray" },
      ],
      cardWait("stolen"),
    ],
    [
      "another player's Pressure on someone else",
      { bruno: ["pressure"] },
      [play("pressure", "bruno"), target("carla")],
      cardWait("hit"),
    ],
  ])("%s", (_, hands, actions, ms) => {
    const s = run(table(hands), ...actions);
    expect(s.phase.kind).toBe("turn");
    expect(s.turnTimer).toMatchObject({
      endsAt: T + ms + 4000,
      heldUntil: T + ms,
    });
  });

  it("an X-Ray that completes the word ends the round with no turn timer", () => {
    const word = table({ ana: ["x-ray"] });
    const all = [...Array(word.round!.word.length).keys()].slice(1);
    const s = run(
      table(
        { ana: ["x-ray"] },
        { round: makeRound({ prizePosition: null, revealed: all }) },
      ),
      play("x-ray"),
      { type: "choosePosition", position: 0 },
    );
    expect(s.phase.kind).toBe("roundEnd");
    expect(s.turnTimer).toBeNull();
  });
});

describe("what doesn't hold it", () => {
  it.each<CardId>(["curse", "x-ray", "banned-letter"])(
    "choosing for %s keeps it running",
    (card) => {
      const s = act(table({ ana: [card] }), play(card));
      expect(s.turnTimer?.endsAt).toBe(60000);
      expect(isPaused(s.turnTimer!, T)).toBe(false);
    },
  );

  it("card details stop it only while they are open", () => {
    const open = act(table({ ana: ["double"] }), {
      type: "openCardDetails",
      details: { owner: "ana", index: 0 },
    });
    const closed = act(open, { type: "closeCardDetails" }, T + 9000);
    expect(closed.turnTimer?.endsAt).toBe(T + 9000 + 4000);
    expect(isPaused(closed.turnTimer!, T + 9000)).toBe(false);
  });

  it("a called letter", () => {
    const s = act(table({}), { type: "callLetter", letter: "A" });
    expect(s.turnTimer?.endsAt).toBe(T + 14000);
  });

  it("a card played after zero leaves it at zero, with no second buzzer", () => {
    const s = act(
      table({ ana: ["remove-1-letter"] }),
      play("remove-1-letter"),
      61000,
    );
    expect(s.turnTimer?.endsAt).toBe(60000);
    expect(ticksFor(hostView(s).turnTimer, 10, 61000)).toEqual([]);
  });
});

describe("actions during the scene", () => {
  it("a pause keeps the exact time, and resuming counts from there", () => {
    const s = act(table({ ana: ["double"] }), play("double"));
    const paused = act(s, pause(true), T + 500);
    expect(left(paused, T + 9000)).toBe(4000);
    const resumed = act(paused, pause(false), T + 9000);
    expect(resumed.turnTimer?.endsAt).toBe(T + 9000 + 4000);
  });

  it("a second card loses and gains no time", () => {
    const first = act(table({ ana: ["double", "extra-life"] }), play("double"));
    const s = act(first, play("extra-life"), T + 300);
    expect(s.turnTimer?.endsAt).toBe(T + 300 + cardWait("extraLife") + 4000);
  });

  it("a second card a second after the scene has a second less", () => {
    const first = act(table({ ana: ["double", "extra-life"] }), play("double"));
    const now = T + cardWait("waiting") + 1000;
    const s = act(first, play("extra-life"), now);
    expect(s.turnTimer?.endsAt).toBe(now + cardWait("extraLife") + 3000);
  });

  it("undo gives back the time at the play, also of a card played under a scene", () => {
    const start = table({ ana: ["double", "extra-life"] });
    const first = act(start, play("double"));
    const back = restore({ state: start, at: T }, first, T + 700);
    expect(back.turnTimer?.endsAt).toBe(T + 700 + 4000);
    const second = act(first, play("extra-life"), T + 300);
    const again = restore({ state: first, at: T + 300 }, second, T + 700);
    expect(left(again, T + 700)).toBe(4000);
  });

  it("no tick or buzzer is due before the scene ends", () => {
    const s = act(table({ ana: ["double"] }), play("double"));
    const cues = ticksFor(hostView(s).turnTimer, 10, T);
    const scene = cardWait("waiting") / 1000;
    expect(cues.map((c) => c.name)).toEqual([
      ...Array(4).fill("timer-tick"),
      "timer-up",
    ]);
    for (const { at } of cues) expect(at).toBeGreaterThanOrEqual(scene);
  });
});

describe("the cancel window of a Card Steal pick opened by an attack let through", () => {
  const at = 20000;
  const s = [play("card-steal"), target("bruno"), through].reduce(
    (state, action) => act(state, action, at),
    table({ ana: ["card-steal"], bruno: ["shield", "double"] }),
  );
  const end = at + cardWait("letThrough");

  it("keeps its 5 seconds until the scene ends", () => {
    const window = hostView(s).cancelWindow!;
    expect([at, end, end + 1000].map((now) => timeLeft(window, now))).toEqual([
      5000, 5000, 4000,
    ]);
  });

  it("can't be used until then", () => {
    const usable = (now: number) => pickCancel(hostView(s), now).usable;
    expect([at, end - 1, end, end + 4999, end + 5000].map(usable)).toEqual([
      false,
      false,
      true,
      true,
      false,
    ]);
  });
});
