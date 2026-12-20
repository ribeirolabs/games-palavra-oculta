import { beforeEach, describe, expect, it, vi } from "vitest";
import { makePlayer, makeRound, makeState } from "../../fixtures";
import { toHeldCard } from "../hand";
import { reduce } from "../reduce";
import { startTimer } from "../timer";
import { peekNextPlayer } from "../turn";
import type {
  ActionInput,
  CardDefinition,
  CardId,
  GameState,
  Letter,
  Player,
  PlayerId,
  RoundState,
} from "../types";
import { hostView, publicView } from "../view";
import bannedLetter from "./banned-letter";
import block from "./block";
import double from "./double";
import shield from "./shield";
import xRay from "./x-ray";

// The real cards this file needs plus fakes for the ones without a file yet.
// Read lazily: the cards import `../turn`, which imports this mock.
const { fakes } = vi.hoisted(() => ({
  fakes: {} as Partial<Record<string, CardDefinition>>,
}));
vi.mock("./index", () => {
  const real = () => [bannedLetter, xRay, shield, double];
  const all = () => [
    ...real(),
    ...Object.values(fakes).filter((c) => c !== undefined),
  ];
  return {
    getCard: (id: CardId) => all().find((c) => c.id === id),
    allCards: all,
  };
});

beforeEach(() => {
  for (const key of Object.keys(fakes)) delete fakes[key];
  fakes["second-chance"] = {
    id: "second-chance",
    type: "advantage",
    timing: "afterMiss",
    needs: "nothing",
    canPlay: () => true,
    play: (state) => state,
  };
});

const now = 10000;
const act = (state: GameState, action: ActionInput) =>
  reduce(state, { ...action, now, seed: 1 });
/** `passTurn` is only accepted at the turn timer's zero. */
const pass = (s: GameState) =>
  reduce(s, { type: "passTurn", now: s.turnTimer?.endsAt ?? now, seed: 1 });

const player = (state: GameState, id: PlayerId): Player =>
  state.players.find((p) => p.id === id)!;

const withPlayer = (
  state: GameState,
  id: PlayerId,
  over: Partial<Player>,
): GameState => ({
  ...state,
  players: state.players.map((p) => (p.id === id ? { ...p, ...over } : p)),
});

/** "pão de queijo", `turn` to play, hands as given, turn timer started at 0. */
function setup(
  hands: Partial<Record<PlayerId, CardId[]>> = { ana: ["banned-letter"] },
  over: { round?: Partial<RoundState>; ids?: PlayerId[] } = {},
  turn: PlayerId = "ana",
): GameState {
  const ids = over.ids ?? ["ana", "bruno", "carla"];
  const state = makeState({
    players: ids.map((id) =>
      makePlayer(id, { hand: (hands[id] ?? []).map(toHeldCard) }),
    ),
    round: makeRound(over.round),
    turn: { player: turn, lettersCalled: 0, guesses: 0, cardsPlayed: 0 },
  });
  return startTimer(
    state,
    "turnTimer",
    { kind: "turn", owner: turn, durationMs: 60000 },
    0,
  );
}

/** The turn player plays Banned Letter: the letter choice is open. */
const choosing = (state: GameState) =>
  act(state, {
    type: "playCard",
    player: state.turn!.player,
    card: "banned-letter",
  });

const ban = (state: GameState, letter: Letter) =>
  act(choosing(state), { type: "chooseLetter", letter });

const bannedBy = (state: GameState) =>
  (state.round?.banned ?? []).map((b) => `${b.letter}:${b.by}`);

describe("banned letter edge cases", () => {
  it("a letter already revealed in the word is refused and the choice stays open", () => {
    const open = choosing(
      setup(undefined, { round: { called: ["E"], revealed: [5, 9] } }),
    );
    expect(open.phase.kind).toBe("choosingLetter");
    expect(act(open, { type: "chooseLetter", letter: "E" })).toBe(open);
  });

  it("a hidden letter of the word can be banned and only the banner calls it next", () => {
    const banned = pass(ban(setup(), "E"));
    expect(banned.turn?.player).toBe("bruno");
    expect(bannedBy(banned)).toEqual(["E:ana"]);
    expect(act(banned, { type: "callLetter", letter: "E" })).toBe(banned);
    const carla = pass(banned);
    expect(act(carla, { type: "callLetter", letter: "E" })).toBe(carla);
    const ana = pass(carla);
    const called = act(ana, { type: "callLetter", letter: "E" });
    expect(called.round?.revealed).toEqual([5, 9]);
    expect(player(called, "ana").score).toBe(2);
  });

  it("a letter not in the word is a plain miss once the ban lifts", () => {
    const ana = pass(pass(pass(ban(setup(), "B"))));
    const missed = act(ana, { type: "callLetter", letter: "B" });
    expect(player(missed, "ana").wrongLetters).toBe(1);
    expect(missed.round?.called).toEqual(["B"]);
  });

  it("the alphabet shows the ban to everyone while it lasts", () => {
    const banned = ban(setup(), "B");
    expect(publicView(banned).letters.B).toBe("banned");
    expect(publicView(pass(pass(pass(banned)))).letters.B).toBe("unused");
  });

  it("two bans by different players each lift at their own seat", () => {
    const anaBan = ban(
      setup({ ana: ["banned-letter"], bruno: ["banned-letter"] }),
      "B",
    );
    const both = ban(pass(anaBan), "C");
    expect(both.turn?.player).toBe("bruno");
    expect(bannedBy(both)).toEqual(["B:ana", "C:bruno"]);
    const ana = pass(pass(both));
    expect(ana.turn?.player).toBe("ana");
    expect(bannedBy(ana)).toEqual(["C:bruno"]);
    expect(act(ana, { type: "callLetter", letter: "C" })).toBe(ana);
    const bruno = pass(ana);
    expect(bannedBy(bruno)).toEqual([]);
  });

  it("the second banner can't ban the letter the first one banned", () => {
    const anaBan = ban(
      setup({ ana: ["banned-letter"], bruno: ["banned-letter"] }),
      "B",
    );
    const open = choosing(pass(anaBan));
    expect(open.phase.kind).toBe("choosingLetter");
    expect(act(open, { type: "chooseLetter", letter: "B" })).toBe(open);
  });

  it("an out banner's ban lifts when the turn passes her seat because the turn player left", () => {
    // Four seats: ana bans, then goes out (a missed Cut In). On dave's turn
    // dave leaves; the turn goes past ana's seat to bruno (owner decision 46).
    const state = setup(
      { ana: ["banned-letter"] },
      { ids: ["ana", "bruno", "carla", "dave"] },
    );
    const banned = withPlayer(pass(ban(state, "B")), "ana", { out: true });
    const dave = pass(pass(banned));
    expect(dave.turn?.player).toBe("dave");
    expect(bannedBy(dave)).toEqual(["B:ana"]);
    const left = act(dave, { type: "playerLeaves", player: "dave" });
    expect(left.turn?.player).toBe("bruno");
    expect(bannedBy(left)).toEqual([]);
  });

  it("a blocked banner's ban lifts when the Block takes her turn", () => {
    fakes.block = {
      id: "block",
      type: "attack",
      timing: "turn",
      needs: "target",
      canPlay: () => true,
      play: (state) => state,
      turnStart: (state, id) => ({ state, skip: id === "ana" }),
    };
    const bruno = pass(pass(pass(ban(setup(), "B"))));
    expect(bruno.turn?.player).toBe("bruno");
    expect(bannedBy(bruno)).toEqual([]);
    expect(
      act(bruno, { type: "callLetter", letter: "B" }).round?.called,
    ).toContain("B");
  });

  it("the banner leaving lifts the ban at once", () => {
    const state = setup(
      { ana: ["banned-letter"] },
      { ids: ["ana", "bruno", "carla", "dave"] },
    );
    const banned = pass(ban(state, "B"));
    const left = act(banned, { type: "playerLeaves", player: "ana" });
    expect(bannedBy(left)).toEqual([]);
    expect(left.turn?.player).toBe("bruno");
    expect(
      act(left, { type: "callLetter", letter: "B" }).round?.called,
    ).toContain("B");
  });

  it("the banner leaving while choosing the letter bans nothing and the turn passes", () => {
    const open = choosing(setup());
    const left = act(open, { type: "playerLeaves", player: "ana" });
    expect(left.phase).toEqual({ kind: "turn" });
    expect(left.turn?.player).toBe("bruno");
    expect(bannedBy(left)).toEqual([]);
    expect(act(left, { type: "chooseLetter", letter: "B" })).toBe(left);
  });

  it("a miss that puts the player out doesn't offer Second Chance (decision 23)", () => {
    const state = withPlayer(
      setup({ ana: ["banned-letter", "second-chance"] }),
      "ana",
      { wrongGuesses: 1 },
    );
    const next = act(state, { type: "judgeGuess", correct: false });
    expect(next.phase).toEqual({ kind: "turn" });
    expect(next.turn?.player).toBe("bruno");
    expect(next.pauseReasons).not.toContain("afterMiss");
    expect(player(next, "ana").hand.map((h) => h.card)).toEqual([
      "banned-letter",
      "second-chance",
    ]);
  });

  it("Banned Letter can still be played after another player's missed Cut In", () => {
    const state: GameState = {
      ...setup(),
      phase: { kind: "cutInGuess", player: "carla" },
    };
    const missed = act(state, { type: "judgeGuess", correct: false });
    expect(missed.turn).toMatchObject({
      player: "ana",
      lettersCalled: 0,
      guesses: 0,
    });
    expect(bannedBy(ban(missed, "B"))).toEqual(["B:ana"]);
  });

  it("can be played after a correct letter", () => {
    const start = setup();
    expect(hostView(start).playable).toContain("banned-letter");
    const called = act(start, { type: "callLetter", letter: "E" });
    expect(called.turn).toMatchObject({ player: "ana", lettersCalled: 1 });
    expect(hostView(called).playable).toContain("banned-letter");
    const open = choosing(called);
    expect(act(open, { type: "chooseLetter", letter: "E" })).toBe(open);
    const banned = act(open, { type: "chooseLetter", letter: "B" });
    expect(banned.turn?.player).toBe("ana");
    expect(bannedBy(banned)).toEqual(["B:ana"]);
  });

  it("can be played after a wrong word guess saved by Second Chance", () => {
    const start = setup({ ana: ["banned-letter", "second-chance"] });
    expect(hostView(start).playable).toContain("banned-letter");
    const missed = act(start, { type: "judgeGuess", correct: false });
    expect(missed.phase.kind).toBe("afterMiss");
    const saved = act(missed, {
      type: "playCard",
      player: "ana",
      card: "second-chance",
    });
    expect(saved.phase).toEqual({ kind: "turn" });
    expect(saved.turn).toMatchObject({
      player: "ana",
      lettersCalled: 0,
      guesses: 1,
    });
    expect(hostView(saved).playable).toContain("banned-letter");
    expect(bannedBy(ban(saved, "B"))).toEqual(["B:ana"]);
  });

  it("banning the last free letter mid-turn leaves only the word guess or the pass", () => {
    // "pão de queijo": only E and J are free.
    const free = setup(undefined, {
      round: {
        called: ["P", "A", "O", "D", "Q", "U", "I"],
        revealed: [0, 1, 2, 4, 7, 8, 10, 12],
        removed: [..."BCFGHKLMNRSTVWXYZ"] as Letter[],
      },
    });
    const banned = ban(act(free, { type: "callLetter", letter: "E" }), "J");
    expect(bannedBy(banned)).toEqual(["J:ana"]);
    for (const letter of [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"] as Letter[])
      expect(act(banned, { type: "callLetter", letter })).toBe(banned);

    const won = act(banned, { type: "guessWord", guess: "pao de queijo" });
    expect(won.phase.kind).toBe("roundEnd");

    expect(act(banned, { type: "passTurn" })).toBe(banned);
    expect(pass(banned).turn?.player).toBe("bruno");
    const limited = withPlayer(
      { ...banned, settings: { ...banned.settings, maxWrongLetters: 3 } },
      "ana",
      { wrongLetters: 3 },
    );
    expect(act(limited, { type: "passTurn" }).turn?.player).toBe("bruno");
  });

  it("Banned Letter after a Double keeps the Double waiting", () => {
    const doubled = act(setup({ ana: ["double", "banned-letter"] }), {
      type: "playCard",
      player: "ana",
      card: "double",
    });
    const banned = ban(doubled, "B");
    expect(banned.effects).toEqual(doubled.effects);
    expect(banned.effects).toMatchObject([
      { card: "double", on: "ana", spent: false },
    ]);
    const called = act(banned, { type: "callLetter", letter: "E" });
    expect(player(called, "ana").score).toBe(4);
  });

  it("two bans in one turn both lift at the banner's next turn", () => {
    const again = withPlayer(ban(setup(), "B"), "ana", {
      hand: [toHeldCard("banned-letter")],
    });
    const both = ban(again, "C");
    expect(bannedBy(both)).toEqual(["B:ana", "C:ana"]);
    const carla = pass(pass(both));
    expect(bannedBy(carla)).toEqual(["B:ana", "C:ana"]);
    const ana = pass(carla);
    expect(ana.turn?.player).toBe("ana");
    expect(bannedBy(ana)).toEqual([]);
  });

  it("a ban lifts with the round when the word is guessed", () => {
    const banned = ban(setup(), "B");
    const ended = act(banned, { type: "judgeGuess", correct: true });
    expect(ended.phase.kind).toBe("roundEnd");
    const next = act(act(ended, { type: "nextRound" }), {
      type: "closeLastPlaceCards",
    });
    expect(next.phase.kind).toBe("turn");
    expect(next.round?.banned).toEqual([]);
  });

  it("with everyone else out, the ban lifts as the turn comes straight back", () => {
    const state = withPlayer(
      withPlayer(setup(), "bruno", { out: true }),
      "carla",
      { out: true },
    );
    const next = pass(ban(state, "B"));
    expect(next.turn?.player).toBe("ana");
    expect(bannedBy(next)).toEqual([]);
  });

  it("with two players, the ban lasts exactly the other player's turn", () => {
    const banned = pass(
      ban(setup({ ana: ["banned-letter"] }, { ids: ["ana", "bruno"] }), "B"),
    );
    expect(banned.turn?.player).toBe("bruno");
    expect(act(banned, { type: "callLetter", letter: "B" })).toBe(banned);
    expect(bannedBy(pass(banned))).toEqual([]);
  });

  it("peeking at the next player doesn't lift the ban", () => {
    const carla = pass(pass(ban(setup(), "B")));
    expect(peekNextPlayer(carla)).toBe("ana");
    expect(bannedBy(carla)).toEqual(["B:ana"]);
  });

  it("the host's pause refuses the card on the turn and holds the letter choice", () => {
    const pause = (state: GameState, paused: boolean) =>
      act(state, { type: "setPause", reason: "manual", paused });
    const paused = pause(setup(), true);
    expect(choosing(paused)).toBe(paused);
    const held = pause(choosing(setup()), true);
    expect(act(held, { type: "chooseLetter", letter: "B" })).toBe(held);
    const resumed = pause(held, false);
    expect(
      bannedBy(act(resumed, { type: "chooseLetter", letter: "B" })),
    ).toEqual(["B:ana"]);
  });

  it("open card details hold the letter choice until closed", () => {
    const open = choosing(setup({ ana: ["banned-letter"], bruno: ["x-ray"] }));
    const details = act(open, {
      type: "openCardDetails",
      details: { owner: "bruno", index: 0 },
    });
    expect(details.cardDetails).not.toBeNull();
    expect(act(details, { type: "chooseLetter", letter: "B" })).toBe(details);
    const closed = act(details, { type: "closeCardDetails" });
    expect(
      bannedBy(act(closed, { type: "chooseLetter", letter: "B" })),
    ).toEqual(["B:ana"]);
  });

  it("a waiting full-hand choice holds the letter choice", () => {
    const open: GameState = {
      ...choosing(setup()),
      pendingCards: [
        { id: 99, player: "bruno", card: "shield", source: "streak" },
      ],
    };
    expect(act(open, { type: "chooseLetter", letter: "B" })).toBe(open);
  });

  it("at the turn timer's zero the open choice waits: the letter still lands, then the host passes", () => {
    const open = choosing(setup());
    const at = (state: GameState, action: ActionInput, time: number) =>
      reduce(state, { ...action, now: time, seed: 1 });
    const { id } = open.turnTimer!;
    expect(at(open, { type: "timerExpired", timerId: id }, 60000)).toBe(open);
    expect(at(open, { type: "passTurn" }, 61000)).toBe(open);
    const banned = at(open, { type: "chooseLetter", letter: "B" }, 65000);
    expect(banned.turn?.player).toBe("ana");
    expect(bannedBy(banned)).toEqual(["B:ana"]);
    const bruno = at(banned, { type: "passTurn" }, 66000);
    expect(bruno.turn?.player).toBe("bruno");
    expect(bannedBy(bruno)).toEqual(["B:ana"]);
  });

  it("a pause while the letter is picked keeps the turn's exact time", () => {
    const at = (state: GameState, action: ActionInput, time: number) =>
      reduce(state, { ...action, now: time, seed: 1 });
    const pause = (paused: boolean): ActionInput => ({
      type: "setPause",
      reason: "menu",
      paused,
    });
    // Played at 10 s, paused at 15 s with 45 s left, resumed at 100 s.
    const held = at(choosing(setup()), pause(true), 15000);
    const resumed = at(held, pause(false), 100000);
    expect(resumed.phase.kind).toBe("choosingLetter");
    const banned = at(resumed, { type: "chooseLetter", letter: "B" }, 102000);
    expect(banned.turnTimer).toMatchObject({ owner: "ana", endsAt: 145000 });
  });

  it("a miss saved by Second Chance keeps the turn and the ban from earlier in it", () => {
    const missed = act(
      ban(setup({ ana: ["banned-letter", "second-chance"] }), "B"),
      { type: "callLetter", letter: "Z" },
    );
    expect(missed.phase.kind).toBe("afterMiss");
    const saved = act(missed, {
      type: "playCard",
      player: "ana",
      card: "second-chance",
    });
    expect(saved.turn?.player).toBe("ana");
    expect(bannedBy(saved)).toEqual(["B:ana"]);
    const carla = pass(pass(saved));
    expect(bannedBy(carla)).toEqual(["B:ana"]);
    expect(bannedBy(pass(carla))).toEqual([]);
  });

  it("a banner who guesses wrong and goes out the same turn keeps her ban until her seat comes round", () => {
    const state = withPlayer(setup(), "ana", { wrongGuesses: 1 });
    const bruno = act(ban(state, "B"), { type: "judgeGuess", correct: false });
    expect(player(bruno, "ana").out).toBe(true);
    expect(bruno.turn?.player).toBe("bruno");
    expect(act(bruno, { type: "callLetter", letter: "B" })).toBe(bruno);
    const carla = pass(bruno);
    expect(bannedBy(carla)).toEqual(["B:ana"]);
    const again = pass(carla);
    expect(again.turn?.player).toBe("bruno");
    expect(bannedBy(again)).toEqual([]);
  });

  it("an out banner's ban stays when the player right after her leaves on their turn", () => {
    // Ana bans, guesses wrong and is out. Bruno leaves on his turn: the turn
    // goes to carla, and ana's seat hasn't come round (owner decision 46).
    const state = withPlayer(
      setup(undefined, { ids: ["ana", "bruno", "carla", "dave"] }),
      "ana",
      { wrongGuesses: 1 },
    );
    const bruno = act(ban(state, "B"), { type: "judgeGuess", correct: false });
    expect(bruno.turn?.player).toBe("bruno");
    const carla = act(bruno, { type: "playerLeaves", player: "bruno" });
    expect(carla.turn?.player).toBe("carla");
    expect(bannedBy(carla)).toEqual(["B:ana"]);
  });

  it("when the first seat leaves on their turn, the last seat's ban stays and a passed seat's lifts", () => {
    const ids = ["ana", "bruno", "carla", "dave"];
    const banned = [
      { letter: "B", by: "bruno" },
      { letter: "Q", by: "dave" },
    ] as const;
    let state = setup(undefined, { ids, round: { banned: [...banned] } });
    state = withPlayer(state, "bruno", { out: true });
    state = withPlayer(state, "dave", { out: true });
    const carla = act(state, { type: "playerLeaves", player: "ana" });
    expect(carla.turn?.player).toBe("carla");
    expect(bannedBy(carla)).toEqual(["Q:dave"]);
  });

  it("another banner leaving while the letter is picked frees their letter for this pick", () => {
    const open = choosing(
      setup(undefined, { round: { banned: [{ letter: "Q", by: "carla" }] } }),
    );
    const left = act(open, { type: "playerLeaves", player: "carla" });
    expect(left.phase).toEqual(open.phase);
    expect(left.turn?.player).toBe("ana");
    expect(bannedBy(act(left, { type: "chooseLetter", letter: "Q" }))).toEqual([
      "Q:ana",
    ]);
  });

  it("with the last hidden letter banned, the next player can still guess the word", () => {
    // "pão de queijo": only the two Es are hidden.
    const state = setup(undefined, {
      round: {
        called: ["P", "A", "O", "D", "Q", "U", "I", "J"],
        revealed: [0, 1, 2, 4, 7, 8, 10, 11, 12],
      },
    });
    const bruno = pass(ban(state, "E"));
    expect(act(bruno, { type: "callLetter", letter: "E" })).toBe(bruno);
    const won = act(bruno, { type: "guessWord", guess: "pao de queijo" });
    expect(won.phase.kind).toBe("roundEnd");
    expect(player(won, "bruno").score).toBe(4);
  });

  it("a player at the wrong-letter limit can ban, then pass with time left, but not while picking", () => {
    const base = setup();
    const state = withPlayer(
      { ...base, settings: { ...base.settings, maxWrongLetters: 3 } },
      "ana",
      { wrongLetters: 3 },
    );
    const open = choosing(state);
    expect(open.phase.kind).toBe("choosingLetter");
    expect(act(open, { type: "passTurn" })).toBe(open);
    const banned = act(open, { type: "chooseLetter", letter: "B" });
    const bruno = act(banned, { type: "passTurn" });
    expect(bruno.turn?.player).toBe("bruno");
    expect(bannedBy(bruno)).toEqual(["B:ana"]);
  });

  it("with two players, a Block played after the ban brings the turn straight back and lifts it", () => {
    fakes.block = block;
    const banned = ban(
      setup({ ana: ["banned-letter", "block"] }, { ids: ["ana", "bruno"] }),
      "B",
    );
    const picking = act(banned, {
      type: "playCard",
      player: "ana",
      card: "block",
    });
    const blocked = act(picking, { type: "chooseTarget", target: "bruno" });
    expect(bannedBy(blocked)).toEqual(["B:ana"]);
    const ana = pass(blocked);
    expect(ana.turn).toMatchObject({ player: "ana", cardsPlayed: 0 });
    expect(bannedBy(ana)).toEqual([]);
  });

  it("the same actions and seed give the same game", () => {
    const run = () => {
      let s = setup({ ana: ["banned-letter"], bruno: ["banned-letter"] });
      s = pass(ban(s, "B"));
      s = ban(s, "C");
      s = pass(s);
      s = act(s, { type: "callLetter", letter: "E" });
      return s;
    };
    expect(run()).toEqual(run());
  });
});
