import { Fragment } from "react";

import type { GameEndMode } from "../../engine/types";
import { t } from "../../i18n";

interface RoundInfoProps {
  /** Category text, or null when hints are off. */
  hint: string | null;
  round: number;
  gameEnd: GameEndMode;
  /** Points for guessing the word now: `PublicView.wordValue`. */
  worth: number;
}

interface Item {
  label: string;
  value: string | number;
  suffix?: string;
  color: string;
}

/** The line under the word: hint, round, target and what the word is worth. */
export function RoundInfo({ hint, round, gameEnd, worth }: RoundInfoProps) {
  const items: Item[] = [];
  if (hint !== null)
    items.push({
      label: t("ui-round-info.hint"),
      value: hint,
      color: "text-cream-300",
    });
  items.push({
    label: t("ui-round-info.round"),
    value: round,
    suffix:
      gameEnd.kind === "rounds"
        ? t("ui-round-info.roundOf", { rounds: gameEnd.rounds })
        : undefined,
    color: "text-brass-305",
  });
  if (gameEnd.kind === "points")
    items.push({
      label: t("ui-round-info.target"),
      value: gameEnd.target,
      suffix: t("ui-round-info.points"),
      color: "text-brass-305",
    });
  items.push({
    label: t("ui-round-info.worth"),
    value: worth,
    color: "text-gold-260",
  });

  return (
    <p
      data-part="info"
      className="flex items-baseline justify-center gap-7.5 font-ui text-[28px] font-bold whitespace-nowrap"
    >
      {items.map((item, i) => (
        <Fragment key={item.label}>
          {i > 0 && <span className="sr-only">, </span>}
          {i > 0 && (
            <svg
              aria-hidden="true"
              viewBox="0 0 18 18"
              className="size-4.5 self-center fill-brass-470"
            >
              <path d="M9 0l9 9-9 9-9-9z" />
            </svg>
          )}
          <span className={item.color}>
            {item.label} <span className="text-[44px]">{item.value}</span>
            {item.suffix && ` ${item.suffix}`}
          </span>
        </Fragment>
      ))}
    </p>
  );
}
