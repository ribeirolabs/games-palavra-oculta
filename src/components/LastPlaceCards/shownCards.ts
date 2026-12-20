import type { LastPlaceCard, PublicView } from "../../engine/types";

export type ShownCard = LastPlaceCard & { name: string };

/** The last-place cards on screen, with their owners' names, or `null`. */
export const shownCards = (view: PublicView): ShownCard[] | null =>
  view.lastPlaceCards?.map((held) => ({
    ...held,
    name: view.players.find((p) => p.id === held.player)?.name ?? held.player,
  })) ?? null;
