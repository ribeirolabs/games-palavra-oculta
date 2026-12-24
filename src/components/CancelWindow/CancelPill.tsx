import { useRef } from "react";

import { isPaused } from "../../engine/timer";
import type { PublicTimer } from "../../engine/types";
import { useDrain } from "../../hooks/useDrain";
import { t } from "../../i18n";
import { msLeft } from "../CountdownRing/variants";
import { cancelLeft, pill } from "./variants";

const RADIUS = 22;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export interface CancelPillProps {
  /** `pickCancel().window`. Closed at zero: the pill shrinks away and keeps its room. */
  window: PublicTimer;
  now: number;
  /** Makes it a button, disabled while the window is stopped or closed. Absent on the TV. */
  onCancel?: () => void;
  /** Grows in when it mounts, for a window that has just started. */
  enter?: boolean;
}

/** How long the played card can still be cancelled, on the stage. */
export function CancelPill({
  window,
  now,
  onCancel,
  enter = false,
}: CancelPillProps) {
  const arc = useRef<SVGCircleElement>(null);
  const ms = msLeft(window, now);
  const open = ms > 0;
  const stopped = open && isPaused(window, now);
  const usable = open && !stopped;
  const dash = (left: number) => ({
    strokeDasharray: `${(left / window.durationMs) * CIRCUMFERENCE} ${CIRCUMFERENCE}`,
  });
  useDrain(arc, ms, stopped, dash);

  const s = pill({
    open,
    stopped,
    clickable: usable && onCancel !== undefined,
    enter,
  });
  const content = (
    <>
      <svg aria-hidden="true" viewBox="-26 -26 52 52" className={s.ring()}>
        <circle r={RADIUS} fill="none" strokeWidth={5} className={s.track()} />
        <circle
          ref={arc}
          r={RADIUS}
          fill="none"
          strokeWidth={5}
          {...dash(ms)}
          transform="rotate(-90)"
          className={s.arc()}
        />
        <text y={9} textAnchor="middle" className={s.number()}>
          {Math.ceil(ms / 1000)}
        </text>
      </svg>
      <span>{t("ui-target-picker.cancel")}</span>
    </>
  );
  const shared = {
    "data-part": "cancel-pill",
    "aria-hidden": !open,
    inert: !open,
    className: s.root(),
  };

  return onCancel ? (
    <button
      type="button"
      {...shared}
      aria-description={cancelLeft(ms)}
      aria-keyshortcuts="Escape"
      disabled={!usable}
      onClick={onCancel}
    >
      {content}
    </button>
  ) : (
    <div role="img" aria-label={cancelLeft(ms)} {...shared}>
      {content}
    </div>
  );
}
