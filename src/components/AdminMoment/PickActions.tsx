import { t } from "../../i18n";
import { adminButton } from "./variants";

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
}: {
  /** Only under the host's own pause. */
  onResume?: () => void;
  /** When missing, Cancelar is disabled. */
  onCancel?: () => void;
}) {
  return (
    <>
      {onResume && <ResumeButton onClick={onResume} />}
      <button
        type="button"
        disabled={!onCancel}
        onClick={onCancel}
        className={adminButton({ disabled: !onCancel })}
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
      </button>
    </>
  );
}
