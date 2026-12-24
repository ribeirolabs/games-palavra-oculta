import { useRef } from "react";

import { isPaused } from "../../engine/timer";
import type { PublicTimer } from "../../engine/types";
import { useDrain } from "../../hooks/useDrain";
import { t } from "../../i18n";
import { cancelLeft } from "../CancelWindow/variants";
import { msLeft } from "../CountdownRing/variants";
import { adminButton, cancelBar } from "./variants";

/** Continuar, which clears the host's own pause. No key: the admin binds none here. */
export function ResumeButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={adminButton()}>
      <svg aria-hidden="true" viewBox="0 0 24 24">
        <path d="M7 4l13 8-13 8z" fill="currentColor" />
      </svg>
      <span>{t("ui-host-controls.resume")}</span>
    </button>
  );
}

/** The head's buttons while a card's choice is open: Cancelar always, and Continuar under the host's pause. */
export function PickActions({
  onResume,
  onCancel,
  window = null,
  now = 0,
}: {
  /** Only under the host's own pause. */
  onResume?: () => void;
  /** When missing, Cancelar is disabled. */
  onCancel?: () => void;
  /** `pickCancel().window`: a bar at the bottom of Cancelar empties with it. */
  window?: PublicTimer | null;
  now?: number;
}) {
  const open = window !== null && msLeft(window, now) > 0;
  return (
    <>
      {onResume && <ResumeButton onClick={onResume} />}
      <button
        type="button"
        disabled={!onCancel}
        onClick={onCancel}
        aria-description={open ? cancelLeft(msLeft(window, now)) : undefined}
        className={`${adminButton({ disabled: !onCancel })} relative overflow-hidden`}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24">
          <path
            d="M5 5l14 14M19 5L5 19"
            fill="none"
            stroke="currentColor"
            strokeWidth={4}
          />
        </svg>
        <span>{t("ui-target-picker.cancel")}</span>
        {window && <WindowBar window={window} now={now} />}
      </button>
    </>
  );
}

function WindowBar({ window, now }: { window: PublicTimer; now: number }) {
  const bar = useRef<HTMLSpanElement>(null);
  const ms = msLeft(window, now);
  const stopped = isPaused(window, now);
  const scale = (left: number) => ({
    transform: `scaleX(${left / window.durationMs})`,
  });
  useDrain(bar, ms, stopped, scale);
  return (
    <span
      ref={bar}
      data-part="cancel-bar"
      aria-hidden="true"
      style={scale(ms)}
      className={cancelBar({ open: ms > 0, stopped })}
    />
  );
}
