import { config } from "../config";
import { drawCard, isDefense, type Pool } from "../deck";
import { nextShopper } from "../getting/shop";
import { cardsOf, giveCard } from "../hand";
import { createRng } from "../rng";
import type { ActionHandlers, GameState, ShopOption } from "../types";

// Scope (getting-cards.md, Mystery): the defense option follows rarity;
// common and uncommon never give a defense.
const pools: Record<ShopOption, Pool> = {
  defense: { odds: config.defenseOdds, only: "defense" },
  common: { odds: { common: 1 }, only: "notDefense" },
  uncommon: { odds: { uncommon: 1 }, only: "notDefense" },
  rare: { odds: { rare: 1 } },
};

/**
 * Scope (getting-cards.md, Card shop): the shopper, their score and the shop
 * phase, or `null` when a shop action must be refused. Refused under card
 * details: they may point at the card being discarded.
 */
function shopper(state: GameState) {
  const { phase } = state;
  if (phase.kind !== "shop" || state.cardDetails !== null) return null;
  const player = state.players.find((p) => p.id === phase.order[phase.index]);
  return player ? { phase, player } : null;
}

// Scope (getting-cards.md, Card shop): a player can't spend more points than
// they have, so an option they can't afford can't be chosen.
const handlers = {
  shopChoose: (state, { option }) => {
    const current = shopper(state);
    if (!current) return state;
    const { phase, player } = current;
    if (option === null) {
      if (phase.option === null) return state;
    } else if (player.score < state.settings.shopPrices[option]) {
      return state;
    }
    return { ...state, phase: { ...phase, option } };
  },
  // Scope (getting-cards.md, Full hand): the discard only happens if the
  // purchase goes through. The draw leaves out the whole hand, the discard
  // included, so it never gives back the card thrown away, unless that is a
  // defense, which may repeat.
  shopBuy: (state, action) => {
    const current = shopper(state);
    if (!current) return state;
    const { phase, player } = current;
    const { option } = phase;
    if (option === null) return state;
    const price = state.settings.shopPrices[option];
    if (player.score < price) return state;

    const { discard } = action;
    if (player.hand.length >= config.handSize) {
      if (
        discard === undefined ||
        !Number.isInteger(discard) ||
        discard < 0 ||
        discard >= player.hand.length
      ) {
        return state;
      }
    } else if (discard !== undefined) {
      return state;
    }

    const card = drawCard(
      pools[option],
      cardsOf(state, player.id),
      createRng(action.seed, "shop"),
    );
    if (card === null) return state;

    const paid: GameState = {
      ...state,
      players: state.players.map((p) =>
        p.id === player.id
          ? {
              ...p,
              score: p.score - price,
              hand: p.hand.filter((_, i) => i !== discard),
            }
          : p,
      ),
      events: [
        ...state.events,
        {
          id: state.nextId,
          kind: "shopBought",
          player: player.id,
          option,
          discarded:
            discard === undefined ? null : (player.hand[discard]?.card ?? null),
          discardedIndex: discard ?? null,
        },
      ],
      nextId: state.nextId + 1,
    };
    // Owner decisions 227 and 228: the next buyer's clock, or the round's
    // first turn clock, waits for the purchase's scene (and the shop's close).
    const wait = config.shopWaitSeconds;
    const scene =
      wait.bought +
      (discard === undefined ? 0 : wait.discard) +
      wait.perPrice * price +
      (isDefense(card) ? wait.faceDown : 0);
    return nextShopper(
      giveCard(paid, player.id, card, "shop"),
      action,
      Math.round(1000 * scene),
      Math.round(1000 * (scene + wait.lastHold + wait.close)),
    );
  },
} satisfies ActionHandlers;

export default handlers;
