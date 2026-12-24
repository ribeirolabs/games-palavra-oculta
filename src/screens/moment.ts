import type { ReactNode } from "react";

import type { TypedGuessProps } from "../components/AdminTurn/TypedGuess";
import type { HandPlace } from "../components/StageFooter/wells";
import type {
  CardDetails,
  HostView,
  PlayerId,
  PublicView,
} from "../engine/types";
import type { Dispatch } from "../storage/useGame";
import type { GuessTyping } from "./guessTyping";

/** Local overlay a moment opens. Everything else is driven by the state. */
export type Panel = "guess" | null;

/** The admin panel's typed word guess, beside Acertou and Errou. */
export interface HostTyping {
  start: () => void;
  /** Back to Acertou and Errou. */
  cancel: () => void;
  /** Undefined while no guess is typed. */
  open?: GuessTyping;
}

/** What the panel's Conferir, Apagar and Cancelar take. */
export const typedGuess = (
  { cancel }: HostTyping,
  { left, stopped, submit, erase }: GuessTyping,
): TypedGuessProps => ({
  left,
  stopped,
  onCheck: submit,
  onErase: erase,
  onCancel: cancel,
});

export interface MomentProps<V extends PublicView = HostView> {
  view: V;
  /** TvScreen passes a no-op. */
  dispatch: Dispatch;
  panel: Panel;
  setPanel: (panel: Panel) => void;
  /** Only the admin panel passes it: the word sits outside its moments. */
  typing?: HostTyping;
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
