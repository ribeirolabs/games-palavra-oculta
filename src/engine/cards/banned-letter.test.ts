import { beforeEach, describe, expect, it, vi } from "vitest";
import { makePlayer, makeRound, makeState } from "../../fixtures";
import { newRound } from "../actions/startRound";
import { toHeldCard } from "../hand";
import { reduce } from "../reduce";
import { startTimer } from "../timer";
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
import { hostView } from "../view";
import bannedLetter from "./banned-letter";

// Only the real Banned Letter plus fakes, so no other card's hooks run.
const { fakes } = vi.hoisted(() => ({
  fakes: {} as Partial<Record<string, CardDefinition>>,
}));
vi.mock("./index", () => ({
  getCard: (id: CardId) => (id === "banned-letter" ? bannedLetter : fakes[id]),
  allCards: () => [bannedLetter, ...Object.values(fakes)],
}));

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

/** "pão de queijo", ana to play holding `cards`, turn timer started at 0. */
function setup(
  cards: CardId[] = ["banned-letter"],
  over: { ana?: Partial<Player>; round?: Partial<RoundState> } = {},
  turn: PlayerId = "ana",
): GameState {
  const state = makeState({
    players: [
      makePlayer("ana", { hand: cards.map(toHeldCard), ...over.ana }),
      makePlayer("bruno"),
      makePlayer("carla"),
    ],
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

const play = (state: GameState, by: PlayerId = "ana") =>
  act(state, { type: "playCard", player: by, card: "banned-letter" });

/** Ana plays the card: the letter choice is open. */
const choosing = (state: GameState = setup()) => play(state);

const ban = (letter: Letter, state?: GameState) =>
  act(choosing(state), { type: "chooseLetter", letter });

describe("banned letter", () => {
  it("Banned Letter is a turn card", () => {
    expect(bannedLetter).toMatchObject({
      id: "banned-letter",
      type: "attack",
      timing: "turn",
      needs: "letter",
    });
  });

  it("holding only Banned Letter, a miss opens no pause", () => {
    const next = act(setup(), { type: "callLetter", letter: "Z" });
    expect(next.phase).toEqual({ kind: "turn" });
    expect(next.turn?.player).toBe("bruno");
    expect(player(next, "ana").hand).toEqual([toHeldCard("banned-letter")]);
  });

  it("after the letter is chosen the turn goes on", () => {
    const state = setup(["banned-letter"], { ana: { streak: 2 } });
    const next = ban("B", state);
    expect(next.round?.banned).toEqual([{ letter: "B", by: "ana" }]);
    expect(next.phase).toEqual({ kind: "turn" });
    expect(next.turn?.player).toBe("ana");
    expect(player(next, "ana").streak).toBe(2);
    const scored = act(next, { type: "callLetter", letter: "E" });
    expect(player(scored, "ana").score).toBe(2);
  });

  it("playing it leaves the turn timer running", () => {
    const state = setup();
    const next = ban("B", state);
    expect(next.turnTimer).toEqual(state.turnTimer);
    expect(next.turnTimer).toMatchObject({ owner: "ana", endsAt: 60000 });
  });

  it("is refused outside your own turn", () => {
    const state = setup();
    const holding: GameState = {
      ...state,
      players: state.players.map((p) =>
        p.id === "bruno" ? { ...p, hand: [toHeldCard("banned-letter")] } : p,
      ),
    };
    expect(play(holding, "bruno")).toBe(holding);
  });

  it("other players can't call it", () => {
    const banned = pass(ban("B"));
    expect(banned.turn?.player).toBe("bruno");
    expect(act(banned, { type: "callLetter", letter: "B" })).toBe(banned);
  });

  it("the banner can't call it either until the ban lifts (decision 128)", () => {
    const banned = ban("E");
    expect(act(banned, { type: "callLetter", letter: "E" })).toBe(banned);
    const lifted = pass(pass(pass(banned)));
    expect(lifted.turn?.player).toBe("ana");
    const next = act(lifted, { type: "callLetter", letter: "E" });
    expect(next.round?.revealed).toEqual([5, 9]);
    expect(player(next, "ana").score).toBe(2);
  });

  it("defense cards can't stop it", () => {
    const state = setup();
    const shielded: GameState = {
      ...state,
      players: state.players.map((p) =>
        p.id === "bruno" ? { ...p, hand: [toHeldCard("shield")] } : p,
      ),
    };
    const next = ban("B", shielded);
    expect(next.phase).toEqual({ kind: "turn" });
    expect(next.pauseReasons).not.toContain("reaction");
    expect(next.countdown).toBeNull();
    expect(player(next, "bruno").hand).toEqual([toHeldCard("shield")]);
  });

  it("the ban ends when your next turn starts", () => {
    const carla = pass(pass(ban("B")));
    expect(carla.turn?.player).toBe("carla");
    expect(carla.round?.banned).toHaveLength(1);
    const ana = pass(carla);
    expect(ana.turn?.player).toBe("ana");
    expect(ana.round?.banned).toEqual([]);
    expect(
      act(ana, { type: "callLetter", letter: "B" }).round?.called,
    ).toContain("B");
  });

  it("the ban ends when your turn would start, even if a card takes it", () => {
    fakes.block = {
      id: "block",
      type: "attack",
      timing: "turn",
      needs: "target",
      canPlay: () => true,
      play: (state) => state,
      turnStart: (state, id) => ({ state, skip: id === "ana" }),
    };
    const next = pass(pass(pass(ban("B"))));
    expect(next.turn?.player).toBe("bruno");
    expect(next.round?.banned).toEqual([]);
  });

  it("the ban ends when your seat comes round even if you are out", () => {
    const banned = pass(ban("B"));
    const out: GameState = {
      ...banned,
      players: banned.players.map((p) =>
        p.id === "ana" ? { ...p, out: true } : p,
      ),
    };
    const carla = pass(out);
    expect(carla.turn?.player).toBe("carla");
    expect(carla.round?.banned).toHaveLength(1);
    const bruno = pass(carla);
    expect(bruno.turn?.player).toBe("bruno");
    expect(bruno.round?.banned).toEqual([]);
  });

  it("a seat not yet reached keeps its ban", () => {
    const state = setup([], {
      round: { banned: [{ letter: "Q", by: "carla" }] },
    });
    const out: GameState = {
      ...state,
      players: state.players.map((p) =>
        p.id === "carla" ? { ...p, out: true } : p,
      ),
    };
    const next = pass(out);
    expect(next.turn?.player).toBe("bruno");
    expect(next.round?.banned).toEqual([{ letter: "Q", by: "carla" }]);
  });

  it("the ban ends with the round", () => {
    expect(newRound(ban("B"), { now, seed: 1 }).round?.banned).toEqual([]);
  });

  it("only bans of the seats reached lift", () => {
    const state = setup(
      [],
      {
        round: {
          banned: [
            { letter: "Q", by: "carla" },
            { letter: "B", by: "ana" },
          ],
        },
      },
      "carla",
    );
    const next = pass(state);
    expect(next.turn?.player).toBe("ana");
    expect(next.round?.banned).toEqual([{ letter: "Q", by: "carla" }]);
  });

  it("an already-called letter is refused and the choice stays open", () => {
    const open = choosing(
      setup(["banned-letter"], { round: { called: ["Z"] } }),
    );
    const next = act(open, { type: "chooseLetter", letter: "Z" });
    expect(next).toBe(open);
    expect(next.phase.kind).toBe("choosingLetter");
  });

  it("announces the banned letter, and nothing else", () => {
    const open = choosing();
    const next = act(open, { type: "chooseLetter", letter: "B" });
    expect(next.events).toEqual([
      { id: open.nextId, kind: "letterBanned", player: "ana", letter: "B" },
    ]);
    expect(next.nextId).toBe(open.nextId + 1);
  });

  it("a removed letter is refused", () => {
    const open = choosing(
      setup(["banned-letter"], { round: { removed: ["K"] } }),
    );
    expect(act(open, { type: "chooseLetter", letter: "K" })).toBe(open);
  });

  it("an already-banned letter can't be banned again (decision 118)", () => {
    const open = choosing(
      setup(["banned-letter"], {
        round: { banned: [{ letter: "Q", by: "carla" }] },
      }),
    );
    expect(open.phase.kind).toBe("choosingLetter");
    expect(act(open, { type: "chooseLetter", letter: "Q" })).toBe(open);
  });

  it("can't be played when no letter is left to ban", () => {
    const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("") as Letter[];
    const state = setup(["banned-letter"], {
      round: {
        called: alphabet.slice(0, 20),
        removed: alphabet.slice(20, 25),
        banned: [{ letter: "Z", by: "carla" }],
      },
    });
    expect(bannedLetter.canPlay(state, "ana")).toBe(false);
    expect(
      act(state, { type: "playCard", player: "ana", card: "banned-letter" }),
    ).toBe(state);
    expect(hostView(state).playable).not.toContain("banned-letter");
  });

  it("the pause after a miss offers only Second Chance", () => {
    const state = setup(["banned-letter", "second-chance"]);
    const missed = act(state, { type: "callLetter", letter: "Z" });
    expect(missed.phase).toMatchObject({
      kind: "afterMiss",
      cards: ["second-chance"],
    });
    expect(play(missed)).toBe(missed);
  });

  it("is played on your turn", () => {
    const state = setup();
    expect(hostView(state).playable).toEqual(["banned-letter"]);
    const open = play(state);
    expect(open.phase.kind).toBe("choosingLetter");
    expect(player(open, "ana").hand).toEqual([]);
    expect(open.turn?.cardsPlayed).toBe(1);
  });
});
