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
import { publicView } from "../view";
import bannedLetter from "./banned-letter";
import shield from "./shield";
import xRay from "./x-ray";

// The real cards this file needs plus fakes for the ones without a file yet.
// Read lazily: the cards import `../turn`, which imports this mock.
const { fakes } = vi.hoisted(() => ({
  fakes: {} as Partial<Record<string, CardDefinition>>,
}));
vi.mock("./index", () => {
  const real = () => [bannedLetter, xRay, shield];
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

/** The turn player misses `missed` and opens the Banned Letter choice. */
function choosing(state: GameState, missed: Letter = "Z"): GameState {
  const by = state.turn!.player;
  const after = act(state, { type: "callLetter", letter: missed });
  return act(after, { type: "playCard", player: by, card: "banned-letter" });
}

const ban = (state: GameState, letter: Letter, missed: Letter = "Z") =>
  act(choosing(state, missed), { type: "chooseLetter", letter });

const bannedBy = (state: GameState) =>
  (state.round?.banned ?? []).map((b) => `${b.letter}:${b.by}`);

describe("banned letter edge cases", () => {
  it("a letter already revealed in the word is refused and the choice stays open", () => {
    const called = act(setup(), { type: "callLetter", letter: "E" });
    const open = choosing(called);
    expect(open.phase.kind).toBe("choosingLetter");
    expect(act(open, { type: "chooseLetter", letter: "E" })).toBe(open);
  });

  it("a hidden letter of the word can be banned and only the banner calls it next", () => {
    const banned = ban(setup(), "E");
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
    const ana = pass(pass(ban(setup(), "B")));
    const missed = act(ana, { type: "callLetter", letter: "B" });
    expect(player(missed, "ana").wrongLetters).toBe(2);
    expect(missed.round?.called).toEqual(["Z", "B"]);
  });

  it("the alphabet shows the ban to everyone while it lasts", () => {
    const banned = ban(setup(), "B");
    expect(publicView(banned).letters.B).toBe("banned");
    expect(publicView(pass(pass(banned))).letters.B).toBe("unused");
  });

  it("two bans by different players each lift at their own seat", () => {
    const anaBan = ban(
      setup({ ana: ["banned-letter"], bruno: ["banned-letter"] }),
      "B",
    );
    const both = ban(anaBan, "C", "K");
    expect(both.turn?.player).toBe("carla");
    expect(bannedBy(both)).toEqual(["B:ana", "C:bruno"]);
    const ana = pass(both);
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
    const open = choosing(anaBan, "K");
    expect(act(open, { type: "chooseLetter", letter: "B" })).toBe(open);
  });

  it("an out banner's ban lifts when the turn passes her seat because the turn player left", () => {
    // Four seats: ana bans, then goes out (a missed Cut In). On dave's turn
    // dave leaves; the turn goes past ana's seat to bruno (owner decision 46).
    const state = setup(
      { ana: ["banned-letter"] },
      { ids: ["ana", "bruno", "carla", "dave"] },
    );
    const banned = withPlayer(ban(state, "B"), "ana", { out: true });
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
    const bruno = pass(pass(ban(setup(), "B")));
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
    const banned = ban(state, "B");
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

  it("a miss that puts the player out offers neither after-miss card", () => {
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

  it("holding both, moving on keeps both cards and bans nothing", () => {
    const missed = act(setup({ ana: ["banned-letter", "second-chance"] }), {
      type: "callLetter",
      letter: "Z",
    });
    const next = act(missed, { type: "declineAfterMiss" });
    expect(next.turn?.player).toBe("bruno");
    expect(bannedBy(next)).toEqual([]);
    expect(player(next, "ana").hand).toHaveLength(2);
  });

  it("holding both, Banned Letter can't be played after Second Chance kept the turn", () => {
    const missed = act(setup({ ana: ["banned-letter", "second-chance"] }), {
      type: "callLetter",
      letter: "Z",
    });
    const kept = act(missed, {
      type: "playCard",
      player: "ana",
      card: "second-chance",
    });
    expect(kept.phase).toEqual({ kind: "turn" });
    expect(
      act(kept, { type: "playCard", player: "ana", card: "banned-letter" }),
    ).toBe(kept);
  });

  it("a Cut In miss opens no after-miss pause and the turn goes on", () => {
    const state: GameState = {
      ...setup({ carla: ["banned-letter"] }),
      phase: { kind: "cutInGuess", player: "carla" },
    };
    const next = act(state, { type: "judgeGuess", correct: false });
    expect(next.phase).toEqual({ kind: "turn" });
    expect(next.turn?.player).toBe("ana");
    expect(next.pauseReasons).not.toContain("afterMiss");
    expect(player(next, "carla").hand).toEqual([toHeldCard("banned-letter")]);
  });

  it("isn't offered when the missed letter was the last free one", () => {
    const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("") as Letter[];
    const state = setup(
      { ana: ["banned-letter"] },
      {
        round: { called: alphabet.slice(0, 24), removed: ["Y"] },
      },
    );
    const next = act(state, { type: "callLetter", letter: "Z" });
    expect(next.phase).toEqual({ kind: "turn" });
    expect(next.turn?.player).toBe("bruno");
    expect(player(next, "ana").hand).toEqual([toHeldCard("banned-letter")]);
  });

  it("a ban lifts with the round when the word is guessed", () => {
    const banned = ban(setup(), "B");
    const ended = act(banned, { type: "judgeGuess", correct: true });
    expect(ended.phase.kind).toBe("roundEnd");
    const next = act(ended, { type: "nextRound" });
    expect(next.phase.kind).toBe("turn");
    expect(next.round?.banned).toEqual([]);
  });

  it("with everyone else out, the ban lifts as the turn comes straight back", () => {
    const state = withPlayer(
      withPlayer(setup(), "bruno", { out: true }),
      "carla",
      { out: true },
    );
    const next = ban(state, "B");
    expect(next.turn?.player).toBe("ana");
    expect(bannedBy(next)).toEqual([]);
  });

  it("with two players, the ban lasts exactly the other player's turn", () => {
    const banned = ban(
      setup({ ana: ["banned-letter"] }, { ids: ["ana", "bruno"] }),
      "B",
    );
    expect(banned.turn?.player).toBe("bruno");
    expect(act(banned, { type: "callLetter", letter: "B" })).toBe(banned);
    expect(bannedBy(pass(banned))).toEqual([]);
  });

  it("peeking at the next player doesn't lift the ban", () => {
    const carla = pass(ban(setup(), "B"));
    expect(peekNextPlayer(carla)).toBe("ana");
    expect(bannedBy(carla)).toEqual(["B:ana"]);
  });

  it("the host's pause holds the card in the pause and the letter choice", () => {
    const missed = act(setup(), { type: "callLetter", letter: "Z" });
    const paused = act(missed, {
      type: "setPause",
      reason: "manual",
      paused: true,
    });
    expect(
      act(paused, { type: "playCard", player: "ana", card: "banned-letter" }),
    ).toBe(paused);
    const open = choosing(setup());
    const held = act(open, {
      type: "setPause",
      reason: "manual",
      paused: true,
    });
    expect(act(held, { type: "chooseLetter", letter: "B" })).toBe(held);
    const resumed = act(held, {
      type: "setPause",
      reason: "manual",
      paused: false,
    });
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

  it("the same actions and seed give the same game", () => {
    const run = () => {
      let s = setup({ ana: ["banned-letter"], bruno: ["banned-letter"] });
      s = ban(s, "B");
      s = ban(s, "C", "K");
      s = pass(s);
      s = act(s, { type: "callLetter", letter: "E" });
      return s;
    };
    expect(run()).toEqual(run());
  });
});
