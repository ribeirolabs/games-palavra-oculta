import type { PlayerId, PublicCardDetails, PublicView } from "../engine/types";

// Whether a card was played from its open details, told by the views alone, so
// the admin window, which has no `CardDetailsMotion`, knows it too.

const handOf = (view: PublicView, id: PlayerId) =>
  view.players.find((p) => p.id === id)?.hand ?? [];

/** The menu or peek covers the details, which play no scene then. */
const covered = (view: PublicView) =>
  view.pauseReasons.some((reason) => reason === "menu" || reason === "peek");

/** Whether this change played the card from its details, with Jogar. */
export const isPlayed = (
  { at, owner, card }: PublicCardDetails,
  before: PublicView,
  after: PublicView,
) =>
  (at.kind ?? "hand") === "hand" &&
  !card.faceDown &&
  before.phase.kind === "turn" &&
  after.lastActionType === "playCard" &&
  after.lastCard === card.card &&
  // `lastCard` can be left from an earlier play.
  handOf(after, owner).length < handOf(before, owner).length;

/**
 * The details a change closed on its own view, with no new event and nothing
 * over them, as `CardDetailsMotion` plays its closing: Jogar can bring the
 * closing and the play as two views.
 */
export function closedDetails(before: PublicView, after: PublicView) {
  const happened = after.events.some(
    ({ id }) => !before.events.some((event) => event.id === id),
  );
  return before.cardDetails &&
    !after.cardDetails &&
    !happened &&
    !covered(after)
    ? before.cardDetails
    : null;
}

/** Whether the played card's scene waits for its big card to land, as `CardDetailsMotion` plays it. */
export const playedFromDetails = (
  details: PublicCardDetails | null,
  before: PublicView,
  after: PublicView,
) => details !== null && isPlayed(details, before, after) && !covered(after);
