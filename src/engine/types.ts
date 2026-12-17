// Every shape the game shares. Changing one later is its own small task.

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
 * When a card can be played: `turn` before a letter or guess, `afterMiss`
 * (Second Chance, Banned Letter), `defense`, `outOfTurn` (Cut In).
 */
export type CardTiming = "turn" | "afterMiss" | "defense" | "outOfTurn";

/** Which choosing step opens after `playCard`. */
export type CardNeeds = "nothing" | "target" | "position" | "letter" | "steal";

export type CardChoice =
  | { kind: "target"; target: PlayerId }
  | { kind: "position"; position: number }
  | { kind: "letter"; letter: Letter }
  | { kind: "steal"; from: PlayerId; card: CardId };

export interface CardPlay {
  player: PlayerId;
  card: CardId;
}

/**
 * One card's rules. No rarity or expiry here: rare expiry is one rule for the
 * whole level (cards.md). The optional hooks are called by the turn logic.
 */
export interface CardDefinition {
  id: CardId;
  type: CardType;
  timing: CardTiming;
  needs: CardNeeds;
  canPlay(state: GameState, player: PlayerId): boolean;
  play(state: GameState, play: CardPlay, choice?: CardChoice): GameState;
  canTarget?(state: GameState, from: PlayerId, target: PlayerId): boolean;
  turnStart?(state: GameState, player: PlayerId): GameState;
  /** Seconds for this player's turn, or `null` to keep the setting. */
  turnSeconds?(state: GameState, player: PlayerId): number | null;
  scoreLetter?(state: GameState, player: PlayerId, points: number): number;
  scoreGuess?(state: GameState, player: PlayerId, points: number): number;
  afterGuessScored?(
    state: GameState,
    guesser: PlayerId,
    points: number,
  ): GameState;
  guessMissed?(state: GameState, player: PlayerId): GameState;
  maxWrongGuesses?(state: GameState, player: PlayerId, base: number): number;
  roundEnd?(state: GameState): GameState;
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

/** The 8 animals in design `lobby`. */
export type AvatarId =
  "cat" | "bear" | "rabbit" | "fox" | "owl" | "fish" | "mouse" | "frog";

export interface Player {
  id: PlayerId;
  name: string;
  avatar: AvatarId;
  score: number;
  hand: HeldCard[];
  status: "playing" | "left";
  /** Round they joined, for the last-place card. */
  joinedRound: number;
  streak: number;
  /** A carried streak stays frozen until its owner's first turn. */
  streakFrozen: boolean;
  /** Points this round, for All or Nothing and "points this time". */
  roundPoints: number;
  wrongGuesses: number;
  wrongLetters: number;
  out: boolean;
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
  /** Fraction of the letters that must stay hidden. */
  hiddenLimit: number;
}

export type RoundEnd =
  | { kind: "guessed"; by: PlayerId }
  | { kind: "completed" }
  | { kind: "nobody" };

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
  number: number;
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
  lettersCalled: number;
  guesses: number;
  cardsPlayed: number;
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
  remainingMs: number;
}

export type PauseReason =
  "manual" | "menu" | "peek" | "cardDetails" | "reaction" | "afterMiss";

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
}

/** No startup kind: with no game record the app shows the startup screen. */
export type Phase =
  | { kind: "lobby" }
  | { kind: "turn" }
  | { kind: "choosingTarget"; play: CardPlay }
  | { kind: "choosingPosition"; play: CardPlay }
  | { kind: "choosingLetter"; play: CardPlay }
  | { kind: "choosingSteal"; play: CardPlay }
  | { kind: "reaction"; attack: Attack }
  | { kind: "choosingRedirectTarget"; attack: Attack }
  | { kind: "afterMiss"; player: PlayerId; cards: CardId[] }
  | { kind: "cutInGuess"; player: PlayerId }
  | { kind: "roundEnd"; end: RoundEnd }
  | {
      kind: "shop";
      order: PlayerId[];
      index: number;
      option: ShopOption | null;
    }
  | { kind: "podium"; winners: PlayerId[] };

export interface CardDetails {
  owner: PlayerId;
  index: number;
}

/** Ids increase, so an animation replays only on a new event. */
export type GameEvent = { id: number } & (
  | {
      kind: "letterRevealed";
      player: PlayerId;
      letter: Letter;
      positions: number[];
      prize: boolean;
    }
  | { kind: "letterMissed"; player: PlayerId; letter: Letter }
  | {
      kind: "cardEarned";
      player: PlayerId;
      card: CardId;
      source: CardSource;
      fullHand: boolean;
    }
  | { kind: "attackHit"; attack: Attack }
  /** Shield or Capture. */
  | { kind: "attackDefended"; attack: Attack; defense: DefenseCardId }
  /** Reverse or Deflect. */
  | { kind: "attackRedirected"; attack: Attack; defense: DefenseCardId }
  | { kind: "roundEnded"; end: RoundEnd }
  | { kind: "podium"; winners: PlayerId[] }
  | { kind: "shopBought"; player: PlayerId; option: ShopOption }
  | { kind: "shopSkipped"; player: PlayerId }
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
  lastEvent: GameEvent | null;
  /** Deterministic ids for timers, events and effects. */
  nextId: number;
}
