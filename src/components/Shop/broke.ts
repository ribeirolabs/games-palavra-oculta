import type { ShopOption } from "../../engine/types";

/** The player can't pay for any option: their score is below every price. */
export const isBroke = (
  player: { score: number },
  prices: Record<ShopOption, number>,
) => Object.values(prices).every((price) => player.score < price);
