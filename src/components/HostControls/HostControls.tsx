import type { ReactNode } from "react";

import { t } from "../../i18n";
import * as styles from "./variants";

export interface HostAction {
  label: string;
  /** Shortcut labels, one chip each: ["Enter"], ["1", "2", "3"]. */
  keys?: string[];
  /** The real combos for `aria-keyshortcuts`, as `useShortcuts` names them: "Shift+ArrowRight". */
  shortcut?: string;
  icon?: ReactNode;
  /** `accent` is a text button in gold, as "Chutar a palavra" at zero. */
  tone?: "plain" | "accent" | "outline" | "gold" | "danger";
  disabled?: boolean;
  onClick: () => void;
}

export interface HostControlsProps {
  /** The bar's top edge: red when the time is up, gold while a guess is typed. */
  tone?: "plain" | "danger" | "gold";
  /** The button on the far left, such as "Chutar a palavra" during a turn. */
  lead?: HostAction;
  /** `quiet` is the small text of a paused moment. */
  status?: {
    text: string;
    detail?: string;
    tone?: "quiet" | "plain" | "danger";
    detailTone?: "plain" | "gold";
  };
  /** Right-aligned, in order. */
  actions: HostAction[];
  onMenu: () => void;
}

function ActionButton({ action }: { action: HostAction }) {
  const s = styles.action({
    tone: action.tone,
    disabled: action.disabled ?? false,
  });
  return (
    <button
      type="button"
      disabled={action.disabled}
      aria-keyshortcuts={action.shortcut}
      onClick={action.onClick}
      className={s.base()}
    >
      <span className={s.row()}>
        {action.icon}
        <span>{action.label}</span>
      </span>
      {action.keys && (
        <span aria-hidden="true" className={s.keys()}>
          {action.keys.map((key) => (
            <span key={key} className={s.key()}>
              {key}
            </span>
          ))}
        </span>
      )}
    </button>
  );
}

export function HostControls({
  tone,
  lead,
  status,
  actions,
  onMenu,
}: HostControlsProps) {
  // The line tightens by its own width, so a story can set it.
  return (
    <div className="@container">
      <div className={styles.line({ tone })}>
        <div className="flex min-w-0 items-center gap-4.5">
          {lead && <ActionButton action={lead} />}
          {status && (
            <>
              <div className={styles.status({ tone: status.tone })}>
                {status.text}
              </div>
              {status.detail && (
                <div className={styles.detail({ tone: status.detailTone })}>
                  {status.detail}
                </div>
              )}
            </>
          )}
        </div>
        <div className="ml-auto flex shrink-0 items-center gap-6.5 @max-[1200px]:gap-4.5">
          {actions.map((action) => (
            <ActionButton key={action.label} action={action} />
          ))}
          <button
            type="button"
            aria-label={t("ui-host-controls.menu")}
            onClick={onMenu}
            className={styles.menu()}
          >
            <svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24">
              <path
                d="M3 5h18v3H3zM3 10.5h18v3H3zM3 16h18v3H3z"
                fill="currentColor"
              />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}
