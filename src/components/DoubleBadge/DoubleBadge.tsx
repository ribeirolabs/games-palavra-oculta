import { t } from "../../i18n";
import { doubleBadge } from "./variants";

export interface DoubleBadgeProps {
  /** 2 for one active Double, 4 for two. */
  times: number;
  size: "stage" | "panel";
  className?: string;
}

/** The gold "×2" of an active Double, until the turn ends. */
export function DoubleBadge({ times, size, className }: DoubleBadgeProps) {
  return (
    <div
      role="img"
      data-part="double-badge"
      aria-label={t("ui-double-waiting.badge", { times })}
      className={doubleBadge({ size, className })}
    >
      ×{times}
    </div>
  );
}
