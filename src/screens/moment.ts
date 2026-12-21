import type { ReactNode } from "react";
import type { HandPlace } from "../components/StageFooter/wells";
import type {
  CardDetails,
  HostView,
  PlayerId,
  PublicView,
} from "../engine/types";
import type { Dispatch } from "../storage/useGame";

/** Local overlay a moment opens. Everything else is driven by the state. */
export type Panel = "guess" | null;

export interface MomentProps<V extends PublicView = HostView> {
  view: V;
  /** TvScreen passes a no-op. */
  dispatch: Dispatch;
  panel: Panel;
  setPanel: (panel: Panel) => void;
  /** Single and admin dispatch `openCardDetails`. The TV passes none. */
  onCardClick?: (owner: PlayerId, place: HandPlace) => void;
}

/** Each `moments/*.tsx` default-exports one. It renders `null` when it shouldn't show. */
export type Moment<V extends PublicView = HostView> = (
  props: MomentProps<V>,
) => ReactNode;

/** What a click on a player's hand opens: a held card, or a played one that waits. */
export const handDetails = (owner: PlayerId, place: HandPlace): CardDetails =>
  place === "waiting"
    ? { kind: "waiting", owner }
    : place === "bet"
      ? { kind: "waiting", owner, card: "all-or-nothing" }
      : { kind: "hand", owner, index: place };
