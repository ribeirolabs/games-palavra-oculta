import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { t } from "../../i18n";
import * as styles from "./variants";

export interface HostAction {
  label: string;
  /** Shown instead of `label` only when the full label would cut the status: "Desfazer". */
  shortLabel?: string;
  /** Shortcut labels, one chip each: ["Enter"], ["1", "2", "3"]. */
  keys?: string[];
  /** The real combos for `aria-keyshortcuts`, as `useShortcuts` names them: "Shift+ArrowRight". */
  shortcut?: string;
  icon?: ReactNode;
  /** `accent` is a text button in gold, as "Chutar a palavra" at zero; `neutral` is framed in grey, as "Não usar". */
  tone?: "plain" | "accent" | "outline" | "neutral" | "gold" | "danger";
  disabled?: boolean;
  /** For `actions` only: up to two short lines under the button, as why Jogar is greyed. The bar grows below it. */
  note?: ReactNode;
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
    detailTone?: "plain" | "gold" | "prize";
    /** The button right after the text, as "Continuar" under the host's pause. */
    action?: HostAction;
  };
  /** Right-aligned, in order. */
  actions: HostAction[];
  onMenu: () => void;
}

function ActionButton({
  action,
  short = false,
}: {
  action: HostAction;
  short?: boolean;
}) {
  const s = styles.action({
    tone: action.tone,
    disabled: action.disabled ?? false,
  });
  const noteId = useId();
  const button = (
    <button
      type="button"
      disabled={action.disabled}
      aria-describedby={action.note ? noteId : undefined}
      aria-keyshortcuts={action.shortcut}
      onClick={action.onClick}
      data-short={action.shortLabel ? "" : undefined}
      className={s.base({
        className: action.note
          ? styles.fadeOff({ off: action.disabled ?? false })
          : undefined,
      })}
    >
      <span className={s.row()}>
        {action.icon}
        <span>{(short && action.shortLabel) || action.label}</span>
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
  if (!action.note) return button;
  return (
    <div className="relative shrink-0">
      {button}
      <div
        id={noteId}
        className="absolute top-full left-1/2 mt-2 w-27 -translate-x-1/2"
      >
        {action.note}
      </div>
    </div>
  );
}

export function HostControls({
  tone,
  lead,
  status,
  actions,
  onMenu,
}: HostControlsProps) {
  const lineRef = useRef<HTMLDivElement>(null);
  // Short labels give way before the status: on when the status would be cut, off once the full labels fit again.
  const fullKey = actions
    .filter((a) => a.shortLabel)
    .map((a) => a.label)
    .join("|");
  const statusKey = status ? `${status.text}|${status.detail ?? ""}` : "";
  // Keyed on the labels and the status, so any change starts again from the full labels.
  const key = fullKey && statusKey ? `${fullKey}#${statusKey}` : "";
  const [shortFor, setShortFor] = useState<string | null>(null);
  const short = key !== "" && shortFor === key;
  const fullWidth = useRef(0);

  useLayoutEffect(() => {
    const line = lineRef.current;
    if (!line || !key) return;
    const statuses = [...line.querySelectorAll("[data-status]")];
    const fit = () => {
      // Widths measured in the fallback font would be wrong; loadingdone runs this again.
      if (document.fonts.status !== "loaded") return;
      const [left, right] = [line.firstElementChild!, line.lastElementChild!];
      const width = [...right.querySelectorAll("[data-short]")].reduce(
        (sum, el) => sum + el.getBoundingClientRect().width,
        0,
      );
      const cut = statuses.some((el) => el.scrollWidth > el.clientWidth);
      if (!short) {
        if (cut) {
          fullWidth.current = width;
          setShortFor(key);
        }
        return;
      }
      // Label widths don't change with the line, so the full width measured before still holds.
      // The 2 px keep rounding from flipping it back and forth at the edge.
      const spare =
        right.getBoundingClientRect().left -
        left.getBoundingClientRect().right -
        parseFloat(getComputedStyle(line).columnGap);
      if (!cut && spare >= fullWidth.current - width + 2) setShortFor(null);
    };
    fit();
    // On a cold load the fonts are asked for only after the first measurement, so it may have used
    // the fallback font: start again from the full labels, whose stored width would be wrong too.
    const refit = () => (short ? setShortFor(null) : fit());
    document.fonts.addEventListener("loadingdone", refit);
    const observer = new ResizeObserver(fit);
    observer.observe(line);
    statuses.forEach((el) => observer.observe(el));
    return () => {
      document.fonts.removeEventListener("loadingdone", refit);
      observer.disconnect();
    };
  }, [key, short, lead?.label, status?.action?.label]);

  // The line tightens by its own width, so a story can set it.
  return (
    <div className="@container">
      <div
        ref={lineRef}
        className={styles.line({ tone, noted: actions.some((a) => a.note) })}
      >
        <div className="flex min-w-0 items-center gap-4.5">
          {lead && <ActionButton action={lead} />}
          {status && (
            <>
              <div data-status className={styles.status({ tone: status.tone })}>
                {status.text}
              </div>
              {status.detail && (
                <div
                  data-status
                  className={styles.detail({ tone: status.detailTone })}
                >
                  {status.detail}
                </div>
              )}
              {status.action && <ActionButton action={status.action} />}
            </>
          )}
        </div>
        <div className="ml-auto flex shrink-0 items-center gap-6.5 @max-[1200px]:gap-4.5">
          {actions.map((action) => (
            <ActionButton key={action.label} action={action} short={short} />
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
