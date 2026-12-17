import type { KeyboardEvent } from "react";

import { t } from "../../i18n";
import { peekWord } from "./variants";

export interface PeekWordProps {
  /** `HostView.word`. */
  word: string;
  /** `HostView.tiles`: `null` marks a hidden position. */
  tiles: (string | null)[];
  prizePosition: number | null;
  /** True only while the host holds the button. */
  showing: boolean;
  onHoldChange: (holding: boolean) => void;
  onClose: () => void;
}

const isHoldKey = (event: KeyboardEvent) =>
  event.key === "Enter" || event.key === " ";

/** Single-screen "Ver a palavra": a warning, and the word only while the host holds the button. */
export function PeekWord({
  word,
  tiles,
  prizePosition,
  showing,
  onHoldChange,
  onClose,
}: PeekWordProps) {
  const s = peekWord({ showing });

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t("ui-peek-word.label")}
      tabIndex={-1}
      className={s.root()}
      // A click on the backdrop keeps focus on the hold button, so Enter and Esc keep working.
      onMouseDown={(event) => {
        if (!(event.target as Element).closest("button"))
          event.preventDefault();
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && !showing) onClose();
      }}
    >
      <div aria-hidden="true" className={s.scrim()} />
      <div className={s.column()}>
        <h2 className={s.title()}>{t("ui-peek-word.title")}</h2>
        <p className={s.subtitle()}>{t("ui-peek-word.subtitle")}</p>
        <div className="h-9" />
        <div className={s.middle()}>
          {/* The word is only in the DOM while held, so the warning never leaks it. */}
          {showing ? (
            <Word word={word} tiles={tiles} prizePosition={prizePosition} />
          ) : (
            <p className={s.hint()}>{t("ui-peek-word.hint")}</p>
          )}
        </div>
        <div className="h-[18px]" />
        <button
          type="button"
          autoFocus
          className={s.button()}
          onPointerDown={(event) => {
            if (event.button !== 0) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            onHoldChange(true);
          }}
          onPointerUp={() => onHoldChange(false)}
          onPointerCancel={() => onHoldChange(false)}
          onLostPointerCapture={() => {
            if (showing) onHoldChange(false);
          }}
          onKeyDown={(event) => {
            if (!isHoldKey(event)) return;
            event.preventDefault();
            if (!event.repeat) onHoldChange(true);
          }}
          onKeyUp={(event) => {
            if (isHoldKey(event)) onHoldChange(false);
          }}
          onBlur={() => {
            if (showing) onHoldChange(false);
          }}
        >
          {showing ? <EyeOffIcon /> : <EyeIcon />}
          <span>
            {t(showing ? "ui-peek-word.release" : "ui-peek-word.hold")}
          </span>
          <span className={s.key()}>{t("ui-peek-word.enter")}</span>
        </button>
      </div>
      <div className={s.footer()}>
        <p className={s.paused()}>{t("ui-peek-word.paused")}</p>
        {!showing && (
          <button type="button" className={s.close()} onClick={onClose}>
            <span>{t("ui-peek-word.close")}</span>
            <span className={s.key()}>{t("ui-peek-word.esc")}</span>
          </button>
        )}
      </div>
    </div>
  );
}

function Word({
  word,
  tiles,
  prizePosition,
}: Pick<PeekWordProps, "word" | "tiles" | "prizePosition">) {
  const s = peekWord();
  // Positions are NFC characters, as in the engine. Each word of a phrase is one group that doesn't break.
  const groups: { char: string; position: number }[][] = [[]];
  Array.from(word.normalize("NFC")).forEach((char, position) => {
    if (char === " ") groups.push([]);
    else groups.at(-1)?.push({ char, position });
  });

  return (
    <div className={s.word()}>
      {groups.map((group, i) => (
        <div key={i} className={s.group()}>
          {group.map(({ char, position }) => {
            if (char === "-")
              return (
                <span key={position} className={s.hyphen()}>
                  -
                </span>
              );
            const letter = char.toLocaleUpperCase("pt-BR");
            const onTable = tiles[position] != null;
            const look = !onTable
              ? "hidden"
              : position === prizePosition
                ? "prize"
                : "revealed";
            return (
              <div
                key={position}
                role="img"
                aria-label={t(
                  onTable
                    ? "ui-peek-word.tileShown"
                    : "ui-peek-word.tileHidden",
                  { letter },
                )}
                className={peekWord({ tile: look }).tile()}
              >
                {letter}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

function EyeIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="size-[31px] flex-none"
    >
      <path
        d="M2 12c5-8 15-8 20 0-5 8-15 8-20 0z"
        fill="none"
        stroke="currentColor"
        strokeWidth={2.4}
      />
      <circle cx={12} cy={12} r={3} fill="currentColor" />
    </svg>
  );
}

function EyeOffIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="size-[31px] flex-none"
    >
      <path
        d="M2 12c5-8 15-8 20 0-5 8-15 8-20 0zM4 21L20 3"
        fill="none"
        stroke="currentColor"
        strokeWidth={2.4}
      />
    </svg>
  );
}
