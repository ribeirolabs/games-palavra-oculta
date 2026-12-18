import type { ReactNode } from "react";
import type { HostView, PlayerId, PublicView } from "../engine/types";
import type { Dispatch } from "../storage/useGame";

/** Local overlay a moment opens. Everything else is driven by the state. */
export type Panel = "cardPlay" | "guess" | null;

export interface MomentProps<V extends PublicView = HostView> {
  view: V;
  /** TvScreen passes a no-op. */
  dispatch: Dispatch;
  panel: Panel;
  setPanel: (panel: Panel) => void;
  /** Single and admin dispatch `openCardDetails`. The TV passes none. */
  onCardClick?: (owner: PlayerId, index: number) => void;
}

/** Each `moments/*.tsx` default-exports one. It renders `null` when it shouldn't show. */
export type Moment<V extends PublicView = HostView> = (
  props: MomentProps<V>,
) => ReactNode;
