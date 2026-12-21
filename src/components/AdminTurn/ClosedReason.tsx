import type { HostView } from "../../engine/types";
import { t } from "../../i18n";
import { closedReason } from "./variants";

const reasons = ["half", "active", "noPoints"] as const;

/**
 * Why Tudo ou nada can't be played, by its Jogar. All three texts share one
 * place, so it keeps the longest one's size and nothing moves when one fades.
 */
export function ClosedReason({
  reason,
  place,
  id,
}: {
  reason: HostView["allOrNothingClosed"];
  /** Under Jogar on the host panel, or beside it, in one line, on the single screen. */
  place?: "under" | "beside";
  /** For the button's `aria-describedby`. */
  id?: string;
}) {
  const s = closedReason({ place });
  return (
    <div id={id} data-part="closed-reason" className={s.root()}>
      {reasons.map((key) => (
        <span key={key} className={s.text({ shown: key === reason })}>
          {t(`all-or-nothing-closed.${key}`)}
        </span>
      ))}
    </div>
  );
}
