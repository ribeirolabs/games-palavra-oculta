import { t } from "../../i18n";
import { doubleBadge } from "./variants";

export interface DoubleBadgeProps {
  /** 2 for one active Double, 4 for two. */
  times: number;
  /** The played card. */
  card?: "double" | "all-or-nothing";
  size: "stage" | "panel";
  className?: string;
}

/** The gold "×2" of an active Double, or "×3" of a Tudo ou nada, until the turn ends. */
export function DoubleBadge({
  times,
  card = "double",
  size,
  className,
}: DoubleBadgeProps) {
  return (
    <div
      role="img"
      data-part="double-badge"
      aria-label={t(
        card === "double"
          ? "ui-double-waiting.badge"
          : "ui-value-icons.betBadge",
        { times },
      )}
      className={doubleBadge({ size, className })}
    >
      ×{times}
    </div>
  );
}
