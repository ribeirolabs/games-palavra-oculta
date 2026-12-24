import { t } from "../../i18n";
import { adminButton, keyChip } from "../AdminMoment/variants";

export interface TypedGuessProps {
  /** Hidden tiles still without a letter. */
  left: number;
  /** Something stops the typing: every button is grey. */
  stopped: boolean;
  onCheck: () => void;
  onErase: () => void;
  onCancel: () => void;
}

/** In place of Acertou and Errou while the host types the guess on the word: the single screen's commands. */
export function TypedGuess({
  left,
  stopped,
  onCheck,
  onErase,
  onCancel,
}: TypedGuessProps) {
  const buttons = [
    ["check", "keyEnter", "Enter", onCheck, stopped || left > 0],
    ["erase", "keyErase", "Backspace", onErase, stopped],
    ["cancel", "keyEsc", "Escape", onCancel, stopped],
  ] as const;
  return (
    <div className="grid grid-cols-2 gap-3">
      {buttons.map(([label, key, shortcut, onClick, disabled]) => (
        <button
          key={label}
          type="button"
          disabled={disabled}
          aria-keyshortcuts={shortcut}
          onClick={onClick}
          className={adminButton({
            size: label === "check" ? "lg" : "md",
            tone: label === "check" ? "gold" : "plain",
            disabled,
            className: label === "check" ? "col-span-full" : undefined,
          })}
        >
          <span>{t(`ui-host-controls.${label}`)}</span>
          <span aria-hidden="true" className={keyChip}>
            {t(`ui-host-controls.${key}`)}
          </span>
        </button>
      ))}
    </div>
  );
}
