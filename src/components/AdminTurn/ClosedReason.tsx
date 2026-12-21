import type { HostView } from "../../engine/types";
import { t } from "../../i18n";
import { closedReason } from "./variants";

const reasons = ["half", "active", "noPoints"] as const;

/**
 * Why Tudo ou nada can't be played, under its Jogar. All three texts share one
 * place, so it keeps the tallest one's height and nothing moves when one fades.
 */
export function ClosedReason({
  reason,
  id,
}: {
  reason: HostView["allOrNothingClosed"];
  /** For the button's `aria-describedby`. */
  id?: string;
}) {
  const s = closedReason();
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
