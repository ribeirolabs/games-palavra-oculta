import { t } from "../../i18n";
import { doubleBadge } from "./variants";

export interface DoubleBadgeProps {
  /** 2 for one waiting Double, 4 for two. */
  times: number;
  size: "stage" | "panel";
  className?: string;
}

/** The gold "×2" of a played Double waiting for the next letter or word. */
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
