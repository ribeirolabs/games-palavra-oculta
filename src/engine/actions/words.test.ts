import { describe, expect, it } from "vitest";
import { makePlayer } from "../../fixtures";
import { words } from "../../words";
import { reduce } from "../reduce";
import { createRng } from "../rng";
import type {
  Action,
  ActionInput,
  GameEndMode,
  GameState,
  Phase,
  Settings,
} from "../types";
import { hostView, publicView } from "../view";
import { wordKey } from "../word";
import { buildGame } from "./createGame";
import { newLobby } from "./lobby";
import { pickWord } from "./startRound";
import { wordProblem } from "./words";

const act = (state: GameState, input: ActionInput, seed = 1) =>
  reduce(state, { ...input, now: 1000, seed } as Action);

const rounds = (count: number): GameEndMode => ({
  kind: "rounds",
  rounds: count,
});
const points: GameEndMode = { kind: "points", target: 500 };
const endless: GameEndMode = { kind: "endless" };

const lobby = (
  gameEnd: GameEndMode = rounds(10),
  settings?: Partial<Settings>,
): GameState => ({
  ...newLobby(),
  settings: { ...newLobby().settings, gameEnd, ...settings },
  players: [makePlayer("ana"), makePlayer("bruno"), makePlayer("carla")],
  nextId: 10,
});

const open = (state: GameState, seed = 1) =>
  act(state, { type: "openWords" }, seed);
const page = (gameEnd?: GameEndMode, settings?: Partial<Settings>) =>
  open(lobby(gameEnd, settings));
const listed = (state: GameState) => (state.words ?? []).map((w) => w.word);
const edit = (state: GameState, word: string, index = 0) =>
  act(state, { type: "editWord", index, word, category: "food" });

/** A round end, from a right guess. */
const endRound = (state: GameState) =>
  act(act(state, { type: "setPause", reason: "manual", paused: false }), {
    type: "judgeGuess",
    correct: true,
  });

/** The next turn, shop or podium, past any last-place card or full hand. */
function goOn(state: GameState, seed = 1): GameState {
  let next = state;
  while (next.phase.kind === "roundEnd" || next.pendingCards.length > 0) {
    const before = next;
    const pending = next.pendingCards[0]?.id ?? 0;
    next = act(next, { type: "nextRound" }, seed);
    next = act(next, { type: "closeLastPlaceCards" }, seed);
    next = act(
      next,
      { type: "resolveIncomingCard", pending, discard: "new" },
      seed,
    );
    // A card held with room in the hand can only be kept, in the empty slot.
    const owner = next.players.find(
      (p) => p.id === before.pendingCards[0]?.player,
    );
    next = act(
      next,
      {
        type: "resolveIncomingCard",
        pending,
        discard: owner?.hand.length ?? 0,
      },
      seed,
    );
    if (next === before) throw new Error("The next round never came");
  }
  return next;
}
const nextRound = (state: GameState, seed = 1) => goOn(endRound(state), seed);
const start = (state: GameState) => act(state, { type: "createGame" });

/** A game ended in round 4 of 10. */
const endedEarly = () => {
  let state = start(page());
  for (let i = 0; i < 3; i++) state = nextRound(state, 10 + i);
  expect(state.roundNumber).toBe(4);
  return act(state, { type: "endGame" });
};

describe("openWords", () => {
  it("lists one word per round, and starts nothing", () => {
    const state = page();
    expect(new Set(listed(state)).size).toBe(10);
    for (const entry of state.words!) expect(words).toContainEqual(entry);
    expect(state.phase).toEqual({ kind: "lobby", checking: true });
    expect(state.round).toBeNull();
    expect(state.usedWords).toEqual([]);
    expect(state.players.every((p) => p.hand.length === 0)).toBe(true);
  });

  it.each([points, endless])("lists 10 words in a $kind game", (gameEnd) => {
    expect(new Set(listed(page(gameEnd))).size).toBe(10);
  });

  it("is refused from an invalid lobby, mid-game and on the page", () => {
    const alone = { ...lobby(), players: [makePlayer("ana")] };
    expect(open(alone)).toBe(alone);
    const playing = start(page());
    expect(open(playing)).toBe(playing);
    const ended = endRound(playing);
    expect(open(ended)).toBe(ended);
    const checking = page();
    expect(open(checking)).toBe(checking);
  });

  it("resets the whole game from the podium, but the used words", () => {
    const podium: GameState = {
      ...endedEarly(),
      effects: [
        {
          id: 1,
          card: "toll",
          from: "ana",
          on: "bruno",
          sinceRound: 4,
          spent: false,
        },
      ],
      pendingCards: [{ id: 2, player: "ana", card: "toll", source: "prize" }],
      heldBack: [{ kind: "prizeDraw", player: "ana" }],
      pauseReasons: ["manual", "incomingCard"],
    };
    expect(podium.events).not.toEqual([]);
    const next = open(podium);
    const plain = act(podium, { type: "backToLobby" });
    expect(next.words).toHaveLength(10);
    expect(next).toEqual({
      ...plain,
      words: next.words,
      lastAction: next.lastAction,
      phase: { kind: "lobby", checking: true },
      usedWords: podium.usedWords,
    });
  });

  it("puts the words a game didn't reach first, then new ones", () => {
    const podium = endedEarly();
    expect(podium.usedWords).toHaveLength(4);
    const left = listed(podium);
    expect(left).toHaveLength(6);
    const next = listed(open(podium, 5));
    expect(next.slice(0, 6)).toEqual(left);
    expect(new Set([...podium.usedWords, ...next]).size).toBe(14);
  });

  it("repeats words only after the whole list is there", () => {
    const list = listed(page(rounds(words.length + 10)));
    expect(list).toHaveLength(words.length + 10);
    expect(new Set(list.slice(0, words.length)).size).toBe(words.length);
  });

  it("repeats a used word before a listed one", () => {
    const used = words.slice(0, -4).map((w) => w.word);
    const state = open({ ...endedEarly(), words: [], usedWords: used });
    const list = listed(state);
    expect(new Set(list).size).toBe(10);
    expect(new Set(list.slice(0, 4))).toEqual(
      new Set(words.slice(-4).map((w) => w.word)),
    );
  });
});

describe("the page's actions", () => {
  const actions: ActionInput[] = [
    { type: "swapWord", index: 0 },
    { type: "editWord", index: 0, word: "bolo", category: "food" },
    { type: "moreWords" },
  ];

  it.each(actions)("$type works only on the page", (action) => {
    expect(act(page(points), action)).not.toEqual(page(points));
    const list = page(points).words;
    const playing = start(page(points));
    const states: GameState[] = [
      { ...lobby(points), words: list },
      playing,
      act(playing, { type: "endGame" }),
    ];
    for (const state of states) expect(act(state, action)).toBe(state);
  });

  it.each([-1, 10, 0.5, NaN])("row %s doesn't exist", (index) => {
    const state = page();
    expect(act(state, { type: "swapWord", index })).toBe(state);
    expect(edit(state, "bolo", index)).toBe(state);
  });

  it("moreWords adds 10 and keeps the ones there", () => {
    const state = page(points);
    const more = act(state, { type: "moreWords" });
    expect(more.words).toHaveLength(20);
    expect(more.words!.slice(0, 10)).toEqual(state.words);
    expect(new Set(listed(more)).size).toBe(20);
  });

  it("moreWords is refused in a Rounds game", () => {
    const state = page();
    expect(act(state, { type: "moreWords" })).toBe(state);
  });

  it("swapWord changes only its row, to a word neither used nor listed", () => {
    const state = page();
    const free = words.filter((w) => !listed(state).includes(w.word));
    const last = free.pop()!;
    const usedWords = free.map((w) => w.word);
    const next = act({ ...state, usedWords }, { type: "swapWord", index: 3 });
    expect(next.words).toEqual(state.words!.with(3, last));
  });

  it("swapWord is refused when every word was used or is listed", () => {
    const state = { ...page(), usedWords: words.map((w) => w.word) };
    expect(act(state, { type: "swapWord", index: 3 })).toBe(state);
  });
});

describe("editWord", () => {
  it.each([
    ["", "empty"],
    ["  - ", "empty"],
    ["123", "empty"],
    ["bolo 2", "characters"],
    ["pingo d'água", "characters"],
    ["straße", "characters"],
    ["aЖ", "characters"],
    ["Ж", "characters"],
    ["a".repeat(24), "tooLong"],
    ["e\u0301".repeat(24), "tooLong"],
  ])("refuses %j: %s", (word, problem) => {
    const state = page();
    expect(wordProblem(state.words!, 0, word)).toBe(problem);
    expect(edit(state, word)).toBe(state);
  });

  it.each(["a".repeat(23), "e\u0301".repeat(23)])(
    "accepts 23 characters, %s",
    (word) => {
      expect(listed(edit(page(), word))[0]).toBe(word.normalize("NFC"));
    },
  );

  it("refuses a word on another row, whatever its accents and case", () => {
    const state = edit(page(), "jacare", 1);
    expect(wordProblem(state.words!, 0, "JACARÉ")).toBe("listed");
    expect(edit(state, "JACARÉ")).toBe(state);
  });

  it("accepts every word of the game's list as it is", () => {
    for (const { word } of words) {
      expect(wordProblem([], 0, word)).toBeNull();
      expect(listed(edit(page(), word)).includes(word)).toBe(true);
    }
  });

  it("accepts a new category for the same word", () => {
    const state = edit(page(), "bolo");
    const next = act(state, {
      type: "editWord",
      index: 0,
      word: "bolo",
      category: "objects",
    });
    expect(next.words).toEqual(
      state.words!.with(0, { word: "bolo", category: "objects" }),
    );
  });

  it("saves in lower case, without extra spaces", () => {
    expect(listed(edit(page(), "  Pão  de Mel "))[0]).toBe("pão de mel");
  });

  it("accepts a word from an earlier game tonight", () => {
    const state = { ...page(), usedWords: ["bolo"] };
    expect(listed(edit(state, "bolo"))[0]).toBe("bolo");
  });
});

describe("playing the list", () => {
  it("createGame starts round 1 paused, with the first word", () => {
    const state = page();
    const game = start(state);
    expect(game.phase).toEqual({ kind: "turn" });
    expect(game.round).toMatchObject(state.words![0]!);
    expect(game.words).toEqual(state.words!.slice(1));
    expect(game.usedWords).toEqual([state.words![0]!.word]);
    expect(game.pauseReasons).toEqual(["manual"]);
    expect(game.events.map((e) => e.kind)).not.toContain("cardEarned");
  });

  it("buildGame closes the page", () => {
    const game = buildGame(page(), { now: 1000, seed: 1 });
    expect(game.phase).toEqual({ kind: "lobby" });
  });

  it("plays the words in order", () => {
    const state = page(rounds(3));
    const one = start(state);
    const two = nextRound(one, 2);
    const three = nextRound(two, 3);
    expect([one, two, three].map((s) => s.round?.word)).toEqual(listed(state));
    expect(nextRound(three, 4).phase.kind).toBe("podium");
  });

  it("draws an unused word past the list", () => {
    let state = start(page(endless));
    for (let i = 0; i < 10; i++) state = nextRound(state, 20 + i);
    expect(state.roundNumber).toBe(11);
    expect(state.words).toEqual([]);
    expect(new Set(state.usedWords).size).toBe(11);
    expect(words.map((w) => w.word)).toContain(state.round?.word);
  });

  it("a round refused because nobody can play keeps the list", () => {
    const state: GameState = {
      ...start(page()),
      players: [],
      phase: { kind: "shop", order: [], index: 0, option: null },
    };
    expect(act(state, { type: "startRound" })).toBe(state);
  });

  it("takes one word for the round after the shop", () => {
    const list = page(rounds(10), { shop: true });
    const one = start(list);
    let state = goOn(endRound(one));
    expect(state.phase.kind).toBe("shop");
    expect(state.words).toEqual(one.words);
    while (state.phase.kind === "shop")
      state = act(state, { type: "shopSkip" });
    expect(state.round?.word).toBe(listed(list)[1]);
    expect(state.words).toEqual(list.words!.slice(2));
  });

  it("a typed word without accents keeps the accented one from being drawn", () => {
    const accented = words.find((w) => wordKey(w.word) === "JACARE")!;
    const others = words.filter((w) => w !== accented).map((w) => w.word);
    const left = others.pop()!;
    for (let seed = 0; seed < 20; seed++) {
      const used = [...others, " Jacare"];
      expect(pickWord(createRng(seed), used).word).toBe(left);
    }
  });

  it("the seed doesn't change the listed word", () => {
    const ended = endRound(start(page()));
    expect(goOn(ended, 7).round?.word).toBe(goOn(ended, 8).round?.word);
  });

  it("the same actions and seeds give the same game", () => {
    const game = () => {
      let state = act(page(points), { type: "swapWord", index: 2 }, 4);
      state = act(state, { type: "moreWords" }, 5);
      return open(act(nextRound(start(state), 6), { type: "endGame" }), 7);
    };
    expect(game()).toEqual(game());
  });
});

describe("leaving the page", () => {
  const back = (state: GameState) => act(state, { type: "backToLobby" });
  const withRounds = (state: GameState, count: number) =>
    act(state, {
      type: "updateSettings",
      settings: { gameEnd: rounds(count) },
    });

  it("Voltar keeps the list and forgets the used words", () => {
    const state = open(endedEarly());
    const next = back(state);
    expect(next.phase).toEqual({ kind: "lobby" });
    expect(next.words).toEqual(state.words);
    expect(next.usedWords).toEqual([]);
    expect(open(next, 9).words).toEqual(state.words);
  });

  it("only the number of rounds changes the list kept", () => {
    const state = page();
    const fewer = open(withRounds(back(state), 5), 9);
    expect(fewer.words).toEqual(state.words!.slice(0, 5));
    const more = open(withRounds(back(state), 12), 9);
    expect(more.words!.slice(0, 10)).toEqual(state.words);
    expect(new Set(listed(more)).size).toBe(12);
  });

  it("Voltar ao lobby at the podium drops the list", () => {
    expect(back(endedEarly()).words).toBeUndefined();
  });

  it("the single screen plays no list", () => {
    const single = (state: GameState) =>
      act(state, { type: "setScreenMode", mode: "single" });
    expect(start(single(back(page()))).words).toBeUndefined();
    const again = act(single(endedEarly()), { type: "playAgain" });
    expect(again.phase.kind).toBe("turn");
    expect(again.words).toBeUndefined();
  });

  it("the single screen skips the page", () => {
    const state = lobby(rounds(10), { screenMode: "single" });
    expect(open(state)).toBe(state);
    const podium = act(endedEarly(), { type: "setScreenMode", mode: "single" });
    expect(open(podium)).toBe(podium);
  });

  it("the screen mode can't change on the page", () => {
    const state = page();
    expect(act(state, { type: "setScreenMode", mode: "single" })).toBe(state);
  });

  it("switching screens mid-game keeps the list", () => {
    const game = start(page());
    const single = act(game, { type: "setScreenMode", mode: "single" });
    expect(single.words).toEqual(game.words);
    const split = act(single, { type: "setScreenMode", mode: "split" });
    expect(split.words).toEqual(game.words);
  });
});

describe("what the TV and old saves have", () => {
  it("no listed word reaches a view", () => {
    const checking = edit(page(), "bolo de fubá", 4);
    const view = publicView(checking);
    expect(view).not.toHaveProperty("words");
    expect(view.category).toBeNull();
    expect(view.tiles).toEqual([]);
    for (const state of [checking, start(checking)]) {
      const text = JSON.stringify(publicView(state));
      for (const word of listed(checking)) expect(text).not.toContain(word);
      expect(hostView(state)).not.toHaveProperty("words");
    }
  });

  it("an old save without a list goes on", () => {
    const old = act(lobby(), { type: "createGame" });
    expect(old.words).toBeUndefined();
    const next = nextRound(old);
    expect(next.roundNumber).toBe(2);
    expect(next.usedWords).toHaveLength(2);
    const podium = act(next, { type: "endGame" });
    expect((podium.phase as Phase).kind).toBe("podium");
    expect(open(podium).words).toHaveLength(10);
  });
});
