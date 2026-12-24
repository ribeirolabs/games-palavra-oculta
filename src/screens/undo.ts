import type { ActionInput, MessageKey, PublicView } from "../engine/types";
import { t } from "../i18n";

/** What each action is called on Desfazer; `null` for none. Every type, so a new one can't be missed. */
const what: Record<ActionInput["type"], MessageKey | null> = {
  openLobby: null,
  addPlayer: null,
  removePlayer: null,
  movePlayer: null,
  renamePlayer: null,
  updateSettings: null,
  createGame: null,
  openWords: null,
  swapWord: null,
  editWord: null,
  moreWords: null,
  startRound: "wire-undo.startRound",
  nextRound: "wire-undo.nextRound",
  // The round starts with it.
  closeLastPlaceCards: "wire-undo.nextRound",
  closeNobodyCanBuy: "wire-undo.nextRound",
  skipWord: "skip-word-engine.skipWord",
  endGame: "wire-undo.endGame",
  playAgain: null,
  backToLobby: null,
  callLetter: "wire-undo.callLetter",
  guessWord: "wire-undo.guessWord",
  judgeGuess: "wire-undo.judgeGuess",
  passTurn: "wire-undo.passTurn",
  setPause: null,
  timerExpired: null,
  playCard: "wire-undo.playCard",
  chooseTarget: "wire-undo.chooseTarget",
  // Steps only one card makes.
  choosePosition: "i18n-cards.x-ray.name",
  chooseLetter: "i18n-cards.banned-letter.name",
  chooseSteal: "i18n-cards.card-steal.name",
  playDefense: "wire-undo.playDefense",
  letAttackThrough: "wire-undo.letAttackThrough",
  chooseRedirectTarget: "i18n-cards.deflect.name",
  declineAfterMiss: "wire-undo.declineAfterMiss",
  resolveIncomingCard: "wire-undo.resolveIncomingCard",
  openCardDetails: null,
  closeCardDetails: null,
  shopChoose: "wire-undo.shopChoose",
  shopBuy: "wire-undo.shopBuy",
  shopSkip: "wire-undo.shopSkip",
  shopContinue: "wire-undo.shopContinue",
  playerLeaves: "wire-undo.playerLeaves",
  playerAway: "sit-out-types.playerAway",
  playerBack: "sit-out-types.playerBack",
  playerJoins: "wire-undo.playerJoins",
  setScreenMode: null,
  setTickSeconds: null,
  undo: null,
};

/** Both screens' Desfazer and keys. Nothing before the game's first step, nor while a card is open (decision 93). */
export function canUndo(view: PublicView): boolean {
  const type = view.lastActionType;
  return (
    type !== null &&
    type !== "createGame" &&
    type !== "playAgain" &&
    view.cardDetails === null
  );
}

/** What Desfazer would undo, by kind: "letra", "Bloqueio". The one place labels gain detail. */
export function undoDetail(view: PublicView): string | null {
  const { phase, lastActionType: type } = view;
  // "Ver o pódio" sends nextRound, but no round started.
  if (phase.kind === "podium" && type === "nextRound")
    return t("wire-undo.podium");
  if (phase.kind === "cutInGuess" && type === "playCard")
    return t("i18n-cards.cut-in.name");
  if (type === "playCard" || type === "chooseTarget") {
    const card =
      "play" in phase
        ? phase.play.card
        : phase.kind === "reaction"
          ? phase.attack.card
          : // It resolved at once.
            view.lastCard;
    if (card) return t(`i18n-cards.${card}.name`);
  }
  const key = type && what[type];
  return key ? t(key) : null;
}

/** `Meta+Z` is a Mac's Cmd Z. */
export const undoKeys = ["Ctrl+Z", "Meta+Z"] as const;
export const undoAria = "Control+Z Meta+Z";
