import { toHeldCard } from "../engine/hand";
import type {
  CardId,
  GameEvent,
  GameState,
  Player,
  ScreenMode,
} from "../engine/types";
import { makePlayer, makeRound, makeState, sampleSettings } from ".";

/** A last-place player: their new card, and the hand they had before it. */
export interface LastPlayer {
  name: string;
  card: CardId;
  hand?: CardId[];
}

export const davi: LastPlayer = { name: "Davi", card: "second-chance" };
export const daviDefense: LastPlayer = { name: "Davi", card: "shield" };
/** The longest name and the longest text. */
export const longest: LastPlayer = {
  name: "Ana Carolina Vasconcelos de Albuquerque",
  card: "toll",
};
/** The design's three, then its seven. Two long names and a long text at the end. */
export const three: LastPlayer[] = [
  { name: "Bia", card: "reverse" },
  { name: "Leo", card: "remove-1-letter" },
  { name: "Maria Clara", card: "banned-letter" },
];
export const seven: LastPlayer[] = [
  ...three,
  { name: "Davi", card: "shield" },
  { name: "Rui", card: "x-ray" },
  { ...longest, card: "banned-letter" },
  { name: "Guilherme Henrique Figueiredo", card: "x-ray" },
];
export const fullHand: CardId[] = ["block", "curse", "pressure"];

const idOf = ({ name }: LastPlayer) => name.toLowerCase().replace(/\s.*/, "");

const players = (last: LastPlayer[], withCard: boolean): Player[] => [
  makePlayer("nina", { name: "Nina", score: 25, roundPoints: 8 }),
  ...last.map((p) => {
    const hand = p.hand ?? [];
    const got = withCard && hand.length < 3 ? [p.card] : [];
    return makePlayer(idOf(p), {
      name: p.name,
      score: 6,
      hand: [...hand, ...got].map(toHeldCard),
    });
  }),
];

/** Round 3 just ended with Nina's guess; `last` are tied for last place. */
export function roundOver(last: LastPlayer[], screenMode: ScreenMode) {
  return makeState({
    settings: { ...sampleSettings, screenMode },
    phase: {
      kind: "roundEnd",
      end: { kind: "guessed", by: "nina" },
      revealed: [1, 6, 7],
    },
    players: players(last, false),
    round: makeRound({
      word: "aeroporto",
      category: "places",
      revealed: [0, 1, 2, 3, 4, 5, 6, 7, 8],
      prizePosition: 7,
      startingPlayer: "nina",
    }),
    roundNumber: 3,
    turn: null,
    nextId: 100,
  });
}

/** The same once the host pressed Próxima rodada: these cards on screen. */
export function heldCards(
  last: LastPlayer[],
  screenMode: ScreenMode,
  overrides?: Partial<GameState>,
): GameState {
  const waiting = last.filter((p) => p.hand?.length === 3);
  return {
    ...roundOver(last, screenMode),
    players: players(last, true),
    pendingCards: waiting.map((p, i) => ({
      id: 100 + i,
      player: idOf(p),
      card: p.card,
      source: "lastPlace",
    })),
    pauseReasons: waiting.length > 0 ? ["incomingCard"] : [],
    heldBack: [
      { kind: "lastPlaceCards", players: last.map(idOf) },
      { kind: "shopOrRoundStart" },
    ],
    events: [
      ...last.map((p, i): GameEvent => ({
        id: 110 + i,
        kind: "cardEarned",
        player: idOf(p),
        card: p.card,
        source: "lastPlace",
        fullHand: waiting.includes(p),
      })),
      { id: 130, kind: "lastPlaceShown" },
    ],
    lastAction: { type: "nextRound" },
    nextId: 131,
    ...overrides,
  };
}
