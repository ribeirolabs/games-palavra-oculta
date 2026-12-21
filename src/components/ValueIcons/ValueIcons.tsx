import type { ReactElement } from "react";

import { t } from "../../i18n";
import { cardArt } from "../CardArt/art";
import type { HandPlace } from "../StageFooter/wells";
import { BET_TIMES, type ValueIcon } from "./icons";
import { valueIcons } from "./variants";

export interface ValueIconsProps {
  icons: ValueIcon[];
  size: "stage" | "panel";
  /** Opens a card's details. */
  onClick?: (place: HandPlace) => void;
}

const labelOf = (icon: ValueIcon) =>
  icon.place === "waiting"
    ? t("ui-value-icons.double", { times: icon.times })
    : icon.closed
      ? t("ui-value-icons.betClosed")
      : t("ui-value-icons.bet", { times: BET_TIMES });

/** The played cards beside what the word is worth. */
export function ValueIcons({ icons, size, onClick }: ValueIconsProps) {
  const s = valueIcons({ size });
  return (
    <span className={s.root()}>
      {icons.map((icon) => {
        const closed = icon.place === "bet" && icon.closed;
        const props = {
          "data-part": `icon-${icon.place}`,
          "aria-label": labelOf(icon),
        };
        const art = <ValueIconArt icon={icon} />;
        return onClick ? (
          <button
            key={icon.place}
            {...props}
            type="button"
            onClick={() => onClick(icon.place)}
            className={s.icon({ closed, className: s.button() })}
          >
            {art}
          </button>
        ) : (
          <span
            key={icon.place}
            {...props}
            role="img"
            className={s.icon({ closed })}
          >
            {art}
          </span>
        );
      })}
    </span>
  );
}

/** The Double's art without its "2", the last hole in its path. */
const doubleArt = (cardArt.double as ReactElement<{ d: string }>).props.d;
const blankDouble = doubleArt.slice(0, doubleArt.lastIndexOf("M"));
/** From `tv-double-waiting-two`. */
const four =
  "M44 25H54V48H58.500V56H54V63H45V56H32.500V49zM45 37.500L39.800 48H45z";

/** The card's art over a dark shape, which shows through its holes. Fills its parent. */
export function ValueIconArt({ icon }: { icon: ValueIcon }) {
  const ground = { "data-part": "icon-ground", className: "fill-wood-900" };
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 80 80"
      fill="currentColor"
      className="block size-full"
    >
      {icon.place === "bet" ? (
        <>
          <circle {...ground} cx={40} cy={40} r={34} />
          {cardArt["all-or-nothing"]}
        </>
      ) : (
        <>
          <rect {...ground} x={6} y={14} width={55} height={61} rx={7} />
          {icon.times === 2 ? (
            cardArt.double
          ) : (
            <path
              fillRule="evenodd"
              d={icon.times === 4 ? blankDouble + four : blankDouble}
            />
          )}
          {icon.times > 4 && (
            <text
              x={32.5}
              y={63}
              textLength={26}
              lengthAdjust="spacingAndGlyphs"
              className="fill-wood-900 font-ui text-[54px] font-bold"
            >
              {icon.times}
            </text>
          )}
        </>
      )}
    </svg>
  );
}
