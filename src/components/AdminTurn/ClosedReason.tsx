import type { HostView, MessageKey } from "../../engine/types";
import type { RefusableCard } from "../../engine/view";
import { t } from "../../i18n";
import { closedReason } from "./variants";

type Reason = HostView["allOrNothingClosed"] | HostView["openCardRefusal"];

const allOrNothing: [Reason, MessageKey][] = [
  ["half", "all-or-nothing-closed.half"],
  ["active", "all-or-nothing-closed.active"],
  ["noPoints", "all-or-nothing-closed.noPoints"],
];

const refusal = (card: RefusableCard): [Reason, MessageKey][] => [
  ["noTarget", `card-refusal-reason.${card}`],
  ["onlyAway", "card-refusal-reason.onlyAway"],
];

/**
 * Why a card can't be played, by its Jogar. All the card's texts share one
 * place, so it keeps the longest one's size and nothing moves when one fades.
 */
export function ClosedReason({
  card,
  reason,
  place,
  id,
}: {
  /** The card `reason` is about; Tudo ou nada without it. */
  card?: RefusableCard;
  reason: Reason;
  /** Under Jogar on the host panel, or beside it, in one line, on the single screen. */
  place?: "under" | "beside";
  /** For the button's `aria-describedby`. */
  id?: string;
}) {
  const s = closedReason({ place });
  return (
    <div id={id} data-part="closed-reason" className={s.root()}>
      {(card ? refusal(card) : allOrNothing).map(([key, text]) => (
        <span key={key} className={s.text({ shown: key === reason })}>
          {t(text)}
        </span>
      ))}
    </div>
  );
}
