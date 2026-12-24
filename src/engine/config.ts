import type { CardId, Rarity, Settings } from "./types";

// Tunable numbers of the game, in one place.
// Labels: "Proposed" = tune in playtesting, "Scope" = stated by the scope,
// "Pending G<n>" = placeholder for an open question; build no rule on it yet.
export const config = {
  // Scope (cards.md): cards a player can hold
  handSize: 3,
  // Proposed (cards.md): which card has which rarity
  rarity: {
    common: [
      "remove-1-letter",
      "second-chance",
      "shield",
      "deflect",
      "pressure",
      "banned-letter",
    ],
    uncommon: [
      "block",
      "double",
      "x-ray",
      "extra-life",
      "reverse",
      "capture",
      "curse",
      "card-steal",
    ],
    rare: ["cut-in", "all-or-nothing", "toll", "remove-3-letters"],
  } satisfies Record<Rarity, readonly CardId[]>,
  // Scope (cards.md): rounds a rare card stays in hand
  rareExpiryRounds: 3,
  // Scope (getting-cards.md): cards each player starts with, up to `handSize`
  startingCards: 1,
  // Scope (getting-cards.md): correct letters in a row that earn a card
  streakLength: { default: 3, max: 5 },
  // Proposed: chance a streak card is rare
  streakRareChance: 1 / 3,
  // Scope: getting-cards.md (owner's answer to G24): shop defense and last place
  defenseOdds: { common: 2 / 3, uncommon: 1 / 3 },
  // Scope: getting-cards.md (owner's answer to G23)
  startingHandOdds: { common: 2 / 3, uncommon: 1 / 3 },
  // Proposed: rarity odds of the prize letter's card
  prizeOdds: { common: 0.6, uncommon: 0.3, rare: 0.1 },
  // Proposed (getting-cards.md, owner decision 84): chance a word gets a prize star
  prizeStarChance: 1 / 3,
  // Proposed: chance the last-place card is rare
  lastPlaceRareChance: 1 / 10,
  // Scope: first round the last-place card is given
  lastPlaceFromRound: 2,
  // Scope: first round the shop opens
  shopFromRound: 2,
  // Scope: seconds each player has in the shop
  shopSeconds: 15,
  // Scope: shop prices in points (open question Q6: are its prices right?)
  shopPrices: { defense: 2, common: 2, uncommon: 4, rare: 7 },
  // Scope: cards.md: All or Nothing only while more than half is hidden (fixed)
  hiddenLimit: 0.5,
  // Scope (technical.md): seconds left when the turn timer warns
  timerWarningSeconds: 15,
  // Scope (technical.md, Sound): last seconds of a countdown that tick; 0 is off
  tickSeconds: { default: 10, choices: [0, 5, 10, 15] as readonly number[] },
  // Scope (rules.md): turn seconds a correct letter gives back
  correctLetterSeconds: 10,
  // Scope (cards.md): turn seconds under Pressure
  pressureSeconds: 5,
  // Scope (rules.md, Turns): seconds the turn timer waits for a played card's
  // scene. They cover the animations' timing files.
  cardWaitSeconds: {
    removed: 2.35,
    // Several cards spread first, then leave one after the other.
    removedSeveral: 0.15,
    removedNext: 0.15,
    // Double and All or Nothing, played from their details.
    waiting: 1.14,
    revealed: 3.7,
    revealedNext: 0.3,
    banned: 0.99,
    secondChance: 0.77,
    extraLife: 0.88,
    hit: 0.9,
    letThrough: 3.79,
    shield: 4.08,
    capture: 4.68,
    reversed: 2.03,
    // A Deflect with nobody to pick.
    deflected: 2.38,
    stolen: 2.64,
  },
  // Scope (rules.md, Turns): seconds the turn timer waits for the scene of a
  // Continuar on a streak or prize card, or of a full-hand choice. They cover
  // the animations' timing files.
  choiceWaitSeconds: { keep: 2.27, refuse: 1.75 },
  // Scope (getting-cards.md, Card shop; owner decision 227): seconds the next
  // buyer's clock waits for the TV's scene after Pular or a purchase's
  // Continuar. They cover anim-shop-skip.timing.ts (`TAP + ROLL`).
  shopWaitSeconds: {
    skipped: 1.59,
    // Owner decision 228: after the last one, the tap alone (`TAP`), with no
    // next row rolling in, then "Fecha a loja" (`SHOP_CLOSE`).
    lastSkipped: 0.54,
    close: 1,
  },
  // Scope: cards.md (owner's answer to G1)
  defenseCountdownSeconds: 5,
  // Owner decision (2026-12-24): the suspense before a face-down defense shows.
  // The countdown waits for all of it.
  defenseRevealSeconds: {
    /** The target list closes and the defenses come out of their tray. */
    arrive: 0.57,
    /** They shake, all together. */
    suspense: 0.8,
    /** Between one turn and the next. */
    next: 0.24,
    /** One turn. */
    turn: 0.36,
    /** Into a turn, the card is edge-on and changes face: it snaps over. */
    edge: 0.05,
  },
  // Scope (cards.md, Choosing a target): turn seconds a play can be cancelled
  cancelWindowSeconds: 5,
  // Scope: cards.md (owner's answer to G1)
  afterMissSeconds: 5,
  /** A wrong letter's scene, which the pause's prompt stays hidden under. */
  wrongLetterSceneMs: 1200,
  // Scope: screens.md (words page): its first words, and each "10 more"
  wordsPerPage: 10,
  // Scope: screens.md (words page): characters in a typed word
  maxWordLength: 23,
  // Scope: screens.md (lobby)
  minPlayers: 2,
  // Scope: screens.md (lobby)
  maxPlayers: 8,
} as const;

/** How many last seconds tick. The one place that reads the setting: older saves have none. */
export const tickSeconds = (settings: Settings): number =>
  settings.tickSeconds ?? config.tickSeconds.default;

/** How many cards each player starts with. The one place that reads the setting: older saves have none. */
export const startingCards = (settings: Settings): number =>
  settings.startingCards ?? config.startingCards;
