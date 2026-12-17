import type { ReactNode } from "react";

import { choice } from "./variants";

export interface ChoiceOptionProps {
  /** use: gold edge; decline: grey edge. */
  tone: "use" | "decline";
  /** What sits above the label: a card, or an icon. */
  art: ReactNode;
  label: string;
  detail?: string;
  /** Chip text and `aria-keyshortcuts`: "1" / "1", "Esc" / "Escape". */
  keyLabel?: string;
  shortcut?: string;
  disabled?: boolean;
  /** A crowded row: smaller label and padding. */
  cramped?: boolean;
  onClick: () => void;
}

/** One big button of the admin's center: art, label, detail and its key. */
export function ChoiceOption({
  tone,
  art,
  label,
  detail,
  keyLabel,
  shortcut,
  disabled = false,
  cramped = false,
  onClick,
}: ChoiceOptionProps) {
  const s = choice({ tone, disabled, cramped });
  return (
    <button
      type="button"
      aria-keyshortcuts={shortcut}
      disabled={disabled}
      onClick={onClick}
      className={s.option()}
    >
      <span aria-hidden="true">{art}</span>
      <span className="flex flex-col items-center">
        <span className={s.label()}>{label}</span>
        {detail && <span className={s.detail()}>{detail}</span>}
      </span>
      {keyLabel && (
        <span aria-hidden="true" className={s.key()}>
          {keyLabel}
        </span>
      )}
    </button>
  );
}

/** The skip icon of Não usar, Deixar passar and Recusar, in the card's place. */
export function SkipArt({ cramped = false }: { cramped?: boolean }) {
  return (
    <span className={choice({ cramped }).skipArt()}>
      <svg aria-hidden="true" width="92" height="92" viewBox="0 0 24 24">
        <path d="M4 4l10 8-10 8zM16 4h4v16h-4z" className="fill-brass-305" />
      </svg>
    </span>
  );
}
