// Every shape the game shares. Changing one later is its own small task.

import type { WordEntry } from "../words";

// --- Ids and cards ---

export type PlayerId = string;

export type Letter =
  | "A"
  | "B"
  | "C"
  | "D"
  | "E"
  | "F"
  | "G"
  | "H"
  | "I"
  | "J"
  | "K"
  | "L"
  | "M"
  | "N"
  | "O"
  | "P"
  | "Q"
  | "R"
  | "S"
  | "T"
  | "U"
  | "V"
  | "W"
  | "X"
  | "Y"
  | "Z";

export type CardId =
  | "block"
  | "toll"
  | "banned-letter"
  | "pressure"
  | "card-steal"
  | "curse"
  | "cut-in"
  | "shield"
  | "reverse"
  | "deflect"
  | "capture"
  | "double"
  | "x-ray"
  | "second-chance"
  | "extra-life"
  | "all-or-nothing"
  | "remove-1-letter"
  | "remove-3-letters";

/** Fixed by cards.md. */
export type DefenseCardId = "shield" | "reverse" | "deflect" | "capture";

export type CardType = "attack" | "reaction" | "advantage";

/** Which card has which rarity is in `config.rarity`. */
export type Rarity = "common" | "uncommon" | "rare";

export interface HeldCard {
  card: CardId;
  faceUp: boolean;
  /** `null` for cards that aren't rare. */
  roundsLeft: number | null;
}

/**
 * When a card can be played: `turn` at any point of your own turn, `afterMiss`
 * (Second Chance), `defense`, `outOfTurn` at any point of another player's
 * turn (Cut In), `anyTurn` at any point of any player's turn (Pressure).
 */
export type CardTiming =
  "turn" | "afterMiss" | "defense" | "outOfTurn" | "anyTurn";

/**
 * Which choosing step opens after `playCard`. Card Steal uses `target` and
 * picks the card (`steal`) after the defense step.
 */
export type CardNeeds = "nothing" | "target" | "position" | "letter" | "steal";

export type CardChoice =
  | { kind: "target"; target: PlayerId }
  | { kind: "position"; position: number }
  | { kind: "letter"; letter: Letter }
  | { kind: "steal"; from: PlayerId; card: CardId };

export interface CardPlay {
  player: PlayerId;
  card: CardId;
  /** The played card's count, `null` for a card that doesn't expire. */
  roundsLeft?: number | null;
  /** The hand index it was played from; only for a card that needs nothing. */
  index?: number;
}

/**
 * One card's rules. No rarity or expiry here: rare expiry is one rule for the
 * whole level (cards.md). The turn logic calls each optional hook on every
 * registered card, and each card decides from the state whether it applies
 * (so Banned Letter can lift its ban in `turnStart`).
 */
export interface CardDefinition {
  id: CardId;
  type: CardType;
  timing: CardTiming;
  needs: CardNeeds;
  canPlay(state: GameState, player: PlayerId): boolean;
  /** `meta` is the action's `now` and `seed`; a card draws with `createRng(meta.seed, <card id>)`. */
  play(
    state: GameState,
    play: CardPlay,
    meta: ActionMeta,
    choice?: CardChoice,
  ): GameState;
  canTarget?(state: GameState, from: PlayerId, target: PlayerId): boolean;
  /** `skip: true` makes the player lose the turn (Block). */
  turnStart?(
    state: GameState,
    player: PlayerId,
  ): { state: GameState; skip: boolean };
  /** Seconds for this player's turn, or `null` to keep the setting. */
  turnSeconds?(state: GameState, player: PlayerId): number | null;
  scoreLetter?(
    state: GameState,
    player: PlayerId,
    points: number,
  ): { state: GameState; points: number };
  scoreGuess?(
    state: GameState,
    player: PlayerId,
    points: number,
  ): { state: GameState; points: number };
  afterGuessScored?(
    state: GameState,
    guesser: PlayerId,
    points: number,
  ): GameState;
  guessMissed?(state: GameState, player: PlayerId): GameState;
  maxWrongGuesses?(state: GameState, player: PlayerId, base: number): number;
  roundEnd?(state: GameState): GameState;
  /** The label a player's panel shows while this card's effect is on them. */
  mark?(
    state: GameState,
    player: PlayerId,
  ): "cursed" | "blocked" | "tolled" | "pressured" | null;
}

/**
 * A card that keeps acting after it is played: Block, Curse, Double, Toll,
 * Pressure, Extra Life, All or Nothing. `spent` keeps a marker after it
 * applies, such as Block's "just lost a turn".
 */
export interface ActiveEffect {
  id: number;
  card: CardId;
  from: PlayerId;
  on: PlayerId;
  sinceRound: number;
  spent: boolean;
  /** The hand well a waiting Double or All or Nothing sits in. Missing in older saves: counts as 0. */
  slot?: number;
}

export type CardSource =
  "start" | "streak" | "prize" | "lastPlace" | "shop" | "capture" | "steal";

/** A card on its way to a hand, waiting for the full-hand choice. */
export interface PendingCard {
  id: number;
  player: PlayerId;
  card: CardId;
  source: CardSource;
}

export type ShopOption = "defense" | "common" | "uncommon" | "rare";

// --- Players, settings and round ---

export interface Player {
  id: PlayerId;
  name: string;
  score: number;
  hand: HeldCard[];
  /** Round they joined, for the last-place card. */
  joinedRound: number;
  streak: number;
  /** A carried streak stays frozen until its owner's first turn. */
  streakFrozen: boolean;
  /** Points this round, for All or Nothing and "points this time". */
  roundPoints: number;
  /** Double's part of the round's letter and X-Ray points. Missing when 0 and in older saves. */
  doublePoints?: number;
  wrongGuesses: number;
  wrongLetters: number;
  out: boolean;
  /** Marked away by the host (screens.md, Player away), apart from `out`. Missing when present and in older saves. */
  away?: boolean;
}

export type GameEndMode =
  | { kind: "rounds"; rounds: number }
  | { kind: "points"; target: number }
  | { kind: "endless" };

export type ScreenMode = "single" | "split";

export interface Settings {
  gameEnd: GameEndMode;
  turnSeconds: number;
  screenMode: ScreenMode;
  maxWrongGuesses: number;
  /** `null` means no limit. */
  maxWrongLetters: number | null;
  hints: boolean;
  shop: boolean;
  streakLength: number;
  shopPrices: Record<ShopOption, number>;
  /** Missing in older saves: read it with `tickSeconds` from config. */
  tickSeconds?: number;
  /** Missing in older saves: read it with `startingCards` from config. */
  startingCards?: number;
}

export type RoundEnd =
  | {
      kind: "guessed";
      by: PlayerId;
      /** What the guess scored before any Toll. Missing only in older saves. */
      points?: number;
      /**
       * What Tolls took from the guess: one entry per player, their Tolls added
       * up, only above 0. Missing when nothing was taken and in older saves.
       */
      tolls?: { player: PlayerId; points: number }[];
      /**
       * Double's part of the word points the guesser kept after any Toll, and
       * `2^n` for their `n` Doubles. Set together, only when that part is above
       * 0; missing otherwise and in older saves.
       */
      doublePoints?: number;
      doubleTimes?: number;
    }
  /** `by` revealed the last letter. */
  | { kind: "completed"; by?: PlayerId }
  /** `skipped`: the host skipped the word, so not everyone was out. */
  | { kind: "nobody"; skipped?: true };

export type RevealSource = "letter" | "x-ray" | "guess";

/** What getting cards receives when letters are revealed. */
export interface Reveal {
  player: PlayerId;
  positions: number[];
  source: RevealSource;
}

export interface BannedLetter {
  letter: Letter;
  by: PlayerId;
}

export interface RoundState {
  word: string;
  category: string;
  prizePosition: number | null;
  prizeLost: boolean;
  revealed: number[];
  called: Letter[];
  removed: Letter[];
  banned: BannedLetter[];
  startingPlayer: PlayerId;
}

export interface TurnState {
  player: PlayerId;
  /**
   * Turn time left when the open pick's cancel window started. `null`: the
   * pick has no window. Missing before the turn's first pick and in older saves.
   */
  cancelFromMs?: number | null;
}

export type LetterState = "unused" | "correct" | "wrong" | "banned" | "removed";

// --- Timers and pauses ---

export type TimerKind = "turn" | "reaction" | "afterMiss" | "shop";

export interface Timer {
  id: string;
  kind: TimerKind;
  /** Room for per-player remaining time (technical.md). */
  owner: PlayerId | null;
  durationMs: number;
  /** `null` while paused. */
  endsAt: number | null;
  /** Running, but the count only starts then: a streak card's, a full-hand choice's or a defense reveal's scene plays first. */
  heldUntil?: number;
  remainingMs: number;
  /** Reduced by `timerExpired` with fresh `now` and `seed`. The turn timer has none. */
  onExpire?: ActionInput;
}

export type PauseReason =
  | "manual"
  | "menu"
  | "peek"
  | "cardDetails"
  | "reaction"
  | "afterMiss"
  | "incomingCard";

// --- Phases and events ---

/** Lets Reverse after Deflect find the deflector. */
export interface ChainLink {
  by: PlayerId;
  defense: DefenseCardId;
  to: PlayerId;
}

export interface Attack {
  card: CardId;
  from: PlayerId;
  target: PlayerId;
  chain: ChainLink[];
  /** Who played the card, through every redirect. Missing in older saves: the turn player. */
  caster?: PlayerId;
  /** The attack card's count, `null` for a card that doesn't expire. */
  roundsLeft?: number | null;
}

/** No startup kind: with no game record the app shows the startup screen. */
export type Phase =
  /** `checking` while the words page is open. The list stays out of here: the TV sees the phase. */
  | { kind: "lobby"; checking?: true }
  | { kind: "turn" }
  | { kind: "choosingTarget"; play: CardPlay }
  | { kind: "choosingPosition"; play: CardPlay }
  | { kind: "choosingLetter"; play: CardPlay }
  | { kind: "choosingSteal"; play: CardPlay }
  | {
      kind: "reaction";
      attack: Attack;
      /** The hand indexes of the target's defenses that this attack turns up. Missing with none, and in older saves. */
      revealed?: number[];
    }
  | { kind: "choosingRedirectTarget"; attack: Attack }
  | {
      kind: "afterMiss";
      player: PlayerId;
      cards: CardId[];
      /** The wrong letter that opened the pause; missing after a wrong guess. */
      missed?: Letter;
    }
  | {
      kind: "cutInGuess";
      player: PlayerId;
      /** The played Cut In's count, for a skip that gives it back. Missing in older saves. */
      roundsLeft?: number | null;
    }
  | {
      kind: "roundEnd";
      end: RoundEnd;
      /**
       * The positions the round's end turned over, as in the `roundEnded`
       * event. Set after a guess and on "nobody", missing after a completed
       * word. Not the round's `revealed`, which lists the positions already
       * shown.
       */
      revealed?: number[];
      /** Whose turn it was, still shown as the current player while the word is revealed. Missing on "nobody" and in older saves. */
      lastPlayer?: PlayerId;
    }
  | {
      kind: "shop";
      order: PlayerId[];
      index: number;
      option: ShopOption | null;
      /**
       * Nobody can pay: the "nobody can buy" notice waits for Continuar
       * (`closeNobodyCanBuy`). `index` is `order.length`, so nobody has a turn.
       */
      nobodyCanBuy?: true;
      /**
       * What the player at `index` just bought: the shop waits for Continuar
       * (`shopContinue`) with no clock. Missing in older saves.
       */
      bought?: ShopOption;
    }
  | { kind: "podium"; winners: PlayerId[] };

/** What the details modal points at. `kind` is optional on a hand card so the shape from engine-card-details stays valid. */
export type CardDetails =
  | { kind?: "hand"; owner: PlayerId; index: number }
  /** A card waiting for a full-hand choice: `PendingCard.id`. */
  | { kind: "pending"; id: number }
  /** The attack card being aimed (choosingTarget) or answered (reaction, choosingRedirectTarget). */
  | { kind: "attack" }
  /** A Double or All or Nothing the player already played, active until their turn ends. No `card` is a Double, as in older saves. */
  | { kind: "waiting"; owner: PlayerId; card?: "all-or-nothing" };

/** A step a full-hand choice holds back. engine-resume-after-choice runs them in order once no card waits. */
export type HeldBack =
  | { kind: "prizeDraw"; player: PlayerId }
  /** The rest of the next-round sequence after the last-place card: the shop, or the round start. */
  | { kind: "shopOrRoundStart" }
  /** The last-place cards stay on screen, for these players, until the host continues. */
  | { kind: "lastPlaceCards"; players: PlayerId[] };

/** Ids increase, so an animation replays only on a new event. */
export type GameEvent = { id: number } & (
  | {
      kind: "letterRevealed";
      player: PlayerId;
      letter: Letter;
      positions: number[];
      prize: boolean;
      /** What the letter scored, after card hooks: 0 under Curse, doubled under Double, 0 for an X-Ray that finds one position. */
      points: number;
    }
  | { kind: "letterMissed"; player: PlayerId; letter: Letter }
  | {
      kind: "cardEarned";
      player: PlayerId;
      card: CardId;
      source: CardSource;
      waits: boolean;
      /** Who lost it, when `source` is `steal`. */
      from?: PlayerId;
    }
  | { kind: "attackHit"; attack: Attack }
  /** Shield or Capture. */
  | {
      kind: "attackDefended";
      attack: Attack;
      defense: DefenseCardId;
      /** The defense's slot in the target's hand before it was played, as the countdown drew it. */
      index?: number;
    }
  /** Reverse or Deflect. */
  | {
      kind: "attackRedirected";
      attack: Attack;
      defense: DefenseCardId;
      /** The defense's slot in the target's hand before it was played, as the countdown drew it. */
      index?: number;
    }
  /** The attack turns the target's face-down defenses up. It names none of them. */
  | {
      kind: "defensesRevealed";
      attack: Attack;
      /** Their hand indexes, in hand order. */
      revealed: number[];
    }
  | {
      kind: "roundEnded";
      end: RoundEnd;
      /**
       * Positions still hidden when the round ended, which the end screen turns
       * over, in ascending order. Empty after a completed word. Not the
       * round's `revealed`, which lists the positions already shown.
       */
      revealed: number[];
    }
  | { kind: "podium"; winners: PlayerId[] }
  /** A card left the hand and opened its choice. A card with nothing to choose sends none. */
  | {
      kind: "cardPlayed";
      player: PlayerId;
      card: CardId;
      /** The card's place in the hand before the play. */
      index: number;
    }
  | { kind: "letterBanned"; player: PlayerId; letter: Letter }
  /** Remove 1 Letter or Remove 3 Letters acted. */
  | {
      kind: "lettersRemoved";
      player: PlayerId;
      card: CardId;
      /** The card's place in the hand before the play. */
      index: number;
      /** The letters this play removed, in the order drawn. */
      letters: Letter[];
    }
  | { kind: "doublePlayed"; player: PlayerId }
  /**
   * Every active Double of the player ended: `scored` on a right word guess,
   * not when the turn or the round ends without one. None when a letter, an
   * X-Ray, a Cut In guess or a leaving player ends it.
   */
  | { kind: "doubleEnded"; player: PlayerId; scored: boolean }
  | { kind: "allOrNothingPlayed"; player: PlayerId }
  /**
   * The bet ended: `paid` tripled a right word guess, `wiped` took the round's
   * points on a miss, `lost` did neither, because half or less was hidden at
   * the guess or the turn ended without one. None when a letter, an X-Ray, a
   * Cut In guess or a leaving player ends it.
   */
  | {
      kind: "allOrNothingEnded";
      player: PlayerId;
      outcome: "paid" | "wiped" | "lost";
    }
  | {
      kind: "shopBought";
      player: PlayerId;
      option: ShopOption;
      /** The hand card thrown away for a full hand, or `null`. */
      discarded: CardId | null;
      /** The hand slot `discarded` came from, or `null`. */
      discardedIndex: number | null;
    }
  /** A shop turn that ended without a purchase: Pular. */
  | { kind: "shopSkipped"; player: PlayerId }
  /** Continuar after a purchase: the next buyer comes in, or the shop closes. */
  | { kind: "shopContinued"; player: PlayerId; option: ShopOption }
  /** Nobody can afford the cheapest option: the "nobody can buy" notice comes up. */
  | { kind: "shopSkipped"; player: null; reason: "nobodyCanBuy" }
  /** The last-place cards come up together and wait for the host. */
  | { kind: "lastPlaceShown" }
  /** The host continued: they go away. */
  | { kind: "lastPlaceClosed" }
  /**
   * The full-hand choice was made, as in the action. It names no card, since
   * one may be a face-down defense: the view before the action has them.
   */
  | {
      kind: "incomingCardResolved";
      /** The waiting card's id. */
      pending: number;
      discard: number | "new";
    }
);

// --- Game state ---

export interface GameState {
  phase: Phase;
  settings: Settings;
  /** In turn order. */
  players: Player[];
  round: RoundState | null;
  roundNumber: number;
  turn: TurnState | null;
  effects: ActiveEffect[];
  pendingCards: PendingCard[];
  cardDetails: CardDetails | null;
  turnTimer: Timer | null;
  countdown: Timer | null;
  pauseReasons: PauseReason[];
  /** Events of the last action. Ids increase, so an animation plays once. */
  events: GameEvent[];
  /** Set by `reduce` on every action except `undo`. */
  lastAction: ActionInput | null;
  /** Deterministic ids for timers, events and effects. */
  nextId: number;
  /** Words played since the lobby, so none repeats, not even on play again. */
  usedWords: string[];
  /** The checked words still to be played, in order. Missing without the words page and in older saves. */
  words?: WordEntry[];
  /** Missing or empty: nothing held back. */
  heldBack?: HeldBack[];
}

// --- Actions ---

/** What screens dispatch. */
export type ActionInput =
  // Lobby
  | { type: "openLobby" }
  | { type: "addPlayer"; name: string }
  | { type: "removePlayer"; player: PlayerId }
  | { type: "movePlayer"; player: PlayerId; toIndex: number }
  | { type: "renamePlayer"; player: PlayerId; name: string }
  | { type: "updateSettings"; settings: Partial<Settings> }
  | { type: "createGame" }
  // Words page
  /** Opens it, from the lobby or the podium. */
  | { type: "openWords" }
  /** Draws another word for the row. */
  | { type: "swapWord"; index: number }
  | {
      type: "editWord";
      index: number;
      word: string;
      category: WordEntry["category"];
    }
  /** Not in Rounds games, which list one word per round. */
  | { type: "moreWords" }
  // Rounds
  | { type: "startRound" }
  | { type: "nextRound" }
  /** Continuar on the last-place cards. */
  | { type: "closeLastPlaceCards" }
  /** Continuar on the "nobody can buy" notice. */
  | { type: "closeNobodyCanBuy" }
  /** Ends the round with no winner (rules.md, Round end). */
  | { type: "skipWord" }
  | { type: "endGame" }
  | { type: "playAgain" }
  | { type: "backToLobby" }
  // Turn
  | { type: "callLetter"; letter: Letter }
  /** Typed, single mode. */
  | { type: "guessWord"; guess: string; by?: PlayerId }
  /** Marked by the host, split mode. */
  | { type: "judgeGuess"; correct: boolean; by?: PlayerId }
  | { type: "passTurn" }
  | { type: "setPause"; reason: PauseReason; paused: boolean }
  | { type: "timerExpired"; timerId: string }
  // Cards
  | { type: "playCard"; player: PlayerId; card: CardId }
  | { type: "chooseTarget"; target: PlayerId }
  | { type: "choosePosition"; position: number }
  | { type: "chooseLetter"; letter: Letter }
  | { type: "chooseSteal"; from: PlayerId; card: CardId }
  /** `by`, from the screens: a second click finds the attack on someone else, and does nothing. */
  | { type: "playDefense"; card: DefenseCardId; by?: PlayerId }
  | { type: "letAttackThrough" }
  | { type: "chooseRedirectTarget"; target: PlayerId }
  | { type: "declineAfterMiss" }
  | { type: "resolveIncomingCard"; pending: number; discard: number | "new" }
  | { type: "openCardDetails"; details: CardDetails }
  | { type: "closeCardDetails" }
  // Shop
  /** `null` goes back to the option step (the admin's Voltar). */
  | { type: "shopChoose"; option: ShopOption | null }
  | { type: "shopBuy"; discard?: number }
  | { type: "shopSkip" }
  /** Continuar, once the bought card is in the hand. */
  | { type: "shopContinue" }
  // Corrections
  | { type: "playerLeaves"; player: PlayerId }
  | { type: "playerAway"; player: PlayerId }
  | { type: "playerBack"; player: PlayerId }
  | { type: "playerJoins"; name: string }
  | { type: "setScreenMode"; mode: ScreenMode }
  | { type: "setTickSeconds"; seconds: number }
  | { type: "undo" };

/** Time and randomness come in with every action; the engine never makes them. */
export interface ActionMeta {
  now: number;
  seed: number;
}

export type Action = ActionInput & ActionMeta;

/** Each `src/engine/actions/*.ts` default-exports one partial map. */
export type ActionHandlers = {
  [K in Action["type"]]?: (
    state: GameState,
    action: Extract<Action, { type: K }>,
  ) => GameState;
};

// --- Views ---

/** A face-down card shows no id, so the TV can't leak which defense it is. */
export interface FaceDownCard {
  faceDown: true;
}

export type PublicCard =
  FaceDownCard | { faceDown: false; card: CardId; roundsLeft: number | null };

export type PublicPlayer = Omit<Player, "hand" | "streak"> & {
  hand: PublicCard[];
  /** `null` with the shop on. */
  streak: number | null;
  /** After Extra Life and other hooks; computed by engine-public-view. */
  maxWrongGuesses: number;
  /** From the cards' `mark` hooks, so the view runs no card rule. */
  cursed: boolean;
  blocked: boolean;
  tolled: boolean;
  pressured: boolean;
  /** `slot` is the first active Double's; `times` is 2 for one, 4 for two, 8 for three. */
  waitingDouble: { slot: number; times: number } | null;
  /** A played All or Nothing's well; `closed` once half or less of the word is hidden, so the guess counts as normal. */
  waitingAllOrNothing: { slot: number; closed: boolean } | null;
};

export type PublicPendingCard = Omit<PendingCard, "card"> & {
  card: PublicCard;
};

export type PublicTimer = Omit<Timer, "onExpire">;

type CardEarnedEvent = Extract<GameEvent, { kind: "cardEarned" }>;
type ShopBoughtEvent = Extract<GameEvent, { kind: "shopBought" }>;

export type PublicGameEvent =
  | Exclude<GameEvent, CardEarnedEvent | ShopBoughtEvent>
  | (Omit<CardEarnedEvent, "card"> & { card: PublicCard })
  | (Omit<ShopBoughtEvent, "discarded"> & { discarded: PublicCard | null });

/** The open card, resolved and masked by the view: a face-down defense has no id. */
export interface PublicCardDetails {
  at: CardDetails;
  owner: PlayerId;
  card: PublicCard;
}

/** A last-place card on screen; `at` opens its details. */
export interface LastPlaceCard {
  player: PlayerId;
  card: PublicCard;
  at: CardDetails;
}

/** For the TV. Face-down defenses are masked everywhere. */
export interface PublicView {
  phase: Phase;
  settings: Settings;
  roundNumber: number;
  players: PublicPlayer[];
  /** A hidden letter is `null`; spaces and hyphens are shown. */
  tiles: (string | null)[];
  /** `null` when hints are off. */
  category: string | null;
  prizePosition: number | null;
  letters: Record<Letter, LetterState>;
  /** Whose turn it is and what they did. */
  turn: TurnState | null;
  /** Computed by engine-public-view, so components never run rules. */
  nextPlayer: PlayerId | null;
  effects: ActiveEffect[];
  /** Empty while the last-place cards are shown: the choice comes after them. */
  pendingCards: PublicPendingCard[];
  /** The last-place cards waiting for the host to continue, in turn order. */
  lastPlaceCards: LastPlaceCard[] | null;
  cardDetails: PublicCardDetails | null;
  /** Events of the last action. */
  events: PublicGameEvent[];
  turnTimer: PublicTimer | null;
  countdown: PublicTimer | null;
  /** How long Cancelar still works on the open pick, or `null` for a pick with no limit and outside a pick. */
  cancelWindow: PublicTimer | null;
  pauseReasons: PauseReason[];
  /** The type only, never the payload, so a typed wrong guess can't leak. */
  lastActionType: ActionInput["type"] | null;
  /** The card just played, when the last action was `playCard`; never a defense. */
  lastCard: CardId | null;
  /**
   * What a correct guess scores now: double the hidden letters, with the
   * guesser's active Doubles and All or Nothing counted, and Toll not.
   */
  wordValue: number;
  /**
   * At a round end: who gets the last-place card and whether the podium comes
   * next. `null` outside a round end; missing until engine-next-round fills it.
   */
  afterRound?: { lastPlace: PlayerId[]; podium: boolean } | null;
}

/**
 * For the admin and single screen. The single screen shows the word only in
 * the peek moment. Face-down defenses stay masked: the host can't know them.
 */
export type HostView = PublicView & {
  word: string;
  /** Computed by engine-public-view: cards the acting player can play now. */
  playable: CardId[];
  /**
   * The open card is a face-up one in the turn player's hand that they could
   * play now with its details closed: `playable` is empty while they are open.
   */
  openCardPlayable: boolean;
  /**
   * Why the open card, the turn player's Block, Toll, Pressure or Card Steal,
   * can't be played: nobody it can pick, or only away players left to pick.
   * `null` when its own rule accepts it, and for any other card.
   */
  openCardRefusal: "noTarget" | "onlyAway" | null;
  /** Computed by engine-public-view: valid targets for the current choosing step. */
  targets: PlayerId[];
  /** Computed by engine-public-view: players who can play Cut In now. */
  cutIn: PlayerId[];
  /** Players who can play Pressure now, out of turn: never the turn player. */
  pressure: PlayerId[];
  /**
   * Why the turn player's All or Nothing can't be played, one at a time:
   * half or less of the word hidden, a bet already on, no round points.
   * `null` when nothing blocks it, or with no round or turn.
   */
  allOrNothingClosed: "half" | "active" | "noPoints" | null;
};

// --- Translations ---

/**
 * One property per `src/i18n/pt-BR/<task-id>.ts`, added there with
 * `declare module`. Its value is that file's object of strings.
 */
// eslint-disable-next-line @typescript-eslint/no-empty-object-type -- empty on purpose: each translation file adds its property by declaration merging
export interface Messages {}

/** `'<file>.<key>'` for every file and key in `Messages`. One level of keys only. */
export type MessageKey = {
  [F in keyof Messages & string]: `${F}.${keyof Messages[F] & string}`;
}[keyof Messages & string];
