import { config } from "./config";
import { detailsCard } from "./actions/cardDetails";
import { canPlayCard } from "./actions/playCard";
import { cancelWindow } from "./cancelWindow";
import { allCards, getCard } from "./cards";
import {
  allOrNothingClosed,
  waitingAllOrNothing,
} from "./cards/all-or-nothing";
import { waitingDouble } from "./cards/double";
import { defenses } from "./deck";
import { lastPlaceHold, lastPlaceRecipients } from "./getting/last-place";
import { toHeldCard } from "./hand";
import { canRedirectTo } from "./redirect";
import { peekNextPlayer } from "./turn";
import type {
  CardSource,
  CardDetails,
  CardId,
  GameState,
  HostView,
  HeldCard,
  LastPlaceCard,
  Letter,
  LetterState,
  PlayerId,
  PublicCard,
  PublicCardDetails,
  PublicGameEvent,
  PublicTimer,
  PublicView,
  RoundState,
  Timer,
} from "./types";
import { gameIsOver } from "./winners";
import { hiddenCount, mask, positionsOf } from "./word";

const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("") as Letter[];

/** A face-down card loses its id, so no screen can tell which defense it is. */
function publicCard(held: HeldCard): PublicCard {
  return held.faceUp
    ? { faceDown: false, card: held.card, roundsLeft: held.roundsLeft }
    : { faceDown: true };
}

/** The wrong-guess limit after every card's hook (Extra Life). */
export function maxWrongGuessesOf(state: GameState, player: PlayerId): number {
  return allCards().reduce(
    (max, card) => card.maxWrongGuesses?.(state, player, max) ?? max,
    state.settings.maxWrongGuesses,
  );
}

/**
 * What a correct guess by `guesser` scores before Toll: double the hidden
 * letters, after every card's hook (Double, All or Nothing). The returned
 * state has those cards used up.
 */
export function guessPoints(
  state: GameState,
  guesser: PlayerId | undefined,
): { state: GameState; points: number } {
  const { round } = state;
  if (!round) return { state, points: 0 };
  const plain = { state, points: 2 * hiddenCount(round.word, round.revealed) };
  if (guesser === undefined) return plain;
  return allCards().reduce(
    (now, card) => card.scoreGuess?.(now.state, guesser, now.points) ?? now,
    plain,
  );
}

/** The open card, resolved and masked; `null` when nothing is open or it is gone. */
function cardDetails(state: GameState): PublicCardDetails | null {
  const at = state.cardDetails;
  const found = at && detailsCard(state, at);
  return found
    ? { at, owner: found.owner, card: publicCard(found.card) }
    : null;
}

/** Each held player's last-place card: still waiting on a full hand, else the last in it. */
function lastPlaceCards(state: GameState): LastPlaceCard[] | null {
  const held = lastPlaceHold(state);
  if (!held) return null;
  return state.players.flatMap(({ id, hand }): LastPlaceCard[] => {
    if (!held.includes(id)) return [];
    const pending = state.pendingCards.find(
      (p) => p.player === id && p.source === "lastPlace",
    );
    const at: CardDetails = pending
      ? { kind: "pending", id: pending.id }
      : { kind: "hand", owner: id, index: hand.length - 1 };
    const found = detailsCard(state, at);
    return found ? [{ player: id, card: publicCard(found.card), at }] : [];
  });
}

// Field by field, so `onExpire` (an action) never reaches a screen.
function publicTimer(timer: Timer | null): PublicTimer | null {
  if (!timer) return null;
  const { id, kind, owner, durationMs, endsAt, heldUntil, remainingMs } = timer;
  return { id, kind, owner, durationMs, endsAt, heldUntil, remainingMs };
}

function letterState(round: RoundState | null, letter: Letter): LetterState {
  if (!round) return "unused";
  if (round.called.includes(letter))
    return positionsOf(round.word, letter).length > 0 ? "correct" : "wrong";
  if (round.removed.includes(letter)) return "removed";
  if (round.banned.some((b) => b.letter === letter)) return "banned";
  return "unused";
}

function tiles(state: GameState): (string | null)[] {
  const { round } = state;
  if (!round) return [];
  // rules.md: the word is revealed at the round end.
  const revealed =
    state.phase.kind === "roundEnd"
      ? mask(round.word, []).map((_, i) => i)
      : round.revealed;
  return mask(round.word, revealed);
}

/** At a round end: whether the podium comes next, else who gets the last-place card. */
function afterRound(state: GameState): PublicView["afterRound"] {
  if (state.phase.kind !== "roundEnd") return null;
  const podium = gameIsOver(state);
  return { podium, lastPlace: podium ? [] : lastPlaceRecipients(state) };
}

/** Whose turn it is, or whose it was when the round ended: the panels keep them current while the word is revealed. */
export function activePlayer({
  turn,
  phase,
}: Pick<PublicView, "turn" | "phase">): PlayerId | undefined {
  return (
    turn?.player ?? (phase.kind === "roundEnd" ? phase.lastPlayer : undefined)
  );
}

/** For the TV: no hidden letter, no face-down defense, no typed guess. */
export function publicView(state: GameState): PublicView {
  const { phase, round, settings } = state;
  // A Cut In scores for its own player, not the turn player.
  const guesser =
    phase.kind === "cutInGuess" ? phase.player : state.turn?.player;
  return {
    phase,
    settings,
    roundNumber: state.roundNumber,
    players: state.players.map(({ hand, streak, ...player }) => {
      const marks = allCards().map((c) => c.mark?.(state, player.id) ?? null);
      return {
        ...player,
        hand: hand.map(publicCard),
        streak: settings.shop ? null : streak,
        maxWrongGuesses: maxWrongGuessesOf(state, player.id),
        cursed: marks.includes("cursed"),
        blocked: marks.includes("blocked"),
        tolled: marks.includes("tolled"),
        pressured: marks.includes("pressured"),
        waitingDouble: waitingDouble(state, player.id),
        waitingAllOrNothing: waitingAllOrNothing(state, player.id),
      };
    }),
    tiles: tiles(state),
    category: round && settings.hints ? round.category : null,
    prizePosition: round?.prizePosition ?? null,
    letters: Object.fromEntries(
      alphabet.map((letter) => [letter, letterState(round, letter)]),
    ) as Record<Letter, LetterState>,
    turn: state.turn,
    nextPlayer: peekNextPlayer(state),
    effects: state.effects,
    pendingCards: lastPlaceHold(state)
      ? []
      : state.pendingCards.map((pending) => ({
          ...pending,
          card: publicCard(toHeldCard(pending.card)),
        })),
    lastPlaceCards: lastPlaceCards(state),
    cardDetails: cardDetails(state),
    events: state.events.map((event): PublicGameEvent => {
      if (event.kind === "cardEarned") {
        // A stolen card is the thief's last: revealed, with the rounds it had left
        const stolen =
          event.source === "steal"
            ? state.players.find((p) => p.id === event.player)?.hand.at(-1)
            : undefined;
        return { ...event, card: publicCard(stolen ?? toHeldCard(event.card)) };
      }
      if (event.kind === "shopBought") {
        const { discarded } = event;
        return {
          ...event,
          discarded: discarded && publicCard(toHeldCard(discarded)),
        };
      }
      return event;
    }),
    turnTimer: publicTimer(state.turnTimer),
    countdown: publicTimer(state.countdown),
    cancelWindow: cancelWindow(state),
    pauseReasons: state.pauseReasons,
    lastActionType: state.lastAction?.type ?? null,
    lastCard:
      state.lastAction?.type === "playCard" ? state.lastAction.card : null,
    // Only the points: the state with the cards used up is thrown away.
    wordValue: guessPoints(state, guesser).points,
    afterRound: afterRound(state),
  };
}

/** The cards whose details say why they can't be played (owner decision 232). */
const refusable = ["block", "toll", "pressure", "card-steal"] as const;
export type RefusableCard = (typeof refusable)[number];

export const isRefusable = (card: CardId): card is RefusableCard =>
  (refusable as readonly CardId[]).includes(card);

/** Face-up cards the acting player can play now, in hand order. */
function playable(state: GameState): CardId[] {
  const { phase } = state;
  const faceUp = (player: PlayerId) =>
    (state.players.find((p) => p.id === player)?.hand ?? [])
      .filter((h) => h.faceUp)
      .map((h) => h.card);

  if (phase.kind === "turn" || phase.kind === "afterMiss") {
    const player = phase.kind === "turn" ? state.turn?.player : phase.player;
    if (!player) return [];
    return faceUp(player).filter((card) => canPlayCard(state, player, card));
  }
  if (phase.kind === "reaction") {
    // canPlayCard refuses defenses, so the defense step checks them here,
    // with playDefense's own refusal while card details are open.
    if (state.cardDetails !== null) return [];
    const { target } = phase.attack;
    return faceUp(target).filter(
      (card) =>
        (defenses as readonly CardId[]).includes(card) &&
        getCard(card)?.canPlay(state, target) === true,
    );
  }
  return [];
}

/** The open card, when it is a face-up one in the turn player's hand. */
function openTurnCard(
  state: GameState,
): { owner: PlayerId; card: CardId } | null {
  const at = state.cardDetails;
  // Not a Second Chance after a miss: the button is for the turn only.
  if (!at || (at.kind ?? "hand") !== "hand" || state.phase.kind !== "turn")
    return null;
  const open = detailsCard(state, at);
  // A face-down card always says no, so it hints at nothing. Nor a Cut In or a
  // Pressure someone else could play now.
  if (!open?.card.faceUp || open.owner !== state.turn?.player) return null;
  return { owner: open.owner, card: open.card.card };
}

/** The turn player could play the open card if its details were closed. */
function openCardPlayable(state: GameState): boolean {
  const open = openTurnCard(state);
  return (
    open !== null &&
    canPlayCard({ ...state, cardDetails: null }, open.owner, open.card)
  );
}

/** screens.md, Other cards that can't be played. Asks the card's own rule. */
function openCardRefusal(state: GameState): HostView["openCardRefusal"] {
  const open = openTurnCard(state);
  if (!open || !isRefusable(open.card)) return null;
  const card = getCard(open.card);
  if (!card || card.canPlay(state, open.owner)) return null;
  const allPresent = {
    ...state,
    players: state.players.map((p) => ({ ...p, away: false })),
  };
  return card.canPlay(allPresent, open.owner) ? "onlyAway" : "noTarget";
}

function targets(state: GameState): PlayerId[] {
  const { phase } = state;
  const ids = state.players.filter((p) => !p.away).map((p) => p.id);
  if (phase.kind === "choosingTarget") {
    const { player, card } = phase.play;
    const canTarget = getCard(card)?.canTarget;
    return ids.filter(
      (id) => id !== player && (canTarget?.(state, player, id) ?? true),
    );
  }
  if (phase.kind === "choosingRedirectTarget") {
    // cards.md: redirected to anyone else, the attacker included, within the
    // attack card's own limit, as chooseRedirectTarget accepts.
    const { attack } = phase;
    return ids.filter((id) => canRedirectTo(state, attack, id));
  }
  return [];
}

/** For the admin: the word, playable cards and targets. Hands stay masked. */
export function hostView(state: GameState): HostView {
  return {
    ...publicView(state),
    word: state.round?.word ?? "",
    playable: playable(state),
    openCardPlayable: openCardPlayable(state),
    openCardRefusal: openCardRefusal(state),
    targets: targets(state),
    cutIn: state.players
      .filter((p) => canPlayCard(state, p.id, "cut-in"))
      .map((p) => p.id),
    pressure: state.players
      .filter(
        (p) =>
          p.id !== state.turn?.player && canPlayCard(state, p.id, "pressure"),
      )
      .map((p) => p.id),
    allOrNothingClosed: allOrNothingClosed(state),
  };
}

/** For the single screen: the word only while the host peeks at it. */
export function singleView(state: GameState): HostView {
  const view = hostView(state);
  return state.pauseReasons.includes("peek") ? view : { ...view, word: "" };
}

/**
 * getting-cards.md: a streak or prize card waits with room for it in the hand, shown
 * until the host continues. Without room it is the full-hand choice.
 */
export function isHeldCard(
  card: { player: PlayerId; source: CardSource },
  players: readonly { id: PlayerId; hand: readonly unknown[] }[],
): boolean {
  const owner = players.find((p) => p.id === card.player);
  return (
    (card.source === "streak" || card.source === "prize") &&
    owner !== undefined &&
    owner.hand.length < config.handSize
  );
}
